/* ================= Controle · Panorama Orçamentário e Financeiro =================
 * Escolhe o exercício e a tela (resumo ou um detalhe), carrega as importações vigentes (pelo
 * controle de Integrações), pede os números ao modelo (montarPanorama, caminhoDoCredito) e entrega
 * à visão. Os números ficam guardados enquanto nada muda, para ir e voltar entre as telas sem recalcular.
 */
const PAN_ORIGEM_CHAVE = 'gedi.panorama.origem', PAN_EMENDA_CHAVE = 'gedi.panorama.emenda';
const PAN = { semdirUG: '', bruto: null, emenda: (() => { try { return sessionStorage.getItem(PAN_EMENDA_CHAVE) || ''; } catch(e){ return ''; } })(), origem: (() => { try { const v = sessionStorage.getItem(PAN_ORIGEM_CHAVE); if(['todos', 'proprio', 'descentralizado'].includes(v)) return v; } catch(e){} return 'todos'; })(), ano: null, carregando: false, tela: 'resumo', ug: null, versao: 0, calc: null, focoAntes: null, outrosVer: 'ug', outrosBusca: '', semdirAcao: '' };
const PAN_TELAS = ['resumo', 'semdir', 'semdirug', 'execucao', 'outros', 'caminho', 'acao', 'contratos', 'empenhos', 'empUnidade'];


// carrega as importações vigentes e calcula o panorama (guardado em PAN.calc enquanto nada muda).
// el: onde mostrar "carregando" (opcional); pagina: a tela que pediu (se o usuário saiu dela, desiste).
// O Início usa o mesmo cálculo sem o filtro de emendas (semFiltros), guardado à parte.
async function prepararPanorama(el, pagina, semFiltros){
  const mostrar = h => { if(el) el.innerHTML = h; };
  if(!IG.lotes){
    mostrar(estadoCarregando('Carregando os dados integrados…'));
    if(!PAN.carregando){ PAN.carregando = true; await carregarLotesTG(); PAN.carregando = false; }
    if(!IG.lotes) return null;
  }
  PAN.ano = EXERCICIO.ano;   // o exercício vem da faixa do topo
  const ano = PAN.ano, escopo = unidadesPanorama();
  const v = { dot: loteVigente('dotacao', ano), nc: loteVigente('nc', ano), ex: loteVigente('execucao', ano) };
  const base = [ano, PAN.versao, JSON.stringify(escopo), ...['dot', 'nc', 'ex'].map(k => v[k] ? v[k].id : '')].join('|');
  if(!PAN.bruto || PAN.bruto.chave !== base){
    const l = { dot: [], nc: [], ex: [] };
    try {
      mostrar(estadoCarregando('Calculando o panorama…'));
      for(const k of ['dot', 'nc', 'ex']) l[k] = v[k] ? await linhasDoLote(v[k]) : [];
    } catch(e){ mostrar(estadoErro(traduzirErro(e))); return null; }
    if(paginaAtual !== pagina || ano !== PAN.ano) return null;
    juntarNomesAcoesTG(nomesAcoesTG(l));
    const lp = linhasDoPanorama(l);   // sem pessoal e dívida (GND 1, 2 e 6)
    PAN.bruto = { chave: base, l: lp, emendas: emendasDoExercicio(lp) };
    PAN.calc = null; PAN.calcInicio = null;
  }
  // emendas: só as modalidades que o IFPB teve no ano; o filtro escolhido vale para todos os números
  const emendas = PAN.bruto.emendas;
  if(!emendas.length || (PAN.emenda && PAN.emenda !== 'emendas' && !emendas.includes(PAN.emenda))) PAN.emenda = '';
  const emenda = semFiltros ? '' : PAN.emenda, onde = semFiltros ? 'calcInicio' : 'calc';
  const chave = base + '|' + emenda;
  if(!PAN[onde] || PAN[onde].chave !== chave){
    const lf = filtrarEmendas(PAN.bruto.l, emenda);
    const vm = montarPanorama(lf, v, ano, escopo, pecaVigente(ano));
    vm.emendas = emendas; vm.emenda = emenda;
    PAN[onde] = { chave, l: lf, vm };
  }
  return PAN[onde];
}

async function renderPanorama(){
  const el = document.getElementById('contentPanorama');
  if(!el || !podeVerPagina('panorama')) return;
  const calc = await prepararPanorama(el, 'panorama');
  if(!calc) return;
  const { vm, l } = calc;
  if(PAN.tela === 'caminho' && !PAN.ug) PAN.tela = 'outros';
  if(PAN.tela === 'semdirug' && !PAN.ug) PAN.tela = 'semdir';
  const acaoG = PAN.tela === 'acao' ? panGrupoDaAcao(vm, PAN.acao) : null;
  // contratos (v6.37): a base do exercício é lida à parte (≈ 3 documentos); quando chega, a tela se redesenha
  const ctPan = contratosDoPanorama(PAN.ano);
  if(!ctPan && (CTS.ano !== PAN.ano || CTS.base === undefined)) carregarContratos(PAN.ano).then(() => { if(paginaAtual === 'panorama' && ['resumo', 'contratos'].includes(PAN.tela) && contratosDoPanorama(PAN.ano)) renderPanorama(); });
  if(PAN.tela === 'contratos' && !ctPan) PAN.tela = 'resumo';
  if(PAN.tela === 'acao' && !acaoG) PAN.tela = PAN.acaoDe || 'resumo';
  if(PAN.tela === 'empUnidade' && !EMP.u) PAN.tela = 'empenhos';
  // a origem do crédito escolhida acompanha o usuário nas telas de detalhe
  if(PAN.semdirUG && !vm.P.ugs.some(u => u.ug === PAN.semdirUG)) PAN.semdirUG = '';
  if(PAN.semdirAcao && !acoesSemDirecionamento(vm.P, PAN.origem, PAN.semdirUG).includes(PAN.semdirAcao)) PAN.semdirAcao = '';
  const html = PAN.tela === 'semdir' ? htmlPanSemDir(vm, PAN.semdirAcao, PAN.origem, PAN.semdirUG)
    : PAN.tela === 'semdirug' ? htmlPanSemDirUG(vm, PAN.ug, PAN.origem)
    : PAN.tela === 'execucao' ? htmlPanExecucao(vm, PAN.origem)
    : PAN.tela === 'outros' ? htmlPanOutros(vm, PAN.outrosVer, PAN.outrosBusca)
    : PAN.tela === 'caminho' ? htmlPanCaminho(vm, caminhoDoCredito(PAN.ug, l.nc, l.ex))
    : PAN.tela === 'acao' ? htmlPanAcao(vm, acaoG, vm.priorPorAcao.get(PAN.acao))
    : PAN.tela === 'contratos' ? htmlPanContratos(vm, ctPan)
    : PAN.tela === 'empenhos' ? htmlPanEmpenhos(vm, empCalcular(vm))
    : PAN.tela === 'empUnidade' ? htmlPanEmpUnidade(vm, empCalcularUnidade(vm))
    : htmlPanorama(vm, PAN.origem, htmlPanContratosCartoes(ctPan));
  el.innerHTML = html;
  desenharTrilhaPanorama(vm);
  if(PAN.tela === 'outros' && PAN.outrosBusca) panOutrosBuscar(PAN.outrosBusca);
  if(PAN.tela === 'contratos') desenharPanContratos(ctPan);
  if(PAN.tela === 'empenhos'){
    desenharPanEmpenhos(EMP.ultimo); iniciarCombos(document.getElementById('empFiltros'));
    if(EMP.foco){ const i = document.querySelector('#' + EMP.foco + ' .combo-input'); EMP.foco = ''; if(i) i.focus(); }   // continua digitando no mesmo filtro
  }
  if(PAN.tela === 'resumo'){
    const o = vm.origens[PAN.origem] || vm.origens.todos;
    desenharGraficoPanorama(o, vm.sistemico, o.chave === 'descentralizado' ? 'Crédito recebido dos outros órgãos (acumulado)' : null);
  }
}
// vai para uma tela do Panorama (e para o topo dela)
function panIr(tela, ug){
  PAN.tela = PAN_TELAS.includes(tela) ? tela : 'resumo';
  if(ug !== undefined) PAN.ug = ug;
  renderPanorama();
  // volta ao topo (a trilha fica logo abaixo da faixa do topo, que é fixa)
  const main = document.querySelector('.main'); if(main) main.scrollTop = 0;
  window.scrollTo(0, 0);
}
// trilha acima do título (só nas telas de detalhe): parte sempre do módulo › Panorama
function desenharTrilhaPanorama(vm){
  const nomes = { semdir: 'Crédito sem direcionamento', execucao: 'Execução por unidade', outros: 'Créditos de outros órgãos', contratos: 'Contratos', empenhos: 'Empenhos do exercício' };
  const ug = () => { const u = vm.P.ugs.find(x => x.ug === PAN.ug); return u ? panNomeUG(u) : `UG ${PAN.ug}`; };
  const trilhaDe = tela => tela === 'semdirug' ? [{ rotulo: nomes.semdir, onclick: "panIr('semdir')" }, { rotulo: ug() }]
    : tela === 'caminho' ? [{ rotulo: nomes.outros, onclick: "panIr('outros')" }, { rotulo: `Caminho do crédito · ${ug()}` }]
    : tela === 'empUnidade' ? [{ rotulo: nomes.empenhos, onclick: "panIr('empenhos')" }, { rotulo: nomeUnidadeCurto(nomeUnidade(EMP.u)) || EMP.u }]
    : nomes[tela] ? [{ rotulo: nomes[tela] }] : [];
  // a ação abre a partir da tela em que se estava: a trilha guarda esse caminho, e o item anterior leva de volta a ela
  let itens = trilhaDe(PAN.tela);
  if(PAN.tela === 'acao'){
    itens = trilhaDe(PAN.acaoDe);
    if(itens.length) itens[itens.length - 1] = { ...itens[itens.length - 1], onclick: `panIr('${PAN.acaoDe}')` };
    itens.push({ rotulo: `Ação ${PAN.acao}` });
  }
  definirTrilha('panorama', "panIr('resumo')", itens);
}

// origem do crédito (todos, orçamento próprio ou créditos descentralizados): reorganiza a tela principal
function panOrigem(v){
  PAN.origem = ['proprio', 'descentralizado'].includes(v) ? v : 'todos';
  try { sessionStorage.setItem(PAN_ORIGEM_CHAVE, PAN.origem); } catch(e){}
  renderPanorama();
}
// alerta da barra de títulos → resumo dos arquivos importados (Integrações · Tesouro Gerencial)
function panVerImportacoes(){
  if(typeof IG !== 'undefined') IG.aba = 'importacoes';
  switchPage('integracoes');
}
// emendas parlamentares (camada sobre a origem): '' = todos os créditos, 'emendas' ou uma modalidade
// Limpar filtros: origem, emendas e, no sem direcionamento, unidade e ação
function panLimparFiltros(){
  PAN.origem = 'todos'; PAN.emenda = ''; PAN.semdirUG = ''; PAN.semdirAcao = '';
  try { sessionStorage.removeItem(PAN_ORIGEM_CHAVE); sessionStorage.removeItem(PAN_EMENDA_CHAVE); } catch(e){}
  if(PAN.tela === 'semdirug') PAN.tela = 'semdir';
  renderPanorama();
}
function panEmenda(v){
  PAN.emenda = v || '';
  try { sessionStorage.setItem(PAN_EMENDA_CHAVE, PAN.emenda); } catch(e){}
  renderPanorama();
}
// unidade escolhida no select ou no treemap; '' = todas
function panSemDirFiltroUG(ug){ PAN.semdirUG = ug || ''; if(ug) PAN.ug = ug; renderPanorama(); }
// sem direcionamento: uma ação em todas as UGs
function panSemDirAcao(v){ PAN.semdirAcao = v || ''; renderPanorama(); }
// créditos de outros órgãos: detalhar por UG ou por órgão de origem, com busca na tabela
function panOutrosVer(v){ PAN.outrosVer = v === 'uo' ? 'uo' : 'ug'; renderPanorama(); }
function panOutrosBuscar(termo){
  PAN.outrosBusca = termo;
  const t = normalizarTexto(termo || '');
  let n = 0;
  document.querySelectorAll('#panOutrosTabela tbody tr[data-busca]').forEach(tr => { const ok = !t || tr.dataset.busca.includes(t); tr.hidden = !ok; if(ok) n++; });
  const c = document.getElementById('panOutrosConta'); if(c) c.textContent = `${n} linha(s)`;
}

/* ---------------- ação do orçamento: tela própria, a partir da tela em que se estava ---------------- */
function panGrupoDaAcao(vm, cod){
  const o = vm.origens[PAN.origem] || vm.origens.todos;
  return o.porAcao.find(x => x.acao === cod) || vm.P.porAcao.find(x => x.acao === cod) || null;
}
function panAbrirAcao(cod){ PAN.acao = cod; if(PAN.tela !== 'acao') PAN.acaoDe = PAN.tela; panIr('acao'); }

aoMudarDadosRegistrar(['despesas', 'unidades', 'ugrs', 'pecas', 'acoes'], () => {
  PAN.versao++;
  if(typeof paginaAtual !== 'undefined' && paginaAtual === 'panorama' && IG.lotes) renderPanorama();
});


/* ---------------- Empenhos do exercício (v6.39) ----------------
 * As linhas vêm do mesmo lote de execução do Panorama (sem pessoal e dívida), sem o filtro de emendas da tela inicial:
 * aqui a origem do recurso é um filtro da própria tela. A unidade escolhida no filtro muda o gráfico (linhas mês a mês). */
const EMP_F0 = () => ({ unidade: [], acao: [], origem: [], grupo: [], cat: [] });
const EMP = { acoesAssist: null, pct: {}, f: EMP_F0(), u: '', aba: 'ne', chave: '', xs: null, ultimo: null };
function empBase(vm){
  const chave = PAN.bruto.chave;
  if(!EMP.acoesAssist){   // ações da assistência: Configurações (config/assistencia); até chegar, as padrão
    EMP.acoesAssist = ASSIST_ACOES_PADRAO.slice();
    Repo.config.ler('assistencia').then(c => { if(c && c.acoes && c.acoes.join() !== EMP.acoesAssist.join()){ EMP.acoesAssist = c.acoes.slice(); EMP.chave = ''; if(paginaAtual === 'panorama' && /^emp/.test(PAN.tela)) renderPanorama(); } }).catch(() => {});
  }
  if(EMP.chave !== chave){ EMP.chave = chave; EMP.xs = empLinhas(PAN.bruto.l.ex, vm.ano, vm.escopo, EMP.acoesAssist); }
  return EMP.xs;
}
function empOpcoes(xs, f){
  // cada lista considera os outros filtros, para não oferecer combinações vazias
  const de = (campo, fn) => [...new Set(empFiltrar(xs, { ...f, [campo]: [] }).map(fn).filter(v => v !== undefined && v !== null && v !== ''))];
  const ordemOrig = Object.keys(EMP_ORIGENS);
  return { unidades: de('unidade', x => x.u).sort((a, b) => (nomeUnidadeCurto(nomeUnidade(a)) || a).localeCompare(nomeUnidadeCurto(nomeUnidade(b)) || b, 'pt-BR')),
    acoes: de('acao', x => x.l.acao).sort(), origens: de('origem', x => x.origem).sort((a, b) => ordemOrig.indexOf(a) - ordemOrig.indexOf(b)),
    grupos: de('grupo', x => x.grupo).sort(), cats: de('cat', x => x.cat).sort((a, b) => empNomeCat(a).localeCompare(empNomeCat(b), 'pt-BR')) };
}
const empUltimoMes = vm => vm.dataRef && vm.dataRef.startsWith(String(vm.ano)) ? Number(vm.dataRef.slice(5, 7)) : 12;
function empCalcular(vm){
  const xs = empBase(vm), f = EMP.f, sel = empFiltrar(xs, f);
  EMP.ultimo = { f: { ...f }, opcoes: empOpcoes(xs, f), tot: empSoma(sel), porUnidade: empPorUnidade(sel), uni: f.unidade.length === 1 ? f.unidade[0] : '', porMes: f.unidade.length === 1 ? empPorMes(sel, empUltimoMes(vm)) : [], porCat: empPorCategoria(sel) };
  if(f.unidade.length === 1) EMP.ultimo.catMes = empCatPorMes(sel, empUltimoMes(vm), EMP.ultimo.porCat.cats);
  return EMP.ultimo;
}
function empCalcularUnidade(vm){
  const f = { ...EMP.f, unidade: [EMP.u], acoesAssist: EMP.acoesAssist }, sel = empFiltrar(empBase(vm), f);
  // ordens bancárias: o lote de pagamentos é lido só quando a aba é aberta
  let obs = null;
  if(EMP.aba === 'ob'){
    if(PG.ano === vm.ano && PG.lote !== undefined) obs = empOBs(PG.linhas, vm.ano, f, vm.escopo);
    else carregarBasePagamentos(vm.ano).then(() => { if(paginaAtual === 'panorama' && PAN.tela === 'empUnidade') renderPanorama(); });
    if(PG.ano === vm.ano && PG.lote === null && !PG.erro) obs = [];
  }
  return { u: EMP.u, aba: EMP.aba, f, tot: empSoma(sel), nes: empPorNE(sel), obs };
}
function empFiltro(campo, valor){ EMP.f[campo] = Array.isArray(valor) ? valor : valor ? [valor] : []; renderPanorama(); }
// filtros digitáveis e cumulativos (htmlCombo): o id do combo diz o campo
const EMP_COMBO = { empFUnidade: 'unidade', empFAcao: 'acao', empFOrigem: 'origem', empFCat: 'cat', empFGrupo: 'grupo' };
function empComboMudou(id){ const campo = EMP_COMBO[id]; if(campo){ EMP.foco = id; empFiltro(campo, valorCombo(id) || []); } }
// tabelas: valores ↔ percentuais (o ícone ao lado de Gráfico | Tabela)
function empAlternarPct(id){ EMP.pct[id] = !EMP.pct[id]; renderPanorama(); }
function empLimpar(){ EMP.f = EMP_F0(); renderPanorama(); }
function empAbrirUnidade(u){ EMP.u = u; EMP.aba = 'ne'; panIr('empUnidade'); }
function empAba(a){ EMP.aba = a === 'ob' ? 'ob' : 'ne'; renderPanorama(); }
