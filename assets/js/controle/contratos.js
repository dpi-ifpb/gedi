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
      definirTrilha('contratos', 'ctVoltar()', [{ rotulo: ct.num || ct.cc, titulo: `Contrato ${ct.num || ct.cc}` }]);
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
  el.innerHTML = htmlContratos({ ...vm, lista, r: ctResumo(lista, b.ate), porCat, gov, soGov,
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
  el.innerHTML = htmlCtEmpenhos(ct, lig, { ano: b.ano, temExecucao: !!(x && x.lote), podeDecidir: podeDecidirVinculo(), aba: CTS.abaEmp && CTS.abaEmp.ct === ct.ug + '|' + ct.cc ? CTS.abaEmp.aba : null });
}
// confirmar ou descartar uma sugestão (da tela do contrato ou do detalhe do empenho)
async function ctDecidirVinculo(ne, ug, cc, d){
  const ano = EXERCICIO.ano, chave = `${ne}|${ug}|${cc}`;
  try {
    await Repo.contratos.decidirVinculo(ano, chave, d);
    if(CTS.dec && CTS.dec.ano === ano) CTS.dec.d = { ...CTS.dec.d, [chave]: d };
    if(CTS.exec && CTS.exec.ano === ano) CTS.exec.decisoes = CTS.dec.d;
    mostrarToast(d === 'sim' ? 'Ligação confirmada.' : 'Sugestão descartada.');
    if(paginaAtual === 'contratos') renderContratos(); else if(typeof renderTelaTG === 'function') renderTelaTG();
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}
// do detalhe do empenho para o contrato (tela própria, com a trilha)
function ctAbrirDeFora(chave){ CTS.abrirDetalhe = chave; switchPage('contratos'); }
// seletor Associados / A confirmar (lembrado enquanto o mesmo contrato estiver aberto)
function ctAbaEmpenhos(aba){ CTS.abaEmp = { ct: CTS.detalhe, aba }; renderContratos(); }
