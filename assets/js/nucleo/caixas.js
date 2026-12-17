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
(function(){
  const main = document.querySelector('.main');
  if(!main || typeof MutationObserver !== 'function') return;
  let pendente = false;
  new MutationObserver(() => { if(pendente) return; pendente = true; queueMicrotask(() => { pendente = false; prepararCaixas(main); }); })
    .observe(main, { childList: true, subtree: true });
  prepararCaixas(main);
})();
