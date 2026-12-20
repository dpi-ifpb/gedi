/* ================= Paginação das tabelas (v6.27) =================
 * Padrão de todo o GEDI: tabelas com mais de 25 linhas mostram 25 por vez, com o rodapé "1 – 25 de 924 ‹ ›" (v6.38; antes, 50).
 * Funciona em qualquer tela, sem mudar o código dela: um observador pagina, a cada desenho, as tabelas da área
 * principal. Ficam de fora: tabelas em formulários e popups, as que já têm paginação própria (rodapé da tela,
 * ex.: Pagamentos e Benefícios), as de edição (com campos), as dinâmicas (tabela dinâmica da Peça, árvore da
 * Estrutura) e as marcadas com .sem-paginacao. Linhas escondidas pela busca não contam; a ordenação refaz as páginas.
 */
const PAG_PADRAO = 25;
const PAG_ATUAL = {};   // chave da tabela → página
let pagSeq = 0;
const PAG_FORA = 'form, .form-pagina, .modal-overlay, .modal-card, [role="dialog"]';
function tabelaPaginavel(t){
  if(!t.tBodies || t.tBodies.length !== 1 || t.closest(PAG_FORA)) return false;
  if(t.matches('.sem-paginacao, .pivot-table') || t.querySelector('input:not([type=checkbox]), select, textarea, .tree-toggle')) return false;
  const caixa = t.closest('.panel, .tabela-wrap') || t, prox = caixa.nextElementSibling;
  if(prox && prox.classList.contains('tb-rodape') && !prox.classList.contains('tb-rodape-auto')) return false;   // paginação da própria tela
  const cartao = t.closest('.tb-cartao');
  if(cartao && cartao.querySelector('.tb-rodape:not(.tb-rodape-auto)')) return false;
  return true;
}
function pagIr(chave, pagina){
  PAG_ATUAL[chave] = pagina;
  const t = document.querySelector(`table[data-pag="${chave}"]`);
  if(t) paginarTabelaDe(t);
}
function paginarTabelaDe(t, pagina){
  if(!t || !tabelaPaginavel(t)) return;
  if(!t.dataset.pag) t.dataset.pag = 'pg' + (++pagSeq);
  const k = t.dataset.pag;
  if(pagina) PAG_ATUAL[k] = pagina;
  const linhas = [...t.tBodies[0].rows];
  const ehTotal = r => /^total\b/i.test((r.cells[0] ? r.cells[0].textContent : '').trim());   // linha de total no corpo: sempre visível
  const contam = linhas.filter(r => !r.hidden && r.style.display !== 'none' && !ehTotal(r));
  const caixa = t.closest('.panel, .tabela-wrap') || t;
  let rod = caixa.nextElementSibling && caixa.nextElementSibling.classList.contains('tb-rodape-auto') ? caixa.nextElementSibling : null;
  if(contam.length <= PAG_PADRAO){
    linhas.forEach(r => r.classList.remove('pag-fora'));
    if(rod) rod.remove();
    return;
  }
  const paginas = Math.ceil(contam.length / PAG_PADRAO);
  const p = Math.min(Math.max(1, PAG_ATUAL[k] || 1), paginas); PAG_ATUAL[k] = p;
  const de = (p - 1) * PAG_PADRAO, ate = p * PAG_PADRAO;
  linhas.forEach(r => r.classList.remove('pag-fora'));
  contam.forEach((r, i) => { if(i < de || i >= ate) r.classList.add('pag-fora'); });
  const html = htmlRodapePaginado(p, PAG_PADRAO, contam.length, `pagIr.bind(null, '${k}')`).replace('<nav class="tb-rodape"', '<nav class="tb-rodape tb-rodape-auto"');
  const tmp = document.createElement('div'); tmp.innerHTML = html;
  const novo = tmp.firstElementChild;
  if(!rod){ caixa.after(novo); }
  else if(rod.innerHTML !== novo.innerHTML){ rod.innerHTML = novo.innerHTML; }   // só muda o que mudou (evita laço do observador)
}
function paginarTabelas(raiz){ (raiz || document).querySelectorAll('.main table').forEach(t => paginarTabelaDe(t)); }
(function(){
  const main = document.querySelector('.main');
  if(!main || typeof MutationObserver !== 'function') return;
  let pendente = false;
  new MutationObserver(() => { if(pendente) return; pendente = true; queueMicrotask(() => { pendente = false; paginarTabelas(document); }); })
    .observe(main, { childList: true, subtree: true });
})();
