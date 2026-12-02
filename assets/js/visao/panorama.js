/* ================= Visão · Panorama do Orçamento =================
 * HTML do Panorama a partir do que montarPanorama (modelo/panorama.js) calculou, e o gráfico.
 */
let panGraficoInstancia = null;

// vm = montarPanorama(...); anos = exercícios para escolher
function htmlPanorama(vm, anos){
  const { ano, escopo, sistemico, P, T, vigPeca, faltam, descasadas, demandas, priorPorAcao, priorTotal, empDemandas,
    linhasUni, outrosEx, previstoUni, confPeca, aApropriar, aPagar, semDir, temPE, baseCredito, disponivelBase, segs, totSegs } = vm;
  const { dot: vDot, nc: vNc, ex: vEx } = vm.v;
  const pct = igPct, cel = igCel, dias = igDias;
  const chip = (ok, txt) => `<span class="ig-chip ${ok ? 'ok' : ''}">${txt}</span>`;

  // barra de composição do crédito
  const barra = `<div class="pan-comp" role="img" aria-label="Composição do crédito">${segs.map(s => s.valor > 0 ? `<i class="pan-c-${s.chave}" style="width:${(s.valor / totSegs * 100).toFixed(2)}%" title="${s.rotulo}: ${fmtBRL(s.valor)}"></i>` : '').join('')}</div>
    <div class="pan-leg">${segs.map(s => `<span><i class="pan-c-${s.chave}"></i>${s.rotulo} <b>${fmtBRL(s.valor)}</b> <span class="muted">${pct(Math.max(0, s.valor), totSegs)}</span></span>`).join('')}</div>`;

  // tabela por UG: onde está o crédito sem direcionamento
  const faixasHtml = u => {
    const f = u.idade.faixas, t = f.ate30 + f.ate90 + f.mais90;
    if(t < 0.005) return '<span class="muted">—</span>';
    return `<div class="pan-idade" title="até 30 dias ${fmtBRL(f.ate30)} · 31 a 90 dias ${fmtBRL(f.ate90)} · mais de 90 dias ${fmtBRL(f.mais90)}">
      <i class="i30" style="width:${(f.ate30 / t * 100).toFixed(1)}%"></i><i class="i90" style="width:${(f.ate90 / t * 100).toFixed(1)}%"></i><i class="imais" style="width:${(f.mais90 / t * 100).toFixed(1)}%"></i></div>
      <div class="fase-pct">média ${dias(u.idade.idadeMedia)} · desde ${igData(u.idade.maisAntigo)}</div>`;
  };
  const nomeUG = u => u.unidade ? u.unidade.nome : (u.nome || `UG ${u.ug}`);
  const linhaUG = u => {
    const ehSet = u === P.setorial;
    return `<tr class="${u.semDirecionamento >= 0.005 && u.idade.idadeMedia > 90 ? 'pan-parado' : ''}">
      <td><b>${escapeHtml(nomeUG(u))}</b><div class="fase-pct" style="font-family:inherit;">UG ${escapeHtml(u.ug)}${ehSet ? ' · dotação menos o repassado aos campi; inclui o que executa pelas unidades sem UG' : ''}</div></td>
      <td class="num">${cel(u.credito)}${ehSet ? `<div class="fase-pct">repassado ${fmtBRL(-u.repasses)}</div>` : ''}</td>
      <td class="num">${cel(u.direcionado)}${Math.abs(u.preEmpenhado) >= 0.005 ? `<div class="fase-pct">pré-empenho ${fmtBRL(u.preEmpenhado)}</div>` : ''}</td>
      <td class="num"><b>${cel(u.semDirecionamento)}</b><div class="fase-pct">${pct(Math.max(0, u.semDirecionamento), u.credito)} do crédito</div></td>
      <td>${u.semDirecionamento >= 0.005 ? faixasHtml(u) : u.semDirecionamento <= -0.005 ? '<span class="fase-pct">empenhou mais do que o crédito registrado: confira as datas dos relatórios</span>' : '<span class="muted">—</span>'}</td>
      <td class="num">${dias(u.idade.tempoAteDestino)}</td>
      <td class="num">${cel(u.empenhado - u.liquidado)}</td>
      <td class="num">${cel(u.pago)}</td></tr>`;
  };

  return `
    <div class="ig-cab">
      <div class="pan-fontes">
        ${sistemico ? chip(!!vDot, vDot ? `Dotações até ${igData(vDot.resumo.cobreAte)}` : 'Dotações: sem importação') : ''}
        ${chip(!!vNc, vNc ? `Créditos até ${igData(vNc.resumo.cobreAte)}` : 'Créditos: sem importação')}
        ${chip(!!vEx, vEx ? `Execução até ${igData(vEx.resumo.cobreAte)}` : 'Execução: sem importação')}
        ${chip(!!vigPeca, vigPeca ? `Peça: ${escapeHtml(vigPeca.nome)}` : 'Peça: sem versão publicada')}
      </div>
      <div class="filter-field ig-ano"><label for="panAno">Exercício</label>
        <select id="panAno" onchange="panMudarAno(this.value)">${anos.map(a => `<option value="${a}"${a === ano ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
    </div>
    ${faltam.length ? `<div class="aviso-caixa aviso-cancelada"><strong>Faltam relatórios de ${ano}: ${faltam.join(', ')}</strong><p>O crédito sem direcionamento precisa de ${sistemico ? 'Dotações, Créditos e Execuções' : 'Créditos e Execuções'}. Envie em Integrações → Tesouro Gerencial.</p></div>` : ''}
    ${descasadas ? `<div class="aviso-caixa aviso-cancelada"><strong>Os relatórios estão em datas diferentes</strong><p>${[vDot && sistemico ? `Dotações até ${igData(vDot.resumo.cobreAte)}` : '', vNc ? `créditos até ${igData(vNc.resumo.cobreAte)}` : '', vEx ? `execução até ${igData(vEx.resumo.cobreAte)}` : ''].filter(Boolean).join(', ')}. Envie os do mesmo dia para que o saldo sem direcionamento de cada unidade seja exato.</p></div>` : ''}

    <h3 class="ig-h3 pan-titulo">Crédito ${sistemico ? 'do IFPB' : `de ${escopo.length === 1 ? escapeHtml(nomeUnidade(escopo[0])) : 'suas unidades'}`} em ${ano}</h3>
    <div class="kpi-row pan-kpis">
      ${sistemico ? `
      <div class="kpi-card"><div class="kpi-label">Crédito do exercício</div><div class="kpi-value">${fmtBRL(P.credito)}</div><div class="kpi-sub">dotação atualizada · ações acompanhadas (sem pessoal e benefícios)</div></div>
      <div class="kpi-card ${P.indisponivel > 0 ? 'pan-alerta' : ''}"><div class="kpi-label">Indisponível</div><div class="kpi-value">${fmtBRL(P.indisponivel)}</div><div class="kpi-sub">contingenciado ${fmtBRL(P.indisp.contingenciado)} · bloqueado ${fmtBRL(P.indisp.bloqueado)}${Math.abs(P.indisp.outro) >= 0.005 ? ` · outros ${fmtBRL(P.indisp.outro)}` : ''} · restrições externas ao IFPB</div></div>
      <div class="kpi-card"><div class="kpi-label">Disponível</div><div class="kpi-value">${fmtBRL(P.disponivel)}</div><div class="kpi-sub">${pct(P.disponivel, P.credito)} do crédito · liberado para empenho</div></div>` : `
      <div class="kpi-card"><div class="kpi-label">Crédito recebido</div><div class="kpi-value">${fmtBRL(T.credito)}</div><div class="kpi-sub">provisões da Reitoria, líquidas de devoluções · o previsto para o ano vem com a peça orçamentária</div></div>`}
      <div class="kpi-card ${semDir >= 0.005 ? 'pan-semdir' : ''}"><div class="kpi-label">Disponível sem direcionamento</div><div class="kpi-value">${fmtBRL(semDir)}</div><div class="kpi-sub">${pct(Math.max(0, semDir), disponivelBase)} do disponível · parado há ${dias(P.idade.idadeMedia)} em média${sistemico && P.setorial ? ` · na Reitoria ${fmtBRL(P.semDirSetorial)}, nos campi ${fmtBRL(semDir - P.semDirSetorial)}` : ''}</div></div>
    </div>
    <h3 class="ig-h3 pan-titulo">Execução</h3>
    <div class="kpi-row pan-kpis">
      <div class="kpi-card"><div class="kpi-label">Direcionado</div><div class="kpi-value">${fmtBRL(T.direcionado)}</div><div class="kpi-sub">${pct(T.direcionado, disponivelBase)} do disponível · empenhado ${fmtBRL(T.empenhado)}${temPE ? ` · pré-empenhado ${fmtBRL(T.preEmpenhado)}` : ''} · demandas priorizadas ${fmtBRL(priorTotal)} (${demandas.length}), empenhado nelas ${fmtBRL(empDemandas)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Apropriado (liquidado)</div><div class="kpi-value">${fmtBRL(T.liquidado)}</div><div class="kpi-sub">a apropriar ${fmtBRL(aApropriar)} (${pct(aApropriar, T.empenhado)} do empenhado)</div></div>
      <div class="kpi-card"><div class="kpi-label">Pago</div><div class="kpi-value">${fmtBRL(T.pago)}</div><div class="kpi-sub">${pct(T.pago, T.empenhado)} do empenhado · apropriado a pagar ${fmtBRL(aPagar)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Restos a pagar pagos</div><div class="kpi-value">${fmtBRL(T.rpPago)}</div><div class="kpi-sub">saldo ${fmtBRL(T.rpInscrito - T.rpCancelado - T.rpPago)} de anos anteriores</div></div>
    </div>
    <div class="panel pan-comp-box">
      <div class="pan-comp-tit">Para onde foi o crédito ${sistemico ? 'do exercício' : 'recebido'} (${fmtBRL(baseCredito)})</div>
      ${barra}
    </div>

    <h3 class="ig-h3 ig-sec">Ao longo do ano</h3>
    <div class="panel pan-graf"><canvas id="panGrafico" height="110" aria-label="Crédito disponível e direcionado acumulados, por mês"></canvas></div>
    <p class="form-nota ig-nota">${sistemico ? 'Crédito disponível = dotação atualizada menos o indisponível, acumulada até o fim de cada mês.' : 'Crédito = provisões recebidas, acumuladas até o fim de cada mês.'} A distância entre as duas linhas é o disponível sem direcionamento naquele momento.</p>

    <h3 class="ig-h3 ig-sec">Onde está o crédito sem direcionamento</h3>
    <div class="panel"><table class="pan-ugs">
      <thead><tr><th>UG</th><th class="num th-center">Crédito disponível</th><th class="num th-center">Direcionado</th><th class="num th-center">Sem direcionamento</th><th class="th-center">Há quanto tempo está parado</th><th class="num th-center">Tempo médio até o destino</th><th class="num th-center">A apropriar</th><th class="num th-center">Pago</th></tr></thead>
      <tbody>${P.ugs.map(linhaUG).join('') || `<tr><td colspan="8" class="muted" style="padding:24px 26px;">${sistemico ? 'Sem dados importados.' : 'As suas unidades não têm UG própria: o crédito delas fica na Reitoria.'}</td></tr>`}</tbody>
      ${P.ugs.length > 1 ? `<tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(T.credito)}</td><td class="num">${fmtBRLCell(T.direcionado)}</td><td class="num">${fmtBRLCell(semDir)}</td><td></td><td></td><td class="num">${fmtBRLCell(aApropriar)}</td><td class="num">${fmtBRLCell(T.pago)}</td></tr></tfoot>` : ''}
    </table></div>
    <div class="pan-leg pan-leg-idade"><span><i class="i30"></i>até 30 dias</span><span><i class="i90"></i>31 a 90 dias</span><span><i class="imais"></i>mais de 90 dias</span></div>
    <p class="form-nota ig-nota">Crédito disponível na mão de cada UG: na Reitoria, a dotação disponível menos as provisões líquidas repassadas aos campi; nos campi, as provisões recebidas menos as devoluções. Direcionado = empenhado + pré-empenhado (crédito reservado pelo IFPB para uma licitação ou contratação). Sem direcionamento = crédito disponível − direcionado. O tempo conta por ordem de chegada (o crédito mais antigo é o primeiro a ser usado): “há quanto tempo está parado” mostra a idade do que sobrou; “tempo médio até o destino” mostra quantos dias, em média, o crédito levou para virar pré-empenho, empenho (ou repasse, na Reitoria) neste ano. Apropriado = liquidado, como no SIAFI.</p>

    ${sistemico ? `
    <h3 class="ig-h3 ig-sec">Por ação</h3>
    <div class="panel"><table class="pan-acoes">
      <thead><tr><th>Ação</th><th class="num th-center">Crédito</th><th class="num th-center">Indisponível</th><th class="num th-center">Disponível</th><th class="num th-center">Direcionado</th><th class="num th-center">Sem direcionamento</th><th class="num th-center">A apropriar</th><th class="num th-center">Priorizado nas demandas</th><th class="th-center">Direcionado / disponível</th></tr></thead>
      <tbody>${P.porAcao.map(g => {
        const p = g.disponivel > 0 ? g.direcionado / g.disponivel : 0;
        return `<tr>
          <td><b class="mono">${escapeHtml(g.acao)}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml((nomeAcao(g.acao) || '').slice(0, 70))}</div></td>
          <td class="num">${cel(g.credito)}</td><td class="num">${cel(g.indisponivel)}</td><td class="num">${cel(g.disponivel)}</td>
          <td class="num">${cel(g.direcionado)}${Math.abs(g.preEmpenhado) >= 0.005 ? `<div class="fase-pct">pré-empenho ${fmtBRL(g.preEmpenhado)}</div>` : ''}</td><td class="num"><b>${cel(g.semDirecionamento)}</b></td><td class="num">${cel(g.empenhado - g.liquidado)}</td>
          <td class="num">${cel(priorPorAcao.get(g.acao) || 0)}</td>
          <td><div class="pan-barra" title="${pct(g.direcionado, g.disponivel)}"><i style="width:${Math.min(100, p * 100).toFixed(1)}%"></i></div><div class="fase-pct" style="text-align:center;">${pct(g.direcionado, g.disponivel)}</div></td></tr>`;
      }).join('') || `<tr><td colspan="9" class="muted" style="padding:24px 26px;">Sem dotações importadas para ${ano}.</td></tr>`}</tbody>
      ${P.porAcao.length ? `<tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(P.credito)}</td><td class="num">${fmtBRLCell(P.indisponivel)}</td><td class="num">${fmtBRLCell(P.disponivel)}</td><td class="num">${fmtBRLCell(P.porAcao.reduce((s, g) => s + g.direcionado, 0))}</td><td class="num">${fmtBRLCell(P.porAcao.reduce((s, g) => s + g.semDirecionamento, 0))}</td><td class="num">${fmtBRLCell(P.porAcao.reduce((s, g) => s + g.empenhado - g.liquidado, 0))}</td><td class="num">${fmtBRLCell(vm.priorNasAcoes)}</td><td></td></tr></tfoot>` : ''}
    </table></div>
    <p class="form-nota ig-nota">Por ação, o sem direcionamento é do IFPB inteiro (Reitoria e campi juntos). Demandas sem ação definida ficam fora desta tabela.</p>` : ''}

    ${vigPeca ? `
    <h3 class="ig-h3 ig-sec">Previsto na peça × recebido</h3>
    ${confPeca.length && sistemico ? `<div class="aviso-caixa aviso-cancelada"><strong>${confPeca.length} restrição(ões) ainda não revista(s) na peça</strong><p>${confPeca.map(c => `${escapeHtml(pecaRotCol(c))}: ${fmtBRL(c.dif)}`).join('; ')}. O setor de orçamento define o impacto nas unidades e publica um ajuste em Orçamento → Peça Orçamentária.</p></div>` : ''}
    <div class="panel"><table class="pan-peca">
      <thead><tr><th>Unidade</th><th class="num th-center">Previsto</th><th class="num th-center">Recebido</th><th class="num th-center">A receber</th><th class="th-center">Recebido / previsto</th><th class="num th-center">Empenhado</th></tr></thead>
      <tbody>${previstoUni.map(x => {
        const p = x.recebido != null && x.previsto > 0 ? x.recebido / x.previsto : null;
        return `<tr><td><b>${escapeHtml(x.u.nome)}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(x.u.codigo)}${x.u.ug ? ` · UG ${escapeHtml(x.u.ug)}` : ''}</div></td>
          <td class="num">${cel(x.previsto)}</td>
          <td class="num">${x.recebido == null ? `<span class="muted">${x.u.codigo === 'RE' ? 'fica na Reitoria' : 'via Reitoria'}</span>` : cel(x.recebido)}</td>
          <td class="num"><b>${x.aReceber == null ? '<span class="muted">—</span>' : cel(x.aReceber)}</b>${x.aReceber != null && x.aReceber <= -0.005 ? '<div class="fase-pct">recebeu acima do previsto</div>' : ''}</td>
          <td>${p == null ? '' : `<div class="pan-barra" title="${pct(x.recebido, x.previsto)}"><i style="width:${Math.min(100, Math.max(0, p * 100)).toFixed(1)}%"></i></div><div class="fase-pct" style="text-align:center;">${pct(x.recebido, x.previsto)}</div>`}</td>
          <td class="num">${cel(x.empenhado)}</td></tr>`;
      }).join('') || '<tr><td colspan="6" class="muted" style="padding:20px 26px;">Nenhuma unidade do seu escopo na peça.</td></tr>'}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(previstoUni.reduce((s, x) => s + x.previsto, 0))}</td><td class="num">${fmtBRLCell(previstoUni.reduce((s, x) => s + (x.recebido || 0), 0))}</td><td class="num">${fmtBRLCell(previstoUni.reduce((s, x) => s + (x.aReceber || 0), 0))}</td><td></td><td class="num">${fmtBRLCell(previstoUni.reduce((s, x) => s + x.empenhado, 0))}</td></tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">Peça vigente: ${escapeHtml(vigPeca.nome)} (${PECA_TIPOS[vigPeca.tipo]}). Recebido = provisões líquidas da Reitoria nas mesmas ações, grupos de despesa e resultados primários da peça. A receber = previsto − recebido: o que a Reitoria ainda não repassou. A Reitoria e as unidades sem UG não recebem provisão: o crédito delas fica na Reitoria, e o empenhado mostra o que já foi executado por elas.</p>` : ''}

    <h3 class="ig-h3 ig-sec">Execução por unidade</h3>
    <div class="panel"><table class="pan-unidades">
      <thead><tr><th>Unidade</th><th class="num th-center">Empenhado</th><th class="num th-center">A apropriar</th><th class="num th-center">Pago</th><th class="num th-center">Demandas priorizadas</th><th class="num th-center">Empenhado nas demandas</th></tr></thead>
      <tbody>${linhasUni.map(x => `<tr>
        <td><b>${escapeHtml(x.u.nome)}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(x.u.codigo)}${x.u.ug ? ` · UG ${escapeHtml(x.u.ug)}` : x.u.administradaPor ? ` · executada pela ${escapeHtml(nomeUnidade(x.u.administradaPor))}, pela UGR` : ''}</div></td>
        <td class="num">${cel(x.ex.empenhado)}</td><td class="num">${cel(x.ex.empenhado - x.ex.liquidado)}</td><td class="num">${cel(x.ex.pago)}</td>
        <td class="num">${cel(x.priorizado)}${x.n ? `<div class="fase-pct">${x.n} demanda(s)</div>` : ''}</td>
        <td class="num">${cel(x.empenhadoDem)}</td></tr>`).join('')}
      ${outrosEx.map(g => `<tr class="pan-setor"><td>${escapeHtml(g.nome)}<div class="fase-pct" style="font-family:inherit;">${g.setor ? (sistemico ? 'UGR de setor, somada em todas as UGs' : `UGR de setor, na ${escapeHtml(nomeUnidade(g.unidade))}`) : 'UG sem unidade no exercício · ver Integrações'}</div></td><td class="num">${cel(g.empenhado)}</td><td class="num">${cel(g.empenhado - g.liquidado)}</td><td class="num">${cel(g.pago)}</td><td></td><td></td></tr>`).join('')}
      </tbody>
    </table></div>
    <p class="form-nota ig-nota">Para quem foi executado: pela UG executora e pela UGR de cada empenho (Pedras de Fogo, Areia e as demais unidades administradas pela Reitoria aparecem pela UGR). ${vEx ? 'Empenhado nas demandas = NEs ligadas às demandas priorizadas pelo ID do GEDI na descrição da NE ou pelo mesmo processo.' : 'Empenhado nas demandas = o que foi registrado na tela Execução de cada demanda.'}</p>

    ${Math.abs(T.destaqueRecebido) >= 0.005 || Math.abs(T.destaqueEmpenhado) >= 0.005 ? `
    <h3 class="ig-h3 ig-sec">Créditos de outros órgãos (destaques)</h3>
    <div class="panel"><table class="pan-dest">
      <thead><tr><th>UG</th><th class="num th-center">Destaque recebido</th><th class="num th-center">Empenhado</th><th class="num th-center">Sem direcionamento</th><th class="num th-center">Pago</th></tr></thead>
      <tbody>${P.ugs.filter(u => Math.abs(u.destaqueRecebido) >= 0.005 || Math.abs(u.destaqueEmpenhado) >= 0.005).map(u => `<tr><td><b>${escapeHtml(nomeUG(u))}</b><div class="fase-pct">UG ${escapeHtml(u.ug)}</div></td><td class="num">${cel(u.destaqueRecebido)}</td><td class="num">${cel(u.destaqueEmpenhado)}</td><td class="num"><b>${cel(u.destaqueSaldo)}</b></td><td class="num">${cel(u.destaquePago)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(T.destaqueRecebido)}</td><td class="num">${fmtBRLCell(T.destaqueEmpenhado)}</td><td class="num">${fmtBRLCell(T.destaqueRecebido - T.destaqueEmpenhado)}</td><td class="num">${fmtBRLCell(T.destaquePago)}</td></tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">Destaques (MEC, FNDE e outros órgãos) não são dotação do IFPB: ficam fora do crédito do exercício e são acompanhados aqui, com os empenhos em outras unidades orçamentárias.</p>` : ''}

    <div class="aviso-caixa ig-info pan-falta"><strong>O que ainda vai entrar no Panorama</strong>
      <ul class="ig-lista">
        ${vigPeca ? '' : '<li><b>Peça orçamentária</b>: publique a distribuição por unidade em Orçamento → Peça Orçamentária para ver o previsto, o recebido e o que falta a Reitoria repassar a cada unidade.</li>'}
        <li><b>PLOA pelo SIOP</b>: a exportação do SIOP vai servir de referência para conferir a proposta (PLOA) da peça.</li>
        <li><b>Vínculo das NEs com as demandas:</b> para que o empenho apareça na demanda certa, o ID do GEDI (ex.: #AR.0001.2.000) deve constar na descrição da NE. Sem ele, o GEDI liga pelo número do processo, quando o processo é de uma só demanda.</li>
      </ul></div>`;
}

function desenharGraficoPanorama(P, sistemico){
  const cv = document.getElementById('panGrafico');
  if(!cv || typeof Chart === 'undefined') return;
  if(panGraficoInstancia && panGraficoInstancia.destroy) panGraficoInstancia.destroy();
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const css = getComputedStyle(document.documentElement);
  const c1 = (css.getPropertyValue('--c1') || '#2A1458').trim(), c2 = (css.getPropertyValue('--c2') || '#8E1774').trim();
  panGraficoInstancia = new Chart(cv.getContext('2d'), {
    type: 'line',
    data: {
      labels: P.meses.map(m => meses[m.mes - 1]),
      datasets: [
        { label: sistemico ? 'Crédito disponível (acumulado)' : 'Crédito recebido (acumulado)', data: P.meses.map(m => Math.round(m.credito)), borderColor: c1, backgroundColor: c1, tension: 0.2, pointRadius: 3 },
        { label: 'Direcionado: pré-empenhado + empenhado (acumulado)', data: P.meses.map(m => Math.round(m.empenhado)), borderColor: c2, backgroundColor: 'rgba(232,152,138,.28)', fill: '-1', tension: 0.2, pointRadius: 3 },
      ],
    },
    options: {
      responsive: true,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'bottom' },
        tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(c.parsed.y)}`,
          afterBody: it => { const m = P.meses[it[0].dataIndex]; return `Sem direcionamento: ${fmtBRL(m.credito - m.empenhado)}`; } } } },
      scales: { y: { beginAtZero: true, ticks: { callback: v => `${(v / 1e6).toLocaleString('pt-BR')} mi` } } },
    },
  });
}
