/* ================= Contratos — HTML =================
 * Financeiro → Contratos: a lista dos contratos das UGs do IFPB (contas de controle 81231 do Tesouro Gerencial), sem
 * títulos de nível 2: filtros e tabela. O detalhe de um contrato abre em tela própria (trilha), com a caixa de dados,
 * três cartões e o mês a mês. Cartões e gráficos do conjunto ficam no Panorama de Orçamento e Finanças.
 */
// situações financeiras (SIAFI): "em execução" = ainda há saldo a executar (inclui os parados e os sem execução no ano);
// "executado" = saldo a executar zerado. A situação contratual (vigente, encerrado…) vem do ContratosGov (v6.40)
const CT_SITUACOES = { execucao: 'Em execução', parado: 'Parado há 3 meses ou mais', semano: 'Sem execução no ano', executado: 'Executado (sem saldo a executar)' };   // v6.40: "concluído" é registro do ContratosGov, não se deduz da execução
const ctMes = m => m ? MESES_NOMES[m - 1].slice(0, 3).toLowerCase() : 'abertura';
const ctMesLongo = (m, ano) => m ? `${MESES_NOMES[m - 1].toLowerCase()} de ${ano}` : `abertura de ${ano}`;
const ctPct = p => p == null ? '—' : `${(p * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const ctMi = v => `R$ ${eixoMilhoes(Math.round(v))}`;
const ctDoc = ct => ct.tipoFav === 'CNPJ' ? formatarCNPJ(ct.fav) : ct.tipoFav === 'UG' ? `UG ${ct.fav}` : '';
const ctRotulo = ct => ct.num || ct.cc;
const ctUnidadeNome = (ct, vm) => nomeUnidadeCurto(nomeUnidade(vm.unidadeDe(ct)) || '') || `UG ${ct.ug}`;
const htmlSemContratos = ano => `<div class="state-box"><h3>Sem contratos para ${ano}</h3>
  <p>Os contratos vêm dos relatórios "Contratos" e "Contratos e identificações" do Tesouro Gerencial (Integrações → Tesouro Gerencial). Depois da importação, a conta do GEDI monta a base em até 15 minutos.</p></div>`;
// barra do % executado dentro da célula do executado (como na direção do crédito por ação)
const ctBarra = p => p == null ? '' : `<div class="pan-barra ct-barra" title="${ctPct(p)} executado"><i style="width:${Math.min(100, Math.max(0, p * 100)).toFixed(1)}%"></i></div><div class="fase-pct ct-pct">${ctPct(p)}</div>`;

function htmlContratos(vm){
  const { f, base } = vm;
  const opt = (lista, val) => lista.map(([v, t]) => `<option value="${escapeAttr(v)}"${String(val) === String(v) ? ' selected' : ''}>${escapeHtml(t)}</option>`).join('');
  const linha = ct => `<tr>
    <td class="ct-cod"><button type="button" class="link-tabela" onclick="ctAbrir('${escapeAttr(ct.ug + '|' + ct.cc)}')">${escapeHtml(ctRotulo(ct))}</button>${vm.gov ? htmlCtGovCel(ct.gov) : ''}</td>
    <td class="desc-cell">${escapeHtml(ct.nome || 'Sem identificação')}</td>
    <td>${escapeHtml(ctUnidadeNome(ct, vm))}</td>
    <td>${escapeHtml(ctCategoria(ct.cat).nome)}</td>
    <td class="num">${igValor(ct.n.executado)}${ctBarra(ct.n.pct)}</td>
    <td class="num">${igValor(ct.n.aExecutar)}</td></tr>`;
  // v6.40 · só no ContratosGov (sem registro no TG): sem execução, sem detalhe
  const linhaGov = c => `<tr class="ct-sogov"><td class="ct-cod">${escapeHtml(c.num)}<div class="ct-gov">${cgTag(c.s)}<div class="fase-pct">até ${cgDataBr(c.vf)} · sem registro no TG</div></div></td>
    <td class="desc-cell">${escapeHtml(c.nome || (c.tipoDoc === 'CPF' ? 'Pessoa física' : '—'))}<div class="fase-pct ct-doc">${escapeHtml(c.tipoDoc === 'CNPJ' ? formatarCNPJ(c.doc) : c.doc)}</div></td>
    <td>${escapeHtml(nomeUnidadeCurto(nomeDaUG(c.ug, '')) || 'UG ' + c.ug)}</td><td>${escapeHtml(c.cat || '—')}</td>
    <td class="num muted">—</td><td class="num muted">—</td></tr>`;
  return `
    ${vm.gov ? htmlCtAlertas(vm.gov, f) : ''}
    <div class="filter-bar" id="ctFiltros">
      <div class="filter-field"><label for="ctBusca">Buscar</label><input id="ctBusca" autocomplete="off" placeholder="Contratado, CNPJ, número, código ou registro" value="${escapeAttr(f.busca)}" oninput="ctBuscar(this)"></div>
      <div class="filter-field"><label for="ctUnidade">Unidade executora</label><select id="ctUnidade" onchange="ctFiltro('unidade', this.value)"><option value="">Todas</option>${opt(vm.unidades.map(u => [u, nomeUnidadeCurto(nomeUnidade(u))]), f.unidade)}</select></div>
      <div class="filter-field"><label for="ctSituacao">Situação</label><select id="ctSituacao" onchange="ctFiltro('situacao', this.value)"><option value="">Todas</option>${opt(Object.entries(CT_SITUACOES), f.situacao)}</select></div>
      ${vm.gov ? `<div class="filter-field"><label for="ctGov">ContratosGov</label><select id="ctGov" onchange="ctFiltro('gov', this.value)"><option value="">Todos</option>${opt(Object.entries(CG_FILTRO_GOV), f.gov)}</select></div>` : ''}
      <button type="button" class="filter-clear" onclick="ctLimpar()">Limpar filtros</button>
      <div class="filter-field filter-linha"><label for="ctCats">Categorias</label>${htmlCombo({ id: 'ctCats', opcoes: vm.categorias.map(c => ({ valor: c, texto: `${ctCategoria(c).nome} (${vm.porCat[c] || 0})` })), valor: f.cats, multiplo: true, aoMudar: 'ctCatsMudou', placeholder: 'Todas · digite para incluir categorias…' })}</div>
    </div>
    <div class="result-count">${igNum(vm.lista.length + (vm.soGov || []).length)} contrato(s)${f.situacao ? ' · ' + escapeHtml(CT_SITUACOES[f.situacao].toLowerCase()) : ''} · ${fmtBRL(vm.r.executado)} executado em ${base.ano}</div>
    <div class="panel"><div class="tabela-wrap"><table class="ct-tabela">
      <thead><tr><th>Contrato</th><th>Contratado</th><th>Unidade executora</th><th>Categoria</th><th class="num">Executado em ${base.ano}</th><th class="num">A executar</th></tr></thead>
      <tbody>${vm.lista.map(linha).join('')}${(vm.soGov || []).map(linhaGov).join('')}${vm.lista.length || (vm.soGov || []).length ? '' : '<tr><td colspan="6" class="muted">Nenhum contrato nos filtros.</td></tr>'}</tbody>
    </table></div></div>
    <p class="form-nota ig-nota">Saldos das contas 8.1.2.3.1 (contratos em execução e executados) até ${ctMesLongo(base.ate, base.ano)}; o executado começa em zero a cada ano e o saldo a executar passa de um ano para o outro. A barra é o % executado: executado ÷ (executado + a executar). O contratado e o objeto vêm do lançamento de registro do contrato; contrato com pessoa física aparece sem nome.</p>`;
}

// detalhe de um contrato: caixa de dados, três cartões (cores dos panoramas) e o mês a mês
function htmlContratoDetalhe(ct, vm){
  const n = ct.n, base = vm.base;
  const dd = (rot, v, largo) => `<div class="form-field${largo ? ' span-2' : ''}"><label>${rot}</label><span class="as-val">${v}</span></div>`;
  const nat = ct.nat ? `${ct.nat.slice(0, 1)}.${ct.nat.slice(1, 2)}.${ct.nat.slice(2, 4)}.${ct.nat.slice(4, 6)}.${ct.nat.slice(6)}` : '';
  const meses = ct.ex.map((v, m) => m ? `<tr><td>${MESES_NOMES[m - 1]}</td><td class="num">${igValor(n.porMes[m])}</td><td class="num">${igValor(v)}</td><td class="num">${igValor(ct.ax[m])}</td></tr>` : '').join('');
  return `
    <div class="caixa as-resumo ct-resumo"><div class="form-grid as-resumo-grade">
      ${dd('Contrato', escapeHtml(ct.num || 'Número não informado no registro'))}
      ${dd('Código no SIAFI', `<span class="ct-doc">${escapeHtml(ct.cc)}</span>`)}
      ${dd('Unidade executora', escapeHtml(ctUnidadeNome(ct, vm)))}
      ${dd('Tipo', escapeHtml(CT_TIPOS[ct.tp] || ct.tp))}
      ${dd('Contratado', escapeHtml(ct.nome || 'Sem identificação'), true)}
      ${dd(ct.tipoFav === 'UG' ? 'UG contratada' : 'CNPJ', ct.tipoFav === 'CNPJ' ? `<span class="ct-doc">${escapeHtml(formatarCNPJ(ct.fav))}</span>` : ct.tipoFav === 'UG' ? `<span class="ct-doc">${escapeHtml(ct.fav)}</span>` : '<span class="muted">—</span>')}
      ${dd('Categoria', escapeHtml(ctCategoria(ct.cat).nome))}
      ${dd('Natureza da despesa', nat ? `<span class="ct-doc">${nat}</span>` : '<span class="muted">não identificada</span>')}
      ${htmlCtSituacaoGov(ct)}
      ${dd('Execução no SIAFI', escapeHtml(CT_SITUACOES[n.situacao === 'execucao' ? (n.ultimoMov ? (base.ate - n.ultimoMov >= 3 ? 'parado' : 'execucao') : 'semano') : 'executado']))}
      ${ct.obj ? dd('Observação do registro', escapeHtml(ct.obj), true) : ''}
    </div></div>

    <div class="bento ct-bento">
      <section class="bt bt-c4 ct-cor-exec"><div class="bt-cab"><h3>Executado em ${base.ano}</h3></div>
        <div class="bt-num" title="${escapeAttr(fmtBRL(n.executado))}">${ctMi(n.executado)}</div>
        <div class="bt-sub">${n.ultimoMov ? `último lançamento em ${ctMesLongo(n.ultimoMov, base.ano)}` : 'sem lançamento no ano'}</div></section>
      <section class="bt bt-c4 ct-cor-falta"><div class="bt-cab"><h3>A executar</h3></div>
        <div class="bt-num" title="${escapeAttr(fmtBRL(n.aExecutar))}">${ctMi(n.aExecutar)}</div>
        <div class="bt-sub">${ct.novo ? `contrato registrado em ${base.ano}` : `${fmtBRL(ct.ax[0])} na abertura do ano`}</div></section>
      <section class="bt bt-c4 ct-cor-pct"><div class="bt-cab"><h3>% executado</h3></div>
        <div class="bt-num">${ctPct(n.pct)}</div>
        ${n.pct != null ? `<div class="ct-trilho"><i style="width:${Math.min(100, n.pct * 100).toFixed(1)}%"></i></div>` : ''}
        <div class="bt-sub">executado ÷ (executado + a executar)</div></section>
    </div>

    ${htmlIndicador({ id: 'ctDet', titulo: '', altura: 300,
      descricao: 'Executado em cada mês (colunas), executado acumulado no ano e saldo a executar no fim do mês (linhas).',
      tabela: `<table class="sem-ordenacao"><thead><tr><th>Mês</th><th class="num">Executado no mês</th><th class="num">Executado no ano</th><th class="num">A executar</th></tr></thead><tbody>${meses}</tbody></table>` })}

    <h2 class="titulo-n2">Empenhos</h2>
    <div id="ctEmpenhos">${estadoCarregando('Lendo os empenhos do exercício…')}</div>`;
}

// confirmar (✓) ou descartar (✕) uma sugestão: botões compactos, com o texto na dica e no leitor de tela
const htmlBotoesVinculo = (ne, ct) => {
  const a = `'${escapeAttr(ne)}', '${escapeAttr(ct.ug)}', '${escapeAttr(ct.cc)}'`;
  return `<span class="ct-decide"><button type="button" class="ct-ic ct-ic-sim" onclick="ctDecidirVinculo(${a}, 'sim')" title="Confirmar: o empenho é deste contrato" aria-label="Confirmar: o empenho é deste contrato">✓</button><button type="button" class="ct-ic ct-ic-nao" onclick="ctDecidirVinculo(${a}, 'nao')" title="Descartar: o empenho não é deste contrato" aria-label="Descartar: o empenho não é deste contrato">✕</button></span>`;
};
/* v6.41 · empenhos do contrato: ligados por campos padronizados (UG, favorecido, processo); as sugestões, à parte,
 * para confirmar. Cada NE abre o detalhe do empenho (tela própria) e tem o link do Portal da Transparência. */
const htmlLinkPortalNE = (ne, texto) => {
  const url = ctLinkPortalNE(ne);
  if(!url) return '';
  const dica = 'Abrir o empenho no Portal da Transparência (um empenho novo pode levar alguns dias para aparecer)';
  return texto ? `<a class="ct-portal" href="${url}" target="_blank" rel="noopener" title="${dica}">${texto} <span aria-hidden="true">↗</span></a>`
    : `<a class="ct-portal ct-portal-ic" href="${url}" target="_blank" rel="noopener" title="${dica}" aria-label="${dica}">↗</a>`;
};
function htmlCtEmpenhos(ct, lig, o){
  if(!o.temExecucao) return `<p class="muted">Sem execução do Tesouro Gerencial importada para ${o.ano}: os empenhos aparecem depois do envio do relatório “Execuções”.</p>`;
  const certas = lig.filter(x => x.via !== 'sugestao'), sug = lig.filter(x => x.via === 'sugestao');
  const ordem = (a, b) => (b.e.exercicio - a.e.exercicio) || String(b.e.ne).localeCompare(String(a.e.ne));
  const nat = e => e.natureza ? `<span class="mono">${escapeHtml(e.natureza)}</span>` : '—';
  // sugestões: sem a coluna Ligação (todas "a confirmar"), com Confirmar / Não é deste contrato
  const linha = (x, sug) => {
    const e = x.e, v = ctValoresNE(e);
    return `<tr>
      <td><button type="button" class="link-tabela" title="Ver os dados e a linha do tempo do empenho" onclick="igVerNE('${escapeAttr(e.ne)}')">${escapeHtml(TG.numeroCurtoNE(e.ne))}</button>${e.exercicio ? '' : '<div class="fase-pct">restos a pagar</div>'}</td>
      <td>${nat(e)}</td>
      ${sug ? '' : `<td title="${escapeAttr(CT_VIAS[x.via].dica)}">${escapeHtml(CT_VIAS[x.via].nome)}</td>`}
      <td class="num">${fmtBRLCell(v.valor)}</td>
      <td class="num">${fmtBRLCell(v.liquidado)}</td>
      <td class="num">${fmtBRLCell(v.pago)}</td>
      <td class="num">${fmtBRLCell(v.saldo)}</td>
      <td class="th-center">${htmlLinkPortalNE(e.ne, '')}</td>
      ${sug && o.podeDecidir ? `<td class="th-center">${botoes(x)}</td>` : ''}
    </tr>`;
  };
  const cab = sug => `<thead><tr><th>Empenho</th><th>Natureza</th>${sug ? '' : '<th>Ligação</th>'}<th class="num th-center">Valor</th><th class="num th-center">Liquidado</th><th class="num th-center">Pago</th><th class="num th-center">Saldo</th><th class="th-center">Portal</th>${sug && o.podeDecidir ? '<th class="th-center">Decisão</th>' : ''}</tr></thead>`;
  const total = l => { const t = l.reduce((s, x) => { const v = ctValoresNE(x.e); s.valor += v.valor; s.liquidado += v.liquidado; s.pago += v.pago; s.saldo += v.saldo; return s; }, { valor: 0, liquidado: 0, pago: 0, saldo: 0 });
    return `<tfoot><tr><td colspan="3">Total · ${l.length} empenho(s)</td><td class="num">${fmtBRLCell(t.valor)}</td><td class="num">${fmtBRLCell(t.liquidado)}</td><td class="num">${fmtBRLCell(t.pago)}</td><td class="num">${fmtBRLCell(t.saldo)}</td><td></td></tr></tfoot>`; };
  const botoes = x => htmlBotoesVinculo(x.e.ne, ct);
  const semFav = ct.tipoFav === 'PF' || !ct.fav;
  // seletores: Associados (ligação direta ou confirmada) e A confirmar (sugestões)
  const aba = o.aba === 'confirmar' || (!o.aba && !certas.length && sug.length) ? 'confirmar' : 'associados';
  const abas = [['associados', 'Associados', certas.length], ['confirmar', 'A confirmar', sug.length]];
  const seg = `<div class="seg ct-abas" role="tablist" aria-label="Empenhos do contrato">${abas.map(([id, rot, n]) => `<button type="button" role="tab" class="seg-b ${aba === id ? 'ativa' : ''}" aria-selected="${aba === id}" onclick="ctAbaEmpenhos('${id}')">${rot} · ${n}</button>`).join('')}</div>`;
  const corpo = aba === 'associados'
    ? (certas.length ? `<div class="panel ct-emp-wrap"><table class="sem-ordenacao ct-emp">${cab(false)}<tbody>${certas.sort(ordem).map(x => linha(x, false)).join('')}</tbody>${total(certas)}</table></div>`
      : `<p class="muted">${semFav ? 'Contrato sem CNPJ identificado: não há como ligar os empenhos pelo favorecido.' : sug.length ? 'Nenhum empenho associado ainda: veja os que estão a confirmar.' : `Nenhum empenho da UG ${escapeHtml(ct.ug)} para este contratado na execução de ${o.ano}.`}</p>`)
    : (sug.length ? `<p class="form-nota ct-sug-nota">Empenhos da mesma UG para o mesmo contratado, que tem outros contratos nesta UG: nenhum campo da NE (processo) diz de qual contrato é cada um.${o.podeDecidir ? ' Confirme (✓) ou descarte (✕).' : ' A gestão do orçamento ou do planejamento confirma.'}</p>
      <div class="panel ct-emp-wrap"><table class="sem-ordenacao ct-emp">${cab(true)}<tbody>${sug.sort(ordem).map(x => linha(x, true)).join('')}</tbody></table></div>`
      : '<p class="muted">Nenhum empenho a confirmar para este contrato.</p>');
  return `
    ${seg}${corpo}
    <p class="form-nota">Ligação por campos padronizados do Tesouro Gerencial e do ContratosGov (UG emitente, favorecido e processo da NE), nunca pela descrição. Saldo: o saldo do empenho, como no SIAFI (valor − cancelado − liquidado). Valor: empenhado no exercício; inscrito nos restos a pagar, em que liquidado é o dos não processados, no ano (os processados já entram liquidados). Liquidado e pago: em ${o.ano}. O Portal da Transparência pode levar alguns dias para mostrar um empenho novo.</p>`;
}

// legenda dos gráficos mês a mês: embaixo, alinhada à esquerda
const CT_LEGENDA = { position: 'bottom', align: 'start', labels: { usePointStyle: true, pointStyle: 'circle', padding: 18 } };
// gráfico do mês a mês de um contrato
function desenharContratoDetalhe(ct){
  const ok = corGrafico('-ok', '#526863'), falta = corGrafico('-falta', '#F2BB13'), acum = corGrafico(3);
  const meses = ct.ex.map((_, m) => m).slice(1);
  const linha = (label, data, cor, order) => ({ type: 'line', label, data, borderColor: cor, backgroundColor: cor, pointBackgroundColor: cor, pointBorderColor: '#fff', pointBorderWidth: 2, pointRadius: 4, tension: .3, cubicInterpolationMode: 'monotone', order });
  novoGrafico('ctDet', { data: { labels: meses.map(ctMes), datasets: [
    { type: 'bar', label: 'Executado no mês', data: meses.map(m => ct.n.porMes[m]), backgroundColor: ok, borderRadius: 6, order: 2 },
    linha('Executado no ano', meses.map(m => ct.ex[m]), acum, 1),
    linha('A executar', meses.map(m => ct.ax[m]), falta, 0),
  ] }, options: { plugins: { legend: CT_LEGENDA, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(c.raw)}` } } },
    scales: { y: { ticks: { callback: v => 'R$ ' + eixoMilhoes(v) }, grid: { color: '#E6E1EA', borderDash: [4, 4] } }, x: { grid: { display: false } } } } });
}

/* ---------------- Panorama de Orçamento e Finanças: os contratos ----------------
 * Cartões na tela inicial do panorama e, ao clicar, a tela "Contratos" do panorama (por categoria e mês a mês). */
function htmlPanContratosCartoes(c){
  if(!c) return '';
  const r = c.r;
  return `
    <h3 class="ig-h3 pan-sec">Contratos <span class="pan-sec-sub">contas de controle do Tesouro Gerencial até ${ctMesLongo(c.base.ate, c.base.ano)}</span></h3>
    <div class="bento pan-bento pan-bento-auto">
      ${panCard('contratos', 'A executar', fmtBRL(r.aExecutar), `saldo de ${igNum(r.ativos)} dos ${igNum(r.contratos)} contratos`, 'Por categoria', 'pnp-cor-raca-forte')}
      ${panCard('contratos', `Executado em ${c.base.ano}`, fmtBRL(r.executado), `${igPct(r.executado, r.executado + r.aExecutar)} do executado + a executar`, 'Mês a mês')}
      ${panCard('contratos', 'Parados há 3 meses ou mais', `${igNum(c.parados.n)} contratos`, `${fmtBRL(c.parados.valor)} a executar · executaram no ano e pararam`, 'Ver', c.parados.n ? 'pan-alerta' : '')}
      ${panCard('contratos', `Sem execução em ${c.base.ano}`, `${igNum(c.semAno.n)} contratos`, `${fmtBRL(c.semAno.valor)} a executar · ${igNum(c.semAno.antigos)} de anos anteriores: saldos a conferir`, 'Ver', c.semAno.n ? 'pan-alerta' : '')}
    </div>`;
}
function htmlPanContratos(vm, c){
  const r = c.r;
  const linhaCat = x => `<tr><td>${escapeHtml(x.nome)}</td><td class="num">${igNum(x.contratos)}</td><td class="num">${igValor(x.executado)}</td><td class="num">${igValor(x.aExecutar)}</td><td class="num-ind">${igPct(x.executado, x.executado + x.aExecutar)}</td></tr>`;
  const linhaMes = x => `<tr><td>${MESES_NOMES[x.mes - 1]}</td><td class="num">${igValor(x.executado)}</td><td class="num">${igValor(x.aExecutar)}</td></tr>`;
  // os dois indicadores são os blocos de nível 2 da tela (cada um com a sua caixa)
  return `<p class="texto-n2">Executado em ${c.base.ano} e saldo a executar dos ${igNum(r.contratos)} contratos, pelas contas de controle do Tesouro Gerencial até ${ctMesLongo(c.base.ate, c.base.ano)}.</p>
    ${htmlIndicador({ id: 'ctCat', titulo: 'Por categoria', nivel: 2, altura: Math.max(240, r.porCategoria.length * 34 + 40),
      descricao: 'A categoria vem da natureza da despesa paga ao contratado e, na falta dela, da observação do registro do contrato.',
      tabela: `<table class="sem-ordenacao"><thead><tr><th>Categoria</th><th class="num">Contratos</th><th class="num">Executado</th><th class="num">A executar</th><th class="th-center">% executado</th></tr></thead><tbody>${r.porCategoria.map(linhaCat).join('')}</tbody></table>` })}
    ${htmlIndicador({ id: 'ctMes', titulo: 'Mês a mês', nivel: 2, altura: 300,
      descricao: 'Executado em cada mês (colunas) e saldo a executar no fim do mês (linha).',
      tabela: `<table class="sem-ordenacao"><thead><tr><th>Mês</th><th class="num">Executado no mês</th><th class="num">A executar no fim do mês</th></tr></thead><tbody>${r.porMes.map(linhaMes).join('')}</tbody></table>` })}
    ${c.podeLista ? `<p class="form-nota ig-nota">A lista dos contratos, com filtros e o detalhe de cada um, está em <button type="button" class="link-tabela" onclick="switchPage('contratos')">Financeiro → Contratos</button>.</p>` : ''}`;
}
function desenharPanContratos(c){
  const ok = corGrafico('-ok', '#526863'), falta = corGrafico('-falta', '#F2BB13');
  const tip = { callbacks: { label: x => `${x.dataset.label}: ${fmtBRL(x.raw)}` } };
  const eixo = { ticks: { callback: v => 'R$ ' + eixoMilhoes(v) }, grid: { color: '#E6E1EA', borderDash: [4, 4] } };
  const cats = c.r.porCategoria, ms = c.r.porMes;
  novoGrafico('ctCat', { type: 'bar', data: { labels: cats.map(x => x.nome), datasets: [
    { label: 'Executado', data: cats.map(x => x.executado), backgroundColor: ok, borderRadius: 6 },
    { label: 'A executar', data: cats.map(x => x.aExecutar), backgroundColor: falta, borderRadius: 6 },
  ] }, options: { indexAxis: 'y', plugins: { legend: { labels: { usePointStyle: true, pointStyle: 'circle' } }, tooltip: tip },
    scales: { x: { ...eixo, stacked: true }, y: { stacked: true, grid: { display: false } } } } });
  novoGrafico('ctMes', { data: { labels: ms.map(x => ctMes(x.mes)), datasets: [
    { type: 'bar', label: 'Executado no mês', data: ms.map(x => x.executado), backgroundColor: ok, borderRadius: 6, yAxisID: 'y', order: 2 },
    { type: 'line', label: 'A executar no fim do mês', data: ms.map(x => x.aExecutar), borderColor: falta, backgroundColor: falta, pointBackgroundColor: falta, pointBorderColor: '#fff', pointBorderWidth: 2, pointRadius: 4, tension: .3, cubicInterpolationMode: 'monotone', yAxisID: 'y2', order: 1 },
  ] }, options: { plugins: { legend: CT_LEGENDA, tooltip: tip },
    scales: { y: { ...eixo, position: 'left', title: { display: true, text: 'Executado no mês' } }, y2: { ...eixo, position: 'right', grid: { display: false }, title: { display: true, text: 'A executar' } }, x: { grid: { display: false } } } } });
}

// v6.40 · situação no ContratosGov: o contrato do arquivo mensal ligado a este (mesma UG + CNPJ e o número)
function htmlCtSituacaoGov(ct){
  const dd = (rot, v) => `<div class="form-field"><label>${rot}</label><span class="as-val">${v}</span></div>`;
  if(typeof CG === 'undefined' || !CG.docs) return dd('ContratosGov', '<span class="muted">carregando…</span>');
  const doc = CG.docs.find(d => d.ug === ct.ug);
  if(!doc) return dd('ContratosGov', '<span class="muted">UG sem importação do ContratosGov</span>');
  const hoje = new Date().toISOString().slice(0, 10);
  const achados = cgVincular(doc.contratos, [ct]).filter(c => c.tg.length && (c.vinculo === 'numero' || c.vinculo === 'fornecedor'));
  if(!achados.length) return dd('ContratosGov', '<span class="muted">não encontrado na exportação de ' + (doc.mes || '').split('-').reverse().join('/') + '</span>');
  const c = achados[0], s = cgSituacao(c, hoje);
  return dd('ContratosGov', `${cgTag(s)} <span class="fase-pct">vigência ${cgDataBr(c.vi)} a ${cgDataBr(c.vf)}${c.enc ? ' · encerrado em ' + cgDataBr(c.enc) : ''} · exportação de ${(doc.mes || '').split('-').reverse().join('/')}</span>`);
}

// v6.40 · situação no ContratosGov, na célula da lista
function htmlCtGovCel(g){   // embaixo do número do contrato: a situação no ContratosGov
  if(!g || g.estado === 'semImportacao') return '';
  if(g.estado === 'naoEncontrado') return '<div class="ct-gov"><span class="cg-sit cg-sit-vencido">Não encontrado no ContratosGov</span></div>';
  return `<div class="ct-gov">${cgTag(g.estado)}${g.c && g.c.vf ? `<div class="fase-pct">até ${cgDataBr(g.c.vf)}</div>` : ''}</div>`;
}
// alertas do cruzamento TG × ContratosGov (clicar filtra a lista)
function htmlCtAlertas(gov, f){
  const itens = Object.entries(CG_ALERTAS).filter(([k]) => gov.cont[k]);
  const meses = gov.importacoes.map(i => `UG ${i.ug} em ${(i.mes || '').split('-').reverse().join('/')}`).join(' · ');
  if(!itens.length) return `<div class="aviso-box discreto ct-gov-ok"><span>ContratosGov (${escapeHtml(meses)}): nenhum alerta.</span></div>`;
  return `<div class="ct-alertas" role="group" aria-label="Alertas do ContratosGov">
    <span class="ct-alertas-rot">ContratosGov · ${escapeHtml(meses)}</span>
    ${itens.map(([k, rot]) => `<button type="button" class="ct-alerta ct-alerta-${k}${f.gov === k ? ' ativo' : ''}" aria-pressed="${f.gov === k}" onclick="ctAlerta('${k}')"><b>${igNum(gov.cont[k])}</b> ${escapeHtml(rot)}</button>`).join('')}
  </div>`;
}
