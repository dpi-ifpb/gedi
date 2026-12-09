/* ================= Caixas de filtros recolhíveis =================
 * Toda caixa de filtros (.filter-bar) ganha, acima dela, o botão redondo só com o ícone de controles deslizantes
 * (com o número de filtros em uso), à direita, logo antes da tabela, que mostra ou oculta a caixa. A linha de contagem/fonte dos dados que vem
 * logo depois da caixa (.result-count) sobe para a mesma linha, à esquerda. "Limpar filtros" também é link. A caixa começa oculta, a menos que já tenha algum filtro em uso — o caso de
 * um filtro que vem da tela anterior (ex.: a origem do crédito ao abrir um detalhe do Panorama). Oculta, ela
 * mostra ao lado do botão o resumo dos filtros em uso. A escolha de mostrar ou ocultar vale enquanto a pessoa
 * estiver na tela; ao entrar de novo, volta ao padrão. Caixas que não são filtros (ex.: acrescentar coluna na
 * Peça) levam a classe .filtro-fixo e ficam como estão.
 * Funciona para qualquer tela, sem mudar o código dela: um observador prepara as caixas a cada desenho.
 */
const FILTROS_ESCOLHA = {};   // chave da caixa → true (mostrar) / false (ocultar), escolhida pela pessoa nesta tela
const ICONE_FILTROS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'
  + '<path d="M6 3v3.2M6 10.8V21M12 3v9.2M12 16.8V21M18 3v5.2M18 12.8V21"/>'
  + '<circle cx="6" cy="8.5" r="2.3" fill="currentColor" stroke="none"/><circle cx="12" cy="14.5" r="2.3" fill="currentColor" stroke="none"/><circle cx="18" cy="10.5" r="2.3" fill="currentColor" stroke="none"/></svg>';

// filtros em uso numa caixa: [{ rotulo, valor }]. Seleção diferente da primeira opção, texto preenchido,
// caixas de seleção múltipla com algo marcado.
function filtrosEmUso(bar){
  const usados = [];
  bar.querySelectorAll('.filter-field').forEach(campo => {
    const rot = (campo.querySelector('label') || {}).textContent || '';
    const sel = campo.querySelector('select'), txt = campo.querySelector('input[type="search"], input[type="text"], input:not([type])');
    const marcados = [...campo.querySelectorAll('.multiselect input[type="checkbox"]:checked')];
    const combo = campo.querySelector('.combo-multi');
    if(combo && typeof COMBOS !== 'undefined' && COMBOS[combo.id]){
      const v = COMBOS[combo.id].valores;
      if(v.length) usados.push({ rotulo: rot.trim(), valor: v.length <= 4 ? v.join(', ') : `${v.length} selecionadas` });
      return;
    }
    if(sel && !sel.disabled && sel.selectedIndex > 0) usados.push({ rotulo: rot.trim(), valor: sel.options[sel.selectedIndex].text.trim() });
    else if(txt && txt.value.trim()) usados.push({ rotulo: rot.trim(), valor: txt.value.trim() });
    else if(marcados.length) usados.push({ rotulo: rot.trim(), valor: marcados.length === 1 ? marcados[0].parentElement.textContent.trim() : `${marcados.length} selecionadas` });
  });
  return usados;
}
// a mesma caixa, de um desenho para outro: a tela e os campos que ela tem
function chaveDaCaixa(bar){
  const ids = [...bar.querySelectorAll('select, input')].map(x => x.id).filter(Boolean).slice(0, 4).join(',');
  return `${typeof paginaAtual !== 'undefined' ? paginaAtual : ''}:${ids}`;
}
function desenharCabFiltros(bar){
  const cab = bar.previousElementSibling;
  if(!cab || !cab.classList.contains('filtros-cab')) return;
  const usados = filtrosEmUso(bar), aberta = !bar.hidden;
  const bt = cab.querySelector('.filtros-botao');
  bt.setAttribute('aria-expanded', String(aberta));
  bt.title = aberta ? 'Ocultar os filtros' : 'Mostrar os filtros';
  bt.querySelector('.filtros-n').textContent = usados.length || '';
  bt.querySelector('.filtros-n').hidden = !usados.length;
  const res = cab.querySelector('.filtros-resumo');
  res.textContent = !aberta && usados.length ? usados.map(u => `${u.rotulo}: ${u.valor}`).join(' · ') : '';
}
function alternarFiltros(bt){
  const bar = bt.closest('.filtros-cab').nextElementSibling;
  bar.hidden = !bar.hidden;
  FILTROS_ESCOLHA[chaveDaCaixa(bar)] = !bar.hidden;
  desenharCabFiltros(bar);
  if(!bar.hidden){ const c = bar.querySelector('select, input, button'); if(c) c.focus({ preventScroll: true }); }
}
let filtrosSeq = 0;
function prepararFiltros(raiz){
  (raiz || document).querySelectorAll('.filter-bar:not(.filtro-fixo):not([data-recolhivel])').forEach(bar => {
    if(!bar.querySelector('select, input')) return;
    bar.dataset.recolhivel = '1';
    if(!bar.id) bar.id = 'filtros' + (++filtrosSeq);
    const cab = document.createElement('div');
    cab.className = 'filtros-cab';
    cab.innerHTML = `<span class="filtros-resumo"></span><button type="button" class="filtros-botao" aria-label="Filtros" aria-controls="${bar.id}" onclick="alternarFiltros(this)">${ICONE_FILTROS}<span class="filtros-n" hidden></span></button>`;
    bar.before(cab);
    // a contagem/fonte dos dados logo depois da caixa vai para a mesma linha do link, à esquerda
    const cont = bar.nextElementSibling;
    if(cont && cont.classList.contains('result-count')) cab.prepend(cont);
    const escolha = FILTROS_ESCOLHA[chaveDaCaixa(bar)];
    bar.hidden = escolha === undefined ? !filtrosEmUso(bar).length : !escolha;
    desenharCabFiltros(bar);
    // seleção múltipla e campos que não redesenham a tela: atualiza o contador
    bar.addEventListener('change', () => desenharCabFiltros(bar));
  });
}
// ao entrar numa tela, as caixas voltam ao padrão (ocultas, ou abertas se já houver filtro em uso)
function filtrosNovaTela(pagina){ Object.keys(FILTROS_ESCOLHA).filter(k => k.startsWith(pagina + ':')).forEach(k => delete FILTROS_ESCOLHA[k]); }
(function(){
  const main = document.querySelector('.main');
  if(!main || typeof MutationObserver !== 'function') return;
  let pendente = false;
  new MutationObserver(() => { if(pendente) return; pendente = true; queueMicrotask(() => { pendente = false; prepararFiltros(main); }); })
    .observe(main, { childList: true, subtree: true });
  prepararFiltros(main);
})();
