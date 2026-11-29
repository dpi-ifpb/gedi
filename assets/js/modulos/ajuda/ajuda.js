/* ================= Ajuda · tela de Perguntas frequentes =================
 * Busca por texto + filtro por seção (chips). Perguntas agrupadas por seção, em sanfona.
 * Só aparecem as seções das telas que a pessoa vê no menu (FAQ_SECOES[].pagina).
 */
let ajudaFiltro = { busca: '', secao: '' };

const ajudaNorm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const ajudaTextoPuro = h => String(h || '').replace(/<[^>]+>/g, ' ');
function secoesAjuda(){ return FAQ_SECOES.filter(s => !s.pagina || podeVerPagina(s.pagina)); }

function renderAjuda(){
  const el = document.getElementById('contentAjuda');
  if(!el) return;
  const secoes = secoesAjuda();
  if(ajudaFiltro.secao && !secoes.some(s => s.id === ajudaFiltro.secao)) ajudaFiltro.secao = '';
  el.innerHTML = `
    <div class="ajuda-filtros">
      <div class="ajuda-busca">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14M20 20l-4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        <input type="search" id="ajudaBusca" placeholder="Buscar nas perguntas e respostas…" value="${escapeAttr(ajudaFiltro.busca)}" oninput="ajudaFiltro.busca=this.value; renderAjudaLista()" aria-label="Buscar nas perguntas frequentes">
      </div>
      <div class="ajuda-chips" role="group" aria-label="Filtrar por seção">
        ${[{ id: '', titulo: 'Todas as seções' }, ...secoes].map(s => `<button type="button" class="ajuda-chip ${ajudaFiltro.secao === s.id ? 'ativa' : ''}" aria-pressed="${ajudaFiltro.secao === s.id}" onclick="ajudaFiltro.secao='${s.id}'; renderAjuda()">${escapeHtml(s.titulo)}</button>`).join('')}
      </div>
    </div>
    <div class="result-count" id="ajudaContagem"></div>
    <div id="ajudaLista"></div>`;
  renderAjudaLista();
}

function renderAjudaLista(){
  const alvo = document.getElementById('ajudaLista');
  if(!alvo) return;
  const termos = ajudaNorm(ajudaFiltro.busca).split(/\s+/).filter(Boolean);
  const casa = q => !termos.length || termos.every(t => ajudaNorm(q.p + ' ' + ajudaTextoPuro(q.r)).includes(t));
  const marcar = txt => {
    let h = escapeHtml(txt);
    if(!termos.length) return h;
    // destaca os termos na pergunta, ignorando acentos
    const base = ajudaNorm(txt), marcas = new Array(txt.length).fill(false);
    termos.forEach(t => { let i = base.indexOf(t); while(i >= 0){ for(let k = i; k < i + t.length; k++) marcas[k] = true; i = base.indexOf(t, i + t.length); } });
    let out = '', aberto = false;
    [...txt].forEach((c, i) => {
      if(marcas[i] && !aberto){ out += '<mark>'; aberto = true; }
      if(!marcas[i] && aberto){ out += '</mark>'; aberto = false; }
      out += escapeHtml(c);
    });
    return out + (aberto ? '</mark>' : '');
  };
  let total = 0;
  const html = secoesAjuda().filter(s => !ajudaFiltro.secao || s.id === ajudaFiltro.secao).map(s => {
    const qs = s.perguntas.filter(casa);
    total += qs.length;
    if(!qs.length) return '';
    return `<section class="ajuda-secao">
      <h2 class="ajuda-secao-titulo">${escapeHtml(s.titulo)} <span>${qs.length}</span></h2>
      <div class="ajuda-itens">${qs.map(q => `
        <details class="ajuda-item" ${termos.length ? 'open' : ''}>
          <summary>${marcar(q.p)}</summary>
          <div class="ajuda-resposta">${q.r}</div>
        </details>`).join('')}</div>
    </section>`;
  }).join('');
  alvo.innerHTML = html || `<div class="panel" style="padding:24px 26px;"><p class="muted">Nenhuma pergunta encontrada. Tente outras palavras ou escolha "Todas as seções".</p>
    <p class="muted" style="margin-top:6px;">Não achou o que procurava? Escreva para <a href="mailto:dpi@ifpb.edu.br">dpi@ifpb.edu.br</a>.</p></div>`;
  document.getElementById('ajudaContagem').textContent = `${total} pergunta(s)${termos.length ? ` para "${ajudaFiltro.busca.trim()}"` : ''}`;
}
