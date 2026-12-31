/* ================= Catálogo de elementos gráficos dos panoramas (v6.50) =================
 * Peças em SVG/HTML, sem biblioteca, para variar o formato dos cartões (README · "Catálogo de elementos gráficos"):
 *   svgArcoSegmentado  — meio-arco em blocos (meta, % atingido)
 *   svgAneis           — anéis concêntricos (comparar 3–5 percentuais)
 *   svgFluxo           — fluxo (Sankey): de onde para onde vai um total, em 2 ou 3 colunas
 *   htmlBolhas         — bolhas proporcionais (3–5 parcelas de um total)
 *   htmlBarrasDestaque — barras finas com uma em destaque e a etiqueta dela (série curta: meses)
 * Cada peça recebe números já calculados (o modelo fica em modelo/) e devolve marcação; as cores vêm de quem chama,
 * para seguir a paleta do cartão. Todas têm aria-label/role="img" e os valores na dica (title). */

const gsNum = v => (Math.round(v * 10) / 10).toLocaleString('pt-BR');
const gsEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// meio-arco em blocos: pct 0–100; blocos preenchidos na cor, os demais na cor do trilho
function svgArcoSegmentado(pct, { blocos = 18, cor = '#E07A4F', trilho = 'rgba(255,255,255,.55)', rotulo = '', sub = '', corTexto = '#2A1745' } = {}){
  const W = 240, H = 150, cx = 120, cy = 128, r = 96, esp = 30, n = Math.max(0, Math.min(blocos, Math.round(pct / 100 * blocos)));
  const passo = 180 / blocos, folga = 2.2;
  const ponto = (a, rr) => [cx + rr * Math.cos(a * Math.PI / 180), cy + rr * Math.sin(a * Math.PI / 180)];
  const seg = i => {
    const a0 = 180 + i * passo + folga, a1 = 180 + (i + 1) * passo - folga;
    const [x0, y0] = ponto(a0, r + esp / 2), [x1, y1] = ponto(a1, r + esp / 2), [x2, y2] = ponto(a1, r - esp / 2), [x3, y3] = ponto(a0, r - esp / 2);
    return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r + esp / 2} ${r + esp / 2} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} A${r - esp / 2} ${r - esp / 2} 0 0 0 ${x3.toFixed(1)} ${y3.toFixed(1)} Z" fill="${i < n ? cor : trilho}" stroke="${i < n ? cor : trilho}" stroke-width="5" stroke-linejoin="round"/>`;
  };
  return `<svg class="gs-arco" viewBox="0 0 ${W} ${H}" role="img" aria-label="${gsEsc(`${rotulo || 'Percentual'}: ${gsNum(pct)}%`)}">
    ${Array.from({ length: blocos }, (_, i) => seg(i)).join('')}
    <text x="${cx}" y="${cy - 18}" text-anchor="middle" class="gs-arco-num" fill="${corTexto}">${gsNum(pct)}%</text>
    ${sub ? `<text x="${cx}" y="${cy + 2}" text-anchor="middle" class="gs-arco-sub" fill="${corTexto}">${gsEsc(sub)}</text>` : ''}
  </svg>`;
}

// anéis concêntricos: itens = [{ rotulo, pct (0–100 do anel), cor, dica }]; do maior (fora) para o menor (dentro)
function svgAneis(itens, { trilho = 'rgba(255,255,255,.18)', largura = 11 } = {}){
  const W = 200, c = 100, gap = 5;
  const aneis = itens.map((it, i) => {
    const r = 88 - i * (largura + gap), comp = 2 * Math.PI * r, p = Math.max(0, Math.min(100, it.pct));
    return `<g><title>${gsEsc(it.dica || `${it.rotulo}: ${gsNum(it.pct)}%`)}</title>
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${trilho}" stroke-width="${largura}"/>
      <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${it.cor}" stroke-width="${largura}" stroke-linecap="round" stroke-dasharray="${(comp * p / 100).toFixed(1)} ${comp.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/></g>`;
  }).join('');
  return `<svg class="gs-aneis" viewBox="0 0 ${W} ${W}" role="img" aria-label="${gsEsc(itens.map(it => `${it.rotulo}: ${gsNum(it.pct)}%`).join('; '))}">${aneis}</svg>`;
}

/* fluxo (Sankey): colunas = [[{ id, rotulo, sub?, cor }]], ligacoes = [{ de, para, valor }]. O valor de cada nó é o
 * maior entre o que entra e o que sai; as faixas saem empilhadas na ordem das ligações. */
function svgFluxo(colunas, ligacoes, { W = 820, H = 360, no = 12, folga = 14, corFaixa = 'rgba(154,84,135,.16)', fmt = gsNum } = {}){
  const nos = new Map();
  colunas.forEach((col, ci) => col.forEach(n => nos.set(n.id, { ...n, ci, entra: 0, sai: 0 })));
  ligacoes.forEach(l => { const a = nos.get(l.de), b = nos.get(l.para); if(a && b){ a.sai += l.valor; b.entra += l.valor; } });
  nos.forEach(n => { n.valor = Math.max(n.entra, n.sai); });
  const totalCol = colunas.map(col => col.reduce((s, n) => s + nos.get(n.id).valor, 0));
  const esc = Math.min(...colunas.map((col, ci) => (H - folga * (col.length - 1)) / (totalCol[ci] || 1)));
  const xCol = ci => colunas.length === 1 ? 0 : ci * (W - no) / (colunas.length - 1);
  colunas.forEach((col, ci) => {
    const alt = col.reduce((s, n) => s + nos.get(n.id).valor * esc, 0) + folga * (col.length - 1);
    let y = (H - alt) / 2;
    col.forEach(n => { const x = nos.get(n.id); x.x = xCol(ci); x.y = y; x.h = Math.max(2, x.valor * esc); x.ys = y; x.ye = y; y += x.h + folga; });
  });
  const faixas = ligacoes.filter(l => nos.get(l.de) && nos.get(l.para) && l.valor > 0).map(l => {
    const a = nos.get(l.de), b = nos.get(l.para), h = l.valor * esc;
    const x0 = a.x + no, x1 = b.x, y0 = a.ys, y1 = b.ye, m = (x0 + x1) / 2;
    a.ys += h; b.ye += h;
    return `<path d="M${x0} ${y0} C${m} ${y0} ${m} ${y1} ${x1} ${y1} L${x1} ${y1 + h} C${m} ${y1 + h} ${m} ${y0 + h} ${x0} ${y0 + h} Z" fill="${l.cor || corFaixa}"><title>${gsEsc(`${a.rotulo} → ${b.rotulo}: ${fmt(l.valor)}`)}</title></path>`;
  }).join('');
  // rótulos sem sobreposição: na coluna, cada rótulo (2 linhas) fica pelo menos 34px abaixo do anterior
  let yMax = H;
  colunas.forEach(col => { let ant = -Infinity; col.map(c => nos.get(c.id)).forEach(n => { n.ty = Math.max(n.y + Math.min(n.h / 2, 18) + 4, ant + 34); ant = n.ty; yMax = Math.max(yMax, n.ty + 18); }); });
  const rot = [...nos.values()].map(n => {
    const ultima = n.ci === colunas.length - 1, primeira = n.ci === 0;
    const tx = primeira ? n.x + no + 8 : n.x - 8, anc = primeira ? 'start' : 'end', ty = n.ty;
    const guia = Math.abs(ty - (n.y + Math.min(n.h / 2, 18) + 4)) > 6 ? `<path d="M${n.x - 2} ${(n.y + n.h / 2).toFixed(1)} L${tx + 4} ${(ty - 5).toFixed(1)}" stroke="#B8AAB4" stroke-width="1" fill="none"/>` : '';
    return `${ultima ? guia : ''}<rect x="${n.x}" y="${n.y}" width="${no}" height="${n.h}" rx="3" fill="${n.cor}"><title>${gsEsc(`${n.rotulo}: ${fmt(n.valor)}`)}</title></rect>
      <text x="${tx}" y="${ty}" text-anchor="${anc}" class="gs-fluxo-rot">${gsEsc(n.rotulo)}</text>
      ${n.h >= 26 || ultima || n.ty > n.y + n.h ? `<text x="${tx}" y="${ty + 16}" text-anchor="${anc}" class="gs-fluxo-sub">${gsEsc(n.sub != null ? n.sub : fmt(n.valor))}</text>` : ''}`;
  }).join('');
  return `<svg class="gs-fluxo" viewBox="-2 -4 ${W + 4} ${Math.max(H + 28, yMax + 8)}" role="img" aria-label="${gsEsc(ligacoes.map(l => `${(nos.get(l.de) || {}).rotulo} para ${(nos.get(l.para) || {}).rotulo}: ${fmt(l.valor)}`).join('; '))}">${faixas}${rot}</svg>`;
}

// bolhas proporcionais (área ∝ valor): itens = [{ rotulo, valor, cor, texto, corTexto? }], até ~5; a maior no centro
function htmlBolhas(itens, { tamanho = 220 } = {}){
  const l = itens.filter(i => i.valor > 0).sort((a, b) => b.valor - a.valor);
  if(!l.length) return '';
  const max = l[0].valor, R = tamanho * 0.3, rr = v => Math.max(16, R * Math.sqrt(v / max));
  const c = tamanho / 2, pos = [{ x: c, y: c, r: rr(l[0].valor) }];
  l.slice(1).forEach((it, i) => {
    const r = rr(it.valor), a = (-140 + i * 72) * Math.PI / 180, d = pos[0].r + r - Math.min(r, pos[0].r) * 0.18;
    pos.push({ x: c + d * Math.cos(a), y: c + d * Math.sin(a), r });
  });
  return `<div class="gs-bolhas" style="width:${tamanho}px;height:${tamanho}px" role="img" aria-label="${gsEsc(l.map(i => `${i.rotulo}: ${i.texto}`).join('; '))}">${l.map((it, i) => {
    const p = pos[i];
    return `<span class="gs-bolha" title="${gsEsc(`${it.rotulo}: ${it.texto}`)}" style="left:${(p.x - p.r).toFixed(1)}px;top:${(p.y - p.r).toFixed(1)}px;width:${(2 * p.r).toFixed(1)}px;height:${(2 * p.r).toFixed(1)}px;background:${it.cor};color:${it.corTexto || '#fff'}"><b style="font-size:${p.r < 30 ? 11 : p.r < 44 ? 13 : 15}px">${gsEsc(it.texto)}</b>${p.r >= 30 ? `<small>${gsEsc(it.rotulo)}</small>` : ''}</span>`;
  }).join('')}</div>`;
}

// barras finas com destaque: itens = [{ rotulo, valor, dica }]; destaque = índice (padrão: o maior), com etiqueta
function htmlBarrasDestaque(itens, { destaque = null, cor = '#E07A4F', base = '#D9D2DC', etiqueta = v => gsNum(v) } = {}){
  if(!itens.length) return '';
  const max = Math.max(...itens.map(i => i.valor), 1), d = destaque != null ? destaque : itens.reduce((m, it, i) => it.valor > itens[m].valor ? i : m, 0);
  return `<div class="gs-barras" role="img" aria-label="${gsEsc(itens.map(i => `${i.rotulo}: ${i.dica || etiqueta(i.valor)}`).join('; '))}">${itens.map((it, i) => `<div class="gs-barra${i === d ? ' ativa' : ''}" title="${gsEsc(it.dica || `${it.rotulo}: ${etiqueta(it.valor)}`)}">
    ${i === d ? `<span class="gs-etq">${gsEsc(etiqueta(it.valor))}</span>` : ''}<i style="height:${Math.max(6, it.valor / max * 100).toFixed(0)}%;background:${i === d ? cor : base}"></i><em>${gsEsc(it.rotulo)}</em></div>`).join('')}</div>`;
}

// mostrador escuro "solto" (sem cartão): círculo cheio, arco do percentual e pontos no restante, com o número dentro
function svgMostrador(pct, { rotulo = '', sub = '', fundo = '#141018', cor = '#E8763F', ponto = '#FFFFFF', pontos = 12 } = {}){
  const c = 110, r = 80, p = Math.max(0, Math.min(100, pct));
  const ini = 165, arco = 300 * p / 100, fim = ini + arco;   // o arco começa à esquerda e corre em sentido horário, pelo alto
  const xy = a => [c + r * Math.cos(a * Math.PI / 180), c + r * Math.sin(a * Math.PI / 180)];
  const [x0, y0] = xy(ini), [x1, y1] = xy(fim);
  const caminho = arco > 0.5 ? `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${arco > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${cor}" stroke-width="13" stroke-linecap="round"/>` : '';
  const resto = 360 - arco - 26, n = Math.max(0, Math.round(pontos * resto / 300));
  const dots = Array.from({ length: n }, (_, i) => { const [x, y] = xy(fim + 13 + (i + .5) * resto / Math.max(n, 1)); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6.5" fill="${ponto}"/>`; }).join('');
  return `<svg class="gs-mostrador" viewBox="0 0 220 220" role="img" aria-label="${gsEsc(`${[].concat(rotulo).join(' ')}: ${gsNum(pct)}%${sub ? ' · ' + sub : ''}`)}">
    <circle cx="${c}" cy="${c}" r="108" fill="${fundo}"/>${caminho}${dots}
    <text x="${c}" y="${c - 4}" text-anchor="middle" class="gs-most-num">${gsNum(pct)}%</text>
    ${(Array.isArray(rotulo) ? rotulo : [rotulo]).map((t, i) => `<text x="${c}" y="${c + 18 + i * 15}" text-anchor="middle" class="gs-most-rot">${gsEsc(t)}</text>`).join('')}
    ${sub ? `<text x="${c}" y="${c + 18 + (Array.isArray(rotulo) ? rotulo.length : 1) * 15 + 4}" text-anchor="middle" class="gs-most-sub">${gsEsc(sub)}</text>` : ''}
  </svg>`;
}
