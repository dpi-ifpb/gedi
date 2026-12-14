/* ================= Assistência Estudantil — HTML ================= */
const asFonte = (lote, cfg) => `<div class="aviso-box discreto"><span>Pagamentos a estudantes (CPF) nas ações ${escapeHtml((cfg.acoes || []).join(', '))}, até ${pgDia(lote.cobreAte)}</span></div>`;
const nomeBeneficio = (cfg, c) => { const b = (cfg.beneficios || []).find(x => x.codigo === c); return b ? b.nome : ''; };

/* ---------- Panorama ---------- */
// Panorama em seções (abas no padrão das Demandas); cada seção diz o seu objetivo e cada indicador tem gráfico e tabela
// segundo nível de cada seção (sub-abas): um indicador por vez; os cartões ficam acima e não mudam
const AS_SUB = {
  execucao: [['acumulado', 'Acumulado no ano'], ['unidade', 'Por unidade'], ['acao', 'Por ação'], ['natureza', 'Por natureza']],
};
const AS_SECOES = [
  ['execucao', 'Execução orçamentária', 'Acompanhar quanto do crédito da assistência estudantil já foi empenhado, liquidado e pago — no IFPB, mês a mês e por unidade — para antecipar sobra ou falta de recurso.'],
  ['beneficios', 'Benefícios', 'Mostrar quem a assistência alcança: estudantes atendidos, parcelas pagas, valor médio, por mês, benefício e unidade.'],
  ['regularidade', 'Regularidade', 'Verificar se os benefícios são pagos no prazo e onde há atrasos e pendências.'],
];
function htmlAssistPanorama(vm){
  const sec = AS_SECOES.find(x => x[0] === vm.secao) || AS_SECOES[0];
  const abas = `<div class="seg as-secoes" role="tablist" aria-label="Seções do panorama">${AS_SECOES.map(([id, rot]) =>
    `<button type="button" role="tab" class="seg-b ${vm.secao === id ? 'ativa' : ''}" aria-selected="${vm.secao === id}" onclick="asSecao('${id}')">${rot}</button>`).join('')}</div>`;
  const objetivo = `<div class="aviso-box discreto as-objetivo"><span>Objetivo da seção: ${escapeHtml(sec[2])}</span></div>`;
  const corpo = vm.secao === 'execucao' ? htmlAsExecucao(vm.ex, vm.acoes, vm.sub)
    : vm.secao === 'beneficios' ? htmlAsBeneficiosResumo(vm.p, vm.cfg)
    : `<div class="aviso-box"><span>Em construção. Para medir o prazo, falta definir a regra (por exemplo, até o dia 10 do mês seguinte ao de referência); os indicadores usarão os pagamentos já associados, que têm mês de referência.</span></div>`;
  return `${asFonte(vm.lote, vm.cfg)}${abas}${objetivo}${corpo}`;
}
const fmtP = v => `${(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
function htmlAsExecucao(e, acoes, sub){
  sub = sub || 'acumulado';
  if(!e) return `<div class="aviso-box"><span>Sem dotação, créditos ou execuções importados do Tesouro Gerencial para este exercício.</span></div>`;
  const kpi = (rot, v, sub) => `<div class="kpi-card"><div class="kpi-label">${rot}</div><div class="kpi-value">${igValor(v)}</div><div class="kpi-sub">${sub}</div></div>`;
  const nomeMesC = m => nomeMes(m);
  return `
    <div class="kpi-row">
      ${kpi('Crédito', e.credito, `dotação atualizada · ações ${escapeHtml(acoes.join(', '))}`)}
      ${kpi('Empenhado', e.empenhado, `${fmtP(e.pctEmpenhado)} do crédito · saldo ${igValor(e.saldo)}`)}
      ${kpi('Liquidado', e.liquidado, `${fmtP(e.pctLiquidado)} do empenhado`)}
      ${kpi('Pago', e.pago, `${fmtP(e.pctPago)} do liquidado`)}
    </div>
    ${htmlSubabas(AS_SUB.execucao, sub, 'asSubsecao', 'Indicadores da execução')}
    ${sub === 'acumulado' ? htmlIndicador({ id: 'asExMes', titulo: 'Execução acumulada no ano', descricao: 'Crédito, empenhado, liquidado e pago somados mês a mês. A distância entre a linha do crédito e a do empenhado é o que ainda pode ser empenhado.',
      tabela: `<table><thead><tr><th>Mês</th><th class="num">Crédito</th><th class="num">Empenhado</th><th class="num">Liquidado</th><th class="num">Pago</th><th class="num">Pago no mês</th></tr></thead>
        <tbody>${e.meses.map(m => `<tr><td>${nomeMesC(m.mes)}</td><td class="num">${igValor(m.credito)}</td><td class="num">${igValor(m.empenhado)}</td><td class="num">${igValor(m.liquidado)}</td><td class="num">${igValor(m.pago)}</td><td class="num">${igValor(m.noMes.pago)}</td></tr>`).join('')}</tbody></table>` }) : ''}
    ${sub === 'unidade' ? htmlIndicador({ id: 'asExUni', titulo: 'Execução por unidade', descricao: 'Crédito, empenhado e pago de cada unidade que recebe crédito. Na Reitoria, o crédito é a dotação menos o que ela descentralizou, e a execução inclui as unidades que ela executa (ex.: campus avançado sem UG própria), detalhadas na tabela.',
      altura: Math.max(260, 34 * e.unidades.length + 80),
      tabela: `<table><thead><tr><th>Unidade</th><th class="num">Crédito</th><th class="num">Empenhado</th><th class="num">% do crédito</th><th class="num">Liquidado</th><th class="num">Pago</th><th class="num">% pago</th></tr></thead>
        <tbody>${e.unidades.map(u => `<tr><td>${escapeHtml(nomeUnidade(u.unidade) || 'Sem unidade')}${u.sub.length ? ' (e unidades executadas por ela)' : ''}</td><td class="num">${igValor(u.credito)}</td><td class="num">${igValor(u.empenhado)}</td><td class="num">${u.credito > 0.005 ? fmtP(u.pctEmpenhado) : '—'}</td><td class="num">${igValor(u.liquidado)}</td><td class="num">${igValor(u.pago)}</td><td class="num">${u.credito > 0.005 ? fmtP(u.pctPago) : '—'}</td></tr>`
          + u.sub.map(s => `<tr class="linha-sub"><td>${escapeHtml(nomeUnidade(s.unidade) || 'Sem unidade')}</td><td class="num"></td><td class="num">${igValor(s.empenhado)}</td><td class="num"></td><td class="num">${igValor(s.liquidado)}</td><td class="num">${igValor(s.pago)}</td><td class="num"></td></tr>`).join('')).join('')}</tbody></table>` }) : ''}
    ${sub === 'acao' ? htmlIndicador({ id: 'asExAcao', titulo: 'Composição do crédito por ação', descricao: 'Em cada ação: o que já foi pago, o liquidado a pagar, o empenhado a liquidar e o saldo ainda não empenhado.',
      altura: Math.max(200, 60 * e.acoes.length + 80),
      tabela: `<table><thead><tr><th>Ação</th><th class="num">Crédito</th><th class="num">Pago</th><th class="num">Liquidado a pagar</th><th class="num">Empenhado a liquidar</th><th class="num">Saldo a empenhar</th></tr></thead>
        <tbody>${e.acoes.map(a => `<tr><td>${escapeHtml(a.acao)}${a.nome ? ` · ${escapeHtml(a.nome)}` : ''}</td><td class="num">${igValor(a.credito)}</td><td class="num">${igValor(a.pago)}</td><td class="num">${igValor(a.liquidado - a.pago)}</td><td class="num">${igValor(a.empenhado - a.liquidado)}</td><td class="num">${igValor(a.credito - a.empenhado)}</td></tr>`).join('')}</tbody></table>` }) : ''}
    ${sub === 'natureza' ? htmlIndicador({ id: 'asExNat', titulo: 'Empenho por natureza da despesa', descricao: 'Em que o crédito da assistência está sendo gasto: auxílio financeiro direto aos estudantes, serviços, material etc.',
      altura: Math.max(220, 34 * Math.min(e.naturezas.length, 10) + 80),
      tabela: `<table><thead><tr><th>Natureza</th><th class="num">Empenhado</th><th class="num">% do empenhado</th><th class="num">Liquidado</th><th class="num">Pago</th></tr></thead>
        <tbody>${e.naturezas.map(n => `<tr><td>${escapeHtml(n.natureza)}${n.nome ? ` · ${escapeHtml(n.nome)}` : ''}</td><td class="num">${igValor(n.empenhado)}</td><td class="num">${fmtP(e.empenhado ? n.empenhado / e.empenhado * 100 : 0)}</td><td class="num">${igValor(n.liquidado)}</td><td class="num">${igValor(n.pago)}</td></tr>`).join('')}</tbody></table>` }) : ''}`;
}
// gráficos da seção Execução (depois de a tela estar na página)
function desenharAsExecucao(e){
  if(!e) return;
  const cor = { credito: corGrafico(6, '#F2BB13'), empenhado: corGrafico(3, '#442F73'), liquidado: corGrafico(5, '#A56DA6'), pago: corGrafico(1, '#203732'), saldo: corGrafico(8, '#F2C2DC') };
  const rotulos = { credito: 'Crédito', empenhado: 'Empenhado', liquidado: 'Liquidado', pago: 'Pago' };
  const tipR = c => `${c.dataset.label}: ${fmtBRL(c.parsed.y !== undefined && c.chart.config.options.indexAxis !== 'y' ? c.parsed.y : c.parsed.x)}`;
  novoGrafico('asExMes', { type: 'line',
    data: { labels: e.meses.map(m => nomeMes(m.mes).slice(0, 3)), datasets: ['credito', 'empenhado', 'liquidado', 'pago'].map(k => ({ label: rotulos[k], data: e.meses.map(m => m[k]), borderColor: cor[k], backgroundColor: cor[k], tension: .2, pointRadius: 3, borderDash: k === 'credito' ? [6, 4] : [] })) },
    options: { interaction: { mode: 'index', intersect: false }, plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: tipR } } }, scales: { y: { beginAtZero: true, ticks: { callback: eixoMilhoes } } } } });
  novoGrafico('asExUni', { type: 'bar',
    data: { labels: e.unidades.map(u => (nomeUnidade(u.unidade) || 'Sem unidade') + (u.sub.length ? ' +' + (u.sub.length - (u.sub.some(x => x.unidade === u.unidade) ? 1 : 0)) : '')), datasets: [['credito', 'Crédito', cor.credito], ['empenhado', 'Empenhado', cor.empenhado], ['pago', 'Pago', cor.pago]]
      .map(([k, rot, c]) => ({ label: rot, data: e.unidades.map(u => Math.round(u[k])), backgroundColor: c, borderRadius: 3, barPercentage: .85, categoryPercentage: .8 })) },
    options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => { const u = e.unidades[c.dataIndex];
      return `${c.dataset.label}: ${fmtBRL(c.parsed.x)}${c.datasetIndex && u.credito > 0.005 ? ` (${fmtP(c.parsed.x / u.credito * 100)} do crédito)` : ''}`; },
      afterBody: it => { const u = e.unidades[it[0].dataIndex]; return u.sub.length ? ['', 'Executado por unidade:', ...u.sub.map(x => `${nomeUnidade(x.unidade) || 'Sem unidade'}: empenhado ${fmtBRL(x.empenhado)} · pago ${fmtBRL(x.pago)}`)] : []; } } } }, scales: { x: { beginAtZero: true, ticks: { callback: eixoMilhoes } } } } });
  novoGrafico('asExAcao', { type: 'bar',
    data: { labels: e.acoes.map(a => a.acao), datasets: [
      { label: 'Pago', data: e.acoes.map(a => a.pago), backgroundColor: cor.pago },
      { label: 'Liquidado a pagar', data: e.acoes.map(a => a.liquidado - a.pago), backgroundColor: cor.liquidado },
      { label: 'Empenhado a liquidar', data: e.acoes.map(a => a.empenhado - a.liquidado), backgroundColor: cor.empenhado },
      { label: 'Saldo a empenhar', data: e.acoes.map(a => Math.max(0, a.credito - a.empenhado)), backgroundColor: cor.saldo } ] },
    options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(c.parsed.x)}` } } }, scales: { x: { stacked: true, ticks: { callback: eixoMilhoes } }, y: { stacked: true } } } });
  const nats = e.naturezas.slice(0, 10);
  novoGrafico('asExNat', { type: 'bar',
    data: { labels: nats.map(n => `${n.natureza} · ${(n.nome || '').slice(0, 38)}`), datasets: [{ label: 'Empenhado', data: nats.map(n => n.empenhado), backgroundColor: cor.empenhado, borderRadius: 3 }, { label: 'Pago', data: nats.map(n => n.pago), backgroundColor: cor.pago, borderRadius: 3 }] },
    options: { indexAxis: 'y', plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(c.parsed.x)}` } } }, scales: { x: { beginAtZero: true, ticks: { callback: eixoMilhoes } } } } });
}
// seção Benefícios (provisória: o resumo de antes, até a próxima etapa)
function htmlAsBeneficiosResumo(p, cfg){
  return `
    <div class="kpi-row">
      <div class="kpi-card"><div class="kpi-label">Valor pago</div><div class="kpi-value">${igValor(p.total)}</div><div class="kpi-sub">${igNum(p.pagamentos)} ordens bancárias</div></div>
      <div class="kpi-card"><div class="kpi-label">Estudantes atendidos</div><div class="kpi-value">${igNum(p.estudantes)}</div><div class="kpi-sub">média de ${igValor(p.estudantes ? p.total / p.estudantes : 0)} por estudante</div></div>
      <div class="kpi-card"><div class="kpi-label">Associado a benefício</div><div class="kpi-value">${fmtPct(p.assocPct)}</div><div class="kpi-sub">${igNum(p.pendentes)} pagamento(s) a associar</div></div>
    </div>
    <div class="pg-resumos">
      <div><h3 class="ig-h3">Por unidade</h3><div class="panel"><div class="tabela-wrap"><table>
        <thead><tr><th>Unidade</th><th class="num">Estudantes</th><th class="num">Valor</th><th class="num">Associado</th></tr></thead>
        <tbody>${p.porUnidade.map(x => `<tr><td>${escapeHtml(nomeUnidade(x.unidade) || 'Sem unidade')}</td><td class="num">${igNum(x.estudantes)}</td><td class="num">${igValor(x.valor)}</td><td class="num">${fmtPct(x.assocPct)}</td></tr>`).join('')}</tbody></table></div></div></div>
      <div><h3 class="ig-h3">Por mês do pagamento</h3><div class="panel"><div class="tabela-wrap"><table>
        <thead><tr><th>Mês</th><th class="num">Estudantes</th><th class="num">Valor</th><th class="num">Média</th></tr></thead>
        <tbody>${p.porMes.map(x => `<tr><td>${nomeMes(x.mes)}</td><td class="num">${igNum(x.estudantes)}</td><td class="num">${igValor(x.valor)}</td><td class="num">${igValor(x.media)}</td></tr>`).join('')}</tbody></table></div></div></div>
    </div>
    <h3 class="ig-h3">Por benefício</h3>
    <div class="panel"><div class="tabela-wrap"><table>
      <thead><tr><th>Programa</th><th>Código</th><th>Benefício</th><th class="num">Estudantes</th><th class="num">Valor</th></tr></thead>
      <tbody>${p.porBeneficio.map(x => `<tr><td>${escapeHtml(x.beneficio ? programaDoBeneficio({ codigo: x.beneficio, programa: ((cfg.beneficios || []).find(b => b.codigo === x.beneficio) || {}).programa }) : '—')}</td><td>${escapeHtml(x.beneficio || '—')}</td><td>${escapeHtml(x.nome)}</td><td class="num">${igNum(x.estudantes)}</td><td class="num">${igValor(x.valor)}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/* ---------- Pagamento de Benefícios ---------- */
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
