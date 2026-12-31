/* ================= Contratos — estado e eventos =================
 * Financeiro → Contratos. Lê a base de contratos do exercício (Repo.contratos.base: contratos_base/{ano}, montada pela
 * conta do GEDI a partir dos relatórios "Contratos" e "Contratos e identificações" do Tesouro Gerencial), calcula os
 * números pelo modelo e desenha a lista ou, em tela própria com trilha, o detalhe de um contrato.
 * A mesma base alimenta os cartões e a tela "Contratos" do Panorama de Orçamento e Finanças (contratosDoPanorama).
 */
const CTS = { ano: null, base: undefined, erro: null, desenho: 0, detalhe: null, carregando: null,
  f: { unidade: '', cats: [], situacao: 'execucao', busca: '', gov: '' } };   // a lista começa sempre nos contratos em execução
const unidadeDoContrato = ct => (unidadeDaExecucao(ct.ug, null, CTS.ano) || {}).unidade || '';

// uma leitura por exercício (≈ 3 documentos), compartilhada pela tela e pelo panorama
async function carregarContratos(ano){
  if(CTS.ano !== ano){ CTS.ano = ano; CTS.base = undefined; CTS.erro = null; CTS.detalhe = null; CTS.carregando = null; }
  if(CTS.base !== undefined) return;
  if(!CTS.carregando) CTS.carregando = (async () => {
    try {
      const b = await Repo.contratos.base(ano);
      if(b) b.contratos.forEach(ct => { ct.n = ctNumeros(ct); ct.nome = ct.nome && ct.tipoFav !== 'PF' ? capitalizarNome(ct.nome) : ct.nome; });
      if(CTS.ano === ano) CTS.base = b;
    } catch(e){ if(CTS.ano === ano){ CTS.erro = traduzirErro(e); CTS.base = null; } }
  })();
  await CTS.carregando;
}

// recortes de "em execução": parado (executou no ano, mas nada nos últimos 3 meses importados) e sem execução no ano
const ctParado = (ct, ate) => ct.n.situacao === 'execucao' && ct.n.ultimoMov > 0 && ate - ct.n.ultimoMov >= 3;
const ctSemAno = ct => ct.n.situacao === 'execucao' && !ct.n.ultimoMov;
const ctRecorte = (lista, teste) => { const l = lista.filter(teste); return { n: l.length, valor: l.reduce((s, ct) => s + ct.n.aExecutar, 0), antigos: l.filter(ct => !ct.novo).length }; };
// contratos que a pessoa vê (escopo por unidade)
function contratosVisiveis(b){
  const vis = unidadesVisiveisOrc();
  return vis ? b.contratos.filter(ct => vis.includes(unidadeDoContrato(ct))) : b.contratos;
}
// a etiqueta da integração: quando a base foi montada e até quando vão os dados
const tagContratos = b => tagFonte(situacaoDaFonte({ em: b.loteEm || b.geradoEm, conferidoEm: b.conferidoEm }, b.cobreAte), 'Contratos', `Contratos até ${igData(b.cobreAte)}`);

async function renderContratos(){
  const el = document.getElementById('contentContratos');
  if(!el || !podeVerPagina('contratos')) return;
  const ano = EXERCICIO.ano, tok = ++CTS.desenho;
  if(CTS.ano !== ano || CTS.base === undefined){
    el.innerHTML = estadoCarregando('Carregando os contratos…');
    await carregarContratos(ano);
    if(tok !== CTS.desenho || paginaAtual !== 'contratos') return;
  }
  if(CTS.erro){ el.innerHTML = estadoErro(CTS.erro); return; }
  const b = CTS.base;
  if(CTS.abrirDetalhe){ CTS.detalhe = CTS.abrirDetalhe; CTS.abrirDetalhe = null; }   // vindo do detalhe de um empenho
  if(!b){ definirTrilha('contratos', null, []); definirBarraIntegracoes('contratos', []); el.innerHTML = htmlSemContratos(ano); return; }
  const todos = contratosVisiveis(b);
  const vm = { base: b, f: CTS.f, unidadeDe: unidadeDoContrato };
  if(CTS.detalhe){
    const ct = todos.find(x => x.ug + '|' + x.cc === CTS.detalhe);
    if(ct){
      // vindo da fila "Empenhos a associar": Contratos › Empenhos a associar › contrato
      definirTrilha('contratos', CTS.fila ? 'ctVoltarLista()' : 'ctVoltar()', [...(CTS.fila ? [{ rotulo: 'Empenhos a associar', onclick: 'ctVoltar()' }] : []), { rotulo: ct.num || ct.cc, titulo: `Contrato ${ct.num || ct.cc}` }]);
      definirBarraIntegracoes('contratos', []);
      el.innerHTML = htmlContratoDetalhe(ct, vm);
      // v6.40: a situação no Contratos.gov.br (uma leitura por UG, compartilhada com a tela de Integrações)
      if(typeof CG !== 'undefined' && !CG.docs && !CG.carregando) cgCarregar().then(() => { if(paginaAtual === 'contratos' && CTS.detalhe) renderContratos(); }).catch(() => { CG.docs = []; });
      desenharContratoDetalhe(ct);
      ctDesenharEmpenhos(ct, b, tok);   // v6.41: os empenhos do contrato (lê a execução do exercício, uma vez por sessão)
      return;
    }
    CTS.detalhe = null;
  }
  // v6.42 · fila "Empenhos a associar" (tela própria, com a trilha)
  if(CTS.fila){
    definirTrilha('contratos', 'ctFecharFila()', [{ rotulo: 'Empenhos a associar', titulo: 'Empenhos a associar' }]);
    definirBarraIntegracoes('contratos', []);
    el.innerHTML = `<div id="ctFila">${estadoCarregando('Lendo os empenhos do exercício…')}</div>`;
    ctDesenharFila(tok);
    return;
  }
  definirTrilha('contratos', null, []);
  definirBarraIntegracoes('contratos', [tagContratos(b)], podeVerPagina('integracoes') ? "switchPage('integracoes')" : null);
  const recorte = { parado: ct => ctParado(ct, b.ate), semano: ctSemAno }[CTS.f.situacao];
  let lista = ctFiltrar(todos, { ...CTS.f, situacao: recorte ? '' : CTS.f.situacao }, unidadeDoContrato);
  if(recorte) lista = lista.filter(recorte);
  // v6.40 · ContratosGov: situação contratual e alertas, cruzados na hora (a ordem das importações não importa)
  const gov = ctGov(todos);
  if(gov && CTS.f.gov && CTS.f.gov !== 'soGov') lista = lista.filter(ct => ct.gov.estado === CTS.f.gov || ct.gov.alertas.includes(CTS.f.gov));
  const soGov = gov && CTS.f.gov === 'soGov' ? gov.soGov.filter(c => !CTS.f.unidade || (unidadeDaExecucao(c.ug, null, CTS.ano) || {}).unidade === CTS.f.unidade) : [];
  if(soGov.length || CTS.f.gov === 'soGov') lista = [];
  lista.sort((x, y) => (y.n.aExecutar + y.n.executado) - (x.n.aExecutar + x.n.executado));
  const porCat = {}; todos.forEach(ct => { porCat[ct.cat] = (porCat[ct.cat] || 0) + 1; });
  // v6.42: entrada da fila "Empenhos a associar" (contagens só se a execução já foi lida nesta sessão: sem leitura nova)
  let filaEntrada = null;
  if(typeof IG !== 'undefined'){
    filaEntrada = { cont: null };
    if(CTS.exec && CTS.exec.ano === b.ano && CTS.exec.lote){
      const fl = ctFilaEmpenhos(b.contratos, CTS.exec.empenhos, ctProcessoGov, CTS.exec.decisoes, ctCabeEmpenho);
      const vis = unidadesVisiveisOrc(), ok = g => !vis || vis.includes(ctUnidadeDaUG(g.ug));
      const nn = l => l.filter(ok).reduce((s, g) => s + g.nes.length, 0);
      filaEntrada.cont = { associar: nn(fl.associar), sem: nn(fl.semContrato) };
    }
  }
  el.innerHTML = htmlContratos({ ...vm, lista, r: ctResumo(lista, b.ate), porCat, gov, soGov, filaEntrada,
    unidades: [...new Set(todos.map(unidadeDoContrato).filter(Boolean))].sort((x, y) => nomeUnidade(x).localeCompare(nomeUnidade(y))),
    categorias: CT_CATEGORIAS.map(c => c.id).filter(c => porCat[c]),
  });
  if(CTS.abrirCats){ CTS.abrirCats = false; const i = el.querySelector('#ctCats .combo-input'); if(i) i.focus(); }
}

// cartões e tela do Panorama de Orçamento e Finanças (null enquanto a base não foi lida ou não existe)
function contratosDoPanorama(ano){
  if(CTS.ano !== ano || CTS.base === undefined) return null;
  const b = CTS.base;
  if(!b) return null;
  const todos = contratosVisiveis(b);
  if(!todos.length) return null;
  return { base: b, r: ctResumo(todos, b.ate), parados: ctRecorte(todos, ct => ctParado(ct, b.ate)), semAno: ctRecorte(todos, ctSemAno),
    podeLista: podeVerPagina('contratos') };
}

/* ---------- filtros e navegação ---------- */
function ctFiltro(campo, valor){ CTS.f[campo] = valor; CTS.detalhe = null; renderContratos(); }
// categorias: várias de uma vez, na caixa de busca padrão (htmlCombo múltiplo)
function ctCatsMudou(id){ const v = valorCombo(id) || []; CTS.f.cats = CT_CATEGORIAS.map(c => c.id).filter(c => v.includes(c)); CTS.abrirCats = true; renderContratos(); }
let ctBuscaEspera = null;
function ctBuscar(el){ clearTimeout(ctBuscaEspera); const v = el.value; ctBuscaEspera = setTimeout(() => { if(CTS.f.busca !== v.trim()) ctFiltro('busca', v.trim()); }, 250); }
function ctLimpar(){ CTS.f = { unidade: '', cats: [], situacao: 'execucao', busca: '', gov: '' }; renderContratos(); }
// v6.40: alerta do ContratosGov clicado = filtro (as situações financeiras ficam todas, para o alerta valer no conjunto)
function ctAlerta(k){ CTS.f = { ...CTS.f, gov: CTS.f.gov === k ? '' : k, situacao: CTS.f.gov === k ? 'execucao' : '' }; CTS.detalhe = null; renderContratos(); }
function ctAbrir(chave){ CTS.detalhe = chave; renderContratos(); const main = document.querySelector('.main'); if(main) main.scrollTop = 0; window.scrollTo(0, 0); }
function ctVoltar(){ CTS.detalhe = null; renderContratos(); }

// v6.40 · ContratosGov na lista: lê as importações (1 + 1 por UG, compartilhadas com Integrações → ContratosGov) e marca
// cada contrato do TG com { estado, c, alertas }. null enquanto não leu ou se nenhuma UG foi importada.
function ctGov(todos){
  if(typeof CG === 'undefined') return null;
  if(!CG.docs){
    if(!CG.carregando) cgCarregar().then(() => { if(paginaAtual === 'contratos') renderContratos(); }).catch(e => { console.warn('ContratosGov:', e); CG.docs = []; });
    return null;
  }
  const cruz = cgCruzar(todos, CG.docs, new Date().toISOString().slice(0, 10));
  if(!cruz.temGov) return null;
  const cont = Object.fromEntries(Object.keys(CG_ALERTAS).map(k => [k, 0]));
  todos.forEach(ct => { const e = cruz.estado(ct); ct.gov = { ...e, alertas: cgAlertasDe(ct, e) }; ct.gov.alertas.forEach(a => cont[a]++); });
  cont.soGov = cruz.soGov.length;
  return { ...cruz, cont, importacoes: CG.docs.map(d => ({ ug: d.ug, mes: d.mes })) };
}

/* ---------------- v6.41 · empenhos × contratos ----------------
 * A execução do exercício (relatório "Execuções" do Tesouro Gerencial, já guardada no navegador pela tela de Empenhos)
 * e as decisões gravadas (contratos_vinculos/{ano}). As ligações saem do modelo (ctVincularEmpenhos), na hora. */
const podeDecidirVinculo = () => (PERFIS_ATUAIS || []).some(p => ['administrador', 'gestor_planejamento', 'gestor_orcamento'].includes(p));
async function ctExecucaoDoAno(ano){
  if(CTS.exec && CTS.exec.ano === ano) return CTS.exec;
  if(typeof IG === 'undefined') return null;
  if(!IG.lotes) IG.lotes = await Repo.integracoes.listarLotes(podeVerDotacao());
  const lote = loteVigenteEm(IG.lotes, 'execucao', ano);
  const [linhas, decisoes] = await Promise.all([lote ? linhasDoLote(lote) : [], ctDecisoes(ano)]);
  CTS.exec = { ano, lote, empenhos: [...TG.resumoEmpenhos(linhas, ano).values()], decisoes };
  return CTS.exec;
}
// decisões gravadas (confirmar / descartar), uma leitura por exercício
async function ctDecisoes(ano){
  if(CTS.dec && CTS.dec.ano === ano) return CTS.dec.d;
  const d = await Repo.contratos.vinculos(ano).catch(() => ({}));
  CTS.dec = { ano, d };
  return d;
}
// detalhe de um empenho: os contratos ligados a ele (null = a pessoa não vê o Financeiro ou não há base de contratos)
async function contratosDoEmpenho(e, ano){
  if(!podeVerPagina('contratos')) return null;
  try {
    await carregarContratos(ano);
    const b = CTS.base;
    if(!b) return null;
    if(typeof CG !== 'undefined' && !CG.docs){ try { await cgCarregar(); } catch(err){ /* sem o processo */ } }
    return ctVinculos(b, { empenhos: [e], decisoes: await ctDecisoes(ano) }).porNE.get(e.ne) || [];
  } catch(err){ console.warn('Contratos do empenho:', err); return null; }
}
// processo do contrato no ContratosGov (quando a UG tem a importação)
const ctProcessoGov = ct => ct.gov && ct.gov.c ? ct.gov.c.proc || '' : '';
function ctVinculos(b, x){
  if(typeof CG !== 'undefined' && CG.docs && !b.contratos.some(ct => ct.gov)) ctGov(b.contratos);
  return ctVincularEmpenhos(b.contratos, x.empenhos, ctProcessoGov, x.decisoes, ctCabeEmpenho);
}
async function ctDesenharEmpenhos(ct, b, tok){
  const el = document.getElementById('ctEmpenhos');
  if(!el) return;
  let x;
  try { x = await ctExecucaoDoAno(b.ano); }
  catch(e){ if(tok === CTS.desenho) el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(tok !== CTS.desenho || paginaAtual !== 'contratos' || !document.getElementById('ctEmpenhos')) return;
  if(typeof CG !== 'undefined' && !CG.docs){ try { await cgCarregar(); } catch(e){ /* sem o ContratosGov, liga sem o processo */ } }
  if(tok !== CTS.desenho || !document.getElementById('ctEmpenhos')) return;
  const lig = x ? ctVinculos(b, x).porContrato.get(ct.ug + '|' + ct.cc) || [] : [];
  // v6.50: o pago (bruto) e o líquido de cada empenho vêm dos pagamentos por documento (partes somadas, no navegador)
  let pd = null;
  try { pd = await pdSomadasDoAno(b.ano); } catch(e){ console.warn('Pagamentos por documento:', e); }
  if(tok !== CTS.desenho || !document.getElementById('ctEmpenhos')) return;
  const natDe = ne => (lig.find(v => v.e.ne === ne) || { e: {} }).e.natureza;
  const pagoDe = pd && pd.porNE ? (ne => pd.porNE.has(ne) ? pdValores(pd.porNE, [ne], ct.fav, natDe) : null) : null;
  el.innerHTML = htmlCtEmpenhos(ct, lig, { ano: b.ano, temExecucao: !!(x && x.lote), podeDecidir: podeDecidirVinculo(), aba: CTS.abaEmp && CTS.abaEmp.ct === ct.ug + '|' + ct.cc ? CTS.abaEmp.aba : null, pagoDe });
  ctDesenharPagamentos(ct, lig.filter(v => ctViaCerta(v.via)), b, x, tok, pd, natDe);
}
/* v6.49 · pagamentos do contrato: pelos empenhos associados, o executado (bruto), o pago ao contratado (líquido) e as
 * retenções, do relatório "Pagamentos por documento" — só as partes somadas do lote, uma vez (ficam no navegador) */
async function pdSomadasDoAno(ano){
  if(CTS.pd && CTS.pd.ano === ano) return CTS.pd;
  if(!IG.lotes) IG.lotes = await Repo.integracoes.listarLotes(podeVerDotacao());
  const lote = loteVigenteEm(IG.lotes, 'documentos', ano);
  CTS.pd = { ano, lote, porNE: lote ? pdPorNE(await Repo.pagDocs.somadas(lote), (lote.resumo || {}).comTipoOB) : null };
  return CTS.pd;
}
async function ctDesenharPagamentos(ct, assoc, b, x, tok, pd, natDe){
  const el = document.getElementById('ctPagamentos');
  if(!el || typeof IG === 'undefined') return;
  if(!pd){
    try { pd = await pdSomadasDoAno(b.ano); }
    catch(e){ if(tok === CTS.desenho) el.innerHTML = estadoErro(traduzirErro(e)); return; }
  }
  if(tok !== CTS.desenho || !document.getElementById('ctPagamentos')) return;
  const nes = assoc.map(v => v.e.ne);
  const exec = assoc.reduce((s, v) => { const val = ctValoresNE(v.e); s.pago += val.pago; s.aPagar += v.e.aPagarNE || 0; return s; }, { pago: 0, aPagar: 0 });
  el.innerHTML = htmlCtPagamentos(ct, { ano: b.ano, lote: pd.lote, temExecucao: !!(x && x.lote), nAssoc: assoc.length,
    r: pd.porNE ? pdValores(pd.porNE, nes, ct.fav, natDe) : null, exec, ateExec: x && x.lote ? (x.lote.resumo || {}).cobreAte : null });
}
// confirmar ou descartar uma sugestão (da tela do contrato ou do detalhe do empenho)
async function ctDecidirVinculo(ne, ug, cc, d){
  const ano = EXERCICIO.ano, chave = `${ne}|${ug}|${cc}`;
  try {
    await Repo.contratos.decidirVinculo(ano, chave, d);
    if(CTS.dec && CTS.dec.ano === ano) CTS.dec.d = { ...CTS.dec.d, [chave]: d };
    if(CTS.exec && CTS.exec.ano === ano) CTS.exec.decisoes = CTS.dec.d;
    mostrarToast(d === 'sim' ? 'Ligação confirmada.' : 'Ligação descartada.');
    ctRedesenharAposDecisao();
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}
// do detalhe do empenho para o contrato (tela própria, com a trilha)
function ctAbrirDeFora(chave){ CTS.abrirDetalhe = chave; switchPage('contratos'); }
// seletor Associados / A confirmar (lembrado enquanto o mesmo contrato estiver aberto)
function ctAbaEmpenhos(aba){ CTS.abaEmp = { ct: CTS.detalhe, aba }; renderContratos(); }

/* ---------------- v6.42 · fila "Empenhos a associar" ----------------
 * Como "Associar pagamentos ao benefício": a lista de associações (uma por UG + fornecedor, 25 por página) e, em cada
 * uma, o formulário (tela própria) com a caixa do fornecedor, a tabela de todos os empenhos e a escolha do contrato de
 * cada um (o provável — único contrato conhecido — já vem escolhido). O que ficar sem escolha continua na fila.
 * Sem contrato: naturezas típicas de contrato sem contrato do fornecedor na UG (só aponta). Mesmos dados da tela do
 * contrato (a execução já lida e as decisões): nenhuma leitura nova. */
function ctAbrirFila(){ CTS.fila = CTS.fila || { aba: 'associar', unidade: '', busca: '', pagina: 1 }; CTS.detalhe = null; renderContratos(); window.scrollTo(0, 0); }
function ctFecharFila(){ CTS.fila = null; renderContratos(); }
function ctVoltarLista(){ CTS.fila = null; CTS.detalhe = null; renderContratos(); }
function ctFilaAba(a){ CTS.fila.aba = a; CTS.fila.pagina = 1; ctDesenharFila(); }
function ctFilaFiltro(campo, v){ CTS.fila[campo] = v; CTS.fila.pagina = 1; ctDesenharFila(); }
let ctFilaBuscaT = null;
function ctFilaBuscar(inp){ clearTimeout(ctFilaBuscaT); const v = inp.value; ctFilaBuscaT = setTimeout(() => { CTS.fila.busca = v; CTS.fila.pagina = 1; ctDesenharFila(); }, 250); }   // o cartão devolve o foco ao campo
function ctFilaPagina(n){ CTS.fila.pagina = n; ctDesenharFila(); }
// data (AAAA-MM-DD, no fuso da pessoa) de um carimbo do Firestore, Date ou texto
const ctDataISO = x => { if(!x) return null; const d = x.toDate ? x.toDate() : new Date(x); return isNaN(d) ? null : d.toLocaleDateString('sv-SE'); };
const ctUnidadeDaUG = ug => (unidadeDaExecucao(ug, null, CTS.ano) || {}).unidade || '';
// a fila calculada (execução + base + decisões), no escopo da pessoa
function ctFilaCalculada(){
  const b = CTS.base, x = CTS.exec;
  if(typeof CG !== 'undefined' && CG.docs && !b.contratos.some(ct => ct.gov)) ctGov(b.contratos);
  const fila = ctFilaEmpenhos(b.contratos, x ? x.empenhos : [], ctProcessoGov, x ? x.decisoes : {}, ctCabeEmpenho);
  const vis = unidadesVisiveisOrc(), noEscopo = g => !vis || vis.includes(ctUnidadeDaUG(g.ug));
  return { associar: fila.associar.filter(noEscopo), semContrato: fila.semContrato.filter(noEscopo) };
}
async function ctDesenharFila(tok){
  const el = document.getElementById('ctFila'), b = CTS.base;
  if(!el || !b || !CTS.fila) return;
  let x;
  try { x = await ctExecucaoDoAno(b.ano); }
  catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(typeof CG !== 'undefined' && !CG.docs){ try { await cgCarregar(); } catch(e){ /* sem o processo */ } }
  if((tok != null && tok !== CTS.desenho) || !document.getElementById('ctFila') || !CTS.fila) return;
  const fila = ctFilaCalculada(), f = CTS.fila, termo = normalizarTexto(f.busca || '');
  const passa = g => (!f.unidade || ctUnidadeDaUG(g.ug) === f.unidade)
    && (!termo || normalizarTexto(`${g.nome} ${g.fav} ${g.nes.map(n => TG.numeroCurtoNE((n.e || n).ne)).join(' ')}`).includes(termo));
  const unidades = [...new Set([...fila.associar, ...fila.semContrato].map(g => ctUnidadeDaUG(g.ug)).filter(Boolean))].sort((a, c) => nomeUnidade(a).localeCompare(nomeUnidade(c)));
  const nn = l => l.reduce((s, g) => s + g.nes.length, 0);
  el.innerHTML = htmlCtFila({ f, ano: b.ano, temExecucao: !!(x && x.lote), associar: fila.associar.filter(passa), semContrato: fila.semContrato.filter(passa),
    total: { associar: nn(fila.associar), sem: nn(fila.semContrato) },
    unidades, unidadeDe: ctUnidadeDaUG, podeDecidir: podeDecidirVinculo(), dadosAte: x ? ctDadosAte(x) : null });
}
// até quando vão os dados da execução (o último dia com lançamento) e quando foram importados
function ctDadosAte(x){
  if(x.ate === undefined) x.ate = x.empenhos.reduce((m, e) => e.ultimoDia > m ? e.ultimoDia : m, '') || null;
  return { dia: x.ate, em: x.lote ? ctDataISO(x.lote.em) : null };
}
// uma associação: o formulário com a caixa do fornecedor e a tabela de todos os empenhos (no padrão de "Associar pagamentos")
function ctAssociarGrupo(k){
  const g = ctFilaCalculada().associar.find(y => y.k === k);
  if(!g) return;
  CTS.grupo = g;
  abrirFormModal({
    titulo: 'Associar empenhos a contratos', trilha: 'Associar',
    largo: true,
    antes: htmlCtResumoGrupo(g, ctUnidadeDaUG),
    corpo: htmlCtAssociarGrupo(g),
    textoSalvar: 'Salvar associações',
    aoSalvar: async () => {
      const mapa = {}; let n = 0, nenhum = 0;
      document.querySelectorAll('#ctAssoc tbody select').forEach(sel => {
        const v = sel.value, ne = sel.dataset.ne, cands = JSON.parse(sel.dataset.cands);
        if(!v) return;
        if(v === '-'){ nenhum++; cands.forEach(kc => { const [ug, cc] = kc.split('|'); mapa[`${ne}|${ug}|${cc}`] = 'nao'; }); }
        else { n++; const [ug, cc] = v.split('|'); mapa[`${ne}|${ug}|${cc}`] = 'sim'; }
      });
      if(!Object.keys(mapa).length) throw new Error('Escolha o contrato de ao menos um empenho (ou “Nenhum destes”).');
      const ano = EXERCICIO.ano;
      await Repo.contratos.decidirVinculos(ano, mapa);
      await ctDecisoes(ano);
      CTS.dec.d = { ...CTS.dec.d, ...mapa };
      if(CTS.exec && CTS.exec.ano === ano) CTS.exec.decisoes = CTS.dec.d;
      const resta = g.nes.length - n - nenhum;
      fecharFormModal();
      mostrarToast(`${n} empenho(s) associado(s)${nenhum ? `, ${nenhum} descartado(s)` : ''}.${resta ? ` ${resta} continua(m) na fila.` : ''}`);
      ctDesenharFila();
    },
  });
}
// o contrato escolhido em "Aplicar a todos" vai para os empenhos que o têm entre os candidatos (só na tela; grava no Salvar)
function ctAplicarATodos(v){
  document.querySelectorAll('#ctAssoc tbody select').forEach(sel => { if(!v) return; if(v === '-' || JSON.parse(sel.dataset.cands).includes(v)) sel.value = v; });
}
async function ctGravarDecisoes(mapa, msg){
  const ano = EXERCICIO.ano;
  if(!Object.keys(mapa).length) return;
  try {
    await Repo.contratos.decidirVinculos(ano, mapa);
    await ctDecisoes(ano);
    CTS.dec.d = { ...CTS.dec.d, ...mapa };
    if(CTS.exec && CTS.exec.ano === ano) CTS.exec.decisoes = CTS.dec.d;
    mostrarToast(msg);
    ctRedesenharAposDecisao();
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}
// escolher o contrato de um empenho (cc = 'ug|código') ou nenhum ('' = descarta todos os candidatos)
async function ctFilaDecidir(ne, ctsJson, escolha){
  const cands = JSON.parse(ctsJson), mapa = {};
  cands.forEach(k => { const [ug, cc] = k.split('|'); if(!escolha) mapa[`${ne}|${ug}|${cc}`] = 'nao'; else if(k === escolha) mapa[`${ne}|${ug}|${cc}`] = 'sim'; });
  await ctGravarDecisoes(mapa, escolha ? 'Empenho associado ao contrato.' : 'Sugestões descartadas.');
}
// depois de uma decisão: a tela aberta (fila, contrato ou detalhe do empenho)
function ctRedesenharAposDecisao(){
  if(paginaAtual === 'contratos'){ if(CTS.fila && !CTS.detalhe) ctDesenharFila(); else renderContratos(); }
  else if(typeof renderTelaTG === 'function') renderTelaTG();
}
// contrato aberto: confirmar de uma vez os empenhos prováveis (o único contrato conhecido do fornecedor na UG)
async function ctConfirmarProvaveis(){
  const b = CTS.base, x = CTS.exec;
  if(!b || !x || !CTS.detalhe) return;
  const l = ctVinculos(b, x).porContrato.get(CTS.detalhe) || [], mapa = {};
  l.filter(y => y.via === 'provavel').forEach(y => { mapa[ctChaveVinculo(y.e.ne, y.ct)] = 'sim'; });
  await ctGravarDecisoes(mapa, `${Object.keys(mapa).length} empenho(s) confirmado(s) no contrato.`);
}
// detalhe do empenho: o contrato escolhido no dropdown (ou "Nenhum destes")
// v6.42.1: pede a confirmação (diálogo) antes de gravar
function ctEscolherContrato(ne, ctsJson, idSel){
  const sel = document.getElementById(idSel);
  if(!sel || !sel.value){ mostrarToast('Escolha o contrato do empenho.', true); return; }
  const v = sel.value, nenhum = v === '-', nome = sel.options[sel.selectedIndex].textContent.trim(), curto = TG.numeroCurtoNE(ne);
  abrirDialogo({ sobre: 'Contrato do empenho',
    titulo: nenhum ? `O empenho ${curto} não é de nenhum destes contratos?` : `O empenho ${curto} é do contrato ${nome}?`,
    acoes: [{ rotulo: nenhum ? 'Descartar as sugestões' : `Associar ao contrato ${nome}`, destaque: !nenhum, perigo: nenhum, acao: () => ctFilaDecidir(ne, ctsJson, nenhum ? '' : v) }] });
}
