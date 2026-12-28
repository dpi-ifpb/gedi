/* ================= PDF de tabelas (v6.44) =================
 * Gera no navegador, sem servidor, um PDF para download com cabeçalho, os filtros usados e a tabela inteira (todos os
 * registros dos filtros, não só a página da tela), com a linha de total. A biblioteca (jsPDF + AutoTable) só é baixada
 * na primeira impressão. Fontes padrão do PDF: evitar caracteres fora do Latin-1 (ex.: o sinal de menos "−").
 * gerarPdfTabela({ titulo, linhasCab: [texto], filtros: [{ rotulo, valor }], colunas: [{ titulo, num }], linhas: [[…]],
 *   total: [...], arquivo }) */
const PDF_LIBS = ['https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.4/dist/jspdf.plugin.autotable.min.js'];
let PDF_CARGA = null;
function carregarJsPDF(){
  if(window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API.autoTable) return Promise.resolve();
  if(!PDF_CARGA) PDF_CARGA = PDF_LIBS.reduce((p, src) => p.then(() => new Promise((ok, erro) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => erro(new Error('Não foi possível carregar o gerador de PDF. Verifique a conexão e tente de novo.'));
    document.head.appendChild(s);
  })), Promise.resolve()).catch(e => { PDF_CARGA = null; throw e; });
  return PDF_CARGA;
}
// logo do IFPB no canto direito do cabeçalho (v6.44); lida uma vez; sem ela, o PDF sai sem a logo
const PDF_LOGO = 'assets/img/ifpb-logo-vertical.png';
let PDF_LOGO_DADOS;
async function lerLogoPdf(){
  if(PDF_LOGO_DADOS !== undefined) return PDF_LOGO_DADOS;
  try {
    const blob = await (await fetch(PDF_LOGO)).blob();
    const url = await new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(blob); });
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
    PDF_LOGO_DADOS = { url, w: img.naturalWidth, h: img.naturalHeight };
  } catch(e){ console.warn('logo do PDF:', e); PDF_LOGO_DADOS = null; }
  return PDF_LOGO_DADOS;
}
const pdfTexto = v => String(v == null ? '' : v).replace(/\u2212/g, '-').replace(/[\u2009\u202F]/g, ' ');
async function gerarPdfTabela(o){
  const [, logo] = await Promise.all([carregarJsPDF(), lerLogoPdf()]);
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const L = doc.internal.pageSize.getWidth(), M = 36;
  const roxo = [42, 20, 88], magenta = [142, 23, 116], cinza = [94, 81, 96];
  // cabeçalho; a logo à direita, na altura do título
  if(logo){ const h = 50, w = h * logo.w / logo.h; doc.addImage(logo.url, 'PNG', L - M - w, M - 12, w, h); }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...magenta);
  doc.text('GEDI · INSTITUTO FEDERAL DA PARAÍBA', M, M);
  doc.setFontSize(17); doc.setTextColor(0, 0, 0); doc.text(pdfTexto(o.titulo), M, M + 22);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...cinza);
  let y = M + 38;
  (o.linhasCab || []).forEach(t => { doc.text(pdfTexto(t), M, y); y += 12; });
  doc.setDrawColor(...magenta); doc.setLineWidth(1.2); doc.line(M, y, L - M, y); y += 14;
  // filtros
  if(o.filtros && o.filtros.length){
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...roxo); doc.text('FILTROS', M, y); y += 11;
    doc.setFontSize(8.5);
    o.filtros.forEach(f => {
      doc.setFont('helvetica', 'bold'); doc.setTextColor(...cinza); const r = pdfTexto(f.rotulo) + ': ';
      doc.text(r, M, y); const w = doc.getTextWidth(r);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(0, 0, 0);
      const linhas = doc.splitTextToSize(pdfTexto(f.valor), L - 2 * M - w); doc.text(linhas, M + w, y); y += 11 * linhas.length;
    });
    y += 6;
  }
  const num = o.colunas.map(c => !!c.num);
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: M, bottom: M + 6 },
    head: [o.colunas.map(c => pdfTexto(c.titulo))],
    body: o.linhas.map(l => l.map(pdfTexto)),
    foot: o.total ? [o.total.map(pdfTexto)] : undefined, showFoot: 'lastPage',
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: { top: 3, bottom: 3, left: 4, right: 4 }, textColor: [26, 20, 30], lineColor: [232, 222, 214], lineWidth: { bottom: 0.4 } },
    headStyles: { fillColor: roxo, textColor: 255, fontStyle: 'bold', fontSize: 7 },
    footStyles: { fillColor: [244, 236, 230], textColor: [26, 20, 30], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 244] },
    columnStyles: Object.fromEntries(o.colunas.map((c, i) => [i, { halign: c.num ? 'right' : c.centro ? 'center' : 'left', cellWidth: c.largura || 'auto' }])),
    didParseCell: d => { if(d.section === 'head' || d.section === 'foot'){ const c = o.colunas[d.column.index]; if(c.num) d.cell.styles.halign = 'right'; else if(c.centro) d.cell.styles.halign = 'center'; } },
  });
  // rodapé: páginas
  const n = doc.internal.getNumberOfPages();
  for(let i = 1; i <= n; i++){
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...cinza);
    doc.text(`Página ${i} de ${n}`, L - M, doc.internal.pageSize.getHeight() - 18, { align: 'right' });
    doc.text(pdfTexto(o.rodape || 'GEDI · IFPB'), M, doc.internal.pageSize.getHeight() - 18);
  }
  doc.save(o.arquivo || 'gedi.pdf');
}

/* ================= Ordem do PDF (v6.45) =================
 * Antes de gerar, um diálogo deixa escolher os critérios de ordenação (até 4, em cascata: o 2º desempata o 1º…), cada
 * um crescente ou decrescente. Sem critério, vale a ordem da tela. A última escolha de cada tabela volta preenchida na
 * impressão seguinte (enquanto a página estiver aberta) e pode ser mudada a cada impressão.
 * escolherOrdemPdf({ chave, campos: [{ id, rotulo, num }], ordemTela }) → Promise<[{ campo, desc }] | null (cancelou)> */
const PDF_ORDEM_MAX = 4;
const PDF_ORDEM_ULTIMA = {};
let PDF_ORDEM = null;   // { chave, campos, criterios }
function escolherOrdemPdf({ chave, campos, ordemTela }){
  PDF_ORDEM = { chave, campos, ordemTela, criterios: (PDF_ORDEM_ULTIMA[chave] || []).map(c => ({ ...c })) };
  return new Promise(res => {
    abrirDialogo({ sobre: 'Gerar PDF', titulo: 'Ordem dos registros', resumo: `<div id="pdfOrdem" class="pdf-ordem">${htmlOrdemPdf()}</div>`,
      acoes: [{ rotulo: 'Gerar PDF', destaque: true, acao: () => { const c = PDF_ORDEM.criterios.filter(x => x.campo); PDF_ORDEM_ULTIMA[chave] = c.map(x => ({ ...x })); res(c); } }],
      aoFechar: () => res(null) });
  });
}
function htmlOrdemPdf(){
  const { campos, criterios, ordemTela } = PDF_ORDEM;
  const usados = criterios.map(c => c.campo);
  const linha = (c, i) => `<div class="pdf-ordem-linha">
      <span class="pdf-ordem-n">${i + 1}º</span>
      <select aria-label="Critério ${i + 1}" onchange="pdfOrdemCampo(${i}, this.value)">${campos.map(x => `<option value="${x.id}"${x.id === c.campo ? ' selected' : ''}${x.id !== c.campo && usados.includes(x.id) ? ' disabled' : ''}>${escapeHtml(x.rotulo)}</option>`).join('')}</select>
      <select aria-label="Direção do critério ${i + 1}" onchange="pdfOrdemDir(${i}, this.value)"><option value="asc"${c.desc ? '' : ' selected'}>Crescente</option><option value="desc"${c.desc ? ' selected' : ''}>Decrescente</option></select>
      <button type="button" class="acoes-ic pdf-ordem-tirar" aria-label="Retirar o critério ${i + 1}" title="Retirar" onclick="pdfOrdemTirar(${i})">✕</button></div>`;
  return `${criterios.length ? criterios.map(linha).join('') : `<p class="pdf-ordem-tela">Sem critérios: os registros saem na ordem da tela${ordemTela ? ` (${escapeHtml(ordemTela)})` : ''}.</p>`}
    <div class="pdf-ordem-pe">${criterios.length < Math.min(PDF_ORDEM_MAX, campos.length) ? `<button type="button" class="link-tabela" onclick="pdfOrdemMais()">+ Acrescentar critério</button>` : ''}
      ${criterios.length ? `<button type="button" class="link-tabela" onclick="pdfOrdemLimpar()">Voltar à ordem da tela</button>` : ''}</div>`;
}
function pdfOrdemRedesenhar(){ const el = document.getElementById('pdfOrdem'); if(el) el.innerHTML = htmlOrdemPdf(); }
function pdfOrdemMais(){
  const livre = PDF_ORDEM.campos.find(x => !PDF_ORDEM.criterios.some(c => c.campo === x.id)); if(!livre) return;
  PDF_ORDEM.criterios.push({ campo: livre.id, desc: !!livre.num }); pdfOrdemRedesenhar();
}
function pdfOrdemCampo(i, v){ const x = PDF_ORDEM.campos.find(c => c.id === v); PDF_ORDEM.criterios[i] = { campo: v, desc: !!(x && x.num) }; pdfOrdemRedesenhar(); }   // número: decrescente; texto: crescente
function pdfOrdemDir(i, v){ PDF_ORDEM.criterios[i].desc = v === 'desc'; }
function pdfOrdemTirar(i){ PDF_ORDEM.criterios.splice(i, 1); pdfOrdemRedesenhar(); }
function pdfOrdemLimpar(){ PDF_ORDEM.criterios = []; pdfOrdemRedesenhar(); }
// ordena uma cópia; valor(item, campo) → número ou texto; vazios por último; textos sem diferenciar acentos e maiúsculas
function ordenarPorCriterios(lista, criterios, valor){
  if(!criterios || !criterios.length) return lista.slice();
  const col = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });
  return lista.map((x, i) => [x, i]).sort(([a, ia], [b, ib]) => {
    for(const c of criterios){
      const va = valor(a, c.campo), vb = valor(b, c.campo);
      const ea = va == null || va === '', eb = vb == null || vb === '';
      if(ea || eb){ if(ea && eb) continue; return ea ? 1 : -1; }
      const r = typeof va === 'number' && typeof vb === 'number' ? va - vb : col.compare(String(va), String(vb));
      if(Math.abs(r) > 1e-9) return c.desc ? -r : r;
    }
    return ia - ib;
  }).map(([x]) => x);
}
const textoOrdemPdf = (criterios, campos) => criterios.map(c => `${(campos.find(x => x.id === c.campo) || {}).rotulo || c.campo} (${c.desc ? 'decrescente' : 'crescente'})`).join(', ');
