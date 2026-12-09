/* ================= Dados ao vivo do Firestore (assinaturas) =================
 * Depois do login, o painel "assina" as coleções que o perfil do usuário pode
 * ler. Qualquer gravação (de qualquer usuário) chega aqui em segundos e as telas
 * são redesenhadas — não é mais preciso esperar o ciclo de 5 minutos.
 */
const TABELAS = { unidades: [], ugrs: [], pecas: [], origens: [], acoes: [], ptres: [], posicoes: [], financiadores: [], despesas: [], usuarios: [], receitas: [], transferencias: [] };
const TABELAS_CARREGADAS = {};
const TABELAS_ERRO = {};
let PERFIS_ATUAIS = [];
let ESCOPOS_ATUAIS = {};  // { perfil: { todas, unidades } } dos perfis ligados a unidades
let assinaturasAtivas = [];

// resumo do escopo do usuário para a faixa do topo
function textoEscopoUsuario(){
  if(temPerfil(P_ADMIN)) return 'Todas as unidades';
  const esc = Object.values(ESCOPOS_ATUAIS);
  if(!esc.length) return 'Consulta';
  if(esc.some(e => e.todas)) return 'Todas as unidades';
  const us = [...new Set(esc.flatMap(e => e.unidades))];
  const nomes = us.map(c => (TABELAS.unidades.find(u => u.codigo === c) || {}).nome || c);
  return nomes.length > 3 ? `${nomes.slice(0, 3).join(', ')} +${nomes.length - 3}` : (nomes.join(', ') || 'Consulta');
}
// demandante "puro" (sem perfil que leia todas as despesas)
function soRegistrador(){
  return temPerfil(['registrador_despesas']) && !temPerfil(P_ORC);
}
// o perfil vale para a unidade? (administrador: sempre)
function podeEm(perfil, unidade){
  if(temPerfil(P_ADMIN)) return true;
  if(!temPerfil([perfil])) return false;
  const e = ESCOPOS_ATUAIS[perfil];
  return !!e && (e.todas || e.unidades.includes(unidade));
}
const planejaUnidade = u => podeEm('gestor_planejamento', u);   // demandar, cadastrar, priorizar, executar
const orcaUnidade = u => podeEm('gestor_orcamento', u);         // receitas e transferências
const demandaUnidade = u => planejaUnidade(u) || podeEm('registrador_despesas', u);
// demandas (registrar, priorizar, alterar, distribuir por unidade beneficiada, associar a empenhos): só o administrador
// e o gestor de planejamento sistêmico — a demanda nasce da falta de recurso da unidade e passa pela Reitoria
const planejaDemandas = () => temPerfil(P_ADMIN) || (temPerfil(['gestor_planejamento']) && unidadesDoEscopo('gestor_planejamento') === null);
// unidades ativas (mais a atual) em que a função vale
function unidadesOnde(fn, atual){
  return unidadesOrdenadas(false).filter(u => (u.ativo || u.codigo === atual) && fn(u.codigo));
}
// o usuário tem a função em alguma unidade?
const temFuncao = fn => TABELAS.unidades.some(u => fn(u.codigo));
// unidades do escopo de um perfil (null = todas) — para filtrar consultas
function unidadesDoEscopo(perfil){
  const e = ESCOPOS_ATUAIS[perfil];
  return !e ? [] : (e.todas ? null : e.unidades);
}
// visão sistêmica do orçamento (IFPB inteiro): administrador, ou gestor de orçamento, gestor de
// planejamento ou leitor orçamentário com todas as unidades. Só ela vê a dotação (que não é dividida
// por unidade); a mesma regra está em firestore.rules (visaoSistemica).
function visaoSistemicaOrc(){
  if(temPerfil(P_ADMIN)) return true;
  return ['gestor_orcamento', 'gestor_planejamento', 'leitor_orcamentario_financeiro'].some(p => temPerfil([p]) && unidadesDoEscopo(p) === null);
}
const podeVerDotacao = () => visaoSistemicaOrc();
// importar relatórios do Tesouro Gerencial e editar a peça: administrador ou gestor de orçamento com todas as unidades
const podeImportarTG = () => temPerfil(P_ADMIN)
  || (temPerfil(['gestor_orcamento']) && !!(ESCOPOS_ATUAIS.gestor_orcamento && ESCOPOS_ATUAIS.gestor_orcamento.todas));
// o que um leitor por unidade enxerga no orçamento (null = tudo). Quem também é administrador ou
// gestor continua vendo como antes; o leitor sistêmico (todas as unidades) vê o IFPB inteiro.
function unidadesVisiveisOrc(){
  if(temPerfil(['administrador', 'gestor_planejamento', 'gestor_orcamento'])) return null;
  if(!temPerfil(['leitor_orcamentario_financeiro'])) return null;
  return unidadesDoEscopo('leitor_orcamentario_financeiro') || null;
}
// recorte das tabelas do orçamento para o leitor por unidade
function recorteOrcamento(nome, dados){
  const vis = unidadesVisiveisOrc();
  if(vis === null) return dados;
  const ve = u => vis.includes(u);
  if(nome === 'despesas') return dados.filter(d => ve(d.unidade) || ve(d.fonte) || (d.beneficiarias || []).some(ve));
  if(nome === 'receitas') return dados.filter(r => ve(r.unidade));
  if(nome === 'transferencias') return dados.filter(t => ve((t.de || {}).unidade) || ve((t.para || {}).unidade));
  return dados;
}

function temPerfil(lista){
  if(lista === null || lista === undefined) return true;
  return PERFIS_ATUAIS.some(p => lista.includes(p));
}
function podeVerPagina(page){
  const t = TELA_DA_PAGINA[page];
  if(t && t.visaoSistemica && !visaoSistemicaOrc()) return false;   // ex.: Dotações (o orçamento sem divisão por unidade)
  return temPerfil(PAGINAS_PERFIS.hasOwnProperty(page) ? PAGINAS_PERFIS[page] : null);
}

function iniciarAssinaturas(){
  pararAssinaturas();
  const assinar = (nome, fn) => {
    TABELAS_CARREGADAS[nome] = false;
    assinaturasAtivas.push(fn(
      dados => { TABELAS[nome] = recorteOrcamento(nome, dados); TABELAS_CARREGADAS[nome] = true; TABELAS_ERRO[nome] = null; aoMudarDados(nome); },
      err => { TABELAS_ERRO[nome] = err.message || String(err); aoMudarDados(nome); }
    ));
  };
  assinar('unidades', (a, b) => Repo.unidades.observar(a, b));
  assinar('ugrs', (a, b) => Repo.ugrs.observar(a, b));
  assinar('origens', (a, b) => Repo.origens.observar(a, b));
  assinar('acoes', (a, b) => Repo.acoes.observar(a, b));
  assinar('posicoes', (a, b) => Repo.posicoes.observar(a, b));
  if(temPerfil(P_ORC)){
    assinar('financiadores', (a, b) => Repo.financiadores.observar(a, b));
    assinar('despesas', (a, b) => Repo.despesas.observar(a, b, null));
    assinar('receitas', (a, b) => Repo.receitas.observar(a, b));
    assinar('transferencias', (a, b) => Repo.transferencias.observar(a, b));
    assinar('pecas', (a, b) => Repo.pecas.observar(a, b));
  } else if(temPerfil(['registrador_despesas'])){
    // registrador sem perfil de leitura: só as despesas das suas unidades
    TABELAS_CARREGADAS.financiadores = true;
    assinar('despesas', (a, b) => Repo.despesas.observar(a, b, unidadesDoEscopo('registrador_despesas')));
  }
  if(temPerfil(P_ADMIN)){
    assinar('usuarios', (a, b) => Repo.usuarios.observar(a, b));
  }
}

function pararAssinaturas(){
  assinaturasAtivas.forEach(unsub => { try{ unsub(); } catch(e){} });
  assinaturasAtivas = [];
}

/* Cada tela registra aqui o que deve ser redesenhado quando um conjunto de dados muda. */
const OUVINTES_DADOS = [];
function aoMudarDadosRegistrar(nomes, fn){ OUVINTES_DADOS.push({ nomes, fn }); }
function aoMudarDados(nome){
  OUVINTES_DADOS.forEach(o => {
    if(o.nomes.includes(nome)){
      try{ o.fn(nome); } catch(e){ console.error('Erro ao redesenhar tela:', e); }
    }
  });
}

/* ---------- consultas às tabelas de apoio ---------- */
function unidadesOrdenadas(somenteAtivas){
  const lista = TABELAS.unidades.filter(u => !somenteAtivas || u.ativo);
  return lista.sort((a, b) => {
    if(a.nome === UNIDADE_INSTITUCIONAL) return -1;
    if(b.nome === UNIDADE_INSTITUCIONAL) return 1;
    return a.nome.localeCompare(b.nome, 'pt-BR');
  });
}
function origensOrdenadas(somenteAtivas){
  return TABELAS.origens.filter(o => !somenteAtivas || o.ativo)
    .sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR'));
}
function financiadoresOrdenados(somenteAtivos){
  return TABELAS.financiadores.filter(f => !somenteAtivos || f.ativo)
    .sort((a, b) => a.codigo.localeCompare(b.codigo));
}
/* ---------- vigência por exercício ----------
 * Unidades e UGRs têm períodos { de, ate } (null = sem limite). Lista vazia = vale sempre.
 * Ex.: Sousa até 2026 (passa ao IF Sertão-PB); Sapé a partir de 2027. */
function vigenteNoAno(reg, ano){
  const v = (reg && reg.vigencia) || [];
  if(!v.length || !ano) return true;
  return v.some(p => (p.de == null || ano >= p.de) && (p.ate == null || ano <= p.ate));
}
function textoVigencia(v){
  if(!v || !v.length) return 'sempre';
  return v.map(p => p.de == null && p.ate == null ? 'sempre' : p.de == null ? `até ${p.ate}` : p.ate == null ? `desde ${p.de}` : (p.de === p.ate ? `${p.de}` : `${p.de} a ${p.ate}`)).join(', ');
}
// unidades que pertencem ao IFPB no exercício
function unidadesDoAno(ano, somenteAtivas){
  return unidadesOrdenadas(somenteAtivas !== false).filter(u => vigenteNoAno(u, ano));
}
// UG (e UGR, se houver) de um lançamento → { unidade, setor } no exercício
//   unidade: código da unidade (pela UGR do tipo "unidade" ou pela UG) · setor: UGR do tipo "setor"
function unidadeDaExecucao(ug, ugr, ano){
  const r = ugr && ugr !== ug ? TABELAS.ugrs.find(x => x.codigo === ugr && x.ativo && vigenteNoAno(x, ano)) : null;
  if(r && r.tipo === 'unidade' && r.unidade) return { unidade: r.unidade, setor: null, ugr: r };
  // UGR com o mesmo código da UG de uma unidade (ex.: Reitoria executando para um campus): vai para essa unidade
  if(!r && ugr && ugr !== ug){
    const pelaUgr = TABELAS.unidades.find(x => x.ug === ugr && vigenteNoAno(x, ano));
    if(pelaUgr) return { unidade: pelaUgr.codigo, setor: null, ugr: null };
  }
  const u = ug ? TABELAS.unidades.find(x => x.ug === ug && vigenteNoAno(x, ano)) : null;
  return { unidade: u ? u.codigo : '', setor: r && r.tipo === 'setor' ? r : null, ugr: r };
}
function nomeUnidade(codigo){
  const u = TABELAS.unidades.find(x => x.codigo === codigo);
  return u ? u.nome : codigo;
}
// nomes de UG/UGR do Tesouro Gerencial nas tabelas: o nome curto da unidade do cadastro, quando há; senão o do relatório
function nomeDaUG(ug, nomeTG){
  const u = ug && TABELAS.unidades.find(x => x.ug === ug);
  return u ? u.nome : (nomeTG || ug || '');
}
function nomeDaUGR(ugr, nomeTG){
  const r = ugr && TABELAS.ugrs.find(x => x.codigo === ugr);
  if(r && r.tipo === 'unidade' && r.unidade) return nomeUnidade(r.unidade);
  return nomeTG || ugr || '';
}
function codigoOrigem(sigla){
  const o = TABELAS.origens.find(x => x.sigla === sigla);
  return o ? o.codigo : null;
}
function despesasPendentes(){
  return TABELAS.despesas.filter(d => d.ativo && d.status === 'pendente');
}
function descricaoFinanciador(codigo){
  if(!codigo || codigo === FINANCIADOR_NENHUM) return 'Sem financiador';
  const f = TABELAS.financiadores.find(x => x.codigo === codigo);
  return f ? f.descricao : `Financiador ${codigo}`;
}

/* ---------- execução da despesa (valores calculados) ----------
 * Só do Tesouro Gerencial: os empenhos ligados à demanda (execucaoDaDemandaTG, em controle/integracoes.js). */
function resumoExecucao(d){
  const x = typeof execucaoDaDemandaTG === 'function' ? execucaoDaDemandaTG(d) : null;
  const empenhado = x ? x.empenhado : 0, pago = x ? x.pago : 0;
  const fisico = 0;
  let fase = 'Deferida';
  if(empenhado > 0.004) fase = 'Empenhada';
  if(pago > 0.004) fase = 'Em pagamento';
  if(empenhado > 0.004 && pago >= empenhado - 0.004) fase = 'Quitada';
  return {
    empenhado: Math.round(empenhado * 100) / 100,
    pago: Math.round(pago * 100) / 100,
    aPagar: Math.round((empenhado - pago) * 100) / 100,
    fisico,
    pctPago: d.valor > 0 ? pago / d.valor * 100 : 0,
    fase, nes: x ? x.nes : [],
  };
}

function acoesOrdenadas(somenteAtivas){
  return TABELAS.acoes.filter(a => !somenteAtivas || a.ativo).sort((a, b) => a.codigo.localeCompare(b.codigo));
}
function posicoesDoAno(ano){
  const p = TABELAS.posicoes.find(x => x.ano === Number(ano));
  return p ? p.unidades : null;
}
function nomeAcao(codigo){
  const a = TABELAS.acoes.find(x => x.codigo === codigo);
  return a ? `${a.codigo} · ${a.descricao}` : (codigo || '—');
}

// opções de ação para selects: "20RL · descrição" (só ativas, mais a atual)
function opcoesAcao(atual){
  return acoesOrdenadas(false).filter(a => a.ativo || a.codigo === atual)
    .map(a => ({ valor: a.codigo, texto: `${a.codigo} · ${a.descricao.length > 70 ? a.descricao.slice(0, 67) + '…' : a.descricao}` }));
}
