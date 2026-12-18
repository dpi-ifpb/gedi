/* =====================================================================
 * Panorama PNP (v6.34) — visão
 *   resumo: cartões, concluintes por tipo de curso, oferta e procura e perfil dos estudantes
 *   concluintes (tela de detalhe, pelo cartão Concluintes): por unidade, no ano e ao longo dos anos
 * ===================================================================== */
const pnpPcV = v => v == null ? '' : `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const pnpRazaoTxt = v => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const pnpP1 = v => `${(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
// cores dos grupos de curso (mesma família do panorama da assistência)
const PNP_COR_GRUPO = { tec: '#3D63E0', sup: '#4DA157', pos: '#9B59B6', fic: '#E18C5C', out: '#98A4B6' };
const PNP_MEDIDA_NOME = { matr: 'matrículas', ingr: 'ingressantes', concl: 'concluintes' };
const pnpDasMedida = m => `${m === 'matr' ? 'das' : 'dos'} ${PNP_MEDIDA_NOME[m]}`;
function pnpSpark(serie, anos){
  const v = anos.map(a => serie[a] || 0), max = Math.max(...v, 1), w = 96, h = 28;
  const pts = v.map((x, i) => `${(i * w / Math.max(1, v.length - 1)).toFixed(1)},${(h - 2 - x / max * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" class="pnp-spark" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--c2)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
// cartões cujos dados a PNP entrega só para a instituição inteira: avisam quando há filtro que não os alcança
const pnpTemFiltro = (p, f) => !!(f.campus || f.modalidade || p.gruposComDados.some(k => !p.tipos.includes(k)));
// v6.35.1: o cartão fica esmaecido (aspecto de desabilitado) e leva um selo curto; o texto completo fica na dica
const pnpSoIfpb = (p, f) => pnpTemFiltro(p, f) ? '<div class="pnp-so-ifpb" title="Os filtros não alcançam este cartão: a PNP entrega estes dados só para o IFPB inteiro, sem recorte por unidade, modalidade ou tipo de curso">IFPB inteiro · sem filtro</div>' : '';
// marcos legais: por unidade, mas sobre todos os cursos e modalidades
const pnpSoTodosCursos = (p, f) => f.modalidade || p.gruposComDados.some(k => !p.tipos.includes(k)) ? '<div class="pnp-so-ifpb" title="Os filtros de tipo de curso e modalidade não alcançam este cartão: a PNP entrega os percentuais legais sobre todos os cursos e modalidades">Todos os cursos · sem filtro</div>' : '';
const pnpDescTipos = p => { const m = p.gruposComDados.filter(k => p.tipos.includes(k)); return m.length === p.gruposComDados.length ? 'todos os cursos' : m.map(pnpNomeGrupo).join(', '); };
function htmlPnpFiltros(p, f){
  const op = (lista, v) => lista.map(([k, n]) => `<option value="${escapeAttr(k)}"${k === v ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('');
  const caixas = p.gruposComDados.map(k => `<label class="pnp-check"><input type="checkbox" value="${k}" ${p.tipos.includes(k) ? 'checked' : ''} onchange="ppTipo(this)"><i style="background:${PNP_COR_GRUPO[k]}"></i>${escapeHtml(pnpNomeGrupo(k))}</label>`).join('');
  return `<div class="filter-bar">
      <div class="filter-field"><label for="ppAno">Ano base</label><select id="ppAno" onchange="ppFiltro('ano', this.value)">${op(p.anos.slice().reverse().map(a => [a, a]), p.ano)}</select></div>
      <div class="filter-field"><label for="ppCampus">Unidade</label><select id="ppCampus" onchange="ppFiltro('campus', this.value)">${op([['', 'IFPB (todas)'], ...p.unidades.map(u => [u, pnpNomeCampus(u)])], f.campus || '')}</select></div>
      <div class="filter-field"><label for="ppMod">Modalidade</label><select id="ppMod" onchange="ppFiltro('modalidade', this.value)">${op([['', 'Todas'], ...p.modalidades.map(m => [m, m.replace('Educação ', '')])], f.modalidade || '')}</select></div>
      <div class="pnp-quebra" aria-hidden="true"></div>
      <div class="filter-field pnp-tipos"><label>Tipo de curso</label><div class="pnp-checks">${caixas}</div></div>
    </div>
    <div class="result-count">${escapeHtml(f.campus ? pnpNomeCampus(f.campus) : 'IFPB')} · ano base ${escapeHtml(p.ano)} · ${escapeHtml(pnpDescTipos(p))}${f.modalidade ? ' · ' + escapeHtml(f.modalidade.replace('Educação ', '').toLowerCase()) : ''}</div>`;
}
// vm = { p (pnpPanorama), f }
function htmlPanoramaPnp(vm){
  const { p, f } = vm;
  if(!p.anos.length) return `<div class="aviso-box discreto"><p>O arquivo Dados Gerais da PNP ainda não foi importado. A importação fica em Integrações › Plataforma Nilo Peçanha.</p></div>`;
  return PNP_MEDIDA_NOME[f.vista] ? htmlPnpDetalhe(vm) : htmlPnpResumo(vm);
}
function htmlPnpResumo({ p, f }){
  const a = p.atual, b = p.anterior;
  const chip = k => { const v = b ? pnpVariacao(a[k], b[k]) : null; return v != null ? `<span class="bt-chip pnp-var ${v >= 0 ? 'sobe' : 'desce'}" title="em relação a ${p.anoAnterior}">${pnpPcV(v)}</span>` : ''; };
  const clica = k => ` role="button" tabindex="0" onclick="ppIr('${k}')" onkeydown="if(event.key==='Enter')ppIr('${k}')" title="Ver por unidade e o perfil dos estudantes"`;
  const cartao = (titulo, k, cls) => `<section class="bt bt-c3 ${cls} pnp-clica"${clica(k)}><div class="bt-cab"><h3>${titulo}</h3>${chip(k)}</div>
      <div class="bt-num">${igNum(a[k])}</div><div class="bt-sub">${b ? `${igNum(b[k])} em ${p.anoAnterior}` : ''}</div><div class="pnp-ver">Por unidade e perfil ›</div></section>`;
  const pv = pnpPorVaga(a), pvAnt = pnpPorVaga(b);
  const procura = p.campi.filter(u => u.vagas > 0).sort((x, y) => (y.porVaga || 0) - (x.porVaga || 0)), maxP = Math.max(...procura.map(u => u.porVaga || 0), 1);
  const bl = [
    cartao('Matrículas', 'matr', 'bt-cor'),
    cartao('Ingressantes', 'ingr', 'pnp-cor-verde'),
    cartao('Concluintes', 'concl', 'bt-cor-azul'),
    `<section class="bt bt-c3 bt-escuro"><div class="bt-cab"><h3>Inscritos por vaga</h3></div>
      <div class="bt-num">${pnpRazaoTxt(pv)}</div><div class="bt-sub">${igNum(a.inscr)} inscritos · ${igNum(a.vagas)} vagas${pvAnt != null ? ` · ${pnpRazaoTxt(pvAnt)} em ${p.anoAnterior}` : ''}</div></section>`,
    `<section class="bt bt-c12"><div class="bt-cab"><h3>Oferta e procura</h3><span class="bt-mini">vagas, inscritos e ingressantes por ano</span></div>
      <div class="pnp-rola-x"><div class="bt-grafico pnp-largo" style="height:230px"><canvas id="cv-ppOferta"></canvas></div></div></section>`,
    htmlPnpMarcos(p, f),
    `<section class="bt bt-c8"><div class="bt-cab"><h3>Concluintes por ano e tipo de curso</h3><span class="bt-mini">${escapeHtml(f.campus ? pnpNomeCampus(f.campus) : 'IFPB')}</span></div>
      <div class="pnp-rola-x"><div class="bt-grafico pnp-largo" style="height:260px"><canvas id="cv-ppConcl"></canvas></div></div></section>`,
    `<section class="bt bt-c4 pnp-cor-procura"><div class="bt-cab"><h3>Inscritos por vaga, por unidade</h3><span class="bt-mini">${escapeHtml(p.ano)}</span></div>
      <div class="bt-bens pnp-lista">${procura.map(u => `<div class="bt-ben${f.campus && f.campus !== u.campus ? ' sem' : ''}" title="${escapeAttr(`${igNum(u.inscr)} inscritos · ${igNum(u.vagas)} vagas`)}"><div class="bt-ben-r"><span>${escapeHtml(u.nome)}</span><b>${pnpRazaoTxt(u.porVaga)}</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(2, (u.porVaga || 0) / maxP * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></section>`,
    ...htmlPnpPessoal(p, f),
  ];
  return `${htmlPnpFiltros(p, f)}<div class="bento pnp-panorama">${bl.join('')}</div>`;
}

const pnpSemPerfil = `<p class="muted pnp-sem">Importe o arquivo “Classificação Racial, Renda e Sexo” em Integrações › Plataforma Nilo Peçanha.</p>`;
const pnpSoInst = f => f.campus || f.modalidade ? '<span class="bt-mini" title="A PNP entrega o perfil só por instituição">IFPB inteiro</span>' : '';
function htmlPnpSexo(p, f){
  const pf = p.perfil;
  const corpo = !pf ? pnpSemPerfil : (() => {
    const fem = pf.dims.sexo.find(x => x.chave === 'Feminino') || { pIfpb: 0, pIfs: 0, ifpb: 0 }, mas = pf.dims.sexo.find(x => x.chave === 'Masculino') || { pIfpb: 0, pIfs: 0, ifpb: 0 };
    return `<div class="pnp-sexo">
        <div class="pnp-sexo-n"><b>${pnpP1(fem.pIfpb)}</b><span>feminino</span><small>${igNum(fem.ifpb)}</small></div>
        <div class="pnp-sexo-n dir"><b>${pnpP1(mas.pIfpb)}</b><span>masculino</span><small>${igNum(mas.ifpb)}</small></div>
      </div>
      <div class="pnp-sexo-barra"><span class="f" style="flex-basis:${fem.pIfpb.toFixed(2)}%"></span><span class="m" style="flex-basis:${mas.pIfpb.toFixed(2)}%"></span></div>
      <div class="bt-sub">Institutos Federais: ${pnpP1(fem.pIfs)} feminino · ${pnpP1(mas.pIfs)} masculino</div>`;
  })();
  return `<section class="bt bt-c4 bt-suave"><div class="bt-cab"><h3>Sexo</h3><span class="bt-mini">% ${pnpDasMedida(pf ? pf.medida : 'matr')}</span></div>${pf ? pnpSoIfpb(p, f) : ''}${corpo}</section>`;
}
// barras do IFPB (%) com a marca dos Institutos Federais
function htmlPnpBarrasPerfil(p, f, dim, titulo, cls, mini = '', colunas = false){
  const pf = p.perfil;
  if(!pf) return `<section class="bt ${cls}"><div class="bt-cab"><h3>${titulo}</h3></div>${pnpSemPerfil}</section>`;
  const linhas = pf.dims[dim], max = Math.max(...linhas.map(x => Math.max(x.pIfpb, x.pIfs)), 1);
  const leg = `<ul class="pnp-leg"><li><i class="ifpb"></i>IFPB</li><li><i class="ifs"></i>Institutos Federais</li></ul>`;
  if(colunas) return `<section class="bt ${cls}"><div class="bt-cab"><h3>${titulo}</h3><span class="bt-mini">% ${pnpDasMedida(pf.medida)}</span></div>${pnpSoIfpb(p, f)}
      <div class="pnp-rola-x"><div class="pnp-colunas pnp-largo">${linhas.map(x => `<div class="pnp-coluna" title="${escapeAttr(`${x.rotulo}: IFPB ${pnpP1(x.pIfpb)} (${igNum(x.ifpb)}) · Institutos Federais ${pnpP1(x.pIfs)}`)}">
        <small>${pnpP1(x.pIfpb)}</small><div class="pnp-col-trilho"><i class="ifpb" style="height:${(x.pIfpb / max * 100).toFixed(1)}%"></i><b class="ifs" style="bottom:${(x.pIfs / max * 100).toFixed(1)}%"></b></div><em>${escapeHtml(x.rotulo)}</em></div>`).join('')}</div></div>${leg}</section>`;
  return `<section class="bt ${cls}"><div class="bt-cab"><h3>${titulo}</h3><span class="bt-mini">${mini || `% ${pnpDasMedida(pf.medida)}`}</span></div>${pnpSoIfpb(p, f)}
      <div class="pnp-perfil">${linhas.map(x => `<div class="pnp-perfil-l" title="${escapeAttr(`${x.rotulo}: IFPB ${pnpP1(x.pIfpb)} (${igNum(x.ifpb)}) · Institutos Federais ${pnpP1(x.pIfs)}`)}">
        <span>${escapeHtml(x.rotulo)}</span><div class="pnp-perfil-trilho"><i class="ifpb" style="width:${(x.pIfpb / max * 100).toFixed(1)}%"></i><b class="ifs" style="left:${(x.pIfs / max * 100).toFixed(1)}%"></b></div><em>${pnpP1(x.pIfpb)}</em></div>`).join('')}</div>${leg}</section>`;
}
// tela de detalhe de uma medida (matrículas, ingressantes ou concluintes): por unidade, ao longo dos anos e perfil dos estudantes
function htmlPnpDetalhe({ p, f }){
  const m = f.vista, nome = PNP_MEDIDA_NOME[m];
  // com uma unidade no filtro, o detalhe mostra só ela (o total do cartão é o da unidade)
  const campiVis = f.campus ? p.campi.filter(u => u.campus === f.campus) : p.campi, quem = f.campus ? pnpNomeCampus(f.campus) : 'IFPB';
  const lista = campiVis.filter(u => u.noAno(m) > 0).sort((x, y) => y.noAno(m) - x.noAno(m)), maxC = Math.max(...lista.map(u => u.noAno(m)), 1);
  const grupos = p.tipos.filter(k => lista.some(u => u.grupoDe(k, m)));
  const fundo = { matr: 'pnp-cor-lavanda', ingr: 'pnp-cor-verde-suave', concl: 'pnp-cor-azul-suave' }[m];
  const bl = [`<section class="bt bt-c12 ${fundo}"><div class="bt-cab"><h3>${nome[0].toUpperCase() + nome.slice(1)} por unidade e tipo de curso</h3><span class="bt-mini">${escapeHtml(quem)} · ${escapeHtml(p.ano)} · ${igNum(p.atual[m])} ${nome}</span></div>
      <div class="pnp-uni-grade${f.campus ? ' uma' : ''}">${lista.map(u => `<div class="pnp-uni">
        <div class="bt-ben-r"><span>${escapeHtml(u.nome)}</span><b>${igNum(u.noAno(m))}</b></div>
        <div class="pnp-uni-barra" style="width:${Math.max(2, u.noAno(m) / maxC * 100).toFixed(1)}%">${grupos.filter(k => u.grupoDe(k, m)).map(k => `<i style="flex-basis:${(u.grupoDe(k, m) / u.noAno(m) * 100).toFixed(2)}%; background:${PNP_COR_GRUPO[k]}" title="${escapeAttr(`${pnpNomeGrupo(k)}: ${igNum(u.grupoDe(k, m))}`)}"></i>`).join('')}</div></div>`).join('') || `<p class="muted">Sem ${nome} no filtro.</p>`}</div>
      <ul class="pnp-leg">${grupos.map(k => `<li><i style="background:${PNP_COR_GRUPO[k]}"></i>${escapeHtml(pnpNomeGrupo(k))}</li>`).join('')}</ul></section>`];
  const tot = Object.fromEntries(p.anos.map(x => [x, campiVis.reduce((s, u) => s + (u.serieDe(m)[x] || 0), 0)]));
  bl.push(`<section class="bt bt-c12 pnp-curvas"><div class="bt-cab"><h3>${nome[0].toUpperCase() + nome.slice(1)} por unidade ao longo dos anos</h3><span class="bt-mini">${escapeHtml(pnpDescTipos(p))}${f.modalidade ? ' · ' + escapeHtml(f.modalidade.replace('Educação ', '').toLowerCase()) : ''}</span></div>
      <div class="tabela-rolagem"><table class="ig-docs sem-paginacao">
        <thead><tr><th>Unidade</th><th class="th-center">Curva</th>${p.anos.map(x => `<th class="num th-center">${x}</th>`).join('')}</tr></thead>
        <tbody>${campiVis.map(u => { const se = u.serieDe(m); return `<tr><td>${escapeHtml(u.nome)}</td><td class="th-center">${pnpSpark(se, p.anos)}</td>${p.anos.map(x => `<td class="num${x === p.ano ? ' pnp-ano' : ''}">${se[x] ? igNum(se[x]) : ''}</td>`).join('')}</tr>`; }).join('')}</tbody>
        ${f.campus ? '' : `<tfoot><tr><td>IFPB</td><td class="th-center">${pnpSpark(tot, p.anos)}</td>${p.anos.map(x => `<td class="num">${igNum(tot[x])}</td>`).join('')}</tr></tfoot>`}
      </table></div></section>`);
  // perfil dos estudantes desta medida, primeiro (o arquivo é só por instituição: IFPB inteiro × Institutos Federais)
  bl.unshift(htmlPnpSexo(p, f), htmlPnpBarrasPerfil(p, f, 'raca', 'Cor/raça', 'bt-c4 pnp-cor-raca'), htmlPnpBarrasPerfil(p, f, 'renda', 'Renda familiar per capita', 'bt-c4 pnp-cor-renda', 'em salários mínimos'),
    htmlPnpBarrasPerfil(p, f, 'idade', 'Faixa etária', 'bt-c12 pnp-cor-idade', '', true));
  return `${htmlPnpFiltros(p, f)}<div class="bento pnp-panorama">${bl.join('')}</div>`;
}
function desenharPanoramaPnp(vm){
  const { p, f } = vm; if(!p.anos.length || PNP_MEDIDA_NOME[f.vista]) return;
  const base = () => { const o = asOpcoesRedondas(false); o.scales.y.ticks.callback = v => igNum(v); o.plugins.tooltip.callbacks.label = c => `${c.dataset.label}: ${igNum(c.parsed.y)}`; o.interaction = { mode: 'index', intersect: false }; return o; };
  // concluintes: barras empilhadas no formato dos marcos legais (segmentos colados, cantos arredondados só nas pontas,
  // números dentro dos segmentos); a orientação continua vertical
  const grupos = PNP_GRUPOS_CURSO.filter(([k]) => p.tipos.includes(k) && p.anos.some(a => p.porGrupo[a][k] > 0));
  const op1 = base(); op1.scales.x.stacked = true; op1.scales.y.stacked = true;
  op1.plugins.tooltip.callbacks.footer = it => `Total: ${igNum(it.reduce((s, x) => s + x.parsed.y, 0))}`;
  const visiveis = (ch, i) => ch.data.datasets.map((d, di) => di).filter(di => ch.isDatasetVisible(di) && (ch.data.datasets[di].data[i] || 0) > 0);
  const raio = ctx => { if(ctx.type !== 'data') return 0; const v = visiveis(ctx.chart, ctx.dataIndex), r = 6;
    const topo = v[v.length - 1] === ctx.datasetIndex, base = v[0] === ctx.datasetIndex;
    return { topLeft: topo ? r : 0, topRight: topo ? r : 0, bottomLeft: base ? r : 0, bottomRight: base ? r : 0 }; };
  const rotulos = { id: 'ppRotulos', afterDatasetsDraw(ch){
    const c = ch.ctx; c.save(); c.font = '700 11px Inter, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF';
    ch.data.datasets.forEach((d, di) => { if(!ch.isDatasetVisible(di)) return; ch.getDatasetMeta(di).data.forEach((el, i) => {
      const v = d.data[i] || 0, h = Math.abs(el.base - el.y); if(v <= 0 || h < 16 || el.width < 26) return;
      c.fillText(igNum(v), el.x, (el.y + el.base) / 2); }); });
    c.restore(); } };
  novoGrafico('ppConcl', { type: 'bar', data: { labels: p.anos, datasets: grupos.map(([k, n]) => ({ label: n, data: p.anos.map(a => p.porGrupo[a][k]),
    backgroundColor: PNP_COR_GRUPO[k], borderRadius: raio, borderSkipped: false, borderWidth: 0, categoryPercentage: .78, barPercentage: .92, maxBarThickness: 64 })) },
    options: op1, plugins: [rotulos] });
  const linhas = [['vagas', 'Vagas', '#98A4B6'], ['inscr', 'Inscritos', '#3D63E0'], ['ingr', 'Ingressantes', '#4DA157']];
  novoGrafico('ppOferta', { type: 'line', data: { labels: p.anos, datasets: linhas.map(([k, n, c]) => ({ label: n, data: p.anos.map(a => p.serie[a][k]),
    borderColor: c, backgroundColor: c, borderWidth: 2.5, tension: .3, pointRadius: 3, pointBackgroundColor: c, pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 })) }, options: base() });
}

// pessoal: cartões e titulação de docentes e técnicos-administrativos
function htmlPnpPessoal(p, f){
  const ps = p.pessoal;
  const sem = t => `<section class="bt bt-c12"><div class="bt-cab"><h3>${t}</h3></div><p class="muted pnp-sem">Importe os arquivos “Titulação Docente”, “Técnico-Administrativo por Nível” e “Professores por Instituição” em Integrações › Plataforma Nilo Peçanha.</p></section>`;
  if(!ps) return [sem('Docentes e técnicos-administrativos')];
  const t = ps.tit, out = [];
  const dif = (x, y) => y ? `<span class="bt-chip pnp-var ${x >= y ? 'sobe' : 'desce'}" title="em relação ao ano anterior">${pnpPcV(pnpVariacao(x, y))}</span>` : '';
  if(t){
    out.push(`<section class="bt bt-c3 pnp-cor-laranja"><div class="bt-cab"><h3>Docentes</h3>${t.ant ? dif(t.ifpb.docentes, t.ant.docentes) : ''}</div>
      <div class="bt-num">${igNum(t.ifpb.docentes)}</div><div class="bt-sub">${igNum(t.ifpb.efetivos)} efetivos · ${igNum(t.ifpb.servidores)} servidores no total</div></section>`);
    out.push(`<section class="bt bt-c3 pnp-cor-indigo"><div class="bt-cab"><h3 title="Índice de Titulação do Corpo Docente: média da titulação dos docentes, de 1 (graduação) a 5 (doutorado)">Índice de titulação docente</h3></div>
      <div class="bt-num">${t.ifpb.itcd != null ? t.ifpb.itcd.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '—'}</div><div class="bt-sub">ITCD, de 1 (graduação) a 5 (doutorado) · Institutos Federais: ${t.ifs.itcd != null ? t.ifs.itcd.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '—'}</div></section>`);
  }
  if(ps.deIfpb != null) out.push(`<section class="bt bt-c3 pnp-cor-raca-forte"><div class="bt-cab"><h3 title="Docentes em regime de dedicação exclusiva">Docentes em DE</h3></div>
      <div class="bt-num">${pnpP1(ps.deIfpb)}</div><div class="bt-sub">${ps.jornada.map(x => `${escapeHtml(x.rotulo)} ${pnpP1(x.pIfpb)}`).join(' · ')} · Institutos Federais: ${pnpP1(ps.deIfs)} em DE</div></section>`);
  if(ps.taeTotal != null) out.push(`<section class="bt bt-c3 bt-escuro"><div class="bt-cab"><h3>Técnicos-administrativos</h3></div>
      <div class="bt-num">${igNum(ps.taeTotal)}</div><div class="bt-sub">${t ? `${pnpRazaoTxt(t.ifpb.docentes ? ps.taeTotal / t.ifpb.docentes : null)} por docente` : ''}</div></section>`);
  const barras = (titulo, linhas, cls) => { const max = Math.max(...linhas.map(x => Math.max(x.pIfpb, x.pIfs)), 1);
    return `<section class="bt bt-c6 ${cls}"><div class="bt-cab"><h3>${titulo}</h3><span class="bt-mini">% por titulação</span></div>${pnpSoIfpb(p, f)}
      <div class="pnp-perfil">${linhas.map(x => `<div class="pnp-perfil-l" title="${escapeAttr(`${x.rotulo}: IFPB ${pnpP1(x.pIfpb)} (${igNum(x.ifpb)}) · Institutos Federais ${pnpP1(x.pIfs)}`)}">
        <span>${escapeHtml(x.rotulo)}</span><div class="pnp-perfil-trilho"><i class="ifpb" style="width:${(x.pIfpb / max * 100).toFixed(1)}%"></i><b class="ifs" style="left:${(x.pIfs / max * 100).toFixed(1)}%"></b></div><em>${pnpP1(x.pIfpb)}</em></div>`).join('')}</div>
      <ul class="pnp-leg"><li><i class="ifpb"></i>IFPB</li><li><i class="ifs"></i>Institutos Federais</li></ul></section>`; };
  // os quatro cartões de pessoal: aviso compacto quando há filtro
  if(pnpTemFiltro(p, f)) for(let i = 0; i < out.length; i++) out[i] = out[i].replace('<div class="bt-num">', '<div class="pnp-so-ifpb curto" title="Os filtros não alcançam este cartão: a PNP entrega os dados de pessoal só para o IFPB inteiro">IFPB inteiro · sem filtro</div><div class="bt-num">');
  if(ps.docTit) out.push(barras('Titulação dos docentes', ps.docTit, 'pnp-cor-doc'));
  if(ps.tae) out.push(barras('Titulação dos técnicos-administrativos', ps.tae, 'pnp-cor-tae'));
  return out;
}

// atendimento aos marcos legais por unidade: barras horizontais empilhadas (técnico, PROEJA, formação de professores, outros)
const PNP_MARCOS = [['tecSemEja', 'Técnico (exceto PROEJA)', '#3D63E0'], ['eja', 'PROEJA', '#E0A422'], ['form', 'Formação de professores', '#4DA157'], ['outros', 'Outros', '#C9CED8']];
function htmlPnpMarcos(p, f){
  const m = p.marcos;
  if(!m) return `<section class="bt bt-c12"><div class="bt-cab"><h3>Atendimento aos marcos legais por unidade</h3></div><p class="muted pnp-sem">Importe o arquivo “Percentuais Legais” em Integrações › Plataforma Nilo Peçanha.</p></section>`;
  const p1 = v => pnpP1(v);
  const linha = (x, cls = '') => `<div class="pnp-marco ${cls}${f.campus && x.campus && f.campus !== x.campus ? ' sem' : ''}" title="${escapeAttr(`${x.nome} · técnicos ${p1(x.tec)} (PROEJA ${p1(x.eja)}) · formação de professores ${p1(x.form)} · outros ${p1(x.outros)}`)}">
      <span class="pnp-marco-n">${escapeHtml(x.nome)}</span>
      <div class="pnp-marco-barra">${PNP_MARCOS.map(([k, , cor]) => x[k] > 0 ? `<i style="flex-basis:${x[k].toFixed(2)}%; background:${cor}">${x[k] >= 7 ? `<b>${Math.round(x[k])}</b>` : ''}</i>` : '').join('')}<em class="meta50"></em></div>
      <span class="pnp-marco-v ${x.tec >= 50 ? 'ok' : 'falta'}">${p1(x.tec)}</span><span class="pnp-marco-v ${x.form >= 20 ? 'ok' : 'falta'}">${p1(x.form)}</span><span class="pnp-marco-v ${x.eja >= 10 ? 'ok' : 'falta'}">${p1(x.eja)}</span>
    </div>`;
  return `<section class="bt bt-c12 pnp-marcos pnp-marcos-escuro"><div class="bt-cab"><h3>Atendimento aos marcos legais por unidade</h3><span class="bt-mini">${escapeHtml(p.ano)} · % das matrículas equivalentes · o PROEJA também conta nos técnicos</span></div>${pnpSoTodosCursos(p, f)}
      <div class="pnp-rola-x"><div class="pnp-marcos-corpo pnp-largo">
      <div class="pnp-marco pnp-marco-cab"><span></span><span></span><span>Técnicos<small>mín. 50%</small></span><span>Formação<small>mín. 20%</small></span><span>PROEJA<small>mín. 10%</small></span></div>
      ${m.ifpb ? linha(m.ifpb, 'ifpb') : ''}
      <div class="pnp-marcos-rolagem">${m.unidades.map(x => linha(x)).join('')}</div>
      </div></div>
      <ul class="pnp-leg">${PNP_MARCOS.map(([, n, cor]) => `<li><i style="background:${cor}"></i>${n}</li>`).join('')}<li><i class="pnp-leg-meta"></i>50% (mínimo de técnicos)</li></ul></section>`;
}
