/* ================= Controle · Tesouro Gerencial: importação e telas de dados =================
 * Integrações → Tesouro Gerencial: importações, envio de arquivo, importação automática e como funciona.
 * Orçamento → Dotações, Créditos, Execuções e Empenhos: os dados das importações vigentes (o detalhe de um
 * empenho abre como tela própria, com trilha). Estado (aba, exercício, filtros, arquivo em conferência), carga das importações pelo
 * repositório, leitura dos arquivos e respostas aos cliques. Cálculos em modelo/integracoes.js e
 * modelo/tg-leitor.js; HTML em visao/integracoes.js. Gravação só por Repo.integracoes.
 */
const IG = {
  aba: 'importacoes',
  auto: null, autoEdicao: null, autoSalvando: false,
  ano: null,
  lotes: null, carregando: false, erro: '',
  linhas: {},            // cache: loteId → registros
  previa: null,          // arquivo lido e conferido, aguardando confirmação
  lendo: false,
  dot: { todas: false, acao: '', tipoTempo: '' },
  nc: { acao: '', rp: '', mes: '', ug: '', externos: true },
  // situacao 'exercicio' por padrão (v6.30): só os empenhos do ano; 'ultimo' e '7dias' mostram os movimentos por dia
  ex: null,   // v6.43: EX_PADRAO(), quando o exercício é conhecido
  ru: { tipo: '', acoes: [] },   // Balanço (ações: várias)
  fila: [],              // arquivos escolhidos juntos, aguardando a vez
  confEx: null,          // conferência execuções × eventos já calculada
};

/* ---------------- carga ---------------- */
async function carregarLotesTG(forcar){
  if(IG.carregando || (IG.lotes && !forcar)) return;
  IG.carregando = true; IG.erro = '';
  try { IG.lotes = await Repo.integracoes.listarLotes(podeVerDotacao()); }
  catch(e){ console.error(e); IG.erro = traduzirErro(e); IG.lotes = IG.lotes || []; }
  IG.carregando = false;
  renderTelaTG();
}
const anosTG = () => anosDosLotes(IG.lotes);
const loteVigente = (tipo, ano) => loteVigenteEm(IG.lotes, tipo, ano);
async function linhasDoLote(lote){
  if(!lote) return [];
  if(!IG.linhas[lote.id]){
    // as linhas de uma importação nunca mudam: ficam guardadas no navegador durante a sessão (menos o relatório de
    // ordens bancárias, que tem nomes de pessoas); reabrir a tela ou recarregar não volta a ler do banco
    const textos = await Repo.integracoes.lerPartes(lote.id, lote.tipo !== 'pagamentos');
    // nomes e textos com inicial maiúscula na tela (a conferência da importação compara códigos e valores, não nomes)
    IG.linhas[lote.id] = capitalizarLinhasTG(TG.expandir(lote.tipo, textos, lote.nomes));
  }
  return IG.linhas[lote.id];
}

/* ---------------- tela ---------------- */
function renderIntegracoes(){
  const el = document.getElementById('contentIntegracoes');
  if(!el || !podeVerPagina('integracoes')) return;
  if(!IG.lotes){ el.innerHTML = estadoCarregando('Carregando as importações…'); carregarLotesTG(); return; }
  IG.ano = EXERCICIO.ano;   // o exercício vem da faixa do topo
  if(IG.aba === 'enviar' && !podeImportarTG()) IG.aba = 'importacoes';
  if(IG.aba === 'automatica' && !podeImportarTG()) IG.aba = 'importacoes';
  if(IG.aba === 'associacoes' && !planejaDemandas()) IG.aba = 'importacoes';
  if(!['importacoes', 'enviar', 'automatica', 'associacoes', 'como'].includes(IG.aba)) IG.aba = 'importacoes';
  const abas = [
    ['importacoes', 'Importações'],
    ...(podeImportarTG() ? [['enviar', 'Enviar arquivo'], ['automatica', 'Importação automática']] : []),
    ...(planejaDemandas() ? [['associacoes', 'Demandas × empenhos']] : []),
    ['como', 'Como funciona'],
  ];
  el.innerHTML = htmlCabIntegracoes({ abas, aba: IG.aba, erro: IG.erro });
  const corpo = document.getElementById('igCorpo');
  ({ importacoes: abaImportacoes, enviar: abaEnviar, automatica: abaAutomatica, associacoes: abaAssociacoes, como: abaComo })[IG.aba](corpo);
}
// telas do Orçamento com os dados do Tesouro Gerencial: página → [elemento, função que desenha]
const TELAS_TG = { dotacoes: ['contentDotacoes', el => abaDotacao(el)], creditos: ['contentCreditos', el => abaNC(el)],
  execucoes: ['contentExecucoes', el => abaExecucao(el)], empenhos: ['contentEmpenhos', el => abaEmpenhos(el)],
  balanco: ['contentBalanco', el => abaBalanco(el)] };
// redesenha a tela aberta: uma das telas de dados ou a de Integrações
function renderTelaTG(){
  const t = TELAS_TG[paginaAtual];
  if(!t){ if(paginaAtual === 'integracoes') renderIntegracoes(); return; }   // carga pedida por outra tela (Início, Panorama): nada a desenhar aqui
  const el = document.getElementById(t[0]);
  if(!el || !podeVerPagina(paginaAtual)) return;
  if(!IG.lotes){ el.innerHTML = estadoCarregando('Carregando as importações do Tesouro Gerencial…'); carregarLotesTG(); return; }
  IG.ano = EXERCICIO.ano;
  if(!IG.ex || IG.exAno !== IG.ano){ const ne = IG.ex ? IG.ex.ne : ''; IG.ex = EX_PADRAO(); IG.ex.ne = ne; IG.exAno = IG.ano; }   // v6.43: filtros no padrão do exercício
  if(IG.erro){ el.innerHTML = estadoErro(IG.erro); return; }
  t[1](el);
  // nomes das ações (da dotação e dos próprios relatórios), sem depender de ter aberto o Panorama antes
  carregarNomesAcoesTG().then(novos => { if(novos && TELAS_TG[paginaAtual] === t) t[1](el); });
}
// lê a dotação (e os créditos e a execução) do exercício uma vez e junta os nomes das ações; true se apareceu nome novo
async function carregarNomesAcoesTG(){
  const chave = ['dotacao', 'nc', 'execucao'].map(t => { const v = loteVigente(t, IG.ano); return v ? v.id : '-'; }).join('|');
  if(IG.nomesAcoes === chave) return false;
  IG.nomesAcoes = chave;
  const antes = NOMES_ACOES_TG.size;
  try {
    const l = {};
    for(const [k, t] of [['dot', 'dotacao'], ['nc', 'nc'], ['ex', 'execucao']]){
      const v = loteVigente(t, IG.ano);
      if(v && (t !== 'dotacao' || podeVerDotacao())) l[k] = await linhasDoLote(v);
    }
    juntarNomesAcoesTG(nomesAcoesTG(l));
  } catch(e){ console.warn('nomes das ações:', e); }
  return NOMES_ACOES_TG.size > antes;
}
function irAbaTG(aba){ IG.aba = aba; renderIntegracoes(); }
// filtros das abas: grupo = dot | nc | ex
/* ---------------- Demandas × empenhos: revisão das associações e ajustes ---------------- */
// empenhos do exercício (da execução vigente), para associar e conferir
async function empenhosDoExercicioTG(){
  const v = loteVigente('execucao', IG.ano);
  if(!v) return null;
  if(IG.assocCache && IG.assocCache.id === v.id) return IG.assocCache;
  const emp = TG.resumoEmpenhos(await linhasDoLote(v), IG.ano);
  const lista = [...emp.values()].filter(e => e.exercicio);
  IG.assocCache = { id: v.id, v, lista, porNE: new Map(lista.map(e => [e.ne, e])) };
  return IG.assocCache;
}
async function abaAssociacoes(el){
  el.innerHTML = estadoCarregando('Procurando associações entre demandas e empenhos…');
  let x;
  try { x = await empenhosDoExercicioTG(); } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(IG.aba !== 'associacoes' || paginaAtual !== 'integracoes') return;
  el = document.getElementById('igCorpo') || el;
  if(!x){ el.innerHTML = htmlSemLoteTG(`Sem execução importada para ${IG.ano}`, 'As associações aparecem depois da importação do relatório de execuções.', '', podeImportarTG()); return; }
  const pend = associacoesParaRevisar(x.lista);
  const demandas = TABELAS.despesas.filter(d => d.ativo !== false && d.status === 'deferida' && Number(d.ano) === IG.ano);
  const ajustes = demandas.map(d => ({ d, a: ajustesDaDemanda(d, x.porNE) })).filter(r => r.a.length)
    .sort((a, b) => String(a.d.id).localeCompare(String(b.d.id)));
  IG.assocPend = pend;
  el.innerHTML = htmlAssociacoes({ pend, ajustes, ano: IG.ano, v: x.v, porNE: x.porNE });
}
async function igAssociar(indices){
  const itens = indices.map(i => IG.assocPend[i]).filter(Boolean).map(p => ({ docId: p.d.docId, ne: p.e.ne, ug: p.e.ug, valor: p.e.empenhado, via: p.via }));
  if(!itens.length) return;
  try { await Repo.despesas.associarEmpenhos(itens); mostrarToast(itens.length === 1 ? 'Associação confirmada.' : `${itens.length} associações confirmadas.`); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}
const igConfirmarAssoc = i => igAssociar([i]);
const igConfirmarTodasAssoc = () => igAssociar(IG.assocPend.map((_, i) => i));
async function igRejeitarAssoc(i){
  const p = IG.assocPend[i]; if(!p) return;
  try { await Repo.despesas.rejeitarAssociacao(p.d.docId, p.e.ne); mostrarToast('Associação rejeitada: não será sugerida de novo.'); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}
async function igConferirAssoc(docId, ne){
  const e = IG.assocCache && IG.assocCache.porNE.get(ne); if(!e) return;
  try { await Repo.despesas.conferirAssociacao(docId, ne, e.empenhado); mostrarToast('Valor do empenho conferido.'); }
  catch(err){ mostrarToast(traduzirErro(err), true); }
}
function igLimparBalanco(){ IG.ru = { tipo: '', acoes: [] }; renderTelaTG(); }
// Balanço: ações incluídas/removidas na caixa de busca (como as unidades beneficiadas); depois do desenho,
// o cursor volta à caixa para incluir outras
function igRuAcoes(id){
  IG.ru.acoes = (valorCombo(id) || []).slice().sort();
  IG.ruAcoesAberta = true;
  renderTelaTG();
}
// Balanço: dotação (quem tem a visão sistêmica), créditos e execução do exercício
async function abaBalanco(el){
  const vNc = loteVigente('nc', IG.ano), vEx = loteVigente('execucao', IG.ano), vDot = podeVerDotacao() ? loteVigente('dotacao', IG.ano) : null;
  if(!vNc){ el.innerHTML = htmlSemLoteTG(`Sem créditos importados para ${IG.ano}`, 'Envie o relatório de créditos em Integrações → Tesouro Gerencial → Enviar arquivo.', 'Aguardando o envio do relatório de créditos.', podeImportarTG()); return; }
  const tok = IG.desenho = (IG.desenho || 0) + 1;
  el.innerHTML = estadoCarregando('Calculando o balanço das unidades…');
  let l;
  try { l = { dot: vDot ? await linhasDoLote(vDot) : [], nc: await linhasDoLote(vNc), ex: vEx ? await linhasDoLote(vEx) : [] }; }
  catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(paginaAtual !== 'balanco' || tok !== IG.desenho) return;
  el.innerHTML = htmlBalanco({ m: modeloBalanco(l, IG.ru, IG.ano, unidadesVisiveisOrc()), f: IG.ru, ano: IG.ano, vNc, vEx, vDot, sistemico: podeVerDotacao() });
  iniciarCombos(el);
  if(IG.ruAcoesAberta){ IG.ruAcoesAberta = false; const i = el.querySelector('#igRuAcoes .combo-input'); if(i) i.focus(); }
}
function igLimparNC(){ IG.nc = { acao: '', rp: '', mes: '', ug: '', externos: true }; renderTelaTG(); }
function igFiltro(grupo, campo, valor){
  IG[grupo][campo] = valor;
  if(grupo === 'dot' && campo === 'todas') IG.dot.acao = '';
  if(grupo === 'ex' && campo === 'unidade') IG.ex.ne = '';
  if(grupo === 'ex') IG.ex.dia = '';
  renderTelaTG();
}
// clicar de novo na mesma linha desmarca
function igAlternar(grupo, campo, valor){ igFiltro(grupo, campo, IG[grupo][campo] === valor ? '' : valor); }
// v6.48 · nas Execuções, clicar numa unidade a acrescenta ao filtro (ou tira, se já estava): mais de uma unidade
function igAlternarUnidade(chave){ const u = igUnidadesDe(IG.ex); igFiltro('ex', 'unidade', u.includes(chave) ? u.filter(x => x !== chave) : [...u, chave]); }
// o detalhe de um empenho abre como tela própria (Orçamento › Empenhos › Empenho …), como os detalhes do Panorama
/* v6.50 · trilha pelo caminho usado: aberto de um contrato, "Financeiro › Contratos › Contrato … › Empenho …"; de um
 * panorama, "Panoramas › Panorama Financeiro › RAP Parados › Empenho …". A origem guarda a tela e o estado para voltar. */
function origemDoEmpenho(){
  const p = paginaAtual, m = MODULO_DA_PAGINA[p], t = TELA_DA_PAGINA[p];
  if(!t) return null;
  // níveis: o estado a restaurar em cada item da trilha (0 = a tela de entrada)
  const niveis = [{}], trilha = [...(m && m.titulo ? [{ rotulo: m.titulo }] : []), { rotulo: t.nome, onclick: 'igVoltarOrigem(0)' }];
  const nivel = (rotulo, estado) => { niveis.push(estado); trilha.push({ rotulo, onclick: `igVoltarOrigem(${niveis.length - 1})` }); };
  if(p === 'contratos' && typeof CTS !== 'undefined'){
    if(CTS.fila) nivel('Empenhos a associar', { fila: { ...CTS.fila } });
    if(CTS.detalhe){
      const ct = CTS.base && (CTS.base.contratos || []).find(c => c.ug + '|' + c.cc === CTS.detalhe);
      nivel(ct ? (ct.num || ct.cc) : 'Contrato', { fila: CTS.fila ? { ...CTS.fila } : null, detalhe: CTS.detalhe });
    }
  }
  if(p === 'panoramaFin' && typeof PF !== 'undefined' && PF_TELAS[PF.tela]) nivel(PF_TELAS[PF.tela], { tela: PF.tela });
  return { pagina: p, niveis, trilha };
}
// volta à tela de origem, no nível escolhido da trilha
function igVoltarOrigem(i){
  const o = IG.origemNE; IG.origemNE = null;
  if(!o) return igFecharNE();
  const e = o.niveis[i] || {};
  if(o.pagina === 'contratos'){ CTS.fila = e.fila || null; CTS.detalhe = e.detalhe || null; }
  if(o.pagina === 'panoramaFin') PF.tela = e.tela || 'resumo';
  if(IG.ex) IG.ex.ne = '';
  switchPage(o.pagina);
}
const menuDeOrigem = () => typeof paginaAtual !== 'undefined' && paginaAtual === 'empenhos' && typeof IG !== 'undefined' && IG.origemNE && IG.ex && IG.ex.ne ? IG.origemNE.pagina : null;
function igVerNE(ne){
  if(paginaAtual !== 'empenhos'){ IG.origemNE = origemDoEmpenho(); IG.abrirNE = ne; switchPage('empenhos'); return; }   // vindo de outra tela (contrato, Panorama)
  IG.ex.ne = ne;
  renderTelaTG();
  const main = document.querySelector('.main'); if(main) main.scrollTop = 0;
  window.scrollTo(0, 0);
}
function igFecharNE(){ IG.ex.ne = ''; IG.origemNE = null; renderTelaTG(); marcarMenuAtivo(); atualizarFaixa(); }
// Execuções e Empenhos: limpar filtros (volta aos empenhos do exercício)
// v6.43: filtros por pergunta (ver modelo/integracoes.js); padrão: empenhos do exercício, resultados primários acompanhados
const EX_PADRAO = () => ({ anos: [String(IG.ano || new Date().getFullYear())], saldo: '', mov: '', demanda: '', origem: [], rps: [...TG.RP_ACOMPANHADOS], unidade: [], acao: [], busca: '', ne: '', dia: '' });
function igLimparEx(){ IG.ex = EX_PADRAO(); renderTelaTG(); }
// unidade e ação: caixas digitáveis
function igExCombo(id){
  igFiltro('ex', /UniC$/.test(id) ? 'unidade' : 'acao', valorCombo(id) || []);   // unidade (v6.48) e ação: listas cumulativas
}
// v6.43: Ano do empenho, Origem do crédito e Resultado primário (seleção múltipla com caixas de marcar)
function igExSelecao(id){
  const campo = { AnosS: 'anos', OrigemS: 'origem', RpsS: 'rps' }[id.replace(/^ig(Ex|Emp)/, '')];
  if(campo) igFiltro('ex', campo, valorSelecaoMultipla(id));
}
// Empenhos › movimentados: um dia da janela de 7 dias (clicar de novo volta à janela toda)
function igMovDia(dia){ IG.ex.dia = IG.ex.dia === dia ? '' : dia; renderTelaTG(); }
/* v6.44 · PDF da lista de Empenhos: cabeçalho, os filtros (todos, inclusive os do padrão) e todos os empenhos dos
 * filtros (não só os 200 da tela), com o total. Sem CPF: a lista não tem o documento do favorecido. */
function igFiltrosTexto(f, m, ano){
  const lista = (v, nada) => v && v.length ? v.join(', ') : nada;
  const anos = (f.anos || []).map(a => a === 'rp' ? 'Restos a pagar (todos os anos)' : Number(a) === ano ? `${a} (exercício)` : `${a} (restos a pagar)`);
  const uni = igUnidadesDe(f).map(k => (m.grupos.find(g => g.chave === k) || {}).nome || k).join(', ');
  const acoes = (Array.isArray(f.acao) ? f.acao : f.acao ? [f.acao] : []).map(a => `${a}${descricaoAcao(a) ? ' - ' + descricaoAcao(a) : ''}`);
  const SALDO = { liquidar: 'Com saldo a liquidar', pagar: 'Com saldo a pagar', algum: 'Com saldo a liquidar ou a pagar', sem: 'Sem saldo' };
  const r = [
    { rotulo: 'Ano do empenho', valor: lista(anos, 'Todos') },
    f.busca && { rotulo: 'Buscar', valor: f.busca },
    { rotulo: 'Ação', valor: lista(acoes, 'Todas') },
    { rotulo: 'Unidade ou setor', valor: uni || 'Todas' },
    { rotulo: 'Origem do crédito', valor: lista((f.origem || []).map(o => IG_ORIGENS[o] || o), 'Todas') },
    { rotulo: 'Resultado primário', valor: lista((f.rps || []).filter(x => m.rpsDados.includes(x)).map(x => `${x}${IG_RP_NOMES[x] ? ' (' + IG_RP_NOMES[x] + ')' : ''}`), 'Todos') },
    { rotulo: 'Saldo', valor: SALDO[f.saldo] || 'Todos' },
    { rotulo: 'Demanda no GEDI', valor: f.demanda === 'sim' ? 'Ligados a demandas' : f.demanda === 'nao' ? 'Sem demanda' : 'Todos' },
  ];
  return r.filter(Boolean);
}
// v6.45: campos que podem ordenar o PDF (os da tabela)
const IG_ORDEM_PDF = [{ id: 'ne', rotulo: 'Empenho' }, { id: 'favorecido', rotulo: 'Favorecido' }, { id: 'acao', rotulo: 'Ação' }, { id: 'unidade', rotulo: 'Unidade' },
  { id: 'empenhado', rotulo: 'Empenhado', num: true }, { id: 'liquidado', rotulo: 'Liquidado', num: true }, { id: 'pago', rotulo: 'Pago', num: true },
  { id: 'saldo', rotulo: 'Saldo', num: true }, { id: 'aPagar', rotulo: 'A pagar', num: true }, { id: 'demanda', rotulo: 'Demanda' }];
async function igImprimirEmpenhos(){
  const u = IG.ultimoEmp; if(!u) return;
  const SALDO_ORDEM = { liquidar: 'maior saldo primeiro', pagar: 'maior a pagar primeiro', algum: 'maior saldo + a pagar primeiro' };
  const crit = await escolherOrdemPdf({ chave: 'empenhos', campos: IG_ORDEM_PDF, ordemTela: SALDO_ORDEM[IG.ex.saldo] || 'exercício primeiro, maiores valores primeiro' });
  if(!crit) return;   // cancelou
  const { m } = u, agora = new Date(), dois = n => String(n).padStart(2, '0');
  const hoje = `${dois(agora.getDate())}/${dois(agora.getMonth() + 1)}/${agora.getFullYear()}`, hora = `${dois(agora.getHours())}:${dois(agora.getMinutes())}`;
  const dem = e => e.vinculo && e.vinculo.demanda ? (e.vinculo.demanda.id || e.vinculo.demanda.idBase || 'Sim') : e.vinculo && e.vinculo.ambiguas ? 'Processo de várias' : '-';
  const valorOrdem = (e, c) => c === 'ne' ? e.ne.slice(-12) : c === 'favorecido' ? (e.favorecidoNome || '') : c === 'acao' ? e.acao : c === 'unidade' ? `${e.uniCod} - ${e.uniNome}` : c === 'demanda' ? (dem(e) === '-' ? '' : dem(e)) : (e.v[c] || 0);
  const lista = ordenarPorCriterios(m.lista, crit, valorOrdem);
  const t = m.totalEmp;
  await gerarPdfTabela({
    titulo: `Empenhos · exercício ${u.ano}`,
    linhasCab: [
      `${igNum(m.nEmp)} empenho(s) nos filtros${u.ate ? ` · dados do Tesouro Gerencial: lançamentos até ${igData(u.ate)}${u.em ? ` (importação de ${igData(u.em)})` : ''}` : ''}`,
      `Ordem: ${crit.length ? textoOrdemPdf(crit, IG_ORDEM_PDF) : 'a da tela'} · gerado em ${hoje} às ${hora} · valores em R$`],
    filtros: igFiltrosTexto(IG.ex, m, u.ano),
    colunas: [{ titulo: 'Empenho' }, { titulo: 'Favorecido', largura: 190 }, { titulo: 'Ação' }, { titulo: 'Unidade', largura: 150 }, { titulo: 'Empenhado', num: true }, { titulo: 'Liquidado', num: true },
      { titulo: 'Pago', num: true }, { titulo: 'Saldo', num: true }, { titulo: 'A pagar', num: true }, { titulo: 'Demanda', centro: true }],
    linhas: lista.map(e => [TG.numeroCurtoNE(e.ne), e.favorecidoNome || '-', e.acao, `${e.uniCod} - ${e.uniNome}`, ...['empenhado', 'liquidado', 'pago', 'saldo', 'aPagar'].map(k => Math.abs(e.v[k] || 0) < 0.005 ? '-' : igNumFmt(e.v[k])), dem(e)]),   // zero = "-", como o "—" da tela
    total: [`Total (${igNum(m.nEmp)})`, '', '', '', igNumFmt(t.empenhado), igNumFmt(t.liquidado), igNumFmt(t.pago), igNumFmt(t.saldo), igNumFmt(t.aPagar), ''],
    rodape: `GEDI · IFPB · Empenhos ${u.ano}`,
    arquivo: `gedi-empenhos-${u.ano}-${agora.getFullYear()}${dois(agora.getMonth() + 1)}${dois(agora.getDate())}-${dois(agora.getHours())}${dois(agora.getMinutes())}.pdf`,
  });
}
// das Execuções para os Empenhos, com os mesmos filtros (e a unidade escolhida)
function igVerEmpenhos(){ switchPage('empenhos'); }

/* ---------------- relatório que falta para a tela (v6.52) ----------------
 * Nas telas que dependem do Tesouro Gerencial, uma faixa no alto quando o exercício escolhido não tem a importação de
 * algum relatório de que a tela precisa. Usa a lista de importações já guardada no navegador (sem leitura nova). */
const TG_DA_TELA = {
  panorama: ['dotacao', 'nc', 'execucao'], panoramaFin: ['execucao'], assistPanorama: ['dotacao', 'nc', 'execucao'],
  balanco: ['dotacao', 'nc', 'execucao'], creditos: ['nc'], dotacoes: ['dotacao'], empenhos: ['execucao'], execucoes: ['execucao'],
  peca: ['dotacao', 'nc'], contratos: ['execucao'], pagamentos: ['pagamentos'], beneficios: ['pagamentos'], compromissos: ['compromissos'],
};
async function avisoFaltaTG(pagina){
  const pag = document.getElementById('page-' + pagina);
  document.querySelectorAll('.aviso-falta-tg').forEach(x => x.remove());
  const tipos = TG_DA_TELA[pagina];
  if(!pag || !tipos) return;
  const ano = EXERCICIO.ano;
  let lotes; try { lotes = await Repo.integracoes.listarLotes(true); } catch(e){ return; }
  if(paginaAtual !== pagina || EXERCICIO.ano !== ano) return;
  // compromissos a pagar: a fotografia mais recente, de qualquer ano
  const falta = tipos.filter(t => t === 'compromissos' ? !lotes.some(l => l.tipo === t && l.status === 'ativo' && !l.partesDescartadas) : !loteVigenteEm(lotes, t, ano));
  document.querySelectorAll('.aviso-falta-tg').forEach(x => x.remove());
  if(!falta.length) return;
  const anoNovo = ano === new Date().getFullYear() && new Date().getMonth() < 3 && tgRelatoriosDoAnoNovo(lotes, ano).some(p => falta.includes(p.tipo));
  const topo = pag.querySelector('.topbar');
  if(topo) topo.insertAdjacentHTML('afterend', htmlAvisoFaltaTG(falta, ano, anoNovo, podeImportarTG()));
}

/* ---------------- lembrete da virada do ano (v6.51.1) ----------------
 * No login de quem importa: se algum relatório filtrado pelo ano ainda não trouxe o ano novo, uma janela fechável
 * (volta a cada acesso até a primeira importação do ano de cada um). Depois do aviso do ContratosGov, se houver. */
const TG_AVISO_ANO_VISTO = 'gedi.tgAvisoAnoVisto';
async function tgAvisoAnoNovo(){
  if(typeof podeImportarTG !== 'function' || !podeImportarTG()) return;
  const ano = new Date().getFullYear();
  try { if(sessionStorage.getItem(TG_AVISO_ANO_VISTO) === String(ano)) return; } catch(e){}
  if(document.getElementById('cgAviso')){ tgAvisoAnoNovo.depois = true; return; }   // mostra quando o outro fechar
  let lotes; try { lotes = await Repo.integracoes.listarLotes(true); } catch(e){ return; }
  const pend = tgRelatoriosDoAnoNovo(lotes, ano);
  if(!pend.length || document.getElementById('tgAvisoAno') || document.getElementById('cgAviso')) return;
  document.body.insertAdjacentHTML('beforeend', htmlTgAvisoAnoNovo(pend, ano));
  const b = document.querySelector('#tgAvisoAno .acao-btn'); if(b) b.focus();
  document.addEventListener('keydown', tgAvisoAnoEsc);
}
function tgAvisoAnoEsc(e){ if(e.key === 'Escape') tgFecharAvisoAno(false); }
function tgFecharAvisoAno(ir){
  const el = document.getElementById('tgAvisoAno'); if(el) el.remove();
  document.removeEventListener('keydown', tgAvisoAnoEsc);
  try { sessionStorage.setItem(TG_AVISO_ANO_VISTO, String(new Date().getFullYear())); } catch(e){}
  if(ir){ IG.aba = 'importacoes'; switchPage('integracoes'); }
}

/* ---------------- aba: importações ---------------- */
// importação automática (ou outra pessoa) trouxe execução com associações a revisar: aviso no alto das Importações
async function avisoAssociacoesTG(){
  if(!planejaDemandas() || !IG.ano || !loteVigente('execucao', IG.ano)) return;
  try {
    const x = await empenhosDoExercicioTG(), n = x ? associacoesParaRevisar(x.lista).length : 0;
    const el = document.getElementById('igAvisoAssoc');
    if(el && n) el.innerHTML = `<div class="aviso-caixa ru-pendentes"><b>${n} associação(ões) entre demandas e empenhos encontrada(s) na execução importada.</b>
      <button type="button" class="link-tabela" onclick="irAbaTG('associacoes')">Revisar →</button></div>`;
  } catch(e){ console.warn('associações:', e); }
}
function abaImportacoes(el){
  const lotes = IG.lotes || [], ano = IG.ano;
  const anoNovo = new Date().getFullYear(), pendAno = podeImportarTG() ? tgRelatoriosDoAnoNovo(lotes, anoNovo) : [];
  const tipos = [...(podeVerDotacao() ? ['dotacao'] : []), 'nc', 'execucao', 'eventos', 'contratos', 'documentos'];
  setTimeout(avisoAssociacoesTG, 0);
  el.innerHTML = (pendAno.length ? htmlTgFaixaAnoNovo(pendAno, anoNovo) : '') + '<div id="igAvisoAssoc"></div>' + htmlImportacoes({
    lotes, ano, podeEnviar: podeImportarTG(),
    situacoes: new Map(lotes.map(l => [l.id, situacaoDoLote(lotes, l)])),
    cartoes: [...tipos.map(t => [t, ano ? loteVigente(t, ano) : null]),
      // identificações de contratos: arquivos de vários anos; vale a mais recente
      ['contratosId', lotes.filter(l => l.tipo === 'contratosId' && l.status === 'ativo' && !l.partesDescartadas).sort((a, b) => (b.em || 0) - (a.em || 0))[0] || null],
      // v6.51 · compromissos a pagar: a fotografia mais recente (de qualquer ano)
      ['compromissos', lotes.filter(l => l.tipo === 'compromissos' && l.status === 'ativo' && !l.partesDescartadas).sort((a, b) => (b.em || 0) - (a.em || 0))[0] || null]],
    ex: ano ? loteVigente('execucao', ano) : null, ev: ano ? loteVigente('eventos', ano) : null,
    emRevisao: lotes.filter(l => l.status === 'revisao'),
    auto: IG.auto ? IG.auto.agenda : null, proxima: IG.auto ? proximaVerificacao(IG.auto.agenda) : null,
  });
  if(!IG.auto && podeImportarTG()) carregarAutomaticaTG().then(() => { if(IG.aba === 'importacoes' && paginaAtual === 'integracoes') abaImportacoes(el); });
}
// revisão de uma importação automática com diferenças fortes: aprovar ou descartar
function revisarLoteTG(id){
  const l = (IG.lotes || []).find(x => x.id === id);
  if(!l || l.status !== 'revisao') return;
  abrirFormModal({
    titulo: 'Revisar importação automática',
    corpo: htmlFormRevisaoTG(l, loteVigente(l.tipo, l.ano)),
    textoSalvar: 'Confirmar decisão',
    aoSalvar: async () => {
      const aprovar = (document.querySelector('input[name="igRevDecisao"]:checked') || {}).value !== 'descartar';
      const motivo = aprovar ? '' : document.getElementById('igRevMotivo').value.trim();
      if(!aprovar && motivo.length < 5) throw new Error('Escreva o motivo do descarte (pelo menos 5 caracteres).');
      await Repo.integracoes.revisar(id, aprovar, motivo);
      fecharFormModal();
      mostrarToast(aprovar ? 'Importação aprovada: passa a valer.' : 'Importação descartada.');
      await carregarLotesTG(true);
      if(aprovar) descartarLinhasAntigasTG(l.tipo, l.ano);
    },
  });
}

/* ---------------- aba: importação automática ---------------- */
const podeConfigurarAutomatica = () => temPerfil(P_ADMIN);
async function carregarAutomaticaTG(){
  try { IG.auto = await Repo.automatica.ler(); }
  catch(e){ console.warn('Importação automática:', e); IG.auto = { agenda: { ...AUTOMATICA_PADRAO }, estado: null, verificacoes: [] }; }
  IG.autoEdicao = { ativa: IG.auto.agenda.ativa, dias: [...IG.auto.agenda.dias], horarios: [...IG.auto.agenda.horarios] };
}
async function abaAutomatica(el){
  if(!IG.auto){
    el.innerHTML = estadoCarregando('Carregando a importação automática…');
    await carregarAutomaticaTG();
    if(IG.aba !== 'automatica' || paginaAtual !== 'integracoes') return;
    // a tela pode ter sido redesenhada durante a leitura: desenha no corpo atual
    el = document.getElementById('igCorpo') || el;
  }
  // agenda carregada por outra tela (ex.: Início) sem a cópia de edição: monta a cópia aqui
  if(!IG.autoEdicao) IG.autoEdicao = { ativa: IG.auto.agenda.ativa, dias: [...IG.auto.agenda.dias], horarios: [...IG.auto.agenda.horarios] };
  const ag = IG.auto.agenda, ed = IG.autoEdicao;
  el.innerHTML = htmlAbaAutomatica({ agenda: ag, estado: IG.auto.estado, verificacoes: IG.auto.verificacoes, edicao: ed,
    podeEditar: podeConfigurarAutomatica(), proxima: proximaVerificacao(ag), salvando: IG.autoSalvando,
    mudou: JSON.stringify([ag.ativa, ag.dias, ag.horarios]) !== JSON.stringify([ed.ativa, ed.dias, ed.horarios]) });
}
function igAutoRedesenhar(){ const c = document.getElementById('igCorpo'); if(c && IG.aba === 'automatica') abaAutomatica(c); }
function igAutoAtivar(v){ IG.autoEdicao.ativa = !!v; igAutoRedesenhar(); }
function igAutoDia(d){
  const s = new Set(IG.autoEdicao.dias); s.has(d) ? s.delete(d) : s.add(d);
  IG.autoEdicao.dias = [...s].sort(); igAutoRedesenhar();
}
function igAutoAdicionarHora(){
  const v = (document.getElementById('igNovaHora') || {}).value || '';
  if(!/^\d{2}:\d{2}$/.test(v)){ mostrarToast('Escolha um horário.', true); return; }
  if(!IG.autoEdicao.horarios.includes(v)) IG.autoEdicao.horarios = [...IG.autoEdicao.horarios, v].sort();
  igAutoRedesenhar();
}
function igAutoRemoverHora(h){ IG.autoEdicao.horarios = IG.autoEdicao.horarios.filter(x => x !== h); igAutoRedesenhar(); }
async function igAutoSalvar(){
  if(!podeConfigurarAutomatica()) return;
  const ed = IG.autoEdicao;
  if(ed.ativa && (!ed.dias.length || !ed.horarios.length)){ mostrarToast('Para ativar, escolha pelo menos um dia e um horário.', true); return; }
  IG.autoSalvando = true; igAutoRedesenhar();
  try {
    await Repo.automatica.salvarAgenda(ed, IG.auto.agenda);
    mostrarToast('Agenda da importação automática salva.');
    await carregarAutomaticaTG();
  } catch(e){ mostrarToast(`Não foi possível salvar: ${traduzirErro(e)}`, true); }
  IG.autoSalvando = false; igAutoRedesenhar();
}
async function igAutoVerificarAgora(){
  if(!podeConfigurarAutomatica()) return;
  try {
    await Repo.automatica.pedirVerificacao();
    mostrarToast('Verificação pedida: a caixa do GEDI será lida em até 15 minutos.');
    await carregarAutomaticaTG(); igAutoRedesenhar();
  } catch(e){ mostrarToast(`Não foi possível pedir a verificação: ${traduzirErro(e)}`, true); }
}
function pedirRemocaoTG(id){
  const l = (IG.lotes || []).find(x => x.id === id);
  if(!l) return;
  const v = loteVigente(l.tipo, l.ano);
  abrirFormModal({
    titulo: `Remover a importação de ${igDataHora(l.em)}`,
    corpo: htmlFormRemocaoTG(l, !!(v && v.id === l.id), loteAnteriorEm(IG.lotes, l)),
    textoSalvar: 'Remover importação',
    aoSalvar: async () => {
      const motivo = document.getElementById('igMotivo').value.trim();
      if(motivo.length < 5) throw new Error('Escreva o motivo da remoção (pelo menos 5 caracteres).');
      await Repo.integracoes.remover(id, motivo);
      fecharFormModal();
      mostrarToast('Importação removida.');
      await carregarLotesTG(true);
    },
  });
}

/* ---------------- aba: enviar arquivo ---------------- */
function abaEnviar(el){
  el.innerHTML = htmlEnvio({ previa: IG.previa, fila: IG.fila, lendo: IG.lendo });
  const z = document.getElementById('igSoltar');
  ['dragover', 'dragenter'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.add('sobre'); }));
  ['dragleave', 'drop'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.remove('sobre'); }));
  z.addEventListener('drop', e => { if(e.dataTransfer.files.length) lerArquivosTG(e.dataTransfer.files); });
}
// vários arquivos: lê o primeiro e deixa os outros na fila (o de execuções antes do de eventos, para a conferência cruzada)
// arquivos escolhidos (CSV, Excel ou o zip da submissão): o zip é aberto pelo mesmo código da importação automática
// e cada relatório vai para a fila; lê o primeiro e deixa os outros (execuções antes de eventos, para a conferência cruzada)
async function lerArquivosTG(lista){
  const escolhidos = [...(lista || [])];
  if(!escolhidos.length) return;
  IG.lendo = true; IG.previa = null; renderIntegracoes();
  const itens = [], erros = [];
  for(const f of escolhidos){
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      IMPORTACAO.abrir(f.name, bytes).forEach(a => itens.push({ nome: a.nome, bytes: a.bytes, excel: IMPORTACAO.ehPlanilhaExcel(f.name) || (IMPORTACAO.ehZip(a.bytes) && a.bytes === bytes) }));
    } catch(e){ erros.push(`${f.name}: ${traduzirErro(e)}`); }
  }
  IG.lendo = false;
  if(!itens.length){ IG.previa = { erros: erros.length ? erros : ['Nenhum arquivo para ler.'], avisos: [], linhas: [], arquivo: escolhidos.map(f => f.name).join(', ') }; renderIntegracoes(); return; }
  if(erros.length) mostrarToast(`Não foi possível abrir: ${erros.join('; ')}`, true);
  itens.sort((a, b) => /evento/i.test(a.nome) - /evento/i.test(b.nome));
  IG.fila = itens.slice(1);
  lerArquivoTG(itens[0]);
}
function proximoDaFilaTG(){
  const f = IG.fila.shift();
  if(f){ lerArquivoTG(f); return true; }
  return false;
}
function igCancelarPrevia(){ IG.fila = []; IG.previa = null; renderIntegracoes(); }
function igSairDaPrevia(){ IG.previa = null; if(!proximoDaFilaTG()) renderIntegracoes(); }
// planilha Excel: o SheetJS é carregado só quando um .xlsx é escolhido
let IG_SHEETJS = null;
function carregarSheetJS(){
  if(window.XLSX) return Promise.resolve(window.XLSX);
  if(!IG_SHEETJS) IG_SHEETJS = new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    s.onload = () => window.XLSX ? ok(window.XLSX) : falha(new Error('o leitor de Excel não carregou'));
    s.onerror = () => { IG_SHEETJS = null; falha(new Error('não foi possível carregar o leitor de Excel (verifique a conexão)')); };
    document.head.appendChild(s);
  });
  return IG_SHEETJS;
}
// um relatório da fila → prévia: a mesma leitura e a mesma conferência da importação automática (modelo/importacao.js)
async function lerArquivoTG(item){
  if(!item) return;
  IG.lendo = true; IG.previa = null; renderIntegracoes();
  try {
    let r;
    if(item.excel){
      // planilha Excel (só no envio manual): vira texto pelo SheetJS e segue a mesma leitura
      const X = await carregarSheetJS();
      const wb = X.read(item.bytes, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const aoa = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
      r = TG.lerRelatorio({ texto: TG.planilhaParaTexto(aoa, ws['!merges']), codificacao: 'Excel (.xlsx)' });
      r.arquivo = item.nome; r.tamanho = item.bytes.length; r.digital = IMPORTACAO.sha256(item.bytes);
    } else r = IMPORTACAO.ler(item.nome, item.bytes);
    if(!r.erros.length) IMPORTACAO.conferir(r, await contextoDaConferenciaTG(r));
    // idêntico ao vigente: não há o que importar, mas a fonte foi conferida agora (etiqueta verde, com a data do dia)
    if(r.identico && r.vigente && podeImportarTG()){
      try { await Repo.integracoes.marcarConferido(r.vigente.id); r.vigente.conferidoEm = new Date(); } catch(e){ console.warn(e); }
    }
    IG.previa = r;
  } catch(e){
    console.error(e);
    IG.previa = { erros: [`Não foi possível ler o arquivo: ${traduzirErro(e)}`], avisos: [], linhas: [], arquivo: item.nome };
  }
  IG.lendo = false;
  renderIntegracoes();
}
// o que a conferência precisa do que já está no GEDI: a importação vigente, o par (execuções × eventos) e as já feitas
async function contextoDaConferenciaTG(r){
  const vigente = loteVigente(r.tipo, r.ano);
  const tipoPar = IMPORTACAO.parDe(r.tipo), par = tipoPar ? loteVigente(tipoPar, r.ano) : null;
  return {
    vigente, linhasVigente: vigente ? await linhasDoLote(vigente) : [],
    par, linhasPar: par ? await linhasDoLote(par) : null,
    digitais: new Set((IG.lotes || []).filter(l => l.status !== 'removido').map(l => l.digital)),
  };
}
const carimboTG = () => new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
const sufixoTG = () => Math.random().toString(36).slice(2, 6);
async function confirmarImportacaoTG(){
  const p = IG.previa;
  if(!p || p.erros.length || p.identico) return;
  // ordens bancárias (com CPF): só o administrador importa à mão; o mais comum é a importação automática
  if(p.tipo === 'pagamentos' && !temPerfil(P_ADMIN)){ mostrarToast('O relatório de ordens bancárias só pode ser importado à mão pelo administrador.', true); return; }
  const btn = document.getElementById('igConfirmar'); if(btn){ btn.disabled = true; btn.textContent = 'Importando…'; }
  try {
    // o mesmo plano de gravação da importação automática; aqui com a autoria de quem envia
    const plano = IMPORTACAO.plano(p, { origem: 'manual', criadoPor: Repo.emailAtual(), carimbo: carimboTG(), sufixo: sufixoTG() });
    const id = await Repo.integracoes.importar(plano,
      (feitas, total) => { if(btn && total > 1) btn.textContent = `Gravando… ${Math.round(feitas / total * 100)}%`; });
    IG.linhas[id] = capitalizarLinhasTG(p.linhas);   // já gravadas como vieram; na tela, com inicial maiúscula
    IG.previa = null;
    mostrarToast(`Importação de ${TG.RELATORIOS_TG[p.tipo].nome} ${p.ano} concluída.`);
    await carregarLotesTG(true);
    descartarLinhasAntigasTG(p.tipo, p.ano);
    if(p.ano !== EXERCICIO.ano && !['contratosId', 'compromissos'].includes(p.tipo)) mudarExercicio(p.ano);   // a identificação traz vários anos: não muda o exercício
    if(proximoDaFilaTG()) return;
    // execução nova: se apareceram associações entre demandas e empenhos, vai direto para a revisão
    if(p.tipo === 'execucao' && planejaDemandas()){
      try {
        IG.assocCache = null;
        const x = await empenhosDoExercicioTG(), n = x ? associacoesParaRevisar(x.lista).length : 0;
        if(n){ mostrarToast(`${n} associação(ões) entre demandas e empenhos encontrada(s): revise antes de seguir.`); IG.aba = 'associacoes'; renderIntegracoes(); return; }
      } catch(e){ console.warn('associações:', e); }
    }
    IG.aba = 'importacoes'; renderIntegracoes();
  } catch(e){
    console.error(e);
    if(btn){ btn.disabled = false; btn.textContent = 'Importar'; }
    mostrarToast(`Não foi possível importar: ${traduzirErro(e)}`, true);
  }
}
// guarda as linhas só das importações mais recentes (o resumo de todas fica no histórico)
async function descartarLinhasAntigasTG(tipo, ano){
  for(const l of lotesParaDescartar(IG.lotes, tipo, ano)){
    try { await Repo.integracoes.descartarPartes(l.id, l.privado, l.partes); delete IG.linhas[l.id]; l.partesDescartadas = true; }
    catch(e){ console.warn('Não foi possível descartar as linhas antigas de', l.id, e); }
  }
}

/* ---------------- abas de dados: carrega, calcula, desenha ---------------- */
async function abaDotacao(el){
  const v = loteVigente('dotacao', IG.ano), vNc = loteVigente('nc', IG.ano);
  if(!v){ el.innerHTML = htmlSemLoteTG(`Sem dotações importadas para ${IG.ano}`, 'Envie o relatório de dotações em Integrações → Tesouro Gerencial → Enviar arquivo.', 'Aguardando o envio do relatório de dotações.', podeImportarTG()); return; }
  el.innerHTML = estadoCarregando('Lendo a dotação…');
  let linhas, nc;
  try { linhas = await linhasDoLote(v); nc = vNc ? await linhasDoLote(vNc) : null; }
  catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(paginaAtual !== 'dotacoes') return;
  el.innerHTML = htmlAbaDotacao({ m: modeloDotacao(linhas, nc, IG.dot), f: IG.dot, v, vNc });
}
async function abaNC(el){
  const v = loteVigente('nc', IG.ano);
  if(!v){ el.innerHTML = htmlSemLoteTG(`Sem créditos importados para ${IG.ano}`, 'Envie o relatório de créditos em Integrações → Tesouro Gerencial → Enviar arquivo.', 'Aguardando o envio do relatório de créditos.', podeImportarTG()); return; }
  el.innerHTML = estadoCarregando('Lendo as notas de crédito…');
  let linhas;
  try { linhas = await linhasDoLote(v); } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(paginaAtual !== 'creditos') return;
  // leitor por unidade: só as UGs das suas unidades
  el.innerHTML = htmlAbaNC({ m: modeloNC(linhas, IG.nc, IG.ano, unidadesVisiveisOrc()), f: IG.nc, v, linhas, ano: IG.ano });
}
// linhas da execução (e dos eventos) do exercício; null se a tela mudou durante a leitura
async function lerExecucaoTG(el, pagina){
  const tok = IG.desenho = (IG.desenho || 0) + 1;
  const v = loteVigente('execucao', IG.ano), vEv = loteVigente('eventos', IG.ano);
  if(!v){ el.innerHTML = htmlSemLoteTG(`Sem execução importada para ${IG.ano}`, 'Envie os relatórios “Execuções” e “Execuções – eventos” em Integrações → Tesouro Gerencial → Enviar arquivo (pode escolher os dois de uma vez).', 'Aguardando o envio do relatório de execuções.', podeImportarTG()); return null; }
  el.innerHTML = estadoCarregando('Lendo a execução…');
  let linhas, ev = null;
  try { linhas = await linhasDoLote(v); ev = vEv ? await linhasDoLote(vEv) : null; }
  catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return null; }
  if(paginaAtual !== pagina || tok !== IG.desenho) return null;   // a tela mudou (ou outro desenho começou) durante a leitura
  return { v, vEv, linhas, ev, m: modeloExecucao(linhas, IG.ex, IG.ano, unidadesVisiveisOrc()) };
}
async function abaExecucao(el){
  const x = await lerExecucaoTG(el, 'execucoes');
  if(!x) return;
  const { v, vEv, linhas, ev, m } = x;
  // a conferência com os eventos é pesada: recalcula só quando muda uma das importações
  let conferencia = null;
  if(ev){
    const chave = `${v.id}|${vEv.id}`;
    if(!IG.confEx || IG.confEx.chave !== chave) IG.confEx = { chave, r: TG.conferirEventos(linhas, ev) };
    conferencia = IG.confEx.r;
  }
  el.innerHTML = htmlAbaExecucao({ m, f: IG.ex, ano: IG.ano, v, vEv, linhas, temEventos: !!ev, conferencia });
  iniciarCombos(el);
}
async function abaEmpenhos(el){
  const x = await lerExecucaoTG(el, 'empenhos');
  if(!x) return;
  const { v, vEv, linhas, ev, m } = x;
  const detalhe = IG.ex.ne ? detalheNE(IG.ex.ne, linhas, ev, IG.ano, m) : null;
  // v6.42: até quando vão os dados (último lançamento do relatório) e quando foram importados
  if(detalhe){
    if(!IG.ateExec || IG.ateExec.v !== v) IG.ateExec = { v, dia: linhas.reduce((mx, l) => l.dia > mx ? l.dia : mx, '') || null };
    detalhe.dadosAte = { dia: IG.ateExec.dia, em: v && typeof ctDataISO === 'function' ? ctDataISO(v.em) : null };
  }
  // pessoal, juros e amortização (GND 1, 2 e 6) não viram demanda
  if(detalhe && planejaDemandas() && ![...detalhe.e.naturezas].some(n => /^[126]/.test(String(n)))){
    // associação manual: só demandas priorizadas do exercício ainda sem empenho (uma NE serve a uma só demanda)
    const usadas = new Set(); m.vinc.neParaDemanda.forEach(x => { if(x.demanda) usadas.add(x.demanda.docId); });
    detalhe.podeAssociar = true;
    detalhe.demandasLivres = TABELAS.despesas.filter(d => d.ativo !== false && d.status === 'deferida' && Number(d.ano) === IG.ano && !usadas.has(d.docId) && !(d.nes || []).length)
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));
  }
  // v6.41: o contrato do empenho (campos padronizados: UG, favorecido, processo)
  if(detalhe && typeof contratosDoEmpenho === 'function'){
    const tok = IG.desenho;
    detalhe.contratos = await contratosDoEmpenho(detalhe.e, IG.ano);
    detalhe.podeDecidir = typeof podeDecidirVinculo === 'function' && podeDecidirVinculo();
    if(paginaAtual !== 'empenhos' || tok !== IG.desenho) return;
  }
  // v6.49 · os documentos de pagamento do empenho: só a parte do lote com a faixa desta NE (fica no navegador)
  if(detalhe){
    const tok = IG.desenho, lote = loteVigente('documentos', IG.ano);
    if(lote){
      try {
        const f = detalhe.e.favorecido || '', fav = /^\d{6}$/.test(f) ? 'UG' + f : f;
        let docs = await Repo.pagDocs.doNE(lote, detalhe.ne), porNE;
        if(docs.length) porNE = pdPorNE(docs.map(d => ({ ...d, n: 1 })), (lote.resumo || {}).comTipoOB);
        else porNE = typeof pdSomadasDoAno === 'function' ? (await pdSomadasDoAno(IG.ano)).porNE : null;   // pessoa física: só somados
        detalhe.pd = { lote, docs, r: porNE && porNE.has(detalhe.ne) ? pdValores(porNE, [detalhe.ne], fav, () => detalhe.e.natureza) : null };
      } catch(err){ console.warn('Pagamentos por documento:', err); }
      if(paginaAtual !== 'empenhos' || tok !== IG.desenho) return;
    }
  }
  // detalhe de um empenho: tela própria, com a trilha Orçamento › Empenhos › Empenho …
  definirTrilha('empenhos', 'igFecharNE()', detalhe ? [{ rotulo: `Empenho ${TG.numeroCurtoNE(IG.ex.ne)}`, titulo: `Empenho ${TG.numeroCurtoNE(IG.ex.ne)}`,
    link: { href: typeof ctLinkPortalNE === 'function' ? ctLinkPortalNE(IG.ex.ne) : '', texto: 'Portal da Transparência', dica: 'Abre o empenho no Portal da Transparência. Um empenho novo pode levar alguns dias para aparecer lá.' } }] : [],
    detalhe && IG.origemNE ? IG.origemNE.trilha : null);
  if(detalhe){ el.innerHTML = htmlDetalheNE(detalhe); return; }
  // "Movimentados no último dia / nos últimos 7 dias": o que mudou no empenhado, pelos eventos
  const mv = ['ultimo', '7dias'].includes(IG.ex.mov) ? modeloMovimentos(linhas, ev, IG.ex, IG.ano, unidadesVisiveisOrc(), m) : null;
  if(!IG.ateExec || IG.ateExec.v !== v) IG.ateExec = { v, dia: linhas.reduce((mx, l) => l.dia > mx ? l.dia : mx, '') || null };
  IG.ultimoEmp = mv ? null : { m, ano: IG.ano, ate: IG.ateExec.dia, em: v && typeof ctDataISO === 'function' ? ctDataISO(v.em) : null };   // v6.44: para o PDF
  el.innerHTML = mv ? htmlMovimentos({ m, mv, f: IG.ex, ano: IG.ano }) : htmlEmpenhos({ m, f: IG.ex, ano: IG.ano, v, vEv });
  iniciarCombos(el);
}
function abaComo(el){ el.innerHTML = htmlComoFuncionaTG(); }

// cadastros que mudam a atribuição: redesenha a tela, se aberta e sem formulário por cima
aoMudarDadosRegistrar(['unidades', 'ugrs'], () => {
  if(typeof paginaAtual !== 'undefined' && (paginaAtual === 'integracoes' || TELAS_TG[paginaAtual]) && IG.lotes && !(typeof formularioAberto === 'function' && formularioAberto())) renderTelaTG();
});
// demandas alteradas (associação confirmada, distribuição salva): a revisão e o Balanço acompanham
aoMudarDadosRegistrar(['despesas'], () => {
  if(typeof formularioAberto === 'function' && formularioAberto()) return;
  if(paginaAtual === 'integracoes' && IG.aba === 'associacoes') renderIntegracoes();
  if(paginaAtual === 'balanco' && IG.lotes) renderTelaTG();
});

/* ---------------- execução das demandas (só do Tesouro Gerencial) ----------------
 * A execução de uma demanda vem dos empenhos ligados a ela: associação confirmada na revisão ou, até a revisão,
 * a encontrada automaticamente (ID do GEDI na descrição da NE ou mesmo processo). Nada de execução é lançado à mão.
 * EXEC_DEMANDAS[ano] = { chave, porDemanda: Map(docId → { nes: [empenho + via/confirmada], empenhado, liquidado, pago }) } */
const EXEC_DEMANDAS = {};
const assinaturaDemandas = () => TABELAS.despesas.length + '|' + TABELAS.despesas.reduce((s, d) => s + (d.nes || []).length + (d.nesRejeitadas || []).length, 0);
async function carregarExecucaoDasDemandas(ano){
  try {
    if(!IG.lotes) await carregarLotesTG();
    const v = IG.lotes ? loteVigente('execucao', ano) : null;
    const chave = `${v ? v.id : '-'}|${assinaturaDemandas()}`;
    if(EXEC_DEMANDAS[ano] && EXEC_DEMANDAS[ano].chave === chave) return false;
    const porDemanda = new Map();
    if(v){
      const emp = [...TG.resumoEmpenhos(await linhasDoLote(v), ano).values()].filter(e => e.exercicio);
      const { neParaDemanda } = vinculosDemandasTG(emp);
      const porNE = new Map(emp.map(e => [e.ne, e]));
      neParaDemanda.forEach((x, ne) => {
        if(!x.demanda) return;
        const e = porNE.get(ne), id = x.demanda.docId;
        if(!porDemanda.has(id)) porDemanda.set(id, { nes: [], empenhado: 0, liquidado: 0, pago: 0 });
        const r = porDemanda.get(id);
        r.nes.push({ ...e, via: x.via, confirmada: x.confirmada });
        r.empenhado += e.empenhado; r.liquidado += e.liquidado; r.pago += e.pago;
      });
    }
    EXEC_DEMANDAS[ano] = { chave, ate: v ? v.resumo.cobreAte : null, porDemanda };
    return true;
  } catch(e){ console.warn('execução das demandas:', e); return false; }
}
// carrega (se preciso) e redesenha as telas que mostram a execução das demandas
function garantirExecucaoDasDemandas(ano){
  carregarExecucaoDasDemandas(ano).then(mudou => {
    if(!mudou) return;
    if(paginaAtual === 'lista' && typeof renderLista === 'function' && !(typeof formularioAberto === 'function' && formularioAberto())) renderLista();
  });
}
const execucaoDaDemandaTG = d => (EXEC_DEMANDAS[Number(d.ano)] || { porDemanda: new Map() }).porDemanda.get(d.docId) || null;

/* associação manual a partir do detalhe do empenho */
async function igAssociarNE(ne){
  const docId = (document.getElementById('igNEDemanda') || {}).value;
  if(!docId){ mostrarToast('Escolha a demanda.', true); return; }
  const e = (IG.assocCache && IG.assocCache.porNE && IG.assocCache.porNE.get(ne)) || null;
  const x = e || await empenhosDoExercicioTG().then(r => r && r.porNE.get(ne)).catch(() => null);
  if(!x){ mostrarToast('Empenho não encontrado na execução importada.', true); return; }
  try { await Repo.despesas.associarEmpenhos([{ docId, ne, ug: x.ug, valor: x.empenhado, via: 'manual' }]); mostrarToast('Empenho associado à demanda.'); renderIntegracoes(); }
  catch(err){ mostrarToast(traduzirErro(err), true); }
}
// abre o registro da demanda com os dados do empenho; ao priorizar, o empenho é associado à nova demanda
async function igCadastrarDemandaDaNE(ne){
  const r = await empenhosDoExercicioTG().catch(() => null);
  const e = r && r.porNE.get(ne);
  if(!e){ mostrarToast('Empenho não encontrado na execução importada.', true); return; }
  abrirFormRegistro();
  NE_PARA_ASSOCIAR = { ne, ug: e.ug, valor: e.empenhado };
  const pre = (id, v) => { const el = document.getElementById(id); if(el && v) el.value = v; };
  pre('rfDescricao', e.descricao); pre('rfProcesso', e.processo); pre('rfAno', String(IG.ano));
  const u = unidadeDaExecucao(e.ug, e.ugr, IG.ano); if(u && u.unidade){ try { definirCombo('rfUnidade', u.unidade); } catch(_){} }
  const nat = document.getElementById('rfNatureza');   // natureza: pelo GND (3 = custeio, 4 = investimento), se a lista tiver
  if(nat){ const g = String(e.natureza || '')[0]; const op = [...nat.options].find(o => o.value && (o.value === String(e.natureza).slice(0, 6) || (g === '3' && /custeio/i.test(o.text)) || (g === '4' && /investimento/i.test(o.text)))); if(op) nat.value = op.value; }
  const val = document.getElementById('rfValor'); if(val) { val.value = fmtValorInput(e.empenhado); val.dispatchEvent(new Event('input')); }
  mostrarToast(`Ao priorizar, o empenho ${TG.numeroCurtoNE(ne)} fica associado à nova demanda.`);
}
