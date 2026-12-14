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

/* ---------- Panorama em painel único (proposta v6.24): blocos de tamanhos diferentes numa grade ----------
 * Todos os dados do panorama em elementos gráficos (sem tabelas): execução do crédito, composição por ação, pago do
 * crédito, execução acumulada, unidades, naturezas e, dos pagamentos, estudantes, associação, meses e benefícios. */
const asMi = v => { const a = Math.abs(v || 0); return a >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mi`
  : a >= 1e3 ? `R$ ${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil` : `R$ ${Math.round(v || 0)}`; };
const asP0 = v => `${(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const asChip = (pct, txt) => `<span class="bt-chip bt-${faixaExecucao(pct)}">${txt || asP0(pct)}</span>`;
// semicírculo em segmentos arredondados (como um medidor): os preenchidos na cor da faixa, em degradê
function svgMedidor(pct, cor){
  // 17 blocos arredondados ao longo de meia-volta, cada um girado para o centro
  const N = 17, R = 112, cx = 140, cy = 140, on = Math.round(Math.min(100, Math.max(0, pct)) / 100 * N);
  const bloco = i => { const a = Math.PI - (i + .5) * Math.PI / N, x = cx + R * Math.cos(a), y = cy - R * Math.sin(a), rot = 90 - a * 180 / Math.PI;
    return `<rect x="${(x - 7.5).toFixed(1)}" y="${(y - 17).toFixed(1)}" width="15" height="34" rx="7" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"
      fill="${i < on ? cor : '#EEE8E4'}" fill-opacity="${i < on ? (.5 + .5 * (i + 1) / Math.max(on, 1)).toFixed(2) : 1}"/>`; };
  return `<svg viewBox="0 0 280 156" class="bt-medidor" aria-hidden="true">${Array.from({ length: N }, (_, i) => bloco(i)).join('')}</svg>`;
}
// anel com o arco do percentual e pontos no restante (bloco escuro)
function svgAnel(pct, cor){
  const r = 62, c = 80, f = Math.min(100, Math.max(0, pct)) / 100, ang = f * 2 * Math.PI;
  const pt = a => [c + r * Math.sin(a), c - r * Math.cos(a)];
  const [x1, y1] = pt(ang), arco = f >= .999 ? `<circle cx="${c}" cy="${c}" r="${r}" stroke="${cor}" stroke-width="12" fill="none"/>`
    : `<path d="M ${c} ${c - r} A ${r} ${r} 0 ${ang > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${cor}" stroke-width="12" stroke-linecap="round" fill="none"/>`;
  const nPontos = Math.round((1 - f) * 22), pontos = Array.from({ length: nPontos }, (_, i) => { const a = ang + (i + 1) * (2 * Math.PI - ang) / (nPontos + 1); const [x, y] = pt(a); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#FFFFFF" fill-opacity=".9"/>`; }).join('');
  return `<svg viewBox="0 0 160 160" class="bt-anel" aria-hidden="true">${arco}${pontos}</svg>`;
}
function htmlAssistPainel(vm){
  const e = vm.ex, b = vm.ben, cores = asCores();
  if(!e && !b) return asSemExecucao;
  const fx = { laranja: '#E18C5C', amarelo: '#E9B930', 'verde-claro': '#7FC487', verde: '#4DA157' };
  const bl = [];
  if(e){
    const pctPagoCred = e.credito ? e.pago / e.credito * 100 : 0;
    bl.push(`<section class="bt bt-c4 bt-r2">
      <div class="bt-cab"><h3>Execução do crédito</h3><span class="bt-mini">crédito ${asMi(e.credito)}</span></div>
      <div class="bt-medidor-caixa">${svgMedidor(e.pctEmpenhado, fx[faixaExecucao(e.pctEmpenhado)])}
        <div class="bt-medidor-txt"><b>${asP0(e.pctEmpenhado)}</b><span>do crédito empenhado</span></div></div>
      <div class="bt-eixo"><span>0%</span>${asChip(e.pctEmpenhado, `${asMi(e.empenhado)} de ${asMi(e.credito)}`)}<span>100%</span></div>
      <dl class="bt-lista"><div><dt>Crédito</dt><dd>${asMi(e.credito)}</dd></div><div><dt>Empenhado</dt><dd>${asMi(e.empenhado)}</dd></div><div><dt>Saldo a empenhar</dt><dd>${asMi(e.saldo)}</dd></div></dl>
      <div class="bt-pares">
        <div class="bt-par"><div class="bt-par-cab"><span>Liquidado</span>${asChip(e.pctLiquidado)}</div><b>${asMi(e.liquidado)}</b><small>do empenhado</small></div>
        <div class="bt-par"><div class="bt-par-cab"><span>Pago</span>${asChip(e.pctPago)}</div><b>${asMi(e.pago)}</b><small>do liquidado</small></div>
      </div></section>`);
    bl.push(`<section class="bt bt-c5">
      <div class="bt-cab"><h3>Composição por ação</h3><span class="bt-mini">em % do crédito</span></div>
      <div class="bt-comp">${e.acoes.filter(a => a.credito > 0.005).map(a => `<div class="bt-comp-l"><div class="bt-comp-r"><span title="${escapeAttr(capitalizarNome(a.nome || ''))}">${escapeHtml(a.acao)} · ${escapeHtml(capitalizarNome(a.nome || '').split(' ').slice(0, 4).join(' '))}</span><b>${asMi(a.credito)}</b></div>
        <div class="comp-barra bt-comp-barra">${asEstagios(a).filter(s => s.pct >= .05).map(s => `<span class="comp-${s.k}" style="flex-basis:${s.pct.toFixed(2)}%" title="${escapeAttr(`${s.rot}: ${fmtBRL(s.valor)} (${fmtP(s.pct)})`)}">${s.pct >= 9 ? Math.round(s.pct) + '%' : ''}</span>`).join('')}</div></div>`).join('')}</div>
      <ul class="comp-legenda bt-leg">${AS_ESTAGIOS.map(([k, rot]) => `<li><i class="comp-${k}"></i>${rot}</li>`).join('')}</ul></section>`);
    bl.push(`<section class="bt bt-c3 bt-escuro">
      <div class="bt-cab"><h3>Pago do crédito</h3></div>
      <div class="bt-anel-caixa">${svgAnel(pctPagoCred, fx[faixaExecucao(pctPagoCred)])}<div class="bt-anel-txt"><b>${asP0(pctPagoCred)}</b><span>${asMi(e.pago)}</span></div></div></section>`);
    bl.push(`<section class="bt bt-c8">
      <div class="bt-cab"><h3>Execução acumulada no ano</h3><span class="bt-mini">${nomeMes(e.meses[e.meses.length - 1].mes).toLowerCase()}: ${asP0(e.pctEmpenhado)} empenhado</span></div>
      <div class="bt-grafico" style="height:210px"><canvas id="cv-btAcum"></canvas></div></section>`);
    const maxU = Math.max(...e.unidades.map(u => u.credito), 1);
    bl.push(`<section class="bt bt-c7">
      <div class="bt-cab"><h3>Unidades</h3><span class="bt-mini">% do crédito empenhado</span></div>
      <div class="bt-unis">${e.unidades.filter(u => u.credito > 0.005).map(u => { const f = faixaExecucao(u.pctEmpenhado);
        return `<div class="bt-uni bt-${f}" title="${escapeAttr(`${nomeUnidade(u.unidade)}: crédito ${fmtBRL(u.credito)} · empenhado ${fmtBRL(u.empenhado)} · pago ${fmtBRL(u.pago)}${u.sub.length ? ' · executa também ' + u.sub.map(s => nomeUnidade(s.unidade)).join(', ') : ''}`)}">
          <span>${escapeHtml(nomeUnidade(u.unidade) || 'Sem unidade')}${u.sub.length ? ` <em>+${u.sub.filter(s => s.unidade !== u.unidade).length}</em>` : ''}</span><b>${asP0(u.pctEmpenhado)}</b><i style="width:${Math.max(6, u.credito / maxU * 100).toFixed(0)}%"></i></div>`; }).join('')}</div>
      <ul class="bt-escala">${AS_FAIXAS.slice().reverse().map(([, f, rot]) => `<li><i class="bt-${f}"></i>${rot}</li>`).join('')}<li class="bt-escala-nota">a barrinha é o tamanho do crédito</li></ul></section>`);
    const nats = e.naturezas.slice(0, 5), maxN = Math.max(...nats.map(n => n.empenhado), 1);
    bl.push(`<section class="bt bt-c5">
      <div class="bt-cab"><h3>Em que se gasta</h3><span class="bt-mini">empenhado por natureza</span></div>
      <div class="bt-cols">${nats.map((n, i) => `<div class="bt-col" title="${escapeAttr(`${n.natureza} · ${capitalizarNome(n.nome || '')}: ${fmtBRL(n.empenhado)}`)}">
        <small>${asP0(e.empenhado ? n.empenhado / e.empenhado * 100 : 0)}</small>
        <div class="bt-col-trilho"><div class="bt-col-barra ${i === 0 ? 'cheia' : ''}" style="height:${Math.max(8, n.empenhado / maxN * 100).toFixed(0)}%"><span>${asMi(n.empenhado).replace('R$ ', '')}</span></div></div>
        <em>${escapeHtml(capitalizarNome(n.nome || n.natureza).split(' ').slice(0, 2).join(' '))}</em></div>`).join('')}</div></section>`);
  }
  if(b){
    bl.push(`<section class="bt bt-c3">
      <div class="bt-cab"><h3>Estudantes atendidos</h3></div>
      <div class="bt-num">${igNum(b.estudantes)}</div>
      <div class="bt-sub">${igNum(b.pagamentos)} pagamentos</div>
      <dl class="bt-lista bt-lista-fim"><div><dt>Pago</dt><dd>${asMi(b.total)}</dd></div><div><dt>Média por estudante</dt><dd>${fmtBRL(b.estudantes ? b.total / b.estudantes : 0)}</dd></div></dl></section>`);
    bl.push(`<section class="bt bt-c3">
      <div class="bt-cab"><h3>Associado a benefício</h3></div>
      <div class="bt-anel-caixa bt-anel-claro">${svgAnel(b.assocPct, fx[faixaExecucao(b.assocPct)])}<div class="bt-anel-txt"><b>${asP0(b.assocPct)}</b><span>do valor pago</span></div></div>
      <div class="bt-sub bt-centro">${igNum(b.pendentes)} pagamento(s) a associar</div></section>`);
    const maxM = Math.max(...b.porMes.map(m => m.valor), 1), ult = b.porMes.length - 1;
    bl.push(`<section class="bt bt-c6">
      <div class="bt-cab"><h3>Pago a estudantes por mês</h3><span class="bt-mini">estudantes no mês</span></div>
      <div class="bt-meses">${b.porMes.map((m, i) => `<div class="bt-mes" title="${escapeAttr(`${nomeMes(m.mes)}: ${fmtBRL(m.valor)} · ${m.estudantes} estudantes`)}"><small>${m.estudantes}</small><div class="bt-mes-trilho"><i class="${i === ult ? 'atual' : ''}" style="height:${Math.max(6, m.valor / maxM * 100).toFixed(0)}%"></i></div><em>${nomeMes(m.mes).slice(0, 3)}</em></div>`).join('')}</div></section>`);
    const bens = b.porBeneficio.slice(0, 6), maxB = Math.max(...bens.map(x => x.valor), 1);
    bl.push(`<section class="bt bt-c12">
      <div class="bt-cab"><h3>Benefícios</h3><span class="bt-mini">valor pago e estudantes</span></div>
      <div class="bt-bens">${bens.map(x => `<div class="bt-ben ${x.beneficio ? '' : 'sem'}"><div class="bt-ben-r"><span>${escapeHtml(x.nome)}</span><b>${asMi(x.valor)} · ${igNum(x.estudantes)} estudantes</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(3, x.valor / maxB * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></section>`);
  }
  return `<div class="caixa bento">${bl.join('')}</div>`;
}
function desenharAsPainel(vm){
  const e = vm.ex; if(!e) return;
  const cor = asCores(), rot = { credito: 'Crédito', empenhado: 'Empenhado', liquidado: 'Liquidado', pago: 'Pago' };
  const op = asOpcoesRedondas(false); op.interaction = { mode: 'index', intersect: false };
  op.plugins.legend.align = 'start'; op.plugins.legend.labels.padding = 14; op.plugins.legend.labels.font = { size: 12.5 };
  op.scales.y.ticks.maxTicksLimit = 4; op.layout = { padding: { top: 4 } };
  novoGrafico('btAcum', { type: 'line',
    data: { labels: e.meses.map(m => nomeMes(m.mes).slice(0, 3)), datasets: ['credito', 'empenhado', 'liquidado', 'pago'].map(k => ({ label: rot[k], data: e.meses.map(m => m[k]),
      borderColor: cor[k], backgroundColor: cor[k], borderWidth: 2.5, tension: .3, pointRadius: 0, pointHoverRadius: 5, pointBackgroundColor: cor[k], pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5,
      fill: k === 'credito' ? { target: 'origin', above: 'rgba(110,156,240,.08)' } : false })) },
    options: op });
}
