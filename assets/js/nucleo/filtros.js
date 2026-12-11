/* ================= Cartão das tabelas (estrutura base das listas, v6.21) =================
 * Toda caixa de filtros (.filter-bar) vira um cartão com a tabela que vem depois dela:
 *   cabeçalho  — à esquerda, o resumo do conteúdo (.result-count: "25 grupos de observação · 924 pagamentos…");
 *                à direita, os botões Filtro (com o número de filtros em uso) e Busca;
 *   filtros    — a caixa, numa faixa dentro do cartão, com os campos no estilo dos formulários ocupando a largura
 *                toda; abre e fecha pelo botão Filtro; começa oculta, a menos que já tenha filtro em uso (ex.: um
 *                filtro que vem da tela anterior); oculta, o cabeçalho mostra o resumo dos filtros em uso;
 *   tabela     — o .panel / .tabela-wrap que vem logo depois (a linha de títulos é a de sempre);
 *   rodapé     — a paginação da tela (.tb-rodape: "1 – 100 de 924 ‹ ›"), quando há.
 * Busca: o botão abre um campo no cabeçalho. Se a caixa de filtros tem um campo de busca da própria tela (um
 * input cujo id termina em "Busca"), ele sai da faixa e o campo do cabeçalho passa a preenchê-lo — a busca vale
 * para todos os dados, não só para a página aberta. Sem esse campo, a busca esconde as linhas da tabela que não
 * têm o texto (sem diferenciar acentos e maiúsculas).
 * Caixas que não são filtros (ex.: acrescentar coluna na Peça) levam .filtro-fixo e ficam como estão.
 * Funciona para qualquer tela, sem mudar o código dela: um observador monta os cartões a cada desenho. A escolha
 * de mostrar os filtros e o texto buscado valem enquanto a pessoa estiver na tela; ao entrar de novo, voltam ao padrão.
 */
const FILTROS_ESCOLHA = {};   // chave da caixa → true (mostrar) / false (ocultar), escolhida pela pessoa nesta tela
const BUSCA_TEXTO = {};       // chave da caixa → texto da busca nas linhas (quando a tela não tem campo de busca)
let BUSCA_FOCO = null;        // { k, t }: a busca que estava sendo digitada (volta o foco se a tela redesenhar logo em seguida)
const buscaEmFoco = k => !!BUSCA_FOCO && BUSCA_FOCO.k === k && Date.now() - BUSCA_FOCO.t < 2000;
const ICONE_FILTROS = '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h18l-7 8v6l-4-2v-4z"/></svg>';
const ICONE_BUSCA = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>';

// filtros em uso numa caixa: [{ rotulo, valor }]. Seleção diferente da primeira opção, texto preenchido,
// caixas de seleção múltipla com algo marcado. O campo de busca conta à parte (fica no cabeçalho).
function filtrosEmUso(bar){
  const usados = [];
  bar.querySelectorAll('.filter-field').forEach(campo => {
    if(campo.classList.contains('tb-busca-campo')) return;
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
// campo de busca da própria tela (o id termina em "Busca"): passa a ser preenchido pelo cabeçalho
const campoDeBusca = bar => [...bar.querySelectorAll('input')].find(i => /busca$/i.test(i.id) && i.type !== 'checkbox');

function desenharCabFiltros(bar){
  const cartao = bar.closest('.tb-cartao');
  if(!cartao) return;
  const usados = filtrosEmUso(bar), aberta = !bar.hidden;
  const bt = cartao.querySelector('.tb-bt-filtro');
  bt.setAttribute('aria-expanded', String(aberta));
  bt.classList.toggle('on', aberta);
  bt.title = aberta ? 'Ocultar os filtros' : 'Mostrar os filtros';
  bt.querySelector('.filtros-n').textContent = usados.length || '';
  bt.querySelector('.filtros-n').hidden = !usados.length;
  cartao.querySelector('.filtros-resumo').textContent = !aberta && usados.length ? usados.map(u => `${u.rotulo}: ${u.valor}`).join(' · ') : '';
}
function alternarFiltros(bt){
  const bar = bt.closest('.tb-cartao').querySelector('.filter-bar');
  bar.hidden = !bar.hidden;
  FILTROS_ESCOLHA[chaveDaCaixa(bar)] = !bar.hidden;
  desenharCabFiltros(bar);
  if(!bar.hidden){ const c = bar.querySelector('.filter-field:not(.tb-busca-campo) select, .filter-field:not(.tb-busca-campo) input, button'); if(c) c.focus({ preventScroll: true }); }
}

/* ---------- busca ---------- */
function abrirBusca(bt){
  const cartao = bt.closest('.tb-cartao'), caixa = cartao.querySelector('.tb-busca');
  if(!caixa.hidden){ fecharBusca(caixa.querySelector('.tb-busca-x')); return; }
  caixa.hidden = false; bt.classList.add('on');
  caixa.querySelector('input').focus();
}
function fecharBusca(x){
  const cartao = x.closest('.tb-cartao'), input = cartao.querySelector('.tb-busca input');
  cartao.querySelector('.tb-busca').hidden = true; cartao.querySelector('.tb-bt-busca').classList.remove('on');
  BUSCA_FOCO = null;
  if(input.value){ input.value = ''; aoBuscar(input, true); }
}
function aoBuscar(input, final){
  const cartao = input.closest('.tb-cartao'), bar = cartao.querySelector('.filter-bar'), k = chaveDaCaixa(bar);
  const campo = campoDeBusca(bar);
  if(campo){
    // a tela filtra os dados (e redesenha): o cabeçalho só preenche o campo dela
    BUSCA_FOCO = final ? null : { k, t: Date.now() };
    campo.value = input.value;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    campo.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  BUSCA_TEXTO[k] = input.value;
  buscarNasLinhas(cartao, input.value);
}
// sem campo de busca da tela: esconde as linhas que não têm o texto (as de total ficam)
function buscarNasLinhas(cartao, texto){
  const t = normalizarTexto(texto || '').trim();
  const corpo = cartao.querySelector('table tbody');
  const info = cartao.querySelector('.tb-busca-info');
  if(!corpo){ if(info) info.textContent = ''; return; }
  const linhas = [...corpo.rows].filter(r => !/^total\b/i.test((r.cells[0] ? r.cells[0].textContent : '').trim()));
  let n = 0;
  linhas.forEach(r => { const ok = !t || normalizarTexto(r.textContent).includes(t); r.hidden = !ok; if(ok) n++; });
  if(info) info.textContent = t ? `${n} de ${linhas.length} linha(s) com “${texto.trim()}”` : '';
}

/* ---------- montagem do cartão ---------- */
let filtrosSeq = 0;
function prepararFiltros(raiz){
  (raiz || document).querySelectorAll('.filter-bar:not(.filtro-fixo):not([data-recolhivel])').forEach(bar => {
    if(!bar.querySelector('select, input')) return;
    bar.dataset.recolhivel = '1';
    if(!bar.id) bar.id = 'filtros' + (++filtrosSeq);
    const k = chaveDaCaixa(bar);
    const cartao = document.createElement('section');
    cartao.className = 'tb-cartao';
    bar.before(cartao);
    // o que vem depois da caixa: o resumo, a tabela e a paginação
    let prox = bar.nextElementSibling;
    const cont = prox && prox.classList.contains('result-count') ? prox : null;
    if(cont) prox = prox.nextElementSibling;
    // a tabela: o .panel / .tabela-wrap logo depois, ou a área de conteúdo da tela que começa por ele (ex.: Funções)
    const ehTabela = e => !!e && (e.classList.contains('panel') || e.classList.contains('tabela-wrap')) && !!e.querySelector('table');
    const tabela = ehTabela(prox) || (prox && prox.tagName === 'DIV' && !prox.className && ehTabela(prox.firstElementChild)) ? prox : null;
    const rodape = tabela && tabela.nextElementSibling && tabela.nextElementSibling.classList.contains('tb-rodape') ? tabela.nextElementSibling : null;
    const campo = campoDeBusca(bar);
    const temBusca = !!(campo || tabela);
    const texto = campo ? campo.value : (BUSCA_TEXTO[k] || '');
    cartao.innerHTML = `<div class="tb-cab">
        <div class="tb-resumo"></div>
        <div class="tb-busca"${texto || buscaEmFoco(k) ? '' : ' hidden'}>${ICONE_BUSCA}<input type="search" aria-label="Buscar na tabela" placeholder="Buscar em todas as colunas" autocomplete="off">
          <button type="button" class="tb-busca-x" title="Fechar a busca" aria-label="Fechar a busca" onclick="fecharBusca(this)">×</button></div>
        <span class="filtros-resumo"></span>
        <button type="button" class="tb-bt tb-bt-filtro" aria-label="Filtros" aria-controls="${bar.id}" onclick="alternarFiltros(this)">${ICONE_FILTROS}<span class="filtros-n" hidden></span></button>
        ${temBusca ? `<button type="button" class="tb-bt tb-bt-busca${texto ? ' on' : ''}" aria-label="Busca" title="Buscar na tabela" onclick="abrirBusca(this)">${ICONE_BUSCA}</button>` : ''}
      </div><div class="tb-busca-info"></div>`;
    if(cont) cartao.querySelector('.tb-resumo').appendChild(cont);
    cartao.appendChild(bar);
    if(tabela) cartao.appendChild(tabela);
    if(rodape) cartao.appendChild(rodape);
    if(!tabela) cartao.classList.add('tb-cartao-sem-tabela');
    // o campo de busca da tela sai da faixa (continua lá, oculto, para a tela ler o valor)
    if(campo){ const f = campo.closest('.filter-field') || campo.parentElement; f.classList.add('tb-busca-campo'); }
    const input = cartao.querySelector('.tb-busca input');
    input.value = texto;
    input.addEventListener('input', () => aoBuscar(input, false));
    input.addEventListener('blur', () => setTimeout(() => { if(document.activeElement !== input && input.isConnected) BUSCA_FOCO = null; }, 0));
    input.addEventListener('keydown', e => { if(e.key === 'Escape') fecharBusca(input); });
    if(!campo && texto) buscarNasLinhas(cartao, texto);
    if(campo && campo.placeholder) input.placeholder = campo.placeholder;
    if(buscaEmFoco(k)){ BUSCA_FOCO.t = Date.now(); input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
    const escolha = FILTROS_ESCOLHA[k];
    bar.hidden = escolha === undefined ? !filtrosEmUso(bar).length : !escolha;
    desenharCabFiltros(bar);
    // seleção múltipla e campos que não redesenham a tela: atualiza o contador
    bar.addEventListener('change', () => desenharCabFiltros(bar));
  });
}
// ao entrar numa tela, as caixas voltam ao padrão (ocultas, ou abertas se já houver filtro em uso) e a busca é limpa
function filtrosNovaTela(pagina){
  [FILTROS_ESCOLHA, BUSCA_TEXTO].forEach(o => Object.keys(o).filter(k => k.startsWith(pagina + ':')).forEach(k => delete o[k]));
  BUSCA_FOCO = null;
}

// rodapé paginado das listas longas: "1 – 100 de 924 ‹ ›" (fn: a função da tela que troca a página)
function htmlRodapePaginado(pagina, porPagina, total, fn){
  if(total <= porPagina) return '';
  const paginas = Math.ceil(total / porPagina), de = (pagina - 1) * porPagina + 1, ate = Math.min(total, pagina * porPagina);
  return `<nav class="tb-rodape" aria-label="Páginas da tabela"><span>${fmtInt(de)} – ${fmtInt(ate)} de ${fmtInt(total)}</span>
    <button type="button" ${pagina <= 1 ? 'disabled' : ''} onclick="${fn}(${pagina - 1})" aria-label="Página anterior" title="Página anterior">‹</button>
    <button type="button" ${pagina >= paginas ? 'disabled' : ''} onclick="${fn}(${pagina + 1})" aria-label="Próxima página" title="Próxima página">›</button></nav>`;
}

(function(){
  const main = document.querySelector('.main');
  if(!main || typeof MutationObserver !== 'function') return;
  let pendente = false;
  new MutationObserver(() => { if(pendente) return; pendente = true; queueMicrotask(() => { pendente = false; prepararFiltros(main); }); })
    .observe(main, { childList: true, subtree: true });
  prepararFiltros(main);
})();
