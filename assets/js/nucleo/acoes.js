/* ================= Ações de linha e confirmação (v6.42.1) =================
 * Regra do GEDI: nenhuma ação que grava é disparada de uma tela que não é visivelmente um formulário sem uma
 * confirmação. Em tabelas, a coluna de ações tem sempre título.
 *   - htmlAcoesLinha({ titulo, resumo, acoes }): com uma ação, o botão dela; com mais de uma, o ícone "Ações" (⋯),
 *     que abre o diálogo com as ações em texto. acoes: [{ rotulo, acao: 'código JS', destaque, perigo, ajuda }].
 *   - htmlBotaoConfirmar({ icone, rotuloIcone, titulo, resumo, rotulo, acao, perigo }): um ícone que abre o
 *     diálogo de confirmação (ex.: ✓ / ✕ de uma ligação).
 *   - abrirDialogo({ titulo, sobre, resumo, acoes }): o diálogo; cada ação em texto, mais "Cancelar". Fecha com Esc,
 *     com o fundo e com Cancelar. Escolher a ação é a confirmação. */
const ICO_ACOES = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
let DIALOGO_ACOES = [], DIALOGO_AO_FECHAR = null;
function abrirDialogo({ titulo, sobre, resumo, acoes, fechar, aoFechar }){
  fecharDialogo();
  DIALOGO_ACOES = acoes || []; DIALOGO_AO_FECHAR = aoFechar || null;
  const el = document.createElement('div');
  el.id = 'gediDialogo'; el.className = 'cg-modal-fundo dlg-fundo';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'gediDialogoTit');
  el.innerHTML = `<div class="cg-modal dlg">
      ${sobre ? `<p class="cg-modal-sobre">${escapeHtml(sobre)}</p>` : ''}
      <h2 id="gediDialogoTit">${escapeHtml(titulo)}</h2>
      ${resumo ? `<div class="dlg-resumo">${resumo}</div>` : ''}
      <div class="dlg-acoes"><button type="button" class="acao-btn secundario dlg-cancelar" onclick="fecharDialogo()">${escapeHtml(fechar || 'Cancelar')}</button>${
        // v6.42.1: os botões lado a lado, como no pé dos formulários: Cancelar/Fechar, as demais ações e a principal por último
        DIALOGO_ACOES.map((a, i) => [a, i]).sort((x, y) => (x[0].destaque ? 1 : 0) - (y[0].destaque ? 1 : 0)).map(([a, i]) => `<button type="button" class="acao-btn${a.destaque ? '' : ' secundario'}${a.perigo ? ' dlg-perigo' : ''}"${a.ajuda ? ` title="${escapeAttr(a.ajuda)}"` : ''} onclick="executarDialogo(${i})">${escapeHtml(a.rotulo)}</button>`).join('')}</div>
    </div>`;
  el.addEventListener('click', ev => { if(ev.target === el) fecharDialogo(); });
  document.body.appendChild(el);
  document.addEventListener('keydown', escDialogo);
  const b = el.querySelector('.dlg-acoes button:last-child'); if(b) b.focus();
}
function escDialogo(ev){ if(ev.key === 'Escape') fecharDialogo(); }
function fecharDialogo(){
  const el = document.getElementById('gediDialogo'); if(el) el.remove(); document.removeEventListener('keydown', escDialogo);
  const f = DIALOGO_AO_FECHAR; DIALOGO_AO_FECHAR = null; if(f) f();   // fechou sem escolher (Cancelar, Esc, fundo)
}
// confirmação que devolve uma Promise<boolean> (no lugar do confirm() do navegador)
function confirmarGedi({ titulo, texto, rotulo = 'Confirmar', perigo = false, sobre }){
  return new Promise(res => abrirDialogo({ titulo, sobre, resumo: texto ? `<p>${escapeHtml(texto).replace(/\n/g, '<br>')}</p>` : '',
    acoes: [{ rotulo, destaque: !perigo, perigo, acao: () => res(true) }], aoFechar: () => res(false) }));
}
function executarDialogo(i){
  const a = DIALOGO_ACOES[i];
  DIALOGO_AO_FECHAR = null;
  fecharDialogo();
  if(!a) return;
  if(typeof a.acao === 'function') a.acao(); else new Function(a.acao)();
}
// o diálogo guardado no próprio botão (JSON em data-dlg), aberto no clique
function abrirDialogoDe(bt){ try { abrirDialogo(JSON.parse(bt.dataset.dlg)); } catch(e){ console.warn('diálogo:', e); } }
function htmlAcoesLinha({ titulo, sobre, resumo, acoes }){
  const l = (acoes || []).filter(Boolean);
  if(!l.length) return '';
  if(l.length === 1 && !l[0].confirmar) return `<div class="linha-acoes"><button type="button" class="linha-btn${l[0].destaque ? ' destaque' : ''}${l[0].perigo ? ' perigo' : ''}" onclick="${escapeAttr(l[0].acao)}">${escapeHtml(l[0].rotulo)}</button></div>`;
  // menu de ações: o botão de saída é "Fechar" (para não confundir com uma ação "Cancelar a demanda")
  const dlg = { titulo, sobre, resumo, fechar: 'Fechar', acoes: l.map(({ rotulo, acao, destaque, perigo, ajuda }) => ({ rotulo, acao, destaque, perigo, ajuda })) };
  return `<div class="linha-acoes"><button type="button" class="acoes-ic" title="Ações: ${escapeAttr(l.map(a => a.rotulo).join(', '))}" aria-label="Ações" aria-haspopup="dialog" data-dlg="${escapeAttr(JSON.stringify(dlg))}" onclick="abrirDialogoDe(this)">${ICO_ACOES}</button></div>`;
}
function htmlBotaoConfirmar({ icone, classe = '', rotuloIcone, titulo, sobre, resumo, rotulo, acao, perigo }){
  const dlg = { titulo, sobre, resumo, acoes: [{ rotulo, acao, destaque: !perigo, perigo }] };
  return `<button type="button" class="${classe}" title="${escapeAttr(rotuloIcone)}" aria-label="${escapeAttr(rotuloIcone)}" aria-haspopup="dialog" data-dlg="${escapeAttr(JSON.stringify(dlg))}" onclick="abrirDialogoDe(this)">${icone}</button>`;
}
