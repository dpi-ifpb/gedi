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
