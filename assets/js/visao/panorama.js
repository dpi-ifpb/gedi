/* ================= Visão · Panorama do Orçamento =================
 * Tela principal (resumo em cards, composição, gráfico, por ação, peça) e telas de detalhe:
 * sem direcionamento, execução por unidade, créditos de outros órgãos e o caminho do crédito numa UG.
 * Os cliques chamam o controle (panIr, panAbrirAcao, panFecharAcao, panOutrosVer, panOutrosBuscar).
 */
let panGraficoInstancia = null;

const panNomeUG = u => u.unidade ? u.unidade.nome : (u.nome || `UG ${u.ug}`);
// card que leva a uma tela de detalhe
const panCard = (tela, rotulo, valor, sub, ir, cls) => `<button type="button" class="kpi-card pan-card-ir ${cls || ''}" onclick="panIr('${tela}')">
  <span class="kpi-label">${rotulo}</span><span class="kpi-value">${valor}</span><span class="kpi-sub">${sub}</span><span class="pan-ir">${ir} →</span></button>`;
const panCardFixo = (rotulo, valor, sub, cls) => `<div class="kpi-card ${cls || ''}"><div class="kpi-label">${rotulo}</div><div class="kpi-value">${valor}</div><div class="kpi-sub">${sub}</div></div>`;
// cabeçalho das telas de detalhe: título de nível 2 (a trilha acima do título da tela leva de volta)
function htmlCabDetalhePan(vm, titulo, texto){
  return `<h2 class="titulo-n2">${titulo}</h2>
    <p class="texto-n2">${texto} Exercício ${vm.ano}, dados até ${igData(vm.dataRef)}.</p>`;
}

/* ---------------- seção Integrações: tags dos relatórios ----------------
 * Verde quando o relatório foi importado hoje; laranja quando não (ou quando falta). A peça em lilás. */
function htmlFontesPanorama(vm){
  const { sistemico, vigPeca } = vm;
  const { dot: vDot, nc: vNc, ex: vEx } = vm.v;
  const hoje = new Date().toDateString();
  const deHoje = x => { if(!x || !x.em) return false; const d = x.em.toDate ? x.em.toDate() : new Date(x.em); return d.toDateString() === hoje; };
  const tag = (x, nome) => {
    if(!x) return `<button type="button" class="ig-chip pan-tag pan-tag-falta" onclick="panVerImportacoes()" title="Sem importação neste exercício. Clique para ver as importações.">${nome}: sem importação</button>`;
    const ok = deHoje(x);
    return `<button type="button" class="ig-chip pan-tag ${ok ? 'ok' : 'pan-tag-falta'}" onclick="panVerImportacoes()" title="Importado em ${igDataHora(x.em && x.em.toDate ? x.em.toDate() : x.em)}${ok ? '' : ' · ainda não foi importado hoje'}. Clique para ver as importações.">${nome} até ${igData(x.resumo.cobreAte)}</button>`;
  };
  return `${sistemico ? tag(vDot, 'Dotações') : ''}${tag(vNc, 'Créditos')}${tag(vEx, 'Execução')}
    <button type="button" class="ig-chip pan-tag" onclick="switchPage('peca')" title="Abrir a Peça Orçamentária">${vigPeca ? `Peça: ${escapeHtml(vigPeca.nome)}` : 'Peça: sem versão publicada'}</button>`;
}

/* ---------------- seletor da origem do crédito ----------------
 * O mesmo seletor na tela principal e nas telas de detalhe: a escolha acompanha o usuário. */
const PAN_AJUDA_ORIGEM = { todos: 'Orçamento próprio do IFPB e créditos de outros órgãos (TED e destaques), juntos.', proprio: 'Só o orçamento do IFPB (UO 26417).',
  descentralizado: 'Só os créditos de outros órgãos (TED e destaques): mesma obrigação de executar, acompanhados à parte pela fonte.' };
function htmlSeletorOrigem(ch){
  return `<div class="pan-origem-linha">
      <div class="filter-field pan-origem"><label for="panOrigem">Origem do crédito</label>
        <select id="panOrigem" onchange="panOrigem(this.value)">${Object.entries(ORIGENS).map(([k, r]) => `<option value="${k}"${k === ch ? ' selected' : ''}>${r}</option>`).join('')}</select></div>
      <p class="pan-origem-ajuda">${PAN_AJUDA_ORIGEM[ch] || ''}</p>
    </div>`;
}

/* ---------------- tela principal ---------------- */
// vm = montarPanorama(...); o exercício é escolhido na faixa do topo e a origem do crédito no seletor da tela
function htmlPanorama(vm, chaveOrigem){
  const { ano, escopo, sistemico, P, vigPeca, faltam, descasadas, demandas, priorPorAcao, priorTotal, empDemandas, previstoUni, confPeca, outros } = vm;
  const { dot: vDot, nc: vNc, ex: vEx } = vm.v;
  const origem = vm.origens[chaveOrigem] || vm.origens.todos;
  const O = vm.origens, ch = origem.chave;
  const pct = igPct, cel = igCel, dias = igDias;
  const ambas = (k, f) => `próprio ${(f || fmtBRL)(O.proprio[k])} · outros órgãos ${(f || fmtBRL)(O.descentralizado[k])}`;
  const nOrgaos = outros.porUO.filter(x => x.recebido >= 0.005).length;
  const barra = `<div class="pan-comp" role="img" aria-label="Composição do crédito">${origem.segs.map(s => s.valor > 0 ? `<i class="pan-c-${s.chave}" style="width:${(s.valor / origem.totSegs * 100).toFixed(2)}%" title="${s.rotulo}: ${fmtBRL(s.valor)}"></i>` : '').join('')}</div>
    <div class="pan-leg">${origem.segs.map(s => `<span><i class="pan-c-${s.chave}"></i>${s.rotulo} <b>${fmtBRL(s.valor)}</b> <span class="muted">${pct(Math.max(0, s.valor), origem.totSegs)}</span></span>`).join('')}</div>`;

  const subCredito = ch === 'todos' ? ambas('credito')
    : ch === 'descentralizado' ? `recebido por TED e destaques${sistemico && nOrgaos ? ` de ${nOrgaos} órgão(s)` : ''} · executado como o crédito do IFPB`
    : sistemico ? 'dotação atualizada · ações acompanhadas (sem pessoal e benefícios)' : 'provisões recebidas da Reitoria, líquidas de devoluções';
  const subIndisp = ch === 'descentralizado' ? 'os créditos de outros órgãos chegam disponíveis para empenho'
    : !sistemico ? 'a restrição fica na dotação, na Reitoria'
    : `contingenciado ${fmtBRL(origem.indisp.contingenciado)} · bloqueado ${fmtBRL(origem.indisp.bloqueado)}${Math.abs(origem.indisp.outro) >= 0.005 ? ` · outros ${fmtBRL(origem.indisp.outro)}` : ''}${ch === 'todos' ? ' · só no orçamento próprio' : ' · restrições externas ao IFPB'}`;
  const subSemDir = `${pct(Math.max(0, origem.semDir), origem.disponivel)} do disponível · direcionado ${fmtBRL(origem.direcionado)}`
    + (ch === 'todos' ? ` · ${ambas('semDir')}` : ch === 'proprio' ? ` · parado há ${dias(P.idade.idadeMedia)} em média${sistemico && P.setorial ? ` · na Reitoria ${fmtBRL(P.semDirSetorial)}, nos campi ${fmtBRL(origem.semDir - P.semDirSetorial)}` : ''}` : '');
  const rpNaoPago = origem.rpAPagar + origem.rpALiquidar;

  return `
    <h2 class="titulo-n2 pan-n2">Integrações</h2>
    <div class="pan-fontes pan-fontes-secao" role="group" aria-label="Relatórios importados">${htmlFontesPanorama(vm)}</div>

    <h2 class="titulo-n2 pan-n2">Composição e Execução Orçamentária</h2>
    ${htmlSeletorOrigem(ch)}
    <div class="kpi-row pan-kpis pan-kpis-4">
      ${panCardFixo('Crédito previsto', fmtBRL(origem.credito), subCredito)}
      ${panCardFixo('Indisponível', fmtBRL(origem.indisponivel), subIndisp, origem.indisponivel >= 0.005 ? 'pan-alerta' : '')}
      ${panCardFixo('Disponível', fmtBRL(origem.disponivel), `${pct(origem.disponivel, origem.credito)} do crédito previsto · liberado para empenho`)}
      ${panCard('semdir', 'Sem direcionamento', fmtBRL(origem.semDir), subSemDir, 'Onde está e há quanto tempo', origem.semDir >= 0.005 ? 'pan-semdir' : '')}
      ${panCard('execucao', 'Apropriado (liquidado)', fmtBRL(origem.liquidado), `empenhado ${fmtBRL(origem.empenhado)} · a apropriar ${fmtBRL(origem.aApropriar)} (${pct(origem.aApropriar, origem.empenhado)})`, 'Por unidade')}
      ${panCard('execucao', 'Pago', fmtBRL(origem.pago), `${pct(origem.pago, origem.empenhado)} do empenhado · apropriado a pagar ${fmtBRL(origem.aPagar)}`, 'Por unidade')}
      ${panCard('execucao', 'Restos a pagar pagos', fmtBRL(origem.rpPago), `de empenhos de anos anteriores · não pagos ${fmtBRL(rpNaoPago)} (a pagar ${fmtBRL(origem.rpAPagar)} · a liquidar ${fmtBRL(origem.rpALiquidar)})`, 'Por unidade')}
    </div>
    ${ch !== 'descentralizado' && demandas.length ? `<p class="form-nota ig-nota">Demandas priorizadas ${fmtBRL(priorTotal)} (${demandas.length}) · empenhado nelas ${fmtBRL(empDemandas)}.</p>` : ''}

    <div class="panel pan-comp-box"><div class="pan-graf-rot">Para onde foi o crédito · ${fmtBRL(origem.credito)}</div>${barra}</div>

    <div class="panel pan-graf"><div class="pan-graf-rot">Ao longo do ano</div><canvas id="panGrafico" height="110" aria-label="Crédito disponível e direcionado acumulados, por mês"></canvas></div>
    <p class="form-nota ig-nota">${ch === 'descentralizado' ? 'Crédito = recebido dos outros órgãos, acumulado até o fim de cada mês.' : sistemico ? `Crédito disponível = dotação atualizada menos o indisponível${ch === 'todos' ? ', mais o recebido dos outros órgãos' : ''}, acumulado até o fim de cada mês.` : 'Crédito = provisões recebidas, acumuladas até o fim de cada mês.'} A distância entre as duas linhas é o disponível sem direcionamento naquele momento.</p>

    ${sistemico || ch === 'descentralizado' ? `
    <h3 class="ig-h3 pan-sec">Por Ação do Orçamento <span class="pan-sec-sub">clique no código para ver a descrição</span></h3>
    <div class="panel"><table class="pan-acoes">
      <thead><tr><th>Ação</th><th class="num th-center">Crédito previsto</th><th class="num th-center">Disponível</th><th class="th-center">Direcionamento</th><th class="num th-center">A apropriar</th>${ch !== 'descentralizado' ? '<th class="num th-center">Priorizado</th>' : ''}<th class="num th-center">Indisponível</th></tr></thead>
      <tbody>${origem.porAcao.map(g => {
        const p = g.disponivel > 0 ? g.direcionado / g.disponivel : 0;
        return `<tr>
          <td><button type="button" class="link-tabela" onclick="panAbrirAcao('${escapeAttr(g.acao)}')" aria-label="Ver a descrição da ação ${escapeAttr(g.acao)}">${escapeHtml(g.acao)}</button></td>
          <td class="num">${cel(g.credito)}</td><td class="num">${cel(g.disponivel)}</td>
          <td><div class="pan-barra" title="direcionado ${fmtBRL(g.direcionado)} · sem direcionamento ${fmtBRL(g.semDirecionamento)}"><i style="width:${Math.min(100, Math.max(0, p * 100)).toFixed(1)}%"></i></div><div class="fase-pct" style="text-align:center;">${pct(g.direcionado, g.disponivel)}</div></td>
          <td class="num">${cel(g.empenhado - g.liquidado)}</td>
          ${ch !== 'descentralizado' ? `<td class="num">${cel(priorPorAcao.get(g.acao) || 0)}</td>` : ''}
          <td class="num">${cel(g.indisponivel)}</td></tr>`;
      }).join('') || `<tr><td colspan="7" class="muted" style="padding:24px 26px;">Sem crédito desta origem em ${ano}.</td></tr>`}</tbody>
      ${origem.porAcao.length ? (() => { const t = k => origem.porAcao.reduce((s, g) => s + (g[k] || 0), 0); return `<tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(t('credito'))}</td><td class="num">${fmtBRLCell(t('disponivel'))}</td><td><div class="fase-pct" style="text-align:center;">${pct(t('direcionado'), t('disponivel'))}</div></td><td class="num">${fmtBRLCell(origem.porAcao.reduce((s, g) => s + g.empenhado - g.liquidado, 0))}</td>${ch !== 'descentralizado' ? `<td class="num">${fmtBRLCell(vm.priorNasAcoes)}</td>` : ''}<td class="num">${fmtBRLCell(t('indisponivel'))}</td></tr></tfoot>`; })() : ''}
    </table></div>
    <p class="form-nota ig-nota">Direcionamento = direcionado (pré-empenho e empenho) ÷ disponível, em cada ação; passe o mouse na barra para ver os valores. ${ch === 'descentralizado' ? 'Por ação, o recebido e o empenhado dos créditos de outros órgãos em todas as UGs do IFPB; os repasses entre a Reitoria e os campi se anulam.' : `Por ação, o IFPB inteiro (Reitoria e campi juntos)${ch === 'todos' ? ', nas duas origens' : ''}. Priorizado = demandas priorizadas na ação; as sem ação definida ficam fora desta tabela.`}</p>` : ''}

    ${vigPeca && origem.chave !== 'descentralizado' ? `
    <h3 class="ig-h3 pan-sec">Previsto na peça × recebido</h3>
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

    <div class="aviso-caixa ig-info pan-falta"><strong>O que ainda vai entrar no Panorama</strong>
      <ul class="ig-lista">
        ${vigPeca ? '' : '<li><b>Peça orçamentária</b>: publique a distribuição por unidade em Orçamento → Peça Orçamentária para ver o previsto, o recebido e o que falta a Reitoria repassar a cada unidade.</li>'}
        <li><b>PLOA pelo SIOP</b>: a exportação do SIOP vai servir de referência para conferir a proposta (PLOA) da peça.</li>
        <li><b>Vínculo das NEs com as demandas:</b> para que o empenho apareça na demanda certa, o ID do GEDI (ex.: #AR.0001.2.000) deve constar na descrição da NE. Sem ele, o GEDI liga pelo número do processo, quando o processo é de uma só demanda.</li>
      </ul></div>`;
}

/* ---------------- detalhe: disponível sem direcionamento ---------------- */
// acao = ação escolhida no filtro ('' = todas)
function htmlPanSemDir(vm, acao, ch){
  const { sistemico, P } = vm;
  ch = ch || 'proprio';
  const L = ugsDaOrigem(P, ch), somaL = k => L.reduce((s, x) => s + x[k], 0);
  const semDir = somaL('semDirecionamento'), disponivelBase = somaL('credito');
  const comIdade = ch !== 'descentralizado';
  const pct = igPct, cel = igCel, dias = igDias;
  const faixasHtml = u => {
    if(!u.idade) return '<span class="muted">—</span>';
    const f = u.idade.faixas, t = f.ate30 + f.ate90 + f.mais90;
    if(t < 0.005) return '<span class="muted">—</span>';
    return `<div class="pan-idade" title="até 30 dias ${fmtBRL(f.ate30)} · 31 a 90 dias ${fmtBRL(f.ate90)} · mais de 90 dias ${fmtBRL(f.mais90)}">
      <i class="i30" style="width:${(f.ate30 / t * 100).toFixed(1)}%"></i><i class="i90" style="width:${(f.ate90 / t * 100).toFixed(1)}%"></i><i class="imais" style="width:${(f.mais90 / t * 100).toFixed(1)}%"></i></div>
      <div class="fase-pct">média ${dias(u.idade.idadeMedia)} · desde ${igData(u.idade.maisAntigo)}</div>`;
  };
  const linhaUG = u => {
    const ehSet = u.u === P.setorial && ch !== 'descentralizado';
    return `<tr class="${u.idade && u.semDirecionamento >= 0.005 && u.idade.idadeMedia > 90 ? 'pan-parado' : ''}">
      <td><a href="#" class="link-tabela" onclick="panIr('semdirug', '${escapeAttr(u.u.ug)}'); return false;">${escapeHtml(panNomeUG(u.u))}</a><div class="fase-pct" style="font-family:inherit;">UG ${escapeHtml(u.u.ug)} · ver por ação${ehSet ? ' · dotação menos o repassado aos campi; inclui o que executa pelas unidades sem UG' : ''}</div></td>
      <td class="num">${cel(u.credito)}${ehSet ? `<div class="fase-pct">repassado ${fmtBRL(-u.repasses)}</div>` : ''}</td>
      <td class="num">${cel(u.direcionado)}${Math.abs(u.preEmpenhado) >= 0.005 ? `<div class="fase-pct">pré-empenho ${fmtBRL(u.preEmpenhado)}</div>` : ''}</td>
      <td class="num"><b>${cel(u.semDirecionamento)}</b><div class="fase-pct">${pct(Math.max(0, u.semDirecionamento), u.credito)} do crédito</div></td>
      ${comIdade ? `<td>${u.semDirecionamento >= 0.005 ? faixasHtml(u) : u.semDirecionamento <= -0.005 ? '<span class="fase-pct">empenhou mais do que o crédito registrado: confira as datas dos relatórios</span>' : '<span class="muted">—</span>'}</td>
      <td class="num">${u.idade ? dias(u.idade.tempoAteDestino) : '<span class="muted">—</span>'}</td>` : ''}
      <td class="num">${cel(u.empenhado - u.liquidado)}</td>
      <td class="num">${cel(u.pago)}</td></tr>`;
  };
  const f = P.idade.faixas;
  const set = L.find(x => x.u === P.setorial), semDirSet = set ? set.semDirecionamento : 0;
  return `<h2 class="titulo-n2 pan-n2">Integrações</h2>
    <div class="pan-fontes pan-fontes-secao" role="group" aria-label="Relatórios importados">${htmlFontesPanorama(vm)}</div>
    ${htmlCabDetalhePan(vm, 'Crédito sem direcionamento', `Crédito disponível na mão de cada UG que ainda não virou pré-empenho nem empenho${comIdade ? ', com a idade do saldo' : ''}.`)}
    ${htmlSeletorOrigem(ch)}
    <div class="kpi-row pan-kpis">
      ${panCardFixo('Sem direcionamento', fmtBRL(semDir), `${pct(Math.max(0, semDir), disponivelBase)} do disponível`, semDir >= 0.005 ? 'pan-semdir' : '')}
      ${sistemico && set ? `${panCardFixo('Na Reitoria', fmtBRL(semDirSet), ch === 'descentralizado' ? 'recebido de outros órgãos menos o repassado aos campi e os empenhos' : 'dotação disponível menos o repassado aos campi e os empenhos')}
      ${panCardFixo('Nos campi', fmtBRL(semDir - semDirSet), 'recebido menos os empenhos')}` : ''}
      ${comIdade ? panCardFixo('Parado há mais de 90 dias', fmtBRL(f.mais90), `idade média do saldo: ${dias(P.idade.idadeMedia)}${ch === 'todos' ? ' · do orçamento próprio' : ''}`, f.mais90 >= 0.005 ? 'pan-alerta' : '')
        : panCard('outros', 'De onde veio', `${vm.outros.porUO.filter(x => x.recebido >= 0.005).length} órgão(s)`, 'recebido por UG e por órgão de origem, com o caminho do crédito', 'Por órgão de origem')}
    </div>
    <h3 class="ig-h3 pan-sec">Por UG <span class="pan-sec-sub">clique numa UG para ver o sem direcionamento de cada ação</span></h3>
    <div class="pan-origem-linha">
      <div class="filter-field pan-origem"><label for="panSemDirAcao">Ação do Orçamento</label>
        <select id="panSemDirAcao" onchange="panSemDirAcao(this.value)"><option value="">Todas as ações</option>${opcoesAcoes(acoesComSaldoPorUG(P, ch), acao)}</select></div>
    </div>
    ${acao ? htmlSemDirDaAcao(vm, acao, ch) : `<div class="panel"><table class="pan-ugs">
      <thead><tr><th>UG</th><th class="num th-center">Crédito disponível</th><th class="num th-center">Direcionado</th><th class="num th-center">Sem direcionamento</th>${comIdade ? '<th class="th-center">Há quanto tempo está parado</th><th class="num th-center">Tempo médio até o destino</th>' : ''}<th class="num th-center">A apropriar</th><th class="num th-center">Pago</th></tr></thead>
      <tbody>${L.map(linhaUG).join('') || `<tr><td colspan="8" class="muted" style="padding:24px 26px;">${sistemico ? 'Sem crédito desta origem.' : 'As suas unidades não têm UG própria: o crédito delas fica na Reitoria.'}</td></tr>`}</tbody>
      ${L.length > 1 ? `<tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(disponivelBase)}</td><td class="num">${fmtBRLCell(somaL('direcionado'))}</td><td class="num">${fmtBRLCell(semDir)}</td>${comIdade ? '<td></td><td></td>' : ''}<td class="num">${fmtBRLCell(somaL('empenhado') - somaL('liquidado'))}</td><td class="num">${fmtBRLCell(somaL('pago'))}</td></tr></tfoot>` : ''}
    </table></div>
    ${comIdade ? `<div class="pan-leg pan-leg-idade"><span><i class="i30"></i>até 30 dias</span><span><i class="i90"></i>31 a 90 dias</span><span><i class="imais"></i>mais de 90 dias</span>${ch === 'todos' ? '<span class="muted">idade do saldo do orçamento próprio</span>' : ''}</div>` : ''}`}
    <p class="form-nota ig-nota">Crédito disponível na mão de cada UG: na Reitoria, a dotação disponível menos as provisões líquidas repassadas aos campi; nos campi, as provisões recebidas menos as devoluções. Direcionado = empenhado + pré-empenhado (crédito reservado pelo IFPB para uma licitação ou contratação). Sem direcionamento = crédito disponível − direcionado. O tempo conta por ordem de chegada (o crédito mais antigo é o primeiro a ser usado): “há quanto tempo está parado” mostra a idade do que sobrou; “tempo médio até o destino” mostra quantos dias, em média, o crédito levou para virar pré-empenho, empenho (ou repasse, na Reitoria) neste ano.</p>`;
}

// uma ação em todas as UGs
function htmlSemDirDaAcao(vm, acao, ch){
  const cel = igCel, linhas = semDirecionamentoDaAcao(vm.P, acao, ch);
  const soma = k => linhas.reduce((s, x) => s + (typeof k === 'function' ? k(x) : x[k]), 0);
  return `<div class="panel"><table class="pan-ugs pan-ua">
      <thead><tr><th>UG</th><th class="num th-center">Crédito disponível</th><th class="num th-center">Pré-empenhado</th><th class="num th-center">Empenhado</th><th class="num th-center">Sem direcionamento</th><th class="num th-center">A apropriar</th><th class="num th-center">A pagar</th><th class="num th-center">Pago</th></tr></thead>
      <tbody>${linhas.map(x => `<tr><td><a href="#" class="link-tabela" onclick="panIr('semdirug', '${escapeAttr(x.u.ug)}'); return false;">${escapeHtml(panNomeUG(x.u))}</a><div class="fase-pct">UG ${escapeHtml(x.u.ug)}</div></td>
        <td class="num">${cel(x.credito)}</td><td class="num">${cel(x.preEmpenhado)}</td><td class="num">${cel(x.empenhado)}</td><td class="num"><b>${cel(x.semDirecionamento)}</b></td>
        <td class="num">${cel(x.empenhado - x.liquidado)}</td><td class="num">${cel(x.liquidado - x.pago)}</td><td class="num">${cel(x.pago)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted" style="padding:24px 26px;">Nenhuma UG com esta ação.</td></tr>'}</tbody>
      ${linhas.length > 1 ? `<tfoot><tr><td>Total · ${escapeHtml(acao)}</td><td class="num">${fmtBRLCell(soma('credito'))}</td><td class="num">${fmtBRLCell(soma('preEmpenhado'))}</td><td class="num">${fmtBRLCell(soma('empenhado'))}</td><td class="num">${fmtBRLCell(soma('semDirecionamento'))}</td><td class="num">${fmtBRLCell(soma(x => x.empenhado - x.liquidado))}</td><td class="num">${fmtBRLCell(soma(x => x.liquidado - x.pago))}</td><td class="num">${fmtBRLCell(soma('pago'))}</td></tr></tfoot>` : ''}
    </table></div>`;
}

/* ---------------- detalhe: sem direcionamento de uma UG, por ação ---------------- */
function htmlPanSemDirUG(vm, ug, ch){
  const cel = igCel, pct = igPct;
  ch = ch || 'proprio';
  const uu = vm.P.ugs.find(x => x.ug === ug);
  if(!uu) return htmlCabDetalhePan(vm, 'UG fora do seu escopo', 'Esta UG não está entre as unidades que você consulta.');
  const u = { ...numerosDaUG(uu, ch), ug: uu.ug, unidade: uu.unidade, nome: uu.nome };
  const L = u.porAcao, soma = f => L.reduce((s, x) => s + f(x), 0);
  const ehSet = uu === vm.P.setorial && ch !== 'descentralizado';
  return `${htmlCabDetalhePan(vm, `Sem direcionamento por ação · ${escapeHtml(panNomeUG(u))}`, `UG ${escapeHtml(u.ug)} · crédito disponível na mão da UG em cada ação, o que já tem destino (pré-empenho e empenho) e o que ainda não tem.${ehSet ? ' Na Reitoria, o crédito de cada ação é a dotação disponível menos o repassado aos campi nessa ação.' : ' No campus, o crédito de cada ação são as provisões recebidas nela.'}`)}
    ${htmlSeletorOrigem(ch)}
    <div class="kpi-row pan-kpis">
      ${panCardFixo('Crédito disponível', fmtBRL(u.credito), ehSet ? `repassado aos campi ${fmtBRL(-u.repasses)}` : ch === 'descentralizado' ? 'recebido de outros órgãos, líquido do que repassou' : 'provisões recebidas, líquidas de devoluções')}
      ${panCardFixo('Direcionado', fmtBRL(u.direcionado), `${pct(u.direcionado, u.credito)} do crédito · pré-empenhado ${fmtBRL(u.preEmpenhado)}`)}
      ${panCardFixo('Sem direcionamento', fmtBRL(u.semDirecionamento), `${pct(Math.max(0, u.semDirecionamento), u.credito)} do crédito${u.idade ? ` · parado há ${igDias(u.idade.idadeMedia)} em média${ch === 'todos' ? ' (orçamento próprio)' : ''}` : ''}`, u.semDirecionamento >= 0.005 ? 'pan-semdir' : '')}
      ${panCardFixo('A apropriar · a pagar', `${fmtBRL(u.empenhado - u.liquidado)}`, `apropriado a pagar ${fmtBRL(u.liquidado - u.pago)} · pago ${fmtBRL(u.pago)}`)}
    </div>
    <h3 class="ig-h3 pan-sec">Por ação</h3>
    <div class="panel"><table class="pan-ugs pan-ua">
      <thead><tr><th>Ação</th><th class="num th-center">Crédito disponível</th><th class="num th-center">Pré-empenhado</th><th class="num th-center">Empenhado</th><th class="num th-center">Sem direcionamento</th><th class="th-center">Direcionado / crédito</th><th class="num th-center">A apropriar</th><th class="num th-center">A pagar</th><th class="num th-center">Pago</th></tr></thead>
      <tbody>${L.map(a => {
        const p = a.credito > 0 ? a.direcionado / a.credito : 0;
        return `<tr class="${a.semDirecionamento >= 0.005 ? '' : 'pan-ok'}"><td><button type="button" class="link-tabela" onclick="panAbrirAcao('${escapeAttr(a.acao)}')" aria-label="Ver a descrição da ação ${escapeAttr(a.acao)}">${escapeHtml(a.acao)}</button></td>
        <td class="num">${cel(a.credito)}</td><td class="num">${cel(a.preEmpenhado)}</td><td class="num">${cel(a.empenhado)}</td><td class="num"><b>${cel(a.semDirecionamento)}</b></td>
        <td><div class="pan-barra" title="${pct(a.direcionado, a.credito)}"><i style="width:${Math.min(100, Math.max(0, p * 100)).toFixed(1)}%"></i></div><div class="fase-pct" style="text-align:center;">${pct(a.direcionado, a.credito)}</div></td>
        <td class="num">${cel(a.empenhado - a.liquidado)}</td><td class="num">${cel(a.liquidado - a.pago)}</td><td class="num">${cel(a.pago)}</td></tr>`;
      }).join('') || '<tr><td colspan="9" class="muted" style="padding:24px 26px;">Nenhuma ação com crédito nesta UG.</td></tr>'}</tbody>
      ${L.length > 1 ? `<tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(soma(a => a.credito))}</td><td class="num">${fmtBRLCell(soma(a => a.preEmpenhado))}</td><td class="num">${fmtBRLCell(soma(a => a.empenhado))}</td><td class="num">${fmtBRLCell(soma(a => a.semDirecionamento))}</td><td></td><td class="num">${fmtBRLCell(soma(a => a.empenhado - a.liquidado))}</td><td class="num">${fmtBRLCell(soma(a => a.liquidado - a.pago))}</td><td class="num">${fmtBRLCell(soma(a => a.pago))}</td></tr></tfoot>` : ''}
    </table></div>
    <p class="form-nota ig-nota">Sem direcionamento negativo numa ação: a UG empenhou nela mais do que recebeu, normalmente por remanejamento entre ações ainda não refletido nas notas de crédito ou por relatórios de datas diferentes. A apropriar = empenhado − liquidado; a pagar = liquidado − pago. Clique no código para ver a descrição da ação.</p>`;
}

/* ---------------- detalhe: execução por unidade ---------------- */
function htmlPanExecucao(vm, ch){
  const { sistemico, linhasUni, outrosEx, v } = vm;
  ch = ch || 'todos';
  const comP = ch !== 'descentralizado', comO = ch !== 'proprio';
  const cel = igCel;
  const soma = (lista, f) => lista.reduce((s, x) => s + f(x), 0);
  const todas = [...linhasUni, ...outrosEx.map(g => ({ ex: g, outros: g.outros }))];
  // empenhado · a apropriar (empenhado − liquidado) · a pagar (liquidado − pago) · pago
  const quatro = e => `<td class="num">${cel(e.empenhado)}</td><td class="num">${cel(e.empenhado - e.liquidado)}</td><td class="num">${cel(e.liquidado - e.pago)}</td><td class="num pan-col-fim">${cel(e.pago)}</td>`;
  const quatroTot = f => ['empenhado', 'aapropriar', 'apagar', 'pago'].map((k, i) => `<td class="num${i === 3 ? ' pan-col-fim' : ''}">${fmtBRLCell(soma(todas, x => { const e = f(x); return k === 'aapropriar' ? e.empenhado - e.liquidado : k === 'apagar' ? e.liquidado - e.pago : e[k]; }))}</td>`).join('');
  const cab4 = '<th class="num th-center">Empenhado</th><th class="num th-center">A apropriar</th><th class="num th-center">A pagar</th><th class="num th-center pan-col-fim">Pago</th>';
  const grupos = (x, o) => `${comP ? quatro(x) : ''}${comO ? quatro(o) : ''}`;
  return `${htmlCabDetalhePan(vm, 'Execução por unidade', `Para quem foi executado: pela UG executora e pela UGR de cada empenho (Pedras de Fogo, Areia e as demais unidades administradas pela Reitoria aparecem pela UGR).${ch === 'todos' ? ' Orçamento do IFPB e créditos de outros órgãos lado a lado.' : ''} A apropriar = empenhado − liquidado; a pagar = liquidado − pago.`)}
    ${htmlSeletorOrigem(ch)}
    <div class="panel"><table class="pan-unidades">
      <thead>
        <tr><th rowspan="2">Unidade</th>${comP ? '<th colspan="4" class="th-center pan-th-grupo">Orçamento do IFPB</th>' : ''}${comO ? '<th colspan="4" class="th-center pan-th-grupo">Outros órgãos (TED e destaques)</th>' : ''}${comP ? '<th colspan="2" class="th-center pan-th-grupo">Demandas do GEDI</th>' : ''}</tr>
        <tr>${comP ? cab4 : ''}${comO ? cab4 : ''}${comP ? '<th class="num th-center">Priorizado</th><th class="num th-center">Empenhado nelas</th>' : ''}</tr>
      </thead>
      <tbody>${linhasUni.map(x => `<tr>
        <td><b>${escapeHtml(x.u.nome)}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(x.u.codigo)}${x.u.ug ? ` · UG ${escapeHtml(x.u.ug)}` : x.u.administradaPor ? ` · executada pela ${escapeHtml(nomeUnidade(x.u.administradaPor))}, pela UGR` : ''}</div></td>
        ${grupos(x.ex, x.outros)}
        ${comP ? `<td class="num">${cel(x.priorizado)}${x.n ? `<div class="fase-pct">${x.n} demanda(s)</div>` : ''}</td>
        <td class="num">${cel(x.empenhadoDem)}</td>` : ''}</tr>`).join('')}
      ${outrosEx.map(g => `<tr class="pan-setor"><td>${escapeHtml(g.nome)}<div class="fase-pct" style="font-family:inherit;">${g.setor ? (sistemico ? 'UGR de setor, somada em todas as UGs' : `UGR de setor, na ${escapeHtml(nomeUnidade(g.unidade))}`) : 'UG sem unidade no exercício · ver Integrações'}</div></td>${grupos(g, g.outros)}${comP ? '<td></td><td></td>' : ''}</tr>`).join('')}
      </tbody>
      <tfoot><tr><td>Total</td>${comP ? quatroTot(x => x.ex) : ''}${comO ? quatroTot(x => x.outros) : ''}${comP ? `<td class="num">${fmtBRLCell(soma(linhasUni, x => x.priorizado))}</td><td class="num">${fmtBRLCell(soma(linhasUni, x => x.empenhadoDem))}</td>` : ''}</tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">${v.ex ? 'Empenhado nas demandas = NEs ligadas às demandas priorizadas pelo ID do GEDI na descrição da NE ou pelo mesmo processo.' : 'Empenhado nas demandas = o que foi registrado na tela Execução de cada demanda.'} Os empenhos de outros órgãos são os de unidade orçamentária diferente de 26417.</p>`;
}

/* ---------------- detalhe: créditos de outros órgãos ---------------- */
// ver = 'ug' | 'uo'; busca = termo já digitado (o controle filtra as linhas pela marca data-busca)
function htmlPanOutros(vm, ver, busca){
  const { outros, sistemico } = vm;
  const cel = igCel, pct = igPct;
  const porUO = sistemico && outros.porUO.length && ver === 'uo';
  const chave = t => escapeAttr(normalizarTexto(t));
  const tabelaUG = `<table class="pan-dest" id="panOutrosTabela">
      <thead><tr><th>UG</th><th class="num th-center">Recebido do órgão</th><th class="num th-center">Recebido de outra UG do IFPB</th><th class="num th-center">Repassado</th><th class="num th-center">Empenhado</th><th class="num th-center">Pago</th><th class="num th-center">Sem direcionamento</th></tr></thead>
      <tbody>${outros.ugs.map(u => `<tr data-busca="${chave(`${panNomeUG(u)} ${u.ug}`)}">
        <td><a href="#" class="link-tabela" onclick="panIr('caminho', '${escapeAttr(u.ug)}'); return false;">${escapeHtml(panNomeUG(u))}</a><div class="fase-pct">UG ${escapeHtml(u.ug)} · ver o caminho do crédito</div></td>
        <td class="num">${cel(u.outroDoOrgao)}</td><td class="num">${cel(u.outroInterno)}</td><td class="num">${cel(u.outroRepassado)}</td>
        <td class="num">${cel(u.destaqueEmpenhado)}</td><td class="num">${cel(u.destaquePago)}</td><td class="num"><b>${cel(u.destaqueSaldo)}</b></td></tr>`).join('') || '<tr><td colspan="7" class="muted" style="padding:24px 26px;">Nenhum crédito de outro órgão no exercício.</td></tr>'}</tbody>
      ${outros.ugs.length > 1 ? `<tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(outros.ugs.reduce((s, u) => s + u.outroDoOrgao, 0))}</td><td class="num">${fmtBRLCell(outros.ugs.reduce((s, u) => s + u.outroInterno, 0))}</td><td class="num">${fmtBRLCell(outros.ugs.reduce((s, u) => s + u.outroRepassado, 0))}</td><td class="num">${fmtBRLCell(outros.empenhado)}</td><td class="num">${fmtBRLCell(outros.pago)}</td><td class="num">${fmtBRLCell(outros.semDir)}</td></tr></tfoot>` : ''}
    </table>`;
  const tabelaUO = `<table class="pan-dest" id="panOutrosTabela">
      <thead><tr><th>Unidade orçamentária · quem concedeu</th><th class="num th-center">Recebido</th><th class="num th-center">Empenhado</th><th class="num th-center">Pago</th><th class="num th-center">Sem direcionamento</th></tr></thead>
      <tbody>${outros.porUO.map(x => `<tr data-busca="${chave(`uo ${x.uo} ${x.concedentes.join(' ')}`)}"><td><b>UO ${escapeHtml(x.uo)}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(x.concedentes.map(toTitleCasePt).slice(0, 2).join(' · ') || '—')}</div></td>
        <td class="num">${cel(x.recebido)}</td><td class="num">${cel(x.empenhado)}</td><td class="num">${cel(x.pago)}</td><td class="num"><b>${cel(x.saldo)}</b></td></tr>`).join('')}</tbody>
    </table>`;
  return `${htmlCabDetalhePan(vm, 'Créditos de outros órgãos', 'TED e destaques: crédito de outra unidade orçamentária (MEC, FNDE, Saúde…) que o IFPB recebe para executar. A obrigação de executar é a mesma do orçamento do IFPB; a separação mostra a fonte. Muitas vezes chega à Reitoria e é repassado aos campi como provisão.')}
    <div class="kpi-row pan-kpis">
      ${panCardFixo('Recebido', fmtBRL(outros.recebido), sistemico ? `do órgão de origem: ${fmtBRL(outros.doOrgao)}` : 'do órgão ou da Reitoria')}
      ${sistemico ? panCardFixo('Repassado pela Reitoria', fmtBRL(outros.repassado), 'aos campi, como provisão do mesmo crédito') : ''}
      ${panCardFixo('Empenhado', fmtBRL(outros.empenhado), `${pct(outros.empenhado, outros.recebido)} do recebido · pago ${fmtBRL(outros.pago)}`)}
      ${panCardFixo('Sem direcionamento', fmtBRL(outros.semDir), 'recebido e ainda não empenhado', outros.semDir >= 0.005 ? 'pan-semdir' : '')}
    </div>
    <h3 class="ig-h3 pan-sec">Detalhamento</h3>
    <div class="filter-bar pan-outros-filtro">
      ${sistemico && outros.porUO.length ? `<div class="filter-field"><label for="panOutrosVer">Detalhar por</label>
        <select id="panOutrosVer" onchange="panOutrosVer(this.value)"><option value="ug"${porUO ? '' : ' selected'}>UG (com o caminho do crédito)</option><option value="uo"${porUO ? ' selected' : ''}>Órgão de origem</option></select></div>` : ''}
      <div class="filter-field ig-busca"><label for="panOutrosBusca">Buscar na tabela</label>
        <input id="panOutrosBusca" type="search" value="${escapeAttr(busca || '')}" placeholder="${porUO ? 'UO ou nome de quem concedeu' : 'Nome ou código da UG'}" oninput="panOutrosBuscar(this.value)"></div>
      <span class="result-count" id="panOutrosConta" aria-live="polite">${(porUO ? outros.porUO : outros.ugs).length} linha(s)</span>
    </div>
    <div class="panel">${porUO ? tabelaUO : tabelaUG}</div>
    <p class="form-nota ig-nota">${porUO ? 'Por órgão, o sem direcionamento é recebido − empenhado no IFPB inteiro (os repasses entre UGs do IFPB se anulam).' : 'Sem direcionamento = recebido do órgão + recebido de outra UG do IFPB − repassado − empenhado. Uma UG sem nada “recebido do órgão” pode empenhar porque recebeu o crédito da Reitoria ou de outro campus: clique na UG para ver o caminho do crédito.'}</p>`;
}

/* ---------------- detalhe: caminho do crédito numa UG ---------------- */
const PAN_TIPOS_CAMINHO = {
  origem: ['Origem · destaque', 'pc-origem'], destaque_recebido: ['Destaque recebido', 'pc-entra'], provisao_recebida: ['Provisão recebida', 'pc-entra'],
  destaque_concedido: ['Destaque concedido', 'pc-sai'], provisao_concedida: ['Provisão repassada', 'pc-sai'], empenho: ['Empenho', 'pc-emp'], anulacao: ['Anulação de empenho', 'pc-sai'],
};
function htmlPanCaminho(vm, c){
  const u = vm.P.ugs.find(x => x.ug === c.ug);
  const nome = u ? panNomeUG(u) : `UG ${c.ug}`;
  const sinal = m => m.sinal === 0 ? '' : m.sinal > 0 ? '+ ' : '− ';
  const linha = m => {
    const [rot, cls] = PAN_TIPOS_CAMINHO[m.tipo];
    const ehEmp = m.tipo === 'empenho' || m.tipo === 'anulacao';
    const tit = ehEmp ? `${escapeHtml(TG.numeroCurtoNE(m.ne))} · ${escapeHtml(m.favorecidoNome || '—')}` : `${escapeHtml(toTitleCasePt(String(m.de || '')))} → ${escapeHtml(toTitleCasePt(String(m.para || '')))}`;
    const det = ehEmp ? `UO ${escapeHtml(m.uo || '')} · ação ${escapeHtml(m.acao)} · natureza ${escapeHtml(m.natureza || '')}${m.descricao ? ` · ${escapeHtml(m.descricao.slice(0, 90))}${m.descricao.length > 90 ? '…' : ''}` : ''}`
      : `NC ${escapeHtml(String(m.documento || '').slice(11))} · UO ${escapeHtml(m.uo || '')} · ação ${escapeHtml(m.acao)} · natureza ${escapeHtml(m.natureza || '')}`;
    return `<li class="pc-mov ${cls}">
      <span class="pc-dia">${igData(m.dia)}</span>
      <span class="pc-ponto" aria-hidden="true"></span>
      <span class="pc-corpo"><span class="pc-tipo">${rot}</span><span class="pc-tit">${tit}</span><span class="pc-det">${det}</span></span>
      <span class="pc-val">${sinal(m)}${fmtBRL(Math.abs(m.valor))}</span>
      <span class="pc-sal">${m.sinal === 0 ? '<span class="muted">—</span>' : fmtBRL(m.saldo)}</span></li>`;
  };
  return `${htmlCabDetalhePan(vm, `Caminho do crédito · ${escapeHtml(nome)}`, `UG ${escapeHtml(c.ug)} · créditos de outros órgãos, do órgão de origem até o empenho, em ordem de data. O saldo é o que a UG tem desse crédito ainda sem empenho.`)}
    <div class="kpi-row pan-kpis">
      ${panCardFixo('Recebido', fmtBRL(c.recebido), `${c.movs.filter(m => m.sinal === 1).length} nota(s) de crédito`)}
      ${Math.abs(c.repassado) >= 0.005 ? panCardFixo('Repassado', fmtBRL(c.repassado), 'a outras UGs') : ''}
      ${panCardFixo('Empenhado', fmtBRL(c.empenhado), `${c.movs.filter(m => m.tipo === 'empenho').length} empenho(s) · pago ${fmtBRL(c.pago)}`)}
      ${panCardFixo('Sem direcionamento', fmtBRL(c.saldo), 'recebido − repassado − empenhado', c.saldo >= 0.005 ? 'pan-semdir' : '')}
    </div>
    <h3 class="ig-h3 pan-sec">Linha do tempo</h3>
    <div class="panel pc-caminho">
      <div class="pc-cab" aria-hidden="true"><span>Dia</span><span></span><span>Movimento</span><span>Valor</span><span>Saldo na UG</span></div>
      <ol class="pc-lista">${c.movs.map(linha).join('') || '<li class="muted" style="padding:16px;">Nenhum movimento de crédito de outro órgão nesta UG.</li>'}</ol>
    </div>
    <p class="form-nota ig-nota">As linhas “Origem” mostram de onde veio o crédito (o destaque recebido pela UG que repassou, na mesma unidade orçamentária e ação); não entram no saldo desta UG. Pagamentos de restos a pagar ficam na aba Execuções de Integrações. Pessoas físicas aparecem sem nome.</p>`;
}

/* ---------------- popup: descrição da ação ---------------- */
function htmlPopupAcao(g, priorizado){
  const dd = (rot, v) => `<div><dt>${rot}</dt><dd>${fmtBRL(v)}</dd></div>`;
  return `<div class="pan-pop" role="presentation" onclick="if(event.target===this) panFecharAcao()">
    <div class="pan-pop-card" role="dialog" aria-modal="true" aria-labelledby="panPopTit">
      <div class="pan-pop-cab">
        <span class="pan-pop-eyebrow">Ação do orçamento · ${escapeHtml(g.acao)}</span>
        <h3 id="panPopTit">${escapeHtml(nomeAcao(g.acao) || 'Sem descrição no cadastro de ações')}</h3>
      </div>
      <div class="pan-pop-corpo">
        <dl>${dd('Crédito', g.credito)}${dd('Disponível', g.disponivel)}${dd('Direcionado', g.direcionado)}${dd('Sem direcionamento', g.semDirecionamento)}${dd('A apropriar', g.empenhado - g.liquidado)}${dd('Priorizado nas demandas', priorizado || 0)}</dl>
        <p>Descrição do cadastro de ações (Administração → Cadastros). Valores do exercício, nas ações acompanhadas.</p>
        <button type="button" class="pan-pop-fechar" onclick="panFecharAcao()">Fechar</button>
      </div>
    </div></div>`;
}

function desenharGraficoPanorama(P, sistemico, rotuloCredito){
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
        { label: rotuloCredito || (sistemico ? 'Crédito disponível (acumulado)' : 'Crédito recebido (acumulado)'), data: P.meses.map(m => Math.round(m.credito)), borderColor: c1, backgroundColor: c1, tension: 0.2, pointRadius: 3 },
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
