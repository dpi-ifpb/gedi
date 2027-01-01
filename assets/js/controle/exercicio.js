/* ================= Controle · exercício (ano) =================
 * Um só exercício para toda a ferramenta, escolhido na faixa do topo, antes do módulo.
 * As telas que dependem do ano o seguem: Panorama, Peça Orçamentária, Tesouro Gerencial, Financeiro,
 * Assistência Estudantil e Demandas (que mantém também a opção "Todos" no próprio filtro).
 * Nas demais, o seletor fica desabilitado. O ano escolhido vale até o fim da sessão: ao sair (ou ao trocar de
 * usuário), volta ao ano corrente, como todos os filtros.
 */
const EXERCICIO_CHAVE = 'gedi.exercicio';
const PAGINAS_COM_EXERCICIO = ['sobre', 'panorama', 'panoramaFin', 'peca', 'integracoes', 'dotacoes', 'creditos', 'execucoes', 'empenhos', 'balanco', 'lista', 'pagamentos', 'assistPanorama', 'beneficios'];
const EXERCICIO = { ano: (() => {
  try { const v = parseInt(sessionStorage.getItem(EXERCICIO_CHAVE), 10); if(v >= 2000 && v <= 2100) return v; } catch(e){}
  return new Date().getFullYear();
})() };

// exercícios oferecidos: o atual, o próximo e todos os que têm dados no GEDI
function anosDoExercicio(){
  const anos = new Set([new Date().getFullYear(), new Date().getFullYear() + 1, EXERCICIO.ano]);
  if(typeof IG !== 'undefined' && IG.lotes) IG.lotes.forEach(l => anos.add(Number(l.ano)));
  ['despesas', 'transferencias', 'pecas'].forEach(t => (TABELAS[t] || []).forEach(x => { if(x.ano) anos.add(Number(x.ano)); }));
  return [...anos].filter(a => a >= 2000 && a <= 2100).sort((a, b) => b - a);
}
function desenharSeletorExercicio(){
  const sel = document.getElementById('faixaAno');
  if(!sel) return;
  // no Início, o ano só vale para quem vê o orçamento (o Leitor de Obras não tem nada por exercício)
  const usa = PAGINAS_COM_EXERCICIO.includes(paginaAtual) && (paginaAtual !== 'sobre' || podeVerPagina('panorama'));
  sel.innerHTML = anosDoExercicio().map(a => `<option value="${a}"${a === EXERCICIO.ano ? ' selected' : ''}>${a}</option>`).join('');
  sel.disabled = !usa;
  sel.title = usa ? 'Exercício usado nas telas de orçamento' : 'Esta tela não depende do exercício';
  const ajuda = document.getElementById('faixaAnoAjuda');
  if(ajuda) ajuda.textContent = usa ? '' : 'Esta tela não depende do exercício.';
}
// leva o exercício ao estado de cada tela que o usa
function aplicarExercicio(){
  const ano = EXERCICIO.ano;
  if(typeof IG !== 'undefined') IG.ano = ano;
  if(typeof PAN !== 'undefined' && PAN.ano !== ano){ PAN.ano = ano; PAN.tela = 'resumo'; }
  if(typeof PECA !== 'undefined' && PECA.ano !== ano){ PECA.ano = ano; PECA.sel = null; PECA.novo = null; PECA.edicao = null; PECA.dot = null; PECA.dotLote = null; }
}
function mudarExercicio(v){
  const ano = parseInt(v, 10);
  if(!(ano >= 2000 && ano <= 2100)) return;
  EXERCICIO.ano = ano;
  try { sessionStorage.setItem(EXERCICIO_CHAVE, String(ano)); } catch(e){}
  aplicarExercicio();
  if(typeof listaFiltros !== 'undefined') listaFiltros.ano = String(ano);
  const render = { sobre: 'renderInicio', panorama: 'renderPanorama', peca: 'renderPeca', integracoes: 'renderIntegracoes', dotacoes: 'renderTelaTG', creditos: 'renderTelaTG', execucoes: 'renderTelaTG', empenhos: 'renderTelaTG', balanco: 'renderTelaTG', lista: 'renderLista', pagamentos: 'renderPagamentos', contratos: 'renderContratos', assistPanorama: 'renderAssistPanorama', beneficios: 'renderBeneficios' }[paginaAtual];
  if(render && typeof window[render] === 'function') window[render]();
  if(typeof avisoFaltaTG === 'function') avisoFaltaTG(paginaAtual);   // v6.52
  desenharSeletorExercicio();
}
