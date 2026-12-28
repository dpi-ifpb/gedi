/* ================= Cartão das tabelas (estrutura base das listas, v6.21) =================
 * Toda caixa de filtros (.filter-bar) vira um cartão com a tabela que vem depois dela:
 *   cabeçalho  — à esquerda, o resumo do conteúdo (.result-count: "25 grupos de observação · 924 pagamentos…");
 *                à direita, o botão Filtro (com o número de filtros em uso);
 *   filtros    — a caixa, numa faixa dentro do cartão, com os campos no estilo dos formulários ocupando a largura
 *                toda; abre e fecha pelo botão Filtro; começa oculta, a menos que já tenha filtro em uso (ex.: um
 *                filtro que vem da tela anterior); os filtros em uso aparecem só no número do botão (e na dica dele);
 *   tabela     — o .panel / .tabela-wrap que vem logo depois (a linha de títulos é a de sempre);
 *   rodapé     — a paginação da tela (.tb-rodape: "1 – 100 de 924 ‹ ›"), quando há.
 * Busca (v6.23): fica na faixa de filtros, como primeiro campo. Se a tela tem o seu campo de busca (um input cujo id
 * termina em "Busca"), é ele — e a busca vale para todos os dados, não só para a página aberta. Se não tem, o cartão
 * acrescenta um campo "Buscar" que esconde as linhas da tabela sem o texto (sem diferenciar acentos e maiúsculas).
 * Ao digitar, a tela pode redesenhar: o foco e o cursor voltam ao campo.
 * Painel de resumo (v6.30): uma caixa com data-painel="id" ganha, ao lado do Filtro, o botão Visualizar (olho). O
 * elemento com esse id (desenhado depois da tabela) vai para dentro do cartão, entre os filtros e a tabela, e abre e
 * fecha pelo botão (começa fechado). Se a tela não desenhou o elemento, o botão fica desabilitado, com a dica de
 * data-painel-dica.
 * Caixas que não são filtros (ex.: acrescentar coluna na Peça) levam .filtro-fixo e ficam como estão.
 * Funciona para qualquer tela, sem mudar o código dela: um observador monta os cartões a cada desenho. A escolha
 * de mostrar os filtros e o texto buscado valem enquanto a pessoa estiver na tela; ao entrar de novo, voltam ao padrão.
 */
const FILTROS_ESCOLHA = {};   // chave da caixa → true (mostrar) / false (ocultar), escolhida pela pessoa nesta tela
const BUSCA_TEXTO = {};       // chave da caixa → texto da busca nas linhas (quando a tela não tem campo de busca)
const PAINEL_ESCOLHA = {};    // chave da caixa → true (mostrar o painel de resumo), escolhida pela pessoa nesta tela
const ICONE_VER = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
// v6.44 · botão Imprimir (entre Visualizar e Filtro): a caixa com data-imprimir="funcao" chama a função da tela, que
// gera o PDF com todos os registros dos filtros. data-imprimir-off="dica": o botão fica desabilitado, com a dica.
const ICONE_IMPRIMIR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3.5h10V8"/><rect x="3.5" y="8" width="17" height="8.5" rx="2"/><path d="M7 13.5h10V20.5H7z"/><path d="M17 11h.01"/></svg>';
async function imprimirDoCartao(bt){
  const bar = bt.closest('.tb-cartao').querySelector('.filter-bar'), fn = window[bar.dataset.imprimir];
  if(typeof fn !== 'function') return;
  bt.disabled = true; bt.classList.add('carregando');
  try { await fn(); }
  catch(e){ console.error(e); if(typeof mostrarToast === 'function') mostrarToast(e.message || 'Não foi possível gerar o PDF.', true); }
  finally { bt.disabled = false; bt.classList.remove('carregando'); }
}
// botão Visualizar: abre e fecha o painel de resumo do cartão
function alternarPainel(bt){
  const cartao = bt.closest('.tb-cartao'), bar = cartao.querySelector('.filter-bar');
  const painel = document.getElementById(bar.dataset.painel);
  if(!painel) return;
  painel.hidden = !painel.hidden;
  PAINEL_ESCOLHA[chaveDaCaixa(bar)] = !painel.hidden;
  bt.classList.toggle('on', !painel.hidden); bt.setAttribute('aria-expanded', String(!painel.hidden));
  bt.title = painel.hidden ? 'Mostrar o resumo' : 'Ocultar o resumo';
}
// campo de filtro que estava sendo digitado: se a tela redesenhar logo em seguida, o foco e o cursor voltam a ele
let DIGITANDO = null;   // { id, inicio, fim, t }
document.addEventListener('input', e => {
  const x = e.target;
  if(x && x.id && x.closest && x.closest('.filter-bar') && /^(text|search)$/.test(x.type || 'text')) DIGITANDO = { id: x.id, inicio: x.selectionStart, fim: x.selectionEnd, t: Date.now() };
}, true);
// ícone de filtro (v6.27): três trilhos com o botão em posições diferentes, como controles deslizantes
const ICONE_FILTROS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M3 6h3.5M11.5 6H21M3 12h10.5M18.5 12H21M3 18h5.5M13.5 18H21"/><circle cx="9" cy="6" r="2.5"/><circle cx="16" cy="12" r="2.5"/><circle cx="11" cy="18" r="2.5"/></svg>';

// filtros em uso numa caixa: [{ rotulo, valor }]. Seleção diferente da primeira opção, texto preenchido,
// caixas de seleção múltipla com algo marcado. O campo de busca conta à parte (fica no cabeçalho).
function filtrosEmUso(bar){
  const usados = [];
  bar.querySelectorAll('.filter-field').forEach(campo => {
    const rot = (campo.querySelector('label') || {}).textContent || '';
    const sel = campo.querySelector('select'), txt = campo.querySelector('input[type="search"], input[type="text"], input:not([type])');
    const marcados = [...campo.querySelectorAll('.multiselect input[type="checkbox"]:checked')];
    const smul = campo.querySelector('.smul');   // v6.43: em uso quando difere do padrão da tela
    if(smul && typeof SELMUL !== 'undefined' && SELMUL[smul.id]){
      const c = SELMUL[smul.id], v = c.valores, p = c.padrao;
      if(v.length !== p.length || v.some(x => !p.includes(x))) usados.push({ rotulo: rot.trim(), valor: textoSelecaoMultipla(smul.id) });
      return;
    }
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
  if(bar.dataset.chave) return bar.dataset.chave;   // fixada ao montar o cartão (antes de a busca ir para o começo)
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
  // v6.30.1: o cabeçalho não descreve os filtros em uso (atrapalhava o layout); o número no botão Filtro basta
  bt.title = (aberta ? 'Ocultar os filtros' : 'Mostrar os filtros') + (usados.length ? ` · em uso: ${usados.map(u => `${u.rotulo}: ${u.valor}`).join(' · ')}` : '');
}
function alternarFiltros(bt){
  const bar = bt.closest('.tb-cartao').querySelector('.filter-bar');
  bar.hidden = !bar.hidden;
  FILTROS_ESCOLHA[chaveDaCaixa(bar)] = !bar.hidden;
  desenharCabFiltros(bar);
  if(!bar.hidden){ const c = bar.querySelector('.filter-field select, .filter-field input, button'); if(c) c.focus({ preventScroll: true }); }
}

/* ---------- busca nas linhas (telas sem campo de busca próprio) ---------- */
function aoBuscarNasLinhas(input){
  const cartao = input.closest('.tb-cartao'), bar = cartao.querySelector('.filter-bar');
  BUSCA_TEXTO[chaveDaCaixa(bar)] = input.value;
  buscarNasLinhas(cartao, input.value);
}
// esconde as linhas que não têm o texto (as de total ficam)
function buscarNasLinhas(cartao, texto){
  const t = normalizarTexto(texto || '').trim();
  const corpo = cartao.querySelector('table tbody');
  const info = cartao.querySelector('.tb-busca-info');
  if(!corpo){ if(info) info.textContent = ''; return; }
  const linhas = [...corpo.rows].filter(r => !/^total\b/i.test((r.cells[0] ? r.cells[0].textContent : '').trim()));
  let n = 0;
  linhas.forEach(r => { const ok = !t || normalizarTexto(r.textContent).includes(t); r.hidden = !ok; if(ok) n++; });
  // zebra pelas linhas que ficaram à vista
  const tab = corpo.closest('table'); tab.classList.toggle('zb-js', !!t);
  let i = 0; [...corpo.rows].forEach(r => r.classList.toggle('zb-par', !!t && !r.hidden && (i++ % 2 === 1)));
  if(info) info.textContent = t ? `${n} de ${linhas.length} linha(s) com “${texto.trim()}”` : '';
  if(typeof paginarTabelaDe === 'function') paginarTabelaDe(corpo.closest('table'), 1);
}

/* ---------- montagem do cartão ---------- */
let filtrosSeq = 0;
function prepararFiltros(raiz){
  (raiz || document).querySelectorAll('.filter-bar:not(.filtro-fixo):not([data-recolhivel])').forEach(bar => {
    if(!bar.querySelector('select, input')) return;
    bar.dataset.recolhivel = '1';
    if(!bar.id) bar.id = 'filtros' + (++filtrosSeq);
    const k = chaveDaCaixa(bar);
    bar.dataset.chave = k;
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
    let campo = campoDeBusca(bar);
    cartao.innerHTML = `<div class="tb-cab">
        <div class="tb-resumo"></div>
        ${bar.dataset.painel ? (() => { const tem = !!document.getElementById(bar.dataset.painel), aberto = tem && !!PAINEL_ESCOLHA[k];
          return `<button type="button" class="tb-bt tb-bt-ver${aberto ? ' on' : ''}" aria-label="Visualizar o resumo" aria-controls="${escapeAttr(bar.dataset.painel)}" aria-expanded="${aberto}" ${tem ? '' : 'disabled'}
            title="${escapeAttr(tem ? (aberto ? 'Ocultar o resumo' : 'Mostrar o resumo') : (bar.dataset.painelDica || 'Nada para visualizar'))}" onclick="alternarPainel(this)">${ICONE_VER}</button>`; })() : ''}
        ${bar.dataset.imprimir ? (() => { const off = bar.dataset.imprimirOff;
          return `<button type="button" class="tb-bt tb-bt-imprimir" aria-label="Gerar PDF" ${off ? 'disabled' : ''} title="${escapeAttr(off || 'Gerar PDF com todos os registros dos filtros')}" onclick="imprimirDoCartao(this)">${ICONE_IMPRIMIR}</button>`; })() : ''}
        <button type="button" class="tb-bt tb-bt-filtro" aria-label="Filtros" aria-controls="${bar.id}" onclick="alternarFiltros(this)">${ICONE_FILTROS}<span class="filtros-n" hidden></span></button>
      </div><div class="tb-busca-info"></div>`;
    // a busca é o primeiro campo da faixa: o da tela ou, sem ele, um campo que busca nas linhas da tabela
    if(!campo && tabela){
      const f = document.createElement('div');
      f.className = 'filter-field filter-field-largo tb-busca-livre';
      f.innerHTML = `<label for="${bar.id}Busca">Buscar</label><input type="search" id="${bar.id}Busca" autocomplete="off" placeholder="Texto em qualquer coluna">`;
      bar.prepend(f);
      const input = f.querySelector('input');
      input.value = BUSCA_TEXTO[k] || '';
      input.addEventListener('input', () => aoBuscarNasLinhas(input));
    } else if(campo){
      const f = campo.closest('.filter-field');
      if(f){ f.classList.add('filter-field-largo'); bar.prepend(f); }
      campo = null;
    }
    if(cont) cartao.querySelector('.tb-resumo').appendChild(cont);
    cartao.appendChild(bar);
    const painel = bar.dataset.painel ? document.getElementById(bar.dataset.painel) : null;
    if(painel){ painel.classList.add('tb-painel'); painel.hidden = !PAINEL_ESCOLHA[k]; cartao.appendChild(painel); }
    if(tabela) cartao.appendChild(tabela);
    if(rodape) cartao.appendChild(rodape);
    if(!tabela) cartao.classList.add('tb-cartao-sem-tabela');
    if(tabela && BUSCA_TEXTO[k] && bar.querySelector('.tb-busca-livre')) buscarNasLinhas(cartao, BUSCA_TEXTO[k]);
    // a tela redesenhou enquanto se digitava num campo da faixa: o foco e o cursor voltam a ele
    if(DIGITANDO && Date.now() - DIGITANDO.t < 2000 && (!document.activeElement || document.activeElement === document.body)){
      const x = bar.querySelector('#' + CSS.escape(DIGITANDO.id));
      if(x){ x.focus({ preventScroll: true }); try { x.setSelectionRange(DIGITANDO.inicio, DIGITANDO.fim); } catch(e){} }
    }
    const escolha = FILTROS_ESCOLHA[k];
    bar.hidden = escolha === undefined ? !filtrosEmUso(bar).length : !escolha;
    desenharCabFiltros(bar);
    // seleção múltipla e campos que não redesenham a tela: atualiza o contador
    bar.addEventListener('change', () => desenharCabFiltros(bar));
  });
}
// ao entrar numa tela, as caixas voltam ao padrão (ocultas, ou abertas se já houver filtro em uso) e a busca é limpa
function filtrosNovaTela(pagina){
  [FILTROS_ESCOLHA, BUSCA_TEXTO, PAINEL_ESCOLHA].forEach(o => Object.keys(o).filter(k => k.startsWith(pagina + ':')).forEach(k => delete o[k]));
  DIGITANDO = null;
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
