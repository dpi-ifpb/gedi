/* ================= Tabelas ordenáveis pela coluna =================
 * Em toda tabela de dados, o clique (ou Enter) no título de uma coluna ordena as linhas pelo conteúdo dela:
 * crescente, decrescente e de volta à ordem original. Números (R$, %, 1.234,56), datas (dd/mm/aaaa) e textos
 * (em ordem alfabética, sem diferenciar acentos e maiúsculas). O total (tfoot) fica no lugar. A ordem escolhida
 * continua quando a tela é redesenhada (ex.: ao trocar um filtro) e volta ao padrão ao entrar de novo na tela.
 * Ficam de fora as tabelas que não são uma lista simples de linhas: com linhas de detalhe (colspan), campos de
 * edição, mais de um corpo, ou marcadas com .sem-ordenacao. Tabelas com caixas de marcar por linha (ex.: escolher as
 * OBs a associar) ordenam se marcadas com .ordena-com-marcas: a marcação acompanha a linha.
 * Funciona para qualquer tela, sem mudar o código dela: um observador prepara as tabelas a cada desenho.
 */
const ORDEM_ESCOLHIDA = {};   // chave da tabela → { titulo da coluna, dir: 1 | -1 }

function valorDeOrdem(celula){
  const t = (celula ? celula.textContent : '').replace(/\s+/g, ' ').trim();
  if(!t || t === '—' || t === '-') return { vazio: true };
  let m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if(m) return { n: Number(m[3] + m[2] + m[1]) };
  const num = t.replace(/R\$|%|\s/g, '');
  if(/^-?[\d.]+(,\d+)?$/.test(num) && /\d/.test(num)) return { n: Number(num.replace(/\./g, '').replace(',', '.')) };
  return { s: t.toLocaleLowerCase('pt-BR') };
}
function compararCelulas(a, b){
  if(a.vazio || b.vazio) return a.vazio && b.vazio ? 0 : a.vazio ? 1 : -1;   // vazios sempre no fim
  if(a.n !== undefined && b.n !== undefined) return a.n - b.n;
  if(a.n !== undefined) return -1;
  if(b.n !== undefined) return 1;
  return a.s.localeCompare(b.s, 'pt-BR', { sensitivity: 'base', numeric: true });
}
// a mesma tabela, de um desenho para outro: a tela e a classe da tabela (a coluna é guardada pelo título,
// porque as colunas podem mudar com o filtro — ex.: os meses na tabela de Créditos)
function chaveDaTabela(tab){
  return `${typeof paginaAtual !== 'undefined' ? paginaAtual : ''}:${tab.className.replace(/\btab-ordenavel\b/, '').trim()}:${tab.tHead.rows.length}`;
}
const titulosDasColunas = tab => [...tab.tHead.rows[tab.tHead.rows.length - 1].cells].map(c => c.textContent.trim());
// a escolha guardada, com o índice da coluna na tabela atual (ou null se a coluna não existe mais)
function ordemDaTabela(tab){
  const e = ORDEM_ESCOLHIDA[chaveDaTabela(tab)];
  if(!e) return null;
  const col = titulosDasColunas(tab).indexOf(e.titulo);
  return col < 0 ? null : { col, dir: e.dir };
}
/* v6.53: tabela paginada cuja ordem é da tela (toda a lista, não só a página): data-ordenar="função" recebe o título da
 * coluna clicada; data-ordem="título|1" (ou -1) diz a coluna e o sentido atuais, para marcar o título */
function prepararOrdemDaTela(tab){
  const fn = tab.dataset.ordenar, [tit, dir] = String(tab.dataset.ordem || '').split('|');
  tab.dataset.ordenavel = '1'; tab.classList.add('tab-ordenavel');
  [...tab.tHead.rows[tab.tHead.rows.length - 1].cells].forEach(th => {
    const t = th.textContent.trim(); if(!t) return;
    th.tabIndex = 0; th.title = 'Ordenar por esta coluna';
    th.setAttribute('aria-sort', t === tit ? (Number(dir) > 0 ? 'ascending' : 'descending') : 'none');
    const ir = () => { if(typeof window[fn] === 'function') window[fn](t); };
    th.addEventListener('click', ir);
    th.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); ir(); } });
  });
}
function tabelaOrdenavel(tab){
  if(tab.classList.contains('sem-ordenacao') || !tab.tHead || tab.tBodies.length !== 1) return false;
  const cab = tab.tHead.rows[tab.tHead.rows.length - 1];
  if(!cab || [...cab.cells].some(c => c.colSpan > 1 || c.onclick)) return false;
  const linhas = [...tab.tBodies[0].rows];
  if(linhas.length < 2) return false;
  if(linhas.some(r => r.cells.length !== cab.cells.length || [...r.cells].some(c => c.colSpan > 1 || c.rowSpan > 1))) return false;
  if(!tab.classList.contains('ordena-com-marcas') && tab.tBodies[0].querySelector('input, select, textarea')) return false;
  return true;
}
function aplicarOrdem(tab){
  const corpo = tab.tBodies[0], est = ordemDaTabela(tab);
  const linhas = [...corpo.rows];
  if(!tab._ordemOriginal) tab._ordemOriginal = linhas.slice();
  // uma linha de total dentro do corpo fica sempre no fim
  const ehTotal = r => /^total\b/i.test((r.cells[0] ? r.cells[0].textContent : '').trim());
  let ordem = tab._ordemOriginal.filter(r => !ehTotal(r));
  const totais = tab._ordemOriginal.filter(ehTotal);
  if(est){
    const vals = new Map(ordem.map(r => [r, valorDeOrdem(r.cells[est.col])]));
    ordem = ordem.slice().sort((a, b) => { const va = vals.get(a), vb = vals.get(b);
      if(va.vazio || vb.vazio) return compararCelulas(va, vb);   // vazios no fim nos dois sentidos
      return est.dir * compararCelulas(va, vb); });
  }
  [...ordem, ...totais].forEach(r => corpo.appendChild(r));
  [...tab.tHead.rows[tab.tHead.rows.length - 1].cells].forEach((th, i) => {
    th.setAttribute('aria-sort', est && est.col === i ? (est.dir > 0 ? 'ascending' : 'descending') : 'none');
  });
}
function ordenarPelaColuna(th){
  const tab = th.closest('table'), col = th.cellIndex, k = chaveDaTabela(tab), est = ordemDaTabela(tab), titulo = th.textContent.trim();
  // crescente → decrescente → ordem original (textos começam em A–Z; números, do maior para o menor)
  const primeiro = valorDeOrdem(tab.tBodies[0].rows[0] && tab.tBodies[0].rows[0].cells[col]).n !== undefined ? -1 : 1;
  if(!est || est.col !== col) ORDEM_ESCOLHIDA[k] = { titulo, dir: primeiro };
  else if(est.dir === primeiro) ORDEM_ESCOLHIDA[k] = { titulo, dir: -primeiro };
  else delete ORDEM_ESCOLHIDA[k];
  aplicarOrdem(tab);
}
function prepararTabelas(raiz){
  (raiz || document).querySelectorAll('table:not([data-ordenavel])').forEach(tab => {
    if(tab.dataset.ordenar && tab.tHead){ prepararOrdemDaTela(tab); return; }
    if(!tabelaOrdenavel(tab)) return;
    tab.dataset.ordenavel = '1';
    tab.classList.add('tab-ordenavel');
    [...tab.tHead.rows[tab.tHead.rows.length - 1].cells].forEach(th => {
      if(!th.textContent.trim()) return;   // coluna sem título (ex.: a letra da situação) não ordena
      th.tabIndex = 0;
      th.title = 'Ordenar por esta coluna';
      th.addEventListener('click', () => ordenarPelaColuna(th));
      th.addEventListener('keydown', e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); ordenarPelaColuna(th); } });
    });
    if(ordemDaTabela(tab)) aplicarOrdem(tab);
    else [...tab.tHead.rows[tab.tHead.rows.length - 1].cells].forEach(th => { if(th.tabIndex === 0) th.setAttribute('aria-sort', 'none'); });
  });
}
// ao entrar numa tela, as tabelas voltam à ordem padrão
function ordenacaoNovaTela(pagina){ Object.keys(ORDEM_ESCOLHIDA).filter(k => k.startsWith(pagina + ':')).forEach(k => delete ORDEM_ESCOLHIDA[k]); }
(function(){
  const main = document.querySelector('.main');
  if(!main || typeof MutationObserver !== 'function') return;
  let pendente = false;
  new MutationObserver(() => { if(pendente) return; pendente = true; queueMicrotask(() => { pendente = false; prepararTabelas(main); }); })
    .observe(main, { childList: true, subtree: true });
  prepararTabelas(main);
})();
