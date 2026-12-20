/* ================= Contratos — estado e eventos =================
 * Financeiro → Contratos. Lê a base de contratos do exercício (Repo.contratos.base: contratos_base/{ano}, montada pela
 * conta do GEDI a partir dos relatórios "Contratos" e "Contratos e identificações" do Tesouro Gerencial), calcula os
 * números pelo modelo e desenha a lista ou, em tela própria com trilha, o detalhe de um contrato.
 * A mesma base alimenta os cartões e a tela "Contratos" do Panorama de Orçamento e Finanças (contratosDoPanorama).
 */
const CTS = { ano: null, base: undefined, erro: null, desenho: 0, detalhe: null, carregando: null,
  f: { unidade: '', cats: [], situacao: 'execucao', busca: '' } };   // a lista começa sempre nos contratos em execução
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
  if(!b){ definirTrilha('contratos', null, []); definirBarraIntegracoes('contratos', []); el.innerHTML = htmlSemContratos(ano); return; }
  const todos = contratosVisiveis(b);
  const vm = { base: b, f: CTS.f, unidadeDe: unidadeDoContrato };
  if(CTS.detalhe){
    const ct = todos.find(x => x.ug + '|' + x.cc === CTS.detalhe);
    if(ct){
      definirTrilha('contratos', 'ctVoltar()', [{ rotulo: ct.num || ct.cc }]);
      definirBarraIntegracoes('contratos', []);
      el.innerHTML = htmlContratoDetalhe(ct, vm);
      desenharContratoDetalhe(ct);
      return;
    }
    CTS.detalhe = null;
  }
  definirTrilha('contratos', null, []);
  definirBarraIntegracoes('contratos', [tagContratos(b)], podeVerPagina('integracoes') ? "switchPage('integracoes')" : null);
  const recorte = { parado: ct => ctParado(ct, b.ate), semano: ctSemAno }[CTS.f.situacao];
  let lista = ctFiltrar(todos, { ...CTS.f, situacao: recorte ? '' : CTS.f.situacao }, unidadeDoContrato);
  if(recorte) lista = lista.filter(recorte);
  lista.sort((x, y) => (y.n.aExecutar + y.n.executado) - (x.n.aExecutar + x.n.executado));
  const porCat = {}; todos.forEach(ct => { porCat[ct.cat] = (porCat[ct.cat] || 0) + 1; });
  el.innerHTML = htmlContratos({ ...vm, lista, r: ctResumo(lista, b.ate), porCat,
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
function ctLimpar(){ CTS.f = { unidade: '', cats: [], situacao: 'execucao', busca: '' }; renderContratos(); }
function ctAbrir(chave){ CTS.detalhe = chave; renderContratos(); const main = document.querySelector('.main'); if(main) main.scrollTop = 0; window.scrollTo(0, 0); }
function ctVoltar(){ CTS.detalhe = null; renderContratos(); }
