/* ================= Assistência Estudantil — HTML ================= */
const asFonte = (lote, cfg) => `<div class="aviso-box discreto"><span>Pagamentos a estudantes (CPF) nas ações ${escapeHtml((cfg.acoes || []).join(', '))}, até ${pgDia(lote.cobreAte)}</span></div>`;
const asFonteTG = acoes => `<div class="aviso-box discreto"><span>Dotação atualizada, créditos e execuções do Tesouro Gerencial nas ações ${escapeHtml(acoes.join(', '))}</span></div>`;
const nomeBeneficio = (cfg, c) => { const b = (cfg.beneficios || []).find(x => x.codigo === c); return b ? b.nome : ''; };
const fmtP = v => `${(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const asSemExecucao = `<div class="aviso-box"><span>Sem dotação, créditos ou execuções importados do Tesouro Gerencial para este exercício.</span></div>`;

/* ---------- Panorama: só o que tem prioridade de visualização (v6.24) ----------
 * Cartões, composição do crédito por estágio (por ação) e execução acumulada no ano. O detalhe fica na tela Execução. */
// faixas de execução (v6.24): cor do cartão pelo percentual — empenhado sobre o crédito, liquidado sobre o empenhado,
// pago sobre o liquidado. Laranja (abaixo de 50%) → amarelo (50% a 75%) → verde-claro (75% a 90%) → verde (90% ou mais).
const AS_FAIXAS = [[90, 'verde', '90% ou mais'], [75, 'verde-claro', '75% a 90%'], [50, 'amarelo', '50% a 75%'], [0, 'laranja', 'abaixo de 50%']];
const faixaExecucao = pct => (AS_FAIXAS.find(([min]) => (pct || 0) >= min) || AS_FAIXAS[3])[1];
function htmlAsKpis(e, acoes){
  const kpi = (rot, v, sub, cor, pct) => `<div class="kpi-card kpi-ex kpi-${cor}"><div class="kpi-label">${rot}</div><div class="kpi-value">${igValor(v)}</div>
    ${pct == null ? '<div class="kpi-trilho kpi-trilho-cheio"></div>' : `<div class="kpi-trilho" role="img" aria-label="${fmtP(pct)}"><i style="width:${Math.min(100, Math.max(0, pct)).toFixed(1)}%"></i></div>`}
    <div class="kpi-sub">${sub}</div></div>`;
  return `<div class="kpi-row">
      ${kpi('Crédito', e.credito, `dotação atualizada · ações ${escapeHtml(acoes.join(', '))}`, 'azul', null)}
      ${kpi('Empenhado', e.empenhado, `${fmtP(e.pctEmpenhado)} do crédito · saldo ${igValor(e.saldo)}`, faixaExecucao(e.pctEmpenhado), e.pctEmpenhado)}
      ${kpi('Liquidado', e.liquidado, `${fmtP(e.pctLiquidado)} do empenhado`, faixaExecucao(e.pctLiquidado), e.pctLiquidado)}
      ${kpi('Pago', e.pago, `${fmtP(e.pctPago)} do liquidado`, faixaExecucao(e.pctPago), e.pctPago)}
    </div>`;
}
// estágios do crédito: pago, liquidado não pago, empenhado não liquidado, não empenhado
const AS_ESTAGIOS = [['pago', 'Pago'], ['liquidado', 'Liquidado não pago'], ['empenhado', 'Empenhado não liquidado'], ['saldo', 'Não empenhado']];
function asEstagios(x){
  const v = { pago: x.pago, liquidado: x.liquidado - x.pago, empenhado: x.empenhado - x.liquidado, saldo: Math.max(0, x.credito - x.empenhado) };
  const base = Math.max(x.credito, x.empenhado) || 1;
  return AS_ESTAGIOS.map(([k, rot]) => ({ k, rot, valor: Math.max(0, v[k]), pct: Math.max(0, v[k]) / base * 100 }));
}
function htmlAsComposicao(e){
  const linhas = [{ rot: 'Total da assistência', credito: e.credito, x: e }, ...e.acoes.filter(a => a.credito > 0.005 || a.empenhado > 0.005)
    .map(a => ({ rot: `${a.acao}${a.nome ? ' · ' + capitalizarNome(a.nome) : ''}`, credito: a.credito, x: a }))];
  const barra = l => `<div class="comp-linha">
      <div class="comp-rot"><span>${escapeHtml(l.rot)}</span><b>${igValor(l.credito)}</b></div>
      <div class="comp-barra" role="img" aria-label="${escapeAttr(asEstagios(l.x).map(s => `${s.rot}: ${fmtP(s.pct)}`).join('; '))}">${asEstagios(l.x).filter(s => s.pct >= 0.05).map(s =>
        `<span class="comp-${s.k}" style="flex-basis:${s.pct.toFixed(2)}%" title="${escapeAttr(`${s.rot}: ${fmtBRL(s.valor)} (${fmtP(s.pct)})`)}">${s.pct >= 6 ? Math.round(s.pct) + '%' : ''}</span>`).join('')}</div>
    </div>`;
  return `<div class="comp">${linhas.map(barra).join('')}
    <ul class="comp-legenda">${AS_ESTAGIOS.map(([k, rot]) => `<li><i class="comp-${k}"></i>${rot}</li>`).join('')}</ul></div>`;
}
function htmlAssistPanorama(vm){
  if(!vm.ex) return asSemExecucao;
  const e = vm.ex;
  return `
    <h2 class="titulo-n2">Execução orçamentária</h2>
    <div class="caixa">${htmlAsKpis(e, vm.acoes)}</div>
    ${htmlIndicador({ id: 'asComp', titulo: 'Composição do crédito por estágio de execução',
      grafico: htmlAsComposicao(e),
      // a tabela mostra o que foi feito: crédito, empenhado, liquidado e pago (o gráfico mostra a composição)
      tabela: `<table><thead><tr><th>Ação</th><th class="num">Crédito</th><th class="num">Empenhado</th><th class="num">Liquidado</th><th class="num">Pago</th></tr></thead>
        <tbody>${e.acoes.map(a => `<tr><td>${escapeHtml(`${a.acao}${a.nome ? ' · ' + capitalizarNome(a.nome) : ''}`)}</td>${['credito', 'empenhado', 'liquidado', 'pago'].map(k => `<td class="num">${igValor(a[k])}</td>`).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><td>Total</td>${['credito', 'empenhado', 'liquidado', 'pago'].map(k => `<td class="num">${igValor(e[k])}</td>`).join('')}</tr></tfoot></table>` })}
    ${htmlAsIndAcumulado(e)}`;
}
function htmlAsIndAcumulado(e, nivel, id){   // id próprio em cada tela: Panorama e Execução ficam no DOM ao mesmo tempo
  // no Panorama, sem descrição; na Execução (nível 2), com a descrição
  return htmlIndicador({ id: id || 'asExMes', nivel, titulo: 'Execução acumulada no ano', descricao: nivel === 2 ? 'Crédito, empenhado, liquidado e pago somados mês a mês. A distância entre o crédito e o empenhado é o que ainda pode ser empenhado.' : '', altura: 340,
    tabela: `<table><thead><tr><th>Mês</th><th class="num">Crédito</th><th class="num">Empenhado</th><th class="num">Liquidado</th><th class="num">Pago</th></tr></thead>
      <tbody>${e.meses.map(m => `<tr><td>${nomeMes(m.mes)}</td><td class="num">${igValor(m.credito)}</td><td class="num">${igValor(m.empenhado)}</td><td class="num">${igValor(m.liquidado)}</td><td class="num">${igValor(m.pago)}</td></tr>`).join('')}</tbody></table>` });
}

/* ---------- Execução: tela própria, quatro abas no seletor (um nível só) ---------- */
const AS_EXEC_ABAS = [['acumulado', 'Acumulado no ano'], ['unidade', 'Por unidade'], ['acao', 'Por ação'], ['natureza', 'Por natureza']];
function htmlAssistExecucao(vm){
  const e = vm.ex, aba = vm.aba;
  const abas = `<div class="seg as-secoes" role="tablist" aria-label="Indicadores da execução">${AS_EXEC_ABAS.map(([id, rot]) =>
    `<button type="button" role="tab" class="seg-b ${aba === id ? 'ativa' : ''}" aria-selected="${aba === id}" onclick="asAbaExecucao('${id}')">${rot}</button>`).join('')}</div>`;
  if(!e) return `${asFonteTG(vm.acoes)}${abas}${asSemExecucao}`;
  const corpo = aba === 'acumulado' ? htmlAsIndAcumulado(e, 2, 'asExAcum')
    : aba === 'unidade' ? htmlIndicador({ id: 'asExUni', nivel: 2, titulo: 'Execução por unidade', descricao: 'Crédito, empenhado e pago de cada unidade que recebe crédito. Na Reitoria, o crédito é a dotação menos o que ela descentralizou, e a execução inclui as unidades que ela executa (ex.: campus avançado sem UG própria), detalhadas na tabela.',
      altura: Math.max(260, 40 * e.unidades.length + 80),
      tabela: `<table><thead><tr><th>Unidade</th><th class="num">Crédito</th><th class="num">Empenhado</th><th class="num">% do crédito</th><th class="num">Liquidado</th><th class="num">Pago</th><th class="num">% pago</th></tr></thead>
        <tbody>${e.unidades.map(u => `<tr><td>${escapeHtml(nomeUnidade(u.unidade) || 'Sem unidade')}${u.sub.length ? ' (e unidades executadas por ela)' : ''}</td><td class="num">${igValor(u.credito)}</td><td class="num">${igValor(u.empenhado)}</td><td class="num">${u.credito > 0.005 ? fmtP(u.pctEmpenhado) : '—'}</td><td class="num">${igValor(u.liquidado)}</td><td class="num">${igValor(u.pago)}</td><td class="num">${u.credito > 0.005 ? fmtP(u.pctPago) : '—'}</td></tr>`
          + u.sub.map(s => `<tr class="linha-sub"><td>${escapeHtml(nomeUnidade(s.unidade) || 'Sem unidade')}</td><td class="num"></td><td class="num">${igValor(s.empenhado)}</td><td class="num"></td><td class="num">${igValor(s.liquidado)}</td><td class="num">${igValor(s.pago)}</td><td class="num"></td></tr>`).join('')).join('')}</tbody></table>` })
    : aba === 'acao' ? htmlIndicador({ id: 'asExAcao', nivel: 2, titulo: 'Execução por ação, em reais', descricao: 'Em cada ação, os mesmos estágios da composição do Panorama, em valores: pago, liquidado não pago, empenhado não liquidado e não empenhado.',
      altura: Math.max(200, 64 * e.acoes.length + 80),
      tabela: `<table><thead><tr><th>Ação</th><th class="num">Crédito</th>${AS_ESTAGIOS.map(([, r]) => `<th class="num">${r}</th>`).join('')}</tr></thead>
        <tbody>${e.acoes.map(a => `<tr><td>${escapeHtml(a.acao)}${a.nome ? ` · ${escapeHtml(capitalizarNome(a.nome))}` : ''}</td><td class="num">${igValor(a.credito)}</td>${asEstagios(a).map(s => `<td class="num">${igValor(s.valor)}</td>`).join('')}</tr>`).join('')}</tbody></table>` })
    : htmlIndicador({ id: 'asExNat', nivel: 2, titulo: 'Empenho por natureza da despesa', descricao: 'Em que o crédito da assistência está sendo gasto: auxílio financeiro direto aos estudantes, serviços, material etc.',
      altura: Math.max(220, 40 * Math.min(e.naturezas.length, 10) + 80),
      tabela: `<table><thead><tr><th>Natureza</th><th class="num">Empenhado</th><th class="num">% do empenhado</th><th class="num">Liquidado</th><th class="num">Pago</th></tr></thead>
        <tbody>${e.naturezas.map(n => `<tr><td>${escapeHtml(n.natureza)}${n.nome ? ` · ${escapeHtml(capitalizarNome(n.nome))}` : ''}</td><td class="num">${igValor(n.empenhado)}</td><td class="num">${fmtP(e.empenhado ? n.empenhado / e.empenhado * 100 : 0)}</td><td class="num">${igValor(n.liquidado)}</td><td class="num">${igValor(n.pago)}</td></tr>`).join('')}</tbody></table>` });
  return `${asFonteTG(vm.acoes)}${abas}${corpo}`;
}

/* ---------- gráficos (depois de a tela estar na página) ----------
 * Estilo arredondado: pontos com contorno branco, barras com cantos de 6px, grade tracejada clara, legenda em círculos.
 * Cores dos estágios em base.css (--ex-* para as linhas, --cp-* para a composição). */
function asCores(){
  const v = (n, p) => (getComputedStyle(document.documentElement).getPropertyValue(n) || p).trim();
  return { credito: v('--ex-credito', '#6E9CF0'), empenhado: v('--ex-empenhado', '#7FC487'), liquidado: v('--ex-liquidado', '#E18C5C'), pago: v('--ex-pago', '#F1CF66'),
    cp: { pago: v('--cp-pago', '#4DA157'), liquidado: v('--cp-liquidado', '#CB7C2F'), empenhado: v('--cp-empenhado', '#3D63E0'), saldo: v('--cp-saldo', '#98A4B6') } };
}
const asReais = v => 'R$ ' + eixoMilhoes(v);
function asOpcoesRedondas(horizontal){
  const eixoValor = { beginAtZero: true, border: { display: false, dash: [4, 4] }, grid: { color: '#E9E6EA' }, ticks: { callback: asReais, color: '#6B5F69', padding: 8 } };
  const eixoCat = { border: { display: false }, grid: { display: false }, ticks: { color: '#3D3340', padding: 6 } };
  return { indexAxis: horizontal ? 'y' : 'x', layout: { padding: { top: 8 } },
    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 9, boxHeight: 9, padding: 20, color: '#3D3340', font: { size: 13.5 } } },
      tooltip: { usePointStyle: true, cornerRadius: 10, padding: 12, boxPadding: 4, callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(horizontal ? c.parsed.x : c.parsed.y)}` } } },
    scales: horizontal ? { x: eixoValor, y: eixoCat } : { x: eixoCat, y: eixoValor } };
}
function desenharAsAcumulado(e, id){
  const cor = asCores(), rot = { credito: 'Crédito', empenhado: 'Empenhado', liquidado: 'Liquidado', pago: 'Pago' };
  const op = asOpcoesRedondas(false); op.interaction = { mode: 'index', intersect: false };
  op.plugins.legend.align = 'start'; op.scales.x.afterFit = s => { s.height += 18; };   // legenda à esquerda, um pouco mais abaixo do eixo
  novoGrafico(id || 'asExMes', { type: 'line',
    data: { labels: e.meses.map(m => nomeMes(m.mes).slice(0, 3)), datasets: ['credito', 'empenhado', 'liquidado', 'pago'].map(k => ({ label: rot[k], data: e.meses.map(m => m[k]),
      borderColor: cor[k], backgroundColor: cor[k], borderWidth: 2.5, tension: 0, borderCapStyle: 'round', borderJoinStyle: 'round',
      pointRadius: 4.5, pointHoverRadius: 6.5, pointBackgroundColor: cor[k], pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 })) },
    options: op });
}
function desenharAsPanorama(e){ if(e) desenharAsAcumulado(e); }
function desenharAsExecucao(e, aba){
  if(!e) return;
  const cor = asCores();
  if(aba === 'acumulado') return desenharAsAcumulado(e, 'asExAcum');
  if(aba === 'unidade'){
    const op = asOpcoesRedondas(true);
    op.plugins.tooltip.callbacks = { label: c => { const u = e.unidades[c.dataIndex];
      return `${c.dataset.label}: ${fmtBRL(c.parsed.x)}${c.datasetIndex && u.credito > 0.005 ? ` (${fmtP(c.parsed.x / u.credito * 100)} do crédito)` : ''}`; },
      afterBody: it => { const u = e.unidades[it[0].dataIndex]; return u.sub.length ? ['', 'Executado por unidade:', ...u.sub.map(x => `${nomeUnidade(x.unidade) || 'Sem unidade'}: empenhado ${fmtBRL(x.empenhado)} · pago ${fmtBRL(x.pago)}`)] : []; } };
    return novoGrafico('asExUni', { type: 'bar',
      data: { labels: e.unidades.map(u => (nomeUnidade(u.unidade) || 'Sem unidade') + (u.sub.length ? ' +' + (u.sub.length - (u.sub.some(x => x.unidade === u.unidade) ? 1 : 0)) : '')),
        datasets: [['credito', 'Crédito'], ['empenhado', 'Empenhado'], ['pago', 'Pago']].map(([k, rot]) => ({ label: rot, data: e.unidades.map(u => Math.round(u[k])), backgroundColor: cor[k], borderRadius: 6, barPercentage: .9, categoryPercentage: .78 })) },
      options: op });
  }
  if(aba === 'acao'){
    const op = asOpcoesRedondas(true); op.scales.x.stacked = true; op.scales.y.stacked = true;
    return novoGrafico('asExAcao', { type: 'bar',
      data: { labels: e.acoes.map(a => a.acao), datasets: AS_ESTAGIOS.map(([k, rot]) => ({ label: rot, data: e.acoes.map(a => asEstagios(a).find(s => s.k === k).valor),
        backgroundColor: cor.cp[k], borderRadius: 8, borderSkipped: false, borderColor: '#FFFFFF', borderWidth: 1.5, barPercentage: .7 })) },
      options: op });
  }
  const nats = e.naturezas.slice(0, 10);
  return novoGrafico('asExNat', { type: 'bar',
    data: { labels: nats.map(n => `${n.natureza} · ${capitalizarNome(n.nome || '').slice(0, 38)}`), datasets: [['empenhado', 'Empenhado'], ['pago', 'Pago']].map(([k, rot]) => ({ label: rot, data: nats.map(n => n[k]), backgroundColor: cor[k], borderRadius: 6, barPercentage: .9, categoryPercentage: .78 })) },
    options: asOpcoesRedondas(true) });
}

/* ---------- Benefícios ---------- */
function htmlBeneficios(vm){
  const { f, cfg } = vm;
  // seletor no padrão da tela de Demandas: Pagamentos (os já associados a um benefício) e A associar, com a contagem de cada um
  const abas = `<div class="seg" role="tablist" aria-label="Pagamentos">${[['associados', 'Pagamentos', vm.nAssocTotal], ['associar', 'A associar', vm.nPendentes]].map(([id, rot, n]) =>
    `<button type="button" role="tab" class="seg-b ${vm.aba === id ? 'ativa' : ''}" aria-selected="${vm.aba === id}" onclick="asAba('${id}')">${rot} <span class="n">${n ? igNum(n) : ''}</span></button>`).join('')}</div>`;
  const filtros = `<div class="filter-bar" id="asFiltros">
      <div class="filter-field"><label for="asUnidade">Unidade</label><select id="asUnidade" onchange="asFiltro('unidade', this.value)"><option value="">Todas</option>${vm.unidades.map(u => `<option value="${u}"${f.unidade === u ? ' selected' : ''}>${escapeHtml(nomeUnidade(u))}</option>`).join('')}</select></div>
      ${vm.aba === 'associados' ? `
      <div class="filter-field"><label for="asBen">Benefício</label><select id="asBen" onchange="asFiltro('beneficio', this.value)"><option value="">Todos</option>${(cfg.beneficios || []).map(b => `<option value="${escapeAttr(b.codigo)}"${f.beneficio === b.codigo ? ' selected' : ''}>${escapeHtml(b.codigo)} · ${escapeHtml(b.nome)}</option>`).join('')}<option value="${NAO_BENEFICIO}"${f.beneficio === NAO_BENEFICIO ? ' selected' : ''}>Não é benefício</option></select></div>
      <div class="filter-field"><label for="asMes">Mês de referência</label><select id="asMes" onchange="asFiltro('mesRef', this.value)"><option value="">Todos</option>${vm.mesesRef.map(m => `<option value="${m}"${f.mesRef === m ? ' selected' : ''}>${mesRefTexto(m)}</option>`).join('')}</select></div>` : ''}
      <div class="filter-field"><label for="asBusca">Buscar</label><input id="asBusca" type="search" autocomplete="off" placeholder="Estudante, CPF, unidade, benefício, OB ou observação" value="${escapeAttr(f.busca)}" oninput="asBuscar(this)"></div>
      <button type="button" class="filter-clear" onclick="asLimpar()">Limpar filtros</button>
    </div>`;
  const corpo = vm.aba === 'associar' ? `
    <div class="result-count">${igNum(vm.nGrupos)} grupo(s) de observação · ${igNum(vm.nPendentes)} pagamento(s) a associar</div>
    <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao as-grupos">
      <thead><tr><th>Observação da OB</th><th>Ação</th><th class="num">Pagamentos</th><th class="num">Estudantes</th><th class="num">Valor</th><th>Pago entre</th><th></th></tr></thead>
      <tbody>${vm.grupos.map(g => `<tr>
        <td class="pg-obs">${escapeHtml(g.obs)}</td><td>${escapeHtml(g.acao)}</td>
        <td class="num">${igNum(g.obs_n)}</td><td class="num">${igNum(g.estudantes)}</td><td class="num">${igValor(g.total)}</td>
        <td>${pgDia(g.de).slice(0, 5)}${g.ate !== g.de ? ` a ${pgDia(g.ate).slice(0, 5)}` : ''}</td>
        <td><button type="button" class="linha-btn destaque" onclick="asAssociarGrupo('${escapeAttr(g.chave).replace(/'/g, "\\'")}')">Associar</button></td></tr>`).join('')
        || '<tr><td colspan="7" class="muted">Nenhum pagamento a associar.</td></tr>'}</tbody></table></div></div>
    ${htmlRodapePaginado(vm.pagina, PAG_POR_PAGINA, vm.nGrupos, 'asPagina')}` : `
    <div class="result-count">${igNum(vm.nAssociados)} pagamento(s) associado(s) · ${igValor(vm.totalAssociados)}</div>
    <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao">
      <thead><tr><th>Estudante</th><th>CPF</th><th>Unidade</th><th>Benefício</th><th>Mês de referência</th><th>Ação</th><th class="num">Valor</th><th>Pago em</th><th></th></tr></thead>
      <tbody>${vm.associados.map(l => `<tr>
        <td>${escapeHtml(l.favorecido)}</td><td class="pg-doc">${escapeHtml(l.doc)}</td><td>${escapeHtml(nomeUnidade(vm.unidadeDe(l)) || l.ug)}</td>
        <td title="${escapeAttr(nomeBeneficio(cfg, l.beneficio))}">${escapeHtml(l.beneficio)}</td><td>${mesRefTexto(l.mesRef)}</td><td>${escapeHtml(l.acao)}</td>
        <td class="num">${igValor(l.valor)}</td><td>${pgDia(l.dia)}</td>
        <td><button type="button" class="link-tabela" onclick="asDesfazer('${escapeAttr(l.ob)}')">Desfazer</button></td></tr>`).join('')
        || '<tr><td colspan="9" class="muted">Nenhum pagamento associado nos filtros.</td></tr>'}</tbody></table></div></div>
    ${htmlRodapePaginado(vm.pagina, PAG_POR_PAGINA, vm.nAssociados, 'asPagina')}`;
  return `
    ${asFonte(vm.lote, cfg)}
    <div class="pg-cab-tabela">${abas}${vm.exporta && vm.aba === 'associados' ? `<button type="button" class="acao-btn" onclick="asExportarMEC()">Exportar pagamentos</button>` : ''}</div>
    ${filtros}
    ${corpo}`;
}

// formulário de associação de um grupo
function htmlAssociarGrupo({ g, beneficios, programas, ano, unidadeDe }){
  // benefício: campo com busca (código, nome ou programa), na ordem dos programas
  const ordem = c => { const i = programas.findIndex(p => p.codigo === c); return i < 0 ? 99 : i; };
  const nomeProg = c => (programas.find(p => p.codigo === c) || {}).nome || '';
  const opcoes = beneficios.slice().sort((a, b) => ordem(programaDoBeneficio(a)) - ordem(programaDoBeneficio(b)) || a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }))
    .map(b => ({ valor: b.codigo, texto: `${b.codigo} · ${b.nome}${nomeProg(programaDoBeneficio(b)) ? ' — ' + nomeProg(programaDoBeneficio(b)) : ''}` }));
  const [aSug, mSug] = g.mesSugerido ? g.mesSugerido.split('-').map(Number) : [0, 0];
  const anos = [ano - 1, ano, ano + 1];
  return `
    <p class="form-nota">Pagamentos da ação ${escapeHtml(g.acao)} com a observação:</p>
    <blockquote class="as-obs">${escapeHtml(g.obs)}</blockquote>
    <fieldset class="form-field"><legend class="form-legenda">Estes pagamentos são</legend>
      <div class="as-tipo">
        <label><input type="radio" name="asTipo" value="beneficio" checked onchange="asTipoAssociacao(this.value)"> Benefício estudantil</label>
        <label><input type="radio" name="asTipo" value="nao" onchange="asTipoAssociacao(this.value)"> Não é benefício (ex.: pagamento a empregado de contratada, ressarcimento)</label>
      </div></fieldset>
    <div class="form-grid" id="asCamposBeneficio">
      <div class="form-field"><label for="asBeneficio">Benefício</label>
        ${htmlCombo({ id: 'asBeneficio', opcoes, placeholder: 'Digite o código, o nome ou o programa…' })}
        ${beneficios.length ? '' : '<span class="ajuda">Nenhum benefício cadastrado para esta ação: cadastre em Administração → Configurações.</span>'}</div>
      <div class="form-field"><label for="asMesRefMes">Mês de referência</label>
        <div class="as-mes-ano">
          <select id="asMesRefMes" aria-label="Mês"><option value="">Mês…</option>${MESES_NOMES.map((n, i) => `<option value="${i + 1}"${mSug === i + 1 ? ' selected' : ''}>${n}</option>`).join('')}</select>
          <select id="asMesRefAno" aria-label="Ano">${anos.map(a => `<option value="${a}"${(aSug || ano) === a ? ' selected' : ''}>${a}</option>`).join('')}</select>
        </div>
        <span class="ajuda">${g.mesSugerido ? 'Sugerido pela observação; confira.' : 'O mês a que o benefício se refere, que pode não ser o do pagamento.'}</span></div>
    </div>
    <div class="as-lista-cab"><span id="asMarcados">${igNum(g.linhas.length)} pagamento(s) marcado(s) · ${fmtBRL(g.total)}</span>
      <span><button type="button" class="link-tabela" onclick="asMarcarTodos(true)">Marcar todos</button> · <button type="button" class="link-tabela" onclick="asMarcarTodos(false)">Desmarcar todos</button></span></div>
    <div class="panel"><div class="tabela-wrap as-lista"><table class="ordena-com-marcas" id="asObs">
      <thead><tr><th></th><th>Estudante</th><th>CPF</th><th>Unidade</th><th class="num">Valor</th><th>Pago em</th></tr></thead>
      <tbody>${g.linhas.slice().sort((a, b) => a.favorecido.localeCompare(b.favorecido)).map(l => `<tr>
        <td><input type="checkbox" value="${escapeAttr(l.ob)}" data-valor="${l.valor}" checked onchange="asContarMarcados()" aria-label="Associar o pagamento de ${escapeAttr(l.favorecido)}"></td>
        <td>${escapeHtml(l.favorecido)}</td><td class="pg-doc">${escapeHtml(l.doc)}</td><td>${escapeHtml(nomeUnidade(unidadeDe(l)) || l.ug)}</td>
        <td class="num">${igValor(l.valor)}</td><td>${pgDia(l.dia)}</td></tr>`).join('')}</tbody></table></div></div>`;
}

// exportação para o MEC: o mês de referência → código → arquivo no layout do MEC
function htmlExportacaoMEC({ exp, linhas, pendentes }){
  const resumo = `${igNum(linhas.length)} linha(s) no layout do MEC (CPF, Nome, Código Benefício, Ação orçamentária, R$ Pago, Mês|Ano)${exp.mesRef ? `, referência ${mesRefTexto(exp.mesRef)}` : ''}, com o CPF completo.`;
  if(exp.etapa === 'codigo') return htmlEtapaCodigo(exp.email, `O arquivo sai com ${resumo}`);
  return `
    <div class="form-field"><label for="asMesExp">Mês de referência</label>
      <select id="asMesExp" onchange="asMesExportacao(this.value)"><option value="">Todos os meses</option>${exp.meses.map(m => `<option value="${m}"${exp.mesRef === m ? ' selected' : ''}>${mesRefTexto(m)}</option>`).join('')}</select></div>
    <p class="form-nota">O arquivo sai com ${resumo} Uma linha por estudante, benefício, ação e mês de referência, somando as ordens bancárias.</p>
    ${pendentes ? `<div class="aviso-box"><span>Há ${igNum(pendentes)} pagamento(s) ainda sem benefício. Eles ficam fora do arquivo até serem associados.</span></div>` : ''}
    <p class="form-nota">Para exportar, confirme um código enviado ao seu e-mail institucional. O arquivo é gerado pelo serviço do GEDI, que confere a sua permissão e o código.</p>`;
}
