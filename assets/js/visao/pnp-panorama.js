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
function pnpSpark(serie, anos){
  const v = anos.map(a => serie[a] || 0), max = Math.max(...v, 1), w = 96, h = 28;
  const pts = v.map((x, i) => `${(i * w / Math.max(1, v.length - 1)).toFixed(1)},${(h - 2 - x / max * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" class="pnp-spark" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="var(--c2)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}
const pnpDescTipos = p => { const m = p.gruposComDados.filter(k => p.tipos.includes(k)); return m.length === p.gruposComDados.length ? 'todos os cursos' : m.map(pnpNomeGrupo).join(', '); };
function htmlPnpFiltros(p, f){
  const op = (lista, v) => lista.map(([k, n]) => `<option value="${escapeAttr(k)}"${k === v ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('');
  const caixas = p.gruposComDados.map(k => `<label class="pnp-check"><input type="checkbox" value="${k}" ${p.tipos.includes(k) ? 'checked' : ''} onchange="ppTipo(this)"><i style="background:${PNP_COR_GRUPO[k]}"></i>${escapeHtml(pnpNomeGrupo(k))}</label>`).join('');
  return `<div class="filter-bar">
      <div class="filter-field"><label for="ppAno">Ano base</label><select id="ppAno" onchange="ppFiltro('ano', this.value)">${op(p.anos.slice().reverse().map(a => [a, a]), p.ano)}</select></div>
      <div class="filter-field"><label for="ppCampus">Unidade</label><select id="ppCampus" onchange="ppFiltro('campus', this.value)">${op([['', 'IFPB (todas)'], ...p.unidades.map(u => [u, pnpNomeCampus(u)])], f.campus || '')}</select></div>
      <div class="filter-field"><label for="ppMod">Modalidade</label><select id="ppMod" onchange="ppFiltro('modalidade', this.value)">${op([['', 'Todas'], ...p.modalidades.map(m => [m, m.replace('Educação ', '')])], f.modalidade || '')}</select></div>
      <div class="filter-field pnp-tipos"><label>Tipo de curso</label><div class="pnp-checks">${caixas}</div></div>
    </div>
    <div class="result-count">${escapeHtml(f.campus ? pnpNomeCampus(f.campus) : 'IFPB')} · ano base ${escapeHtml(p.ano)} · ${escapeHtml(pnpDescTipos(p))}${f.modalidade ? ' · ' + escapeHtml(f.modalidade.replace('Educação ', '').toLowerCase()) : ''}</div>`;
}
// vm = { p (pnpPanorama), f }
function htmlPanoramaPnp(vm){
  const { p, f } = vm;
  if(!p.anos.length) return `<div class="aviso-box discreto"><p>O arquivo Dados Gerais da PNP ainda não foi importado. A importação fica em Integrações › Plataforma Nilo Peçanha.</p></div>`;
  return f.vista === 'concluintes' ? htmlPnpConcluintes(vm) : htmlPnpResumo(vm);
}
function htmlPnpResumo({ p, f }){
  const a = p.atual, b = p.anterior;
  const chip = k => { const v = b ? pnpVariacao(a[k], b[k]) : null; return v != null ? `<span class="bt-chip pnp-var ${v >= 0 ? 'sobe' : 'desce'}" title="em relação a ${p.anoAnterior}">${pnpPcV(v)}</span>` : ''; };
  const cartao = (titulo, k, cls, extra = '') => `<section class="bt bt-c3 ${cls}"${extra}><div class="bt-cab"><h3>${titulo}</h3>${chip(k)}</div>
      <div class="bt-num">${igNum(a[k])}</div><div class="bt-sub">${b ? `${igNum(b[k])} em ${p.anoAnterior}` : ''}</div>${cls.includes('pnp-clica') ? '<div class="pnp-ver">Ver por unidade ›</div>' : ''}</section>`;
  const pv = pnpPorVaga(a), pvAnt = pnpPorVaga(b);
  const secao = (t, dir = '', nota = '') => `<div class="pnp-secao"><h2 class="titulo-n2">${t}</h2>${nota ? `<span class="pnp-secao-nota">${nota}</span>` : ''}${dir}</div>`;
  const procura = p.campi.filter(u => u.vagas > 0).sort((x, y) => (y.porVaga || 0) - (x.porVaga || 0)), maxP = Math.max(...procura.map(u => u.porVaga || 0), 1);
  const bl = [
    secao('Oferta, matrículas e concluintes', '', `${escapeHtml(f.campus ? pnpNomeCampus(f.campus) : 'IFPB')} · ${escapeHtml(pnpDescTipos(p))}`),
    cartao('Matrículas', 'matr', 'bt-cor'),
    cartao('Ingressantes', 'ingr', 'pnp-cor-verde'),
    cartao('Concluintes', 'concl', 'bt-cor-azul pnp-clica', ` role="button" tabindex="0" onclick="ppIr('concluintes')" onkeydown="if(event.key==='Enter')ppIr('concluintes')" title="Ver os concluintes por unidade"`),
    `<section class="bt bt-c3 bt-escuro"><div class="bt-cab"><h3>Inscritos por vaga</h3></div>
      <div class="bt-num">${pnpRazaoTxt(pv)}</div><div class="bt-sub">${igNum(a.inscr)} inscritos · ${igNum(a.vagas)} vagas${pvAnt != null ? ` · ${pnpRazaoTxt(pvAnt)} em ${p.anoAnterior}` : ''}</div></section>`,
    `<section class="bt bt-c8"><div class="bt-cab"><h3>Concluintes por ano e tipo de curso</h3><span class="bt-mini">${escapeHtml(f.campus ? pnpNomeCampus(f.campus) : 'IFPB')}</span></div>
      <div class="bt-grafico" style="height:260px"><canvas id="cv-ppConcl"></canvas></div></section>`,
    `<section class="bt bt-c4 pnp-cor-procura"><div class="bt-cab"><h3>Inscritos por vaga, por unidade</h3><span class="bt-mini">${escapeHtml(p.ano)}</span></div>
      <div class="bt-bens pnp-lista">${procura.map(u => `<div class="bt-ben${f.campus && f.campus !== u.campus ? ' sem' : ''}" title="${escapeAttr(`${igNum(u.inscr)} inscritos · ${igNum(u.vagas)} vagas`)}"><div class="bt-ben-r"><span>${escapeHtml(u.nome)}</span><b>${pnpRazaoTxt(u.porVaga)}</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(2, (u.porVaga || 0) / maxP * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></section>`,
    `<section class="bt bt-c12"><div class="bt-cab"><h3>Oferta e procura</h3><span class="bt-mini">vagas, inscritos e ingressantes por ano</span></div>
      <div class="bt-grafico" style="height:230px"><canvas id="cv-ppOferta"></canvas></div></section>`,
    secao('Perfil dos estudantes', p.perfil ? pnpMedidaSel(f) : '', 'IFPB inteiro, comparado com os Institutos Federais'),
    htmlPnpSexo(p, f),
    htmlPnpBarrasPerfil(p, f, 'raca', 'Cor/raça', 'bt-c4 pnp-cor-raca'),
    htmlPnpBarrasPerfil(p, f, 'renda', 'Renda familiar per capita', 'bt-c4 pnp-cor-renda', 'em salários mínimos'),
    htmlPnpBarrasPerfil(p, f, 'idade', 'Faixa etária', 'bt-c12 pnp-cor-idade', '', true),
    secao('Pessoal', '', 'IFPB inteiro, comparado com os Institutos Federais'),
    ...htmlPnpPessoal(p),
  ];
  return `${htmlPnpFiltros(p, f)}<div class="bento pnp-panorama">${bl.join('')}</div>
    <p class="form-nota ig-nota">Fonte: Plataforma Nilo Peçanha (Extrator). Matrículas, ingressantes, concluintes, vagas e inscritos: arquivo Dados Gerais, por curso, com as unidades pelo nome de hoje. FIC: cursos de qualificação profissional (formação inicial e continuada), que costumam concentrar picos de concluintes. Perfil dos estudantes (arquivo Classificação Racial, Renda e Sexo) e Pessoal (Titulação Docente, Técnico-Administrativo por Nível e Professores por Instituição): a PNP entrega só por instituição, então valem para o IFPB inteiro, sem os filtros de unidade, tipo de curso e modalidade, comparados com o conjunto dos Institutos Federais. ITCD dos Institutos Federais: média ponderada pelo número de docentes.</p>`;
}
// perfil: aviso quando o arquivo não foi importado; seletor da medida (matrículas, ingressantes, concluintes)
const pnpMedidaSel = f => `<div class="ind-vis pnp-medida">${Object.entries(PNP_MEDIDA_NOME).map(([k, n]) => `<button type="button" class="${(f.medida || 'matr') === k ? 'on' : ''}" onclick="ppFiltro('medida', '${k}')">${n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div>`;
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
  return `<section class="bt bt-c4 bt-suave"><div class="bt-cab"><h3>Sexo</h3><span class="bt-mini">% das ${pf ? PNP_MEDIDA_NOME[pf.medida] : 'matrículas'}</span></div>${corpo}</section>`;
}
// barras do IFPB (%) com a marca dos Institutos Federais
function htmlPnpBarrasPerfil(p, f, dim, titulo, cls, mini = '', colunas = false){
  const pf = p.perfil;
  if(!pf) return `<section class="bt ${cls}"><div class="bt-cab"><h3>${titulo}</h3></div>${pnpSemPerfil}</section>`;
  const linhas = pf.dims[dim], max = Math.max(...linhas.map(x => Math.max(x.pIfpb, x.pIfs)), 1);
  const leg = `<ul class="pnp-leg"><li><i class="ifpb"></i>IFPB</li><li><i class="ifs"></i>Institutos Federais</li></ul>`;
  if(colunas) return `<section class="bt ${cls}"><div class="bt-cab"><h3>${titulo}</h3><span class="bt-mini">% das ${PNP_MEDIDA_NOME[pf.medida]}</span></div>
      <div class="pnp-colunas">${linhas.map(x => `<div class="pnp-coluna" title="${escapeAttr(`${x.rotulo}: IFPB ${pnpP1(x.pIfpb)} (${igNum(x.ifpb)}) · Institutos Federais ${pnpP1(x.pIfs)}`)}">
        <small>${pnpP1(x.pIfpb)}</small><div class="pnp-col-trilho"><i class="ifpb" style="height:${(x.pIfpb / max * 100).toFixed(1)}%"></i><b class="ifs" style="bottom:${(x.pIfs / max * 100).toFixed(1)}%"></b></div><em>${escapeHtml(x.rotulo)}</em></div>`).join('')}</div>${leg}</section>`;
  return `<section class="bt ${cls}"><div class="bt-cab"><h3>${titulo}</h3><span class="bt-mini">${mini || `% das ${PNP_MEDIDA_NOME[pf.medida]}`}</span></div>
      <div class="pnp-perfil">${linhas.map(x => `<div class="pnp-perfil-l" title="${escapeAttr(`${x.rotulo}: IFPB ${pnpP1(x.pIfpb)} (${igNum(x.ifpb)}) · Institutos Federais ${pnpP1(x.pIfs)}`)}">
        <span>${escapeHtml(x.rotulo)}</span><div class="pnp-perfil-trilho"><i class="ifpb" style="width:${(x.pIfpb / max * 100).toFixed(1)}%"></i><b class="ifs" style="left:${(x.pIfs / max * 100).toFixed(1)}%"></b></div><em>${pnpP1(x.pIfpb)}</em></div>`).join('')}</div>${leg}</section>`;
}
// tela de detalhe: concluintes por unidade
function htmlPnpConcluintes({ p, f }){
  const lista = p.campi.filter(u => u.conclAno > 0).sort((x, y) => y.conclAno - x.conclAno), maxC = Math.max(...lista.map(u => u.conclAno), 1);
  const grupos = p.tipos.filter(k => lista.some(u => u.grupos[k]));
  const bl = [`<section class="bt bt-c12 pnp-cor-lavanda"><div class="bt-cab"><h3>Concluintes por unidade e tipo de curso</h3><span class="bt-mini">${escapeHtml(p.ano)} · ${igNum(p.atual.concl)} concluintes</span></div>
      <div class="pnp-uni-grade">${lista.map(u => `<div class="pnp-uni${f.campus && f.campus !== u.campus ? ' sem' : ''}">
        <div class="bt-ben-r"><span>${escapeHtml(u.nome)}</span><b>${igNum(u.conclAno)}</b></div>
        <div class="pnp-uni-barra" style="width:${Math.max(2, u.conclAno / maxC * 100).toFixed(1)}%">${grupos.filter(k => u.grupos[k]).map(k => `<i style="flex-basis:${(u.grupos[k] / u.conclAno * 100).toFixed(2)}%; background:${PNP_COR_GRUPO[k]}" title="${escapeAttr(`${pnpNomeGrupo(k)}: ${igNum(u.grupos[k])}`)}"></i>`).join('')}</div></div>`).join('') || '<p class="muted">Sem concluintes no filtro.</p>'}</div>
      <ul class="pnp-leg">${grupos.map(k => `<li><i style="background:${PNP_COR_GRUPO[k]}"></i>${escapeHtml(pnpNomeGrupo(k))}</li>`).join('')}</ul></section>`];
  const tot = Object.fromEntries(p.anos.map(x => [x, p.campi.reduce((s, u) => s + (u.serieConcl[x] || 0), 0)]));
  bl.push(`<section class="bt bt-c12 pnp-curvas"><div class="bt-cab"><h3>Concluintes por unidade ao longo dos anos</h3><span class="bt-mini">${escapeHtml(pnpDescTipos(p))}</span></div>
      <div class="tabela-rolagem"><table class="ig-docs sem-paginacao">
        <thead><tr><th>Unidade</th><th class="th-center">Curva</th>${p.anos.map(x => `<th class="num th-center">${x}</th>`).join('')}</tr></thead>
        <tbody>${p.campi.map(u => `<tr${f.campus === u.campus ? ' class="pnp-sel"' : ''}><td>${escapeHtml(u.nome)}</td><td class="th-center">${pnpSpark(u.serieConcl, p.anos)}</td>${p.anos.map(x => `<td class="num${x === p.ano ? ' pnp-ano' : ''}">${u.serieConcl[x] ? igNum(u.serieConcl[x]) : ''}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><td>IFPB</td><td class="th-center">${pnpSpark(tot, p.anos)}</td>${p.anos.map(x => `<td class="num">${igNum(tot[x])}</td>`).join('')}</tr></tfoot>
      </table></div></section>`);
  return `${htmlPnpFiltros(p, f)}<div class="bento pnp-panorama">${bl.join('')}</div>
    <p class="form-nota ig-nota">Fonte: Plataforma Nilo Peçanha, arquivo Dados Gerais (Extrator, consulta 3), por curso. Unidades pelo nome de hoje.</p>`;
}
function desenharPanoramaPnp(vm){
  const { p, f } = vm; if(!p.anos.length || f.vista === 'concluintes') return;
  const base = () => { const o = asOpcoesRedondas(false); o.scales.y.ticks.callback = v => igNum(v); o.plugins.tooltip.callbacks.label = c => `${c.dataset.label}: ${igNum(c.parsed.y)}`; o.interaction = { mode: 'index', intersect: false }; return o; };
  // concluintes: barras empilhadas pelos tipos de curso marcados
  const grupos = PNP_GRUPOS_CURSO.filter(([k]) => p.tipos.includes(k) && p.anos.some(a => p.porGrupo[a][k] > 0));
  const op1 = base(); op1.scales.x.stacked = true; op1.scales.y.stacked = true;
  op1.plugins.tooltip.callbacks.footer = it => `Total: ${igNum(it.reduce((s, x) => s + x.parsed.y, 0))}`;
  novoGrafico('ppConcl', { type: 'bar', data: { labels: p.anos, datasets: grupos.map(([k, n]) => ({ label: n, data: p.anos.map(a => p.porGrupo[a][k]),
    backgroundColor: PNP_COR_GRUPO[k], borderRadius: 4, borderSkipped: false, maxBarThickness: 46 })) }, options: op1 });
  const linhas = [['vagas', 'Vagas', '#98A4B6'], ['inscr', 'Inscritos', '#3D63E0'], ['ingr', 'Ingressantes', '#4DA157']];
  novoGrafico('ppOferta', { type: 'line', data: { labels: p.anos, datasets: linhas.map(([k, n, c]) => ({ label: n, data: p.anos.map(a => p.serie[a][k]),
    borderColor: c, backgroundColor: c, borderWidth: 2.5, tension: .3, pointRadius: 3, pointBackgroundColor: c, pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 })) }, options: base() });
}

// pessoal: cartões e titulação de docentes e técnicos-administrativos
function htmlPnpPessoal(p){
  const ps = p.pessoal;
  const sem = t => `<section class="bt bt-c12"><div class="bt-cab"><h3>${t}</h3></div><p class="muted pnp-sem">Importe os arquivos “Titulação Docente”, “Técnico-Administrativo por Nível” e “Professores por Instituição” em Integrações › Plataforma Nilo Peçanha.</p></section>`;
  if(!ps) return [sem('Docentes e técnicos-administrativos')];
  const t = ps.tit, out = [];
  const dif = (x, y) => y ? `<span class="bt-chip pnp-var ${x >= y ? 'sobe' : 'desce'}" title="em relação ao ano anterior">${pnpPcV(pnpVariacao(x, y))}</span>` : '';
  if(t){
    out.push(`<section class="bt bt-c3 pnp-cor-laranja"><div class="bt-cab"><h3>Docentes</h3>${t.ant ? dif(t.ifpb.docentes, t.ant.docentes) : ''}</div>
      <div class="bt-num">${igNum(t.ifpb.docentes)}</div><div class="bt-sub">${igNum(t.ifpb.efetivos)} efetivos · ${igNum(t.ifpb.servidores)} servidores no total</div></section>`);
    out.push(`<section class="bt bt-c3 pnp-cor-indigo"><div class="bt-cab"><h3>Titulação docente (ITCD)</h3></div>
      <div class="bt-num">${t.ifpb.itcd != null ? t.ifpb.itcd.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '—'}</div><div class="bt-sub">de 1 (graduação) a 5 (doutorado) · Institutos Federais: ${t.ifs.itcd != null ? t.ifs.itcd.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) : '—'}</div></section>`);
  }
  if(ps.deIfpb != null) out.push(`<section class="bt bt-c3 pnp-cor-raca-forte"><div class="bt-cab"><h3>Docentes em dedicação exclusiva</h3></div>
      <div class="bt-num">${pnpP1(ps.deIfpb)}</div><div class="bt-sub">${ps.jornada.map(x => `${escapeHtml(x.rotulo)} ${pnpP1(x.pIfpb)}`).join(' · ')} · Institutos Federais: ${pnpP1(ps.deIfs)} em DE</div></section>`);
  if(ps.taeTotal != null) out.push(`<section class="bt bt-c3 bt-escuro"><div class="bt-cab"><h3>Técnicos-administrativos</h3></div>
      <div class="bt-num">${igNum(ps.taeTotal)}</div><div class="bt-sub">${t ? `${pnpRazaoTxt(t.ifpb.docentes ? ps.taeTotal / t.ifpb.docentes : null)} por docente` : ''}</div></section>`);
  const barras = (titulo, linhas, cls) => { const max = Math.max(...linhas.map(x => Math.max(x.pIfpb, x.pIfs)), 1);
    return `<section class="bt bt-c6 ${cls}"><div class="bt-cab"><h3>${titulo}</h3><span class="bt-mini">% por titulação</span></div>
      <div class="pnp-perfil">${linhas.map(x => `<div class="pnp-perfil-l" title="${escapeAttr(`${x.rotulo}: IFPB ${pnpP1(x.pIfpb)} (${igNum(x.ifpb)}) · Institutos Federais ${pnpP1(x.pIfs)}`)}">
        <span>${escapeHtml(x.rotulo)}</span><div class="pnp-perfil-trilho"><i class="ifpb" style="width:${(x.pIfpb / max * 100).toFixed(1)}%"></i><b class="ifs" style="left:${(x.pIfs / max * 100).toFixed(1)}%"></b></div><em>${pnpP1(x.pIfpb)}</em></div>`).join('')}</div>
      <ul class="pnp-leg"><li><i class="ifpb"></i>IFPB</li><li><i class="ifs"></i>Institutos Federais</li></ul></section>`; };
  if(ps.docTit) out.push(barras('Titulação dos docentes', ps.docTit, 'pnp-cor-doc'));
  if(ps.tae) out.push(barras('Titulação dos técnicos-administrativos', ps.tae, 'pnp-cor-tae'));
  return out;
}
