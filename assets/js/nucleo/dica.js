/* ================= Dicas no estilo do GEDI (v6.46) =================
 * Troca a dica nativa do navegador (o "title", cinza, com atraso e sem estilo) por uma dica do GEDI em todo o site:
 * grafite, texto branco sem negrito, cantos arredondados e uma seta para o elemento. Sempre inteira na tela: perto das
 * bordas, desloca-se para o centro (a seta continua apontando o gatilho); sem espaço em cima, vai para baixo. Vale para qualquer elemento com title, sem
 * mudar as telas. Mouse: aparece depois de ~0,35 s parado; teclado: ao focar. Some ao sair, ao clicar, ao rolar ou com Esc.
 * Enquanto a dica do GEDI está aberta, o title fica vazio (para a nativa não aparecer junto) e volta ao fechar.
 * Telas de toque não têm "passar o mouse": nelas, o title segue como está (os leitores de tela também o leem). */
(function(){
  if(typeof document === 'undefined') return;
  let el = null, alvo = null, titulo = '', espera = null;
  const ATRASO = 350;
  const caixa = () => {
    if(!el){ el = document.createElement('div'); el.id = 'gediDica'; el.className = 'gedi-dica'; el.setAttribute('role', 'tooltip'); el.hidden = true; document.body.appendChild(el); }
    return el;
  };
  function mostrar(a){
    const t = a.getAttribute('title'); if(!t || !t.trim()) return;
    esconder();
    alvo = a; titulo = t; a.setAttribute('title', ''); a.setAttribute('aria-describedby', 'gediDica');
    const d = caixa(); d.textContent = t; d.hidden = false; d.classList.remove('baixo');
    const r = a.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, m = 8;
    let x = r.left + r.width / 2 - w / 2; x = Math.max(m, Math.min(x, window.innerWidth - w - m));
    let y = r.top - h - 10;
    if(y < m){ y = r.bottom + 10; d.classList.add('baixo'); }   // sem espaço em cima: embaixo
    y = Math.max(m, Math.min(y, window.innerHeight - h - m));    // e nunca fora da tela
    d.style.left = `${Math.round(x)}px`; d.style.top = `${Math.round(y)}px`;
    d.style.setProperty('--seta-x', `${Math.round(Math.max(12, Math.min(w - 12, r.left + r.width / 2 - x)))}px`);
  }
  function esconder(){
    clearTimeout(espera); espera = null;
    if(alvo){ if(alvo.getAttribute('title') === '') alvo.setAttribute('title', titulo); alvo.removeAttribute('aria-describedby'); }
    alvo = null; titulo = '';
    if(el) el.hidden = true;
  }
  const comTitulo = n => n && n.closest ? n.closest('[title]:not(svg [title]):not(iframe)') : null;
  document.addEventListener('pointerover', e => {
    if(e.pointerType === 'touch') return;
    const a = comTitulo(e.target);
    if(a === alvo) return;
    if(!a){ if(alvo) esconder(); clearTimeout(espera); return; }
    clearTimeout(espera);
    if(alvo) esconder();
    espera = setTimeout(() => mostrar(a), ATRASO);
  });
  document.addEventListener('pointerout', e => {
    const a = comTitulo(e.target); if(!a) return;
    if(e.relatedTarget && a.contains(e.relatedTarget)) return;
    if(a === alvo || !alvo){ esconder(); }
  });
  document.addEventListener('focusin', e => { const a = comTitulo(e.target); if(a && a === e.target && a.matches(':focus-visible')) mostrar(a); });
  document.addEventListener('focusout', () => esconder());
  document.addEventListener('pointerdown', () => esconder(), true);
  document.addEventListener('scroll', () => esconder(), true);
  document.addEventListener('keydown', e => { if(e.key === 'Escape' && alvo) esconder(); });
  window.addEventListener('blur', () => esconder());
  window.addEventListener('resize', () => esconder());
})();
