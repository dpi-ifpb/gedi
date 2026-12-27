/* ================= Caixas de conteúdo (v6.24) =================
 * A área principal é branca; o conteúdo de cada título (N2 .titulo-n2; N3 .ig-h3 e equivalentes) fica numa caixa de
 * fundo bege (--bg), sem borda, logo abaixo do título. O título continua fora, com o fio de sempre.
 * Funciona para qualquer tela, sem mudar o código dela: um observador agrupa, a cada desenho, os elementos que vêm
 * depois de um título (até o próximo título; as notas .ig-nota do fim ficam fora) numa .caixa. Telas que já montam a sua
 * caixa (título seguido de .caixa) ficam como estão. Fora disso: popups, formulários e cartões. */
const CAIXA_TITULOS = '.titulo-n2, .ig-h3, .po-bloco-titulo, .exec-tit, .cad-section-head';
const CAIXA_FORA = '.caixa, .pnp-secao, .modal-overlay, .modal-card, form, .form-pagina, .tb-cartao, .pan-pop-card, .state-box, .kpi-card, [role="dialog"]';
function ehTituloDeCaixa(el){ return el && el.matches && el.matches(CAIXA_TITULOS); }
function prepararCaixas(raiz){
  raiz.querySelectorAll(CAIXA_TITULOS).forEach(t => {
    if(t.parentElement && t.parentElement.closest(CAIXA_FORA)) return;
    if(t.parentElement && t.parentElement.matches('.cad-section-head')) return;   // o título é o cabeçalho inteiro
    if(t.classList.contains('sem-caixa')) return;   // v6.42: conteúdo direto na seção (ex.: Empenhos do contrato)
    const prox = t.nextElementSibling;
    if(!prox || prox.classList.contains('caixa')) return;
    const grupo = [];
    for(let x = prox; x && !ehTituloDeCaixa(x); x = x.nextElementSibling) grupo.push(x);
    while(grupo.length && grupo[grupo.length - 1].classList.contains('ig-nota')) grupo.pop();   // notas ao pé ficam fora
    if(!grupo.length) return;
    const cx = document.createElement('div');
    cx.className = 'caixa caixa-auto';
    t.after(cx);
    grupo.forEach(x => cx.appendChild(x));
  });
}

/* ================= Caixas de dados (v6.42) =================
 * Os detalhes de uma entidade (contrato, empenho, obra…) numa caixa bege, no layout das Demandas: "RÓTULO: valor",
 * um por linha, com pares unidos por "·". htmlCaixaDados({ titulo, linhas: [[rótulo, valor HTML, id?], …], classe,
 * acordeao }) — linha falsa é pulada. Com acordeao (padrão), a caixa ganha a seta no canto superior direito: fechada,
 * mostra só o título ("Dados do empenho") e a seta para reabrir. Vem aberta; fechada, continua fechada nos redesenhos
 * da mesma tela enquanto a página estiver aberta. */
// v6.42.1: uma linha pode trazer vários pares lado a lado — [[rótulo, valor], [rótulo, valor]] —, que quebram para a
// linha de baixo quando não cabem.
// v6.42.2: as linhas de pares formam duas colunas alinhadas (o 2º par de todas começa no mesmo ponto) e vêm primeiro
// na caixa; depois, as linhas de um campo só, que ocupam a largura toda. No celular, uma coluna. A coluna da seta do acordeão (à direita) fica reservada: nenhum dado a invade.
function htmlCaixaDados({ titulo, linhas, classe = '', acordeao = true }){
  const par = ([rot, val, id]) => `<div class="campo"><span class="rot">${rot}</span><span class="val"${id ? ` id="${id}"` : ''}>${val}</span></div>`;
  const l = (linhas || []).filter(Boolean).map(x => Array.isArray(x[0])
    ? `<div class="campo-linha">${x.filter(Boolean).map(par).join('')}</div>` : par(x)).join('');
  const duas = (linhas || []).some(x => x && Array.isArray(x[0]));   // v6.42.2: pares em duas colunas alinhadas
  return `<div class="caixa dl-caixa ${classe}"${acordeao && titulo ? ` data-acordeao="${escapeAttr(titulo)}"` : ''}><dl class="dl-campos${duas ? ' cx-2col' : ''}">${l}</dl></div>`;
}
const CX_FECHADAS = new Set();
const ICO_ACORDEAO = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
const chaveAcordeao = cx => `${typeof paginaAtual !== 'undefined' ? paginaAtual : ''}:${cx.dataset.acordeao}`;
function prepararAcordeoes(raiz){
  raiz.querySelectorAll('.caixa[data-acordeao]').forEach(cx => {
    if(cx.querySelector(':scope > .cx-acord')) return;
    const tit = document.createElement('div');
    tit.className = 'cx-acord-tit'; tit.textContent = cx.dataset.acordeao;
    const bt = document.createElement('button');
    bt.type = 'button'; bt.className = 'cx-acord'; bt.innerHTML = ICO_ACORDEAO;
    bt.addEventListener('click', () => alternarAcordeao(cx));
    tit.addEventListener('click', () => alternarAcordeao(cx));
    cx.prepend(tit); cx.prepend(bt);
    marcarAcordeao(cx, CX_FECHADAS.has(chaveAcordeao(cx)));
  });
}
function marcarAcordeao(cx, fechada){
  cx.classList.toggle('cx-fechada', fechada);
  const bt = cx.querySelector(':scope > .cx-acord');
  if(bt){ bt.setAttribute('aria-expanded', String(!fechada)); bt.title = fechada ? `Abrir: ${cx.dataset.acordeao}` : `Recolher: ${cx.dataset.acordeao}`; bt.setAttribute('aria-label', bt.title); }
}
function alternarAcordeao(cx){
  const k = chaveAcordeao(cx), fechar = !cx.classList.contains('cx-fechada');
  if(fechar) CX_FECHADAS.add(k); else CX_FECHADAS.delete(k);
  marcarAcordeao(cx, fechar);
}
(function(){
  const raizes = () => [document.querySelector('.main'), document.getElementById('formModal')].filter(Boolean);
  if(typeof MutationObserver !== 'function') return;
  let pend = false;
  raizes().forEach(r => new MutationObserver(() => { if(pend) return; pend = true; queueMicrotask(() => { pend = false; raizes().forEach(prepararAcordeoes); }); })
    .observe(r, { childList: true, subtree: true }));
  raizes().forEach(prepararAcordeoes);
})();

(function(){
  const main = document.querySelector('.main');
  if(!main || typeof MutationObserver !== 'function') return;
  let pendente = false;
  new MutationObserver(() => { if(pendente) return; pendente = true; queueMicrotask(() => { pendente = false; prepararCaixas(main); }); })
    .observe(main, { childList: true, subtree: true });
  prepararCaixas(main);
})();
