/* =====================================================================
 * Panorama PNP (v6.34) — visão
 * ===================================================================== */
const pnpPcV = v => v == null ? '' : `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const pnpRazaoTxt = v => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
// cores dos grupos de curso (mesma família do panorama da assistência)
const PNP_COR_GRUPO = { tec: '#3D63E0', sup: '#4DA157', pos: '#9B59B6', fic: '#E18C5C', out: '#98A4B6' };
function pnpSpark(serie, anos){
  const v = anos.map(a => serie[a] || 0), max = Math.max(...v, 1), w = 120, h = 28;
  const pts = v.map((x, i) => `${(i * w / Math.max(1, v.length - 1)).toFixed(1)},${(h - 2 - x / max * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" class="pnp-spark" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--c2)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
// vm = { p (pnpPanorama), f }
function htmlPanoramaPnp(vm){
  const { p, f } = vm;
  if(!p.anos.length) return `<div class="aviso-box discreto"><p>O arquivo Dados Gerais da PNP ainda não foi importado. A importação fica em Integrações › Plataforma Nilo Peçanha.</p></div>`;
  const op = (lista, v) => lista.map(([k, n]) => `<option value="${escapeAttr(k)}"${k === v ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('');
  const filtros = `<div class="filter-bar">
      <div class="filter-field"><label for="ppAno">Ano base</label><select id="ppAno" onchange="ppFiltro('ano', this.value)">${op(p.anos.slice().reverse().map(a => [a, a]), p.ano)}</select></div>
      <div class="filter-field"><label for="ppCampus">Unidade</label><select id="ppCampus" onchange="ppFiltro('campus', this.value)">${op([['', 'IFPB (todas)'], ...p.unidades.map(u => [u, pnpNomeCampus(u)])], f.campus || '')}</select></div>
      <div class="filter-field"><label for="ppTipo">Tipo de curso</label><select id="ppTipo" onchange="ppFiltro('tipo', this.value)">${op(PNP_FILTRO_TIPO, f.tipo || '')}</select></div>
      <div class="filter-field"><label for="ppMod">Modalidade</label><select id="ppMod" onchange="ppFiltro('modalidade', this.value)">${op([['', 'Todas'], ...p.modalidades.map(m => [m, m.replace('Educação ', '')])], f.modalidade || '')}</select></div>
    </div>
    <div class="result-count">${escapeHtml(f.campus ? pnpNomeCampus(f.campus) : 'IFPB')} · ano base ${escapeHtml(p.ano)} · ${escapeHtml((PNP_FILTRO_TIPO.find(t => t[0] === (f.tipo || '')) || [, ''])[1].toLowerCase().replace('fic', 'FIC'))}${f.modalidade ? ' · ' + escapeHtml(f.modalidade.replace('Educação ', '').toLowerCase()) : ''}</div>`;
  const a = p.atual, b = p.anterior;
  const cartao = (titulo, valor, k, cls, sub) => { const v = b ? pnpVariacao(a[k], b[k]) : null;
    return `<section class="bt bt-c3 ${cls}"><div class="bt-cab"><h3>${titulo}</h3>${v != null ? `<span class="bt-chip pnp-var ${v >= 0 ? 'sobe' : 'desce'}" title="em relação a ${p.anoAnterior}">${pnpPcV(v)}</span>` : ''}</div>
      <div class="bt-num">${valor}</div><div class="bt-sub">${sub}</div></section>`; };
  const pv = pnpPorVaga(a), pvAnt = pnpPorVaga(b);
  const bl = [
    cartao('Matrículas', igNum(a.matr), 'matr', '', b ? `${igNum(b.matr)} em ${p.anoAnterior}` : ''),
    cartao('Ingressantes', igNum(a.ingr), 'ingr', '', b ? `${igNum(b.ingr)} em ${p.anoAnterior}` : ''),
    cartao('Concluintes', igNum(a.concl), 'concl', 'bt-cor-azul', b ? `${igNum(b.concl)} em ${p.anoAnterior}` : ''),
    `<section class="bt bt-c3 bt-escuro"><div class="bt-cab"><h3>Inscritos por vaga</h3></div>
      <div class="bt-num">${pnpRazaoTxt(pv)}</div><div class="bt-sub">${igNum(a.inscr)} inscritos · ${igNum(a.vagas)} vagas${pvAnt != null ? ` · ${pnpRazaoTxt(pvAnt)} em ${p.anoAnterior}` : ''}</div></section>`,
    `<section class="bt bt-c8"><div class="bt-cab"><h3>Concluintes por ano e tipo de curso</h3><span class="bt-mini">${escapeHtml(f.campus ? pnpNomeCampus(f.campus) : 'IFPB')}</span></div>
      <div class="bt-grafico" style="height:260px"><canvas id="cv-ppConcl"></canvas></div></section>`,
  ];
  const lista = p.campi.filter(u => u.conclAno > 0).sort((x, y) => y.conclAno - x.conclAno), maxC = Math.max(...lista.map(u => u.conclAno), 1);
  bl.push(`<section class="bt bt-c4"><div class="bt-cab"><h3>Concluintes por unidade</h3><span class="bt-mini">${escapeHtml(p.ano)}</span></div>
      <div class="bt-bens pnp-lista">${lista.map(u => `<div class="bt-ben${f.campus && f.campus !== u.campus ? ' sem' : ''}"><div class="bt-ben-r"><span>${escapeHtml(u.nome)}</span><b>${igNum(u.conclAno)}</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(2, u.conclAno / maxC * 100).toFixed(1)}%"></i></div></div>`).join('') || '<p class="muted">Sem concluintes no filtro.</p>'}</div></section>`);
  bl.push(`<section class="bt bt-c6"><div class="bt-cab"><h3>Oferta e procura</h3><span class="bt-mini">vagas, inscritos e ingressantes</span></div>
      <div class="bt-grafico" style="height:240px"><canvas id="cv-ppOferta"></canvas></div></section>`);
  const procura = p.campi.filter(u => u.vagas > 0).sort((x, y) => (y.porVaga || 0) - (x.porVaga || 0)), maxP = Math.max(...procura.map(u => u.porVaga || 0), 1);
  bl.push(`<section class="bt bt-c6"><div class="bt-cab"><h3>Inscritos por vaga, por unidade</h3><span class="bt-mini">${escapeHtml(p.ano)}</span></div>
      <div class="bt-bens pnp-lista">${procura.map(u => `<div class="bt-ben${f.campus && f.campus !== u.campus ? ' sem' : ''}" title="${escapeAttr(`${igNum(u.inscr)} inscritos · ${igNum(u.vagas)} vagas`)}"><div class="bt-ben-r"><span>${escapeHtml(u.nome)}</span><b>${pnpRazaoTxt(u.porVaga)}</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(2, (u.porVaga || 0) / maxP * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></section>`);
  // curva de concluintes por unidade: tabela unidade × ano com a linha de cada uma
  const tot = Object.fromEntries(p.anos.map(x => [x, p.campi.reduce((s, u) => s + (u.serieConcl[x] || 0), 0)]));
  bl.push(`<section class="bt bt-c12 pnp-curvas"><div class="bt-cab"><h3>Concluintes por unidade ao longo dos anos</h3><span class="bt-mini">${escapeHtml((PNP_FILTRO_TIPO.find(t => t[0] === (f.tipo || '')) || [, ''])[1])}</span></div>
      <div class="tabela-rolagem"><table class="ig-docs sem-paginacao">
        <thead><tr><th>Unidade</th><th class="th-center">Curva</th>${p.anos.map(x => `<th class="num th-center">${x}</th>`).join('')}</tr></thead>
        <tbody>${p.campi.map(u => `<tr${f.campus === u.campus ? ' class="pnp-sel"' : ''}><td>${escapeHtml(u.nome)}</td><td class="th-center">${pnpSpark(u.serieConcl, p.anos)}</td>${p.anos.map(x => `<td class="num${x === p.ano ? ' pnp-ano' : ''}">${u.serieConcl[x] ? igNum(u.serieConcl[x]) : ''}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><td>IFPB</td><td class="th-center">${pnpSpark(tot, p.anos)}</td>${p.anos.map(x => `<td class="num">${igNum(tot[x])}</td>`).join('')}</tr></tfoot>
      </table></div></section>`);
  return `${filtros}<div class="bento pnp-panorama">${bl.join('')}</div>
    <p class="form-nota ig-nota">Fonte: Plataforma Nilo Peçanha, arquivo Dados Gerais (Extrator, consulta 3), por curso. Unidades pelo nome de hoje. FIC: cursos de qualificação profissional (formação inicial e continuada), que costumam concentrar picos de concluintes; use “Todos, menos FIC” para ver a tendência dos cursos regulares. Inscritos por vaga = inscritos ÷ vagas do ano.</p>`;
}
function desenharPanoramaPnp(vm){
  const { p, f } = vm; if(!p.anos.length) return;
  const base = asOpcoesRedondas(false);
  base.scales.y.ticks.callback = v => igNum(v); base.plugins.tooltip.callbacks.label = c => `${c.dataset.label}: ${igNum(c.parsed.y)}`;
  // concluintes: barras empilhadas por grupo; com filtro de tipo, só os grupos do filtro
  const grupos = PNP_GRUPOS_CURSO.filter(([k]) => !f.tipo || (f.tipo === 'semfic' ? k !== 'fic' : k === f.tipo)).filter(([k]) => p.anos.some(a => p.porGrupo[a][k] > 0));
  const op1 = JSON.parse(JSON.stringify(base)); op1.scales.x.stacked = true; op1.scales.y.stacked = true;
  op1.scales.y.ticks.callback = base.scales.y.ticks.callback; op1.plugins.tooltip.callbacks.label = base.plugins.tooltip.callbacks.label; op1.interaction = { mode: 'index', intersect: false };
  op1.plugins.tooltip.callbacks.footer = it => `Total: ${igNum(it.reduce((s, x) => s + x.parsed.y, 0))}`;
  novoGrafico('ppConcl', { type: 'bar', data: { labels: p.anos, datasets: grupos.map(([k, n]) => ({ label: n, data: p.anos.map(a => p.porGrupo[a][k]),
    backgroundColor: PNP_COR_GRUPO[k], borderRadius: 4, borderSkipped: false, maxBarThickness: 46 })) }, options: op1 });
  const op2 = JSON.parse(JSON.stringify(base)); op2.scales.y.ticks.callback = base.scales.y.ticks.callback; op2.plugins.tooltip.callbacks.label = base.plugins.tooltip.callbacks.label; op2.interaction = { mode: 'index', intersect: false };
  const linhas = [['vagas', 'Vagas', '#98A4B6'], ['inscr', 'Inscritos', '#3D63E0'], ['ingr', 'Ingressantes', '#4DA157']];
  novoGrafico('ppOferta', { type: 'line', data: { labels: p.anos, datasets: linhas.map(([k, n, c]) => ({ label: n, data: p.anos.map(a => p.serie[a][k]),
    borderColor: c, backgroundColor: c, borderWidth: 2.5, tension: .3, pointRadius: 3, pointBackgroundColor: c, pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 })) }, options: op2 });
}
