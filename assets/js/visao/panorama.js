/* ================= Visão · Panorama Orçamentário e Financeiro =================
 * Tela principal (resumo em cards, composição, gráfico, por ação, peça) e telas de detalhe:
 * sem direcionamento, execução por unidade, créditos de outros órgãos e o caminho do crédito numa UG.
 * Os cliques chamam o controle (panIr, panAbrirAcao, panOutrosVer, panOutrosBuscar).
 */
let panGraficoInstancia = null;

const panNomeUG = u => u.unidade ? u.unidade.nome : (u.nome || `UG ${u.ug}`);
// card que leva a uma tela de detalhe
/* Cartões dos panoramas (v6.39): o padrão do PNP e da Assistência (.bento .bt). Valor em reais grande vira "R$ 954,7 mi"
 * (o valor completo na dica). cls: cor do cartão (bt-cor, bt-cor-azul, pnp-cor-verde, bt-escuro, bt-suave…); 'pan-alerta'
 * e 'pan-semdir' (alertas) viram bt-suave. Clicável: leva à tela de detalhe (panIr) e mostra o "ver" no rodapé. */
const PAN_COR_ALERTA = { 'pan-alerta': 'bt-suave pan-bt-alerta', 'pan-semdir': 'bt-suave pan-bt-alerta' };
const panNum = valor => { const m = /^R\$\s?(-?[\d.]+,\d{2})$/.exec(String(valor).trim());
  if(!m) return valor; const n = Number(m[1].replace(/\./g, '').replace(',', '.'));
  return Math.abs(n) >= 1e6 ? `<span title="${escapeAttr(valor)}">R$ ${eixoMilhoes(n)}</span>` : valor; };
// fn (v6.47): a função que abre o detalhe (panIr no Orçamentário, pfIr no Financeiro)
const panBt = ({ tela, rotulo, valor, sub, ir, cls, col, extra, fn = 'panIr' }) => {
  const cor = PAN_COR_ALERTA[cls] || cls || '';
  const clica = tela ? ` role="button" tabindex="0" onclick="${fn}('${tela}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();${fn}('${tela}')}"` : '';
  return `<section class="bt ${col || ''} ${cor}${tela ? ' pnp-clica pan-bt-ir' : ''}"${clica}><div class="bt-cab"><h3>${rotulo}</h3></div>
    <div class="bt-num">${panNum(valor)}</div>${extra || ''}<div class="bt-sub">${sub}</div>${tela && ir ? `<div class="pnp-ver">${ir} ›</div>` : ''}</section>`;
};
const panCard = (tela, rotulo, valor, sub, ir, cls, col) => panBt({ tela, rotulo, valor, sub, ir, cls, col });
const panCardFixo = (rotulo, valor, sub, cls, col) => panBt({ rotulo, valor, sub, cls, col });
// cartão "Empenhos do exercício": empenhado e, numa barra aninhada, o liquidado e o pago
function panCardEmpenhos(e, ano, col){
  const p = (x, y) => y > 0 ? Math.min(100, Math.max(0, x / y * 100)) : 0;
  // mesma barra da tela de detalhe: trilho = empenhado; dentro, liquidado; dentro deste, pago (sem bordas internas)
  const barra = `<div class="pan-aninhada" role="img" aria-label="liquidado ${igPct(e.liquidado, e.empenhado)} e pago ${igPct(e.pago, e.empenhado)} do empenhado">
      <i class="liq" style="width:${p(e.liquidado, e.empenhado).toFixed(1)}%"><i class="pag" style="width:${p(e.pago, e.liquidado).toFixed(1)}%"></i></i></div>
    <div class="pan-aninhada-leg"><span><i class="emp"></i>Empenhado</span><span><i class="liq"></i>Liquidado <b>${panNum(fmtBRL(e.liquidado))}</b> · ${igPct(e.liquidado, e.empenhado)}</span><span><i class="pag"></i>Pago <b>${panNum(fmtBRL(e.pago))}</b> · ${igPct(e.pago, e.empenhado)}</span></div>`;
  return panBt({ tela: 'empenhos', rotulo: 'Empenhos do exercício', valor: fmtBRL(e.empenhado), extra: barra,
    sub: `empenhos emitidos em ${ano} · restos a pagar de anos anteriores não entram`, ir: 'Por unidade', cls: 'bt-cor-azul pan-bt-emp', col: col || 'bt-c6' });
}
// cabeçalho das telas de detalhe: título de nível 2 (a trilha acima do título da tela leva de volta)
function htmlCabDetalhePan(vm, titulo, texto, semData){
  return `<h2 class="titulo-n2">${titulo}</h2>
    <p class="texto-n2">${texto}${semData ? '' : ` Exercício ${vm.ano}, dados até ${igData(vm.dataRef)}.`}</p>`;
}

/* ---------------- seção Integrações: tags dos relatórios ----------------
 * A mesma regra de cor de todas as telas (tagFonte): verde quando conferido hoje; a peça em lilás. Fica por último. */
function htmlFontesPanorama(vm){
  const { sistemico, vigPeca } = vm;
  const { dot: vDot, nc: vNc, ex: vEx } = vm.v;
  const tag = (x, nome) => htmlTagFonte(tagFonte(situacaoDaFonte(x, x && x.resumo.cobreAte), nome), 'panVerImportacoes()');
  return `${sistemico ? tag(vDot, 'Dotações') : ''}${tag(vNc, 'Créditos')}${tag(vEx, 'Execução')}
    ${htmlTagFonte({ rot: vigPeca ? `Peça: ${vigPeca.nome}` : 'Peça: sem versão publicada', title: 'Abrir a Peça Orçamentária' }, "switchPage('peca')")}`;
}
const htmlIntegracoesPanorama = vm => `<h2 class="titulo-n2 pan-n2">Integrações</h2>
    <div class="pan-fontes pan-fontes-secao" role="group" aria-label="Relatórios importados">${htmlFontesPanorama(vm)}</div>`;

/* ---------------- seletor da origem do crédito ----------------
 * O mesmo seletor na tela principal e nas telas de detalhe: a escolha acompanha o usuário. */
// com o filtro de emendas ao lado (desabilitado quando o IFPB não teve emendas no exercício)
// caixa de filtros no padrão das demais telas (.filter-bar, com Limpar filtros); extra: campos da tela de detalhe
function htmlSeletorOrigem(ch, vm, extra){
  const em = (vm && vm.emendas) || [], sel = (vm && vm.emenda) || '';
  return `<div class="filter-bar pan-filtros">
      <div class="filter-field pan-origem"><label for="panOrigem">Origem do crédito</label>
        <select id="panOrigem" onchange="panOrigem(this.value)">${Object.entries(ORIGENS).map(([k, r]) => `<option value="${k}"${k === ch ? ' selected' : ''}>${r}</option>`).join('')}</select></div>
      <div class="filter-field pan-origem"><label for="panEmenda">Emendas parlamentares</label>
        <select id="panEmenda" onchange="panEmenda(this.value)"${em.length ? '' : ' disabled title="Sem emendas parlamentares neste exercício"'}>
          <option value="">Todos os créditos</option>${em.length ? `<option value="emendas"${sel === 'emendas' ? ' selected' : ''}>Só emendas (todas)</option>${em.map(r => `<option value="${r}"${sel === r ? ' selected' : ''}>${EMENDAS[r]}</option>`).join('')}` : ''}
        </select></div>
      ${extra || ''}
      <button type="button" class="filter-clear" onclick="panLimparFiltros()">Limpar filtros</button>
    </div>`;
}

/* ---------------- tela principal ---------------- */
// vm = montarPanorama(...); o exercício é escolhido na faixa do topo e a origem do crédito no seletor da tela
// extra: os cartões de contratos (v6.37), entre o gráfico do ano e a tabela por ação
// emp: empenhado, liquidado e pago dos empenhos do exercício na origem escolhida (cartão que leva à tela Empenhos)
function htmlPanorama(vm, chaveOrigem, extra, emp){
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
    <h2 class="titulo-n2 pan-n2">Composição e Execução</h2>
    ${htmlSeletorOrigem(ch, vm)}
    <div class="bento pan-bento">
      ${panCardFixo('Crédito previsto', fmtBRL(origem.credito), subCredito, 'bt-cor', 'bt-c3')}
      ${panCardFixo('Indisponível', fmtBRL(origem.indisponivel), subIndisp, origem.indisponivel >= 0.005 ? 'pan-alerta' : '', 'bt-c3')}
      ${panCardFixo('Disponível', fmtBRL(origem.disponivel), `${pct(origem.disponivel, origem.credito)} do crédito previsto · liberado para empenho`, 'pnp-cor-verde', 'bt-c3')}
      ${panCard('semdir', 'Sem direcionamento', fmtBRL(origem.semDir), subSemDir, 'Onde está e há quanto tempo', origem.semDir >= 0.005 ? 'bt-escuro' : '', 'bt-c3')}
      ${panCardEmpenhos(emp || { empenhado: origem.empenhado, liquidado: origem.liquidado, pago: origem.pago }, ano, 'bt-c6')}
      ${panCard('execucao', 'Restos a pagar pagos', fmtBRL(origem.rpPago), `de empenhos de anos anteriores · não pagos ${fmtBRL(rpNaoPago)} (a pagar ${fmtBRL(origem.rpAPagar)} · a liquidar ${fmtBRL(origem.rpALiquidar)})`, 'Por unidade', '', 'bt-c6')}
    </div>
    ${ch !== 'descentralizado' && !vm.emenda && demandas.length ? `<p class="form-nota ig-nota">Demandas priorizadas ${fmtBRL(priorTotal)} (${demandas.length}) · empenhado nelas ${fmtBRL(empDemandas)}.</p>` : ''}

    <div class="panel pan-comp-box"><div class="pan-graf-rot">Para onde foi o crédito · ${fmtBRL(origem.credito)}</div>${barra}</div>

    <div class="panel pan-graf"><div class="pan-graf-rot">Ao longo do ano</div><canvas id="panGrafico" height="110" aria-label="Crédito disponível e direcionado acumulados, por mês"></canvas></div>
    <p class="form-nota ig-nota">${ch === 'descentralizado' ? 'Crédito = recebido dos outros órgãos, acumulado até o fim de cada mês.' : sistemico ? `Crédito disponível = dotação atualizada menos o indisponível${ch === 'todos' ? ', mais o recebido dos outros órgãos' : ''}, acumulado até o fim de cada mês.` : 'Crédito = provisões recebidas, acumuladas até o fim de cada mês.'} A distância entre as duas linhas é o disponível sem direcionamento naquele momento.</p>

    ${extra || ''}

    ${sistemico || ch === 'descentralizado' ? `
    <h3 class="ig-h3 pan-sec">Por Ação do Orçamento <span class="pan-sec-sub">clique no código para abrir a ação</span></h3>
    <div class="panel"><table class="pan-acoes">
      <thead><tr><th>Ação</th><th class="num th-center">Crédito previsto</th><th class="num th-center">Disponível</th><th class="th-center">Direcionamento</th><th class="num th-center">A apropriar</th>${ch !== 'descentralizado' ? '<th class="num th-center">Priorizado</th>' : ''}<th class="num th-center">Indisponível</th></tr></thead>
      <tbody>${origem.porAcao.map(g => {
        const p = g.disponivel > 0 ? g.direcionado / g.disponivel : 0;
        return `<tr>
          <td><button type="button" class="link-tabela" onclick="panAbrirAcao('${escapeAttr(g.acao)}')" aria-label="Abrir a ação ${escapeAttr(g.acao)}">${escapeHtml(g.acao)}</button></td>
          <td class="num">${cel(g.credito)}</td><td class="num">${cel(g.disponivel)}</td>
          <td><div class="pan-barra pan-barra-dir" title="direcionado ${fmtBRL(g.direcionado)} · sem direcionamento ${fmtBRL(g.semDirecionamento)}"><i style="width:${Math.min(100, Math.max(0, p * 100)).toFixed(1)}%"></i></div><div class="fase-pct" style="text-align:center;">${pct(g.direcionado, g.disponivel)}</div></td>
          <td class="num">${cel(g.empenhado - g.liquidado)}</td>
          ${ch !== 'descentralizado' ? `<td class="num">${cel(priorPorAcao.get(g.acao) || 0)}</td>` : ''}
          <td class="num">${cel(g.indisponivel)}</td></tr>`;
      }).join('') || `<tr><td colspan="7" class="muted" style="padding:24px 26px;">Sem crédito desta origem em ${ano}.</td></tr>`}</tbody>
      ${origem.porAcao.length ? (() => { const t = k => origem.porAcao.reduce((s, g) => s + (g[k] || 0), 0); return `<tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(t('credito'))}</td><td class="num">${fmtBRLCell(t('disponivel'))}</td><td><div class="fase-pct" style="text-align:center;">${pct(t('direcionado'), t('disponivel'))}</div></td><td class="num">${fmtBRLCell(origem.porAcao.reduce((s, g) => s + g.empenhado - g.liquidado, 0))}</td>${ch !== 'descentralizado' ? `<td class="num">${fmtBRLCell(vm.priorNasAcoes)}</td>` : ''}<td class="num">${fmtBRLCell(t('indisponivel'))}</td></tr></tfoot>`; })() : ''}
    </table></div>
    <p class="form-nota ig-nota">Direcionamento = direcionado (pré-empenho e empenho) ÷ disponível, em cada ação; passe o mouse na barra para ver os valores. ${ch === 'descentralizado' ? 'Por ação, o recebido e o empenhado dos créditos de outros órgãos em todas as UGs do IFPB; os repasses entre a Reitoria e os campi se anulam.' : `Por ação, o IFPB inteiro (Reitoria e campi juntos)${ch === 'todos' ? ', nas duas origens' : ''}. Priorizado = demandas priorizadas na ação; as sem ação definida ficam fora desta tabela.`}</p>` : ''}

    ${vigPeca && !vm.emenda && origem.chave !== 'descentralizado' ? `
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
      </ul></div>

    ${htmlIntegracoesPanorama(vm)}`;
}

/* ---------------- detalhe: crédito sem direcionamento ----------------
 * Só o que ainda não tem destino, num treemap. Filtros: origem do crédito, emendas, unidade e ação do orçamento
 * (as duas últimas por busca; dá para usar uma, a outra ou as duas). Sem unidade escolhida, o treemap mostra as
 * unidades; com unidade, as ações dela. O clique num bloco aplica o filtro correspondente. */
function htmlPanSemDir(vm, acao, ch, ugSel){
  const { sistemico, P } = vm;
  ch = ch || 'proprio';
  const pct = igPct, dias = igDias;
  const base = ugsDaOrigem(P, ch);
  const uSel = ugSel ? base.find(x => x.u.ug === ugSel) : null;
  // unidades (com ou sem ação) ou ações (de uma unidade)
  const porUnidade = (acao ? semDirecionamentoDaAcao(P, acao, ch).map(x => ({ u: x.u, valor: x.semDirecionamento, credito: x.credito }))
    : base.map(x => ({ u: x.u, valor: x.semDirecionamento, credito: x.credito })));
  const porAcaoDaUG = uSel ? uSel.porAcao.filter(a => !acao || a.acao === acao).map(a => ({ acao: a.acao, valor: a.semDirecionamento, credito: a.credito })) : [];
  const linhas = uSel ? porAcaoDaUG : porUnidade;
  const total = linhas.reduce((s, x) => s + x.valor, 0), disponivel = linhas.reduce((s, x) => s + x.credito, 0);
  const set = !uSel ? porUnidade.find(x => x.u === P.setorial) : null, naReitoria = set ? set.valor : 0;
  const idade = !acao ? (uSel ? uSel.idade : (ch !== 'descentralizado' ? P.idade : null)) : null;
  const acoes = acoesSemDirecionamento(P, ch, uSel ? uSel.u.ug : '');
  if(acao && !acoes.includes(acao)) acoes.unshift(acao);
  const unidades = (acao ? semDirecionamentoDaAcao(P, acao, ch).map(x => x.u) : base.map(x => x.u));
  const negativos = linhas.filter(x => x.valor <= -0.005).length;
  const itens = uSel
    ? porAcaoDaUG.map(x => ({ rotulo: x.acao, sub: fmtBRL(x.valor), valor: x.valor, titulo: descricaoAcao(x.acao), onclick: acao ? '' : `panSemDirAcao('${escapeAttr(x.acao)}')` }))
    : porUnidade.map(x => ({ rotulo: panNomeUG(x.u), sub: fmtBRL(x.valor), valor: x.valor, onclick: `panSemDirFiltroUG('${escapeAttr(x.u.ug)}')` }));
  const titulo = uSel ? `Por ação · ${escapeHtml(panNomeUG(uSel.u))}${acao ? ` · ${escapeHtml(acao)}` : ''} · clique numa ação para filtrar` : `Por unidade${acao ? ` · ${escapeHtml(acao)}` : ''} · clique numa unidade para ver as ações dela`;
  return `<h2 class="titulo-n2">Crédito sem direcionamento</h2>
    ${htmlSeletorOrigem(ch, vm, `
      <div class="filter-field pan-origem"><label for="panSemDirUG">Unidade</label>
        <select id="panSemDirUG" onchange="panSemDirFiltroUG(this.value)"><option value="">Todas as unidades</option>${[...unidades].sort((a, b) => panNomeUG(a).localeCompare(panNomeUG(b), 'pt-BR')).map(u => `<option value="${escapeAttr(u.ug)}"${uSel && uSel.u.ug === u.ug ? ' selected' : ''}>${escapeHtml(panNomeUG(u))}</option>`).join('')}</select></div>
      <div class="filter-field pan-origem pan-sel-acao"><label for="panSemDirAcao">Ação do Orçamento</label>
        <select id="panSemDirAcao" onchange="panSemDirAcao(this.value)"><option value="">Todas as ações</option>${acoes.map(a => { const d = descricaoAcao(a); return `<option value="${escapeAttr(a)}"${a === acao ? ' selected' : ''}>${escapeHtml(d ? `${a} · ${d}` : `${a} · sem descrição no cadastro de ações`)}</option>`; }).join('')}</select></div>
`)}
    <div class="bento pan-bento pan-bento-auto">
      ${panCardFixo('Sem direcionamento', fmtBRL(total), `${pct(Math.max(0, total), disponivel)} do disponível${sistemico && P.setorial && !uSel ? ` · na Reitoria ${fmtBRL(naReitoria)} · nos campi ${fmtBRL(total - naReitoria)}` : ''}`, total >= 0.005 ? 'pan-semdir' : '')}
      ${idade ? panCardFixo('Parado há mais de 90 dias', fmtBRL(idade.faixas.mais90), `idade média do saldo: ${dias(idade.idadeMedia)}${ch === 'todos' ? ' · do orçamento próprio' : ''}`, idade.faixas.mais90 >= 0.005 ? 'pan-alerta' : '') : ''}
    </div>
    <div class="pan-tm-cab"><span class="pan-graf-rot">${titulo}</span></div>
    ${htmlTreemap(itens, { rotulo: `Crédito sem direcionamento ${uSel ? 'por ação' : 'por unidade'}`, altura: uSel || acao ? 380 : 440,
      vazio: sistemico || uSel ? 'Nenhum crédito sem direcionamento nesses filtros.' : 'As suas unidades não têm UG própria: o crédito delas fica na Reitoria.' })}
    <p class="form-nota ig-nota">Área de cada bloco = valor sem direcionamento (crédito disponível − pré-empenho − empenho)${negativos ? `. ${negativos} ${uSel ? 'ação(ões)' : 'unidade(s)'} com valor negativo (empenhou mais do que o crédito registrado: relatórios de datas diferentes ou remanejamento ainda não refletido) ficam fora do gráfico` : ''}. Na Reitoria, o disponível é a dotação menos o repassado aos campi; nos campi, as provisões recebidas menos as devoluções.</p>
    ${htmlIntegracoesPanorama(vm)}`;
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
    ${htmlSeletorOrigem(ch, vm)}
    <div class="bento pan-bento pan-bento-auto">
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
        return `<tr class="${a.semDirecionamento >= 0.005 ? '' : 'pan-ok'}"><td><button type="button" class="link-tabela" onclick="panAbrirAcao('${escapeAttr(a.acao)}')" aria-label="Abrir a ação ${escapeAttr(a.acao)}">${escapeHtml(a.acao)}</button></td>
        <td class="num">${cel(a.credito)}</td><td class="num">${cel(a.preEmpenhado)}</td><td class="num">${cel(a.empenhado)}</td><td class="num"><b>${cel(a.semDirecionamento)}</b></td>
        <td><div class="pan-barra pan-barra-dir" title="direcionado ${fmtBRL(a.direcionado)} · sem direcionamento ${fmtBRL(a.semDirecionamento)}"><i style="width:${Math.min(100, Math.max(0, p * 100)).toFixed(1)}%"></i></div><div class="fase-pct" style="text-align:center;">${pct(a.direcionado, a.credito)}</div></td>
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
    ${htmlSeletorOrigem(ch, vm)}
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
    <div class="bento pan-bento pan-bento-auto">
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
    const det = ehEmp ? `UO ${escapeHtml(m.uo || '')} · ação ${escapeHtml(m.acao)} · natureza da despesa ${escapeHtml(formatarNatureza(m.natureza || ''))}${m.descricao ? ` · ${escapeHtml(m.descricao.slice(0, 90))}${m.descricao.length > 90 ? '…' : ''}` : ''}`
      : `NC ${escapeHtml(String(m.documento || '').slice(11))} · UO ${escapeHtml(m.uo || '')} · ação ${escapeHtml(m.acao)} · natureza da despesa ${escapeHtml(formatarNatureza(m.natureza || ''))}`;
    return `<li class="pc-mov ${cls}">
      <span class="pc-dia">${igData(m.dia)}</span>
      <span class="pc-ponto" aria-hidden="true"></span>
      <span class="pc-corpo"><span class="pc-tipo">${rot}</span><span class="pc-tit">${tit}</span><span class="pc-det">${det}</span></span>
      <span class="pc-val">${sinal(m)}${fmtBRL(Math.abs(m.valor))}</span>
      <span class="pc-sal">${m.sinal === 0 ? '<span class="muted">—</span>' : fmtBRL(m.saldo)}</span></li>`;
  };
  return `${htmlCabDetalhePan(vm, `Caminho do crédito · ${escapeHtml(nome)}`, `UG ${escapeHtml(c.ug)} · créditos de outros órgãos, do órgão de origem até o empenho, em ordem de data. O saldo é o que a UG tem desse crédito ainda sem empenho.`)}
    <div class="bento pan-bento pan-bento-auto">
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
    <p class="form-nota ig-nota">As linhas “Origem” mostram de onde veio o crédito (o destaque recebido pela UG que repassou, na mesma unidade orçamentária e ação); não entram no saldo desta UG. Pagamentos de restos a pagar ficam em Orçamento → Execuções e Empenhos. Pessoas físicas aparecem sem nome.</p>`;
}

/* ---------------- tela da ação do orçamento ---------------- */
function htmlPanAcao(vm, g, priorizado){
  const nome = descricaoAcao(g.acao);
  return `${htmlCabDetalhePan(vm, `Ação ${escapeHtml(g.acao)}`, escapeHtml(nome ? nome + '.' : 'Sem descrição no cadastro de ações.'))}
    <div class="bento pan-bento pan-bento-auto">
      ${panCardFixo('Crédito', fmtBRL(g.credito), 'dotação e créditos recebidos')}
      ${panCardFixo('Disponível', fmtBRL(g.disponivel), 'crédito disponível na ação')}
      ${panCardFixo('Direcionado', fmtBRL(g.direcionado), 'para as unidades')}
      ${panCardFixo('Sem direcionamento', fmtBRL(g.semDirecionamento), 'disponível sem destino', g.semDirecionamento >= 0.005 ? 'pan-semdir' : '')}
      ${panCardFixo('A apropriar', fmtBRL(g.empenhado - g.liquidado), 'empenhado ainda não liquidado')}
      ${panCardFixo('Priorizado', fmtBRL(priorizado || 0), 'nas priorizações do exercício')}
    </div>`;
}

function desenharGraficoPanorama(P, sistemico, rotuloCredito){
  const cv = document.getElementById('panGrafico');
  if(!cv || typeof Chart === 'undefined') return;
  if(panGraficoInstancia && panGraficoInstancia.destroy) panGraficoInstancia.destroy();
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const css = getComputedStyle(document.documentElement);
  // paleta dos gráficos (base.css): crédito em amarelo, direcionado no verde mais claro; a área entre as linhas é o sem direcionamento
  const c1 = (css.getPropertyValue('--gf6') || '#F2BB13').trim(), c2 = (css.getPropertyValue('--gf4') || '#526863').trim();
  panGraficoInstancia = new Chart(cv.getContext('2d'), {
    type: 'line',
    data: {
      labels: P.meses.map(m => meses[m.mes - 1]),
      datasets: [
        { label: rotuloCredito || (sistemico ? 'Crédito disponível (acumulado)' : 'Crédito recebido (acumulado)'), data: P.meses.map(m => Math.round(m.credito)), borderColor: c1, backgroundColor: c1, tension: 0.2, pointRadius: 3 },
        { label: 'Direcionado: pré-empenhado + empenhado (acumulado)', data: P.meses.map(m => Math.round(m.empenhado)), borderColor: c2, backgroundColor: 'rgba(242,209,109,.30)', fill: '-1', tension: 0.2, pointRadius: 3 },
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

/* ---------------- Empenhos do exercício (v6.39) ----------------
 * Tela: Panoramas › Orçamento e Finanças › Empenhos. Filtros (unidade, ação, origem do recurso, grupo de despesa) e a
 * tabela por unidade (formato principal), com gráfico de barras aninhadas (todas as unidades) ou de linhas acumuladas
 * mês a mês (uma unidade). Clicar na unidade abre os empenhos e as ordens bancárias que formam os números. */
const EMP_AVISO = ano => `Só empenhos emitidos em ${ano}: o empenhado, o liquidado e o pago dessas NEs. Restos a pagar de anos anteriores, mesmo liquidados ou pagos em ${ano}, não entram (estão no cartão "Restos a pagar pagos").`;
// valores ou percentuais (EMP.pct[id], ícone % ao lado de Gráfico | Tabela, só na tabela): uma informação por célula
const empPctIcone = (id, on) => `<button type="button" class="ind-pct${on ? ' on' : ''}" aria-pressed="${on}" title="${on ? 'Ver valores' : 'Ver percentuais'}" aria-label="${on ? 'Ver valores' : 'Ver percentuais'}" onclick="empAlternarPct('${id}')">%</button>`;
const empPctTxt = (x, y) => y > 0 ? igPct(x, y) : '—';
const empCelPct = (x, y) => `<td class="num emp-c">${empPctTxt(x, y)}</td>`;   // percentuais centralizados; valores à direita
function htmlEmpFiltros(E){
  const combo = (id, rot, opcoes, valor, ph) => `<div class="filter-field emp-ff"><label for="${id}">${rot}</label>${htmlCombo({ id, opcoes, valor, multiplo: true, aoMudar: 'empComboMudou', placeholder: ph })}</div>`;
  const f = E.f, O = E.opcoes;
  return `<div class="filter-bar emp-filtros" id="empFiltros">
      ${combo('empFUnidade', 'Unidades', O.unidades.map(u => ({ valor: u, texto: nomeUnidadeCurto(nomeUnidade(u)) || u })), f.unidade, 'Todas · digite para incluir…')}
      ${combo('empFAcao', 'Ações do orçamento', O.acoes.map(a => ({ valor: a, texto: `${a} · ${descricaoAcao(a) || ''}`.replace(/ · $/, '') })), f.acao, 'Todas · digite o código ou o nome…')}
      <span class="pnp-quebra" aria-hidden="true"></span>
      ${combo('empFOrigem', 'Origens do recurso', O.origens.map(o => ({ valor: o, texto: EMP_ORIGENS[o] })), f.origem, 'Todas · digite para incluir…')}
      ${combo('empFCat', 'Categorias', O.cats.map(c => ({ valor: c, texto: empNomeCat(c) })), f.cat, 'Todas · digite para incluir…')}
      ${combo('empFGrupo', 'Grupos de despesa', O.grupos.map(g => ({ valor: g, texto: EMP_GRUPOS[g] || 'GND ' + g })), f.grupo, 'Todos')}
      <button type="button" class="filter-clear" onclick="empLimpar()">Limpar filtros</button>
    </div>`;
}
function htmlPanEmpenhos(vm, E){
  const t = E.tot, uni = E.uni, umaUni = !!uni, pct = !!EMP.pct.empUni;
  const nomeU = u => nomeUnidadeCurto(nomeUnidade(u)) || (u ? u : 'Sem unidade identificada');
  const nomeCel = x => x.u ? `<button type="button" class="link-tabela" onclick="empAbrirUnidade('${escapeAttr(x.u)}')">${escapeHtml(nomeU(x.u))}</button>` : escapeHtml(nomeU(x.u));
  const linhaU = x => pct
    ? `<tr><td>${nomeCel(x)}</td>${empCelPct(x.empenhado, t.empenhado)}${empCelPct(x.liquidado, x.empenhado)}${empCelPct(x.pago, x.empenhado)}</tr>`
    : `<tr><td>${nomeCel(x)}</td><td class="num">${igValor(x.empenhado)}</td><td class="num">${igValor(x.liquidado)}</td><td class="num">${igValor(x.pago)}</td></tr>`;
  const linhaM = x => `<tr><td>${MESES_NOMES[x.mes - 1]}</td><td class="num">${igValor(x.empenhado)}</td><td class="num">${igValor(x.liquidado)}</td><td class="num">${igValor(x.pago)}</td></tr>`;
  const cab = pct ? ['Empenhado (% do total)', 'Liquidado (% do empenhado)', 'Pago (% do empenhado)'] : ['Empenhado', 'Liquidado', 'Pago'];
  const tabela = umaUni
    ? `<table class="sem-ordenacao"><thead><tr><th>Mês</th><th class="num">Empenhado (acumulado)</th><th class="num">Liquidado (acumulado)</th><th class="num">Pago (acumulado)</th></tr></thead><tbody>${E.porMes.map(linhaM).join('')}</tbody></table>
       <p class="form-nota ig-nota emp-ir-uni"><button type="button" class="link-tabela" onclick="empAbrirUnidade('${escapeAttr(uni)}')">Ver os empenhos e as ordens bancárias de ${escapeHtml(nomeU(uni))} ›</button></p>`
    : `<table class="emp-tabela"><thead><tr><th>Unidade</th>${cab.map(c => `<th class="num th-center">${c}</th>`).join('')}</tr></thead>
       <tbody>${E.porUnidade.map(linhaU).join('') || '<tr><td colspan="4" class="muted">Nenhum empenho nos filtros.</td></tr>'}</tbody>
       ${E.porUnidade.length ? `<tfoot><tr><td>Total</td>${pct ? `<td class="num emp-c">100%</td>${empCelPct(t.liquidado, t.empenhado)}${empCelPct(t.pago, t.empenhado)}` : `<td class="num">${igValor(t.empenhado)}</td><td class="num">${igValor(t.liquidado)}</td><td class="num">${igValor(t.pago)}</td>`}</tr></tfoot>` : ''}</table>`;
  return `<div class="aviso-box discreto emp-aviso"><span>${EMP_AVISO(vm.ano)} Sem pessoal e dívida. Dados até ${igData(vm.dataRef)}.</span></div>
    ${htmlEmpFiltros(E)}
    <div class="result-count">${umaUni ? escapeHtml(nomeU(uni)) : `${igNum(E.porUnidade.length)} unidade(s)`} · empenhado ${fmtBRL(t.empenhado)} · liquidado ${fmtBRL(t.liquidado)} (${igPct(t.liquidado, t.empenhado)}) · pago ${fmtBRL(t.pago)} (${igPct(t.pago, t.empenhado)})</div>
    ${htmlIndicador({ id: umaUni ? 'empMes' : 'empUni', titulo: '', altura: 320, tabela, grafico: umaUni ? undefined : htmlEmpAninhadas(E.porUnidade, nomeU), acoesTabela: umaUni ? '' : empPctIcone('empUni', pct) })}
    ${htmlEmpCategorias(E, nomeU)}`;
}
// categorias (as mesmas dos contratos): várias unidades → tabela unidade × categoria e linhas (uma por categoria,
// as unidades no eixo); uma unidade → tabela por categoria e linhas do empenhado acumulado mês a mês
const EMP_COR_CAT = ['#3D63E0', '#4DA157', '#E0A422', '#9B59B6', '#E18C5C', '#0E6F66', '#D2477A', '#2AA5C9', '#8A6D3B', '#6C7A89', '#B5C33A', '#5B3F8C', '#C0392B', '#1B6CA8', '#7FA37F', '#C77DBA', '#A0522D', '#98A4B6'];
const empCorCat = c => EMP_COR_CAT[Math.max(0, empCats().findIndex(x => x.id === c)) % EMP_COR_CAT.length];   // cor fixa por categoria (gráficos)
const empInt = v => Math.round(v).toLocaleString('pt-BR');
function htmlEmpCategorias(E, nomeU){
  const C = E.porCat, cats = C.cats;
  if(!cats.length) return '';
  const id = E.uni ? 'empCatMes' : 'empCat', pct = !!EMP.pct[id];
  let tabela;
  if(E.uni){
    const tot = E.tot.empenhado;
    const cab = pct ? ['Empenhado (% da unidade)', 'Liquidado (% do empenhado)', 'Pago (% do empenhado)'] : ['Empenhado', 'Liquidado', 'Pago'];
    tabela = `<table class="emp-cats-u sem-ordenacao"><thead><tr><th>Categoria</th>${cab.map(c => `<th class="num th-center">${c}</th>`).join('')}</tr></thead>
      <tbody>${cats.map(c => { const v = C.valor(E.uni, c); return `<tr><td>${escapeHtml(empNomeCat(c))}</td>${pct
        ? `${empCelPct(v.empenhado, tot)}${empCelPct(v.liquidado, v.empenhado)}${empCelPct(v.pago, v.empenhado)}`
        : `<td class="num">${igValor(v.empenhado)}</td><td class="num">${igValor(v.liquidado)}</td><td class="num">${igValor(v.pago)}</td>`}</tr>`; }).join('')}</tbody></table>`;
  } else {
    const us = E.porUnidade, totCat = c => us.reduce((s, x) => s + C.valor(x.u, c).empenhado, 0);
    const cel = (v, t) => `<td class="num${pct ? ' emp-c' : ''}">${!v ? '—' : pct ? empPctTxt(v, t) : empInt(v)}</td>`;
    tabela = `<div class="emp-cats-rola"><table class="emp-cats sem-ordenacao sem-paginacao"><thead><tr><th>Unidade</th>${cats.map(c => `<th class="num th-center">${escapeHtml(empNomeCat(c))}</th>`).join('')}<th class="num th-center">Total</th></tr></thead>
      <tbody>${us.map(x => `<tr><td>${escapeHtml(nomeU(x.u))}</td>${cats.map(c => cel(C.valor(x.u, c).empenhado, x.empenhado)).join('')}<td class="num${pct ? ' emp-c' : ''}"><b>${pct ? '100%' : empInt(x.empenhado)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td>${cats.map(c => cel(totCat(c), E.tot.empenhado)).join('')}<td class="num${pct ? ' emp-c' : ''}">${pct ? '100%' : empInt(E.tot.empenhado)}</td></tr></tfoot></table></div>
      <p class="form-nota ig-nota">${pct ? 'Percentual do empenhado da unidade (na linha Total, do empenhado de todas) que cabe a cada categoria.' : 'Empenhado em reais.'}</p>`;
  }
  return htmlIndicador({ id, titulo: '', altura: 360, tabela, acoesTabela: empPctIcone(id, pct) });
}
// barras aninhadas no padrão do PNP (barras em pílula, nome e valor em cima): o trilho é o empenhado, proporcional
// à maior unidade; dentro dele, o liquidado e, dentro deste, o pago (proporcionais ao empenhado da unidade)
function htmlEmpAninhadas(lista, nomeU){
  if(!lista.length) return '<p class="muted">Nenhum empenho nos filtros.</p>';
  const max = Math.max(...lista.map(x => x.empenhado), 1), pc = (x, y) => y > 0 ? Math.min(100, Math.max(0, x / y * 100)).toFixed(2) : 0;
  return `<div class="pnp-uni-grade emp-aninh">${lista.map(x => `<div class="pnp-uni" title="${escapeAttr(`${nomeU(x.u)} · empenhado ${fmtBRL(x.empenhado)} · liquidado ${fmtBRL(x.liquidado)} (${igPct(x.liquidado, x.empenhado)}) · pago ${fmtBRL(x.pago)} (${igPct(x.pago, x.empenhado)})`)}">
      <div class="bt-ben-r">${x.u ? `<button type="button" class="link-tabela emp-aninh-n" onclick="empAbrirUnidade('${escapeAttr(x.u)}')">${escapeHtml(nomeU(x.u))}</button>` : `<span>${escapeHtml(nomeU(x.u))}</span>`}<b>R$ ${eixoMilhoes(x.empenhado)}</b></div>
      <div class="emp-aninh-barra" style="width:${Math.max(2, x.empenhado / max * 100).toFixed(1)}%"><i class="liq" style="width:${pc(x.liquidado, x.empenhado)}%"><i class="pag" style="width:${pc(x.pago, x.liquidado)}%"></i></i></div></div>`).join('')}</div>
    <ul class="pnp-leg">${['empenhado', 'liquidado', 'pago'].map(k => `<li><i style="background:${EMP_COR_BARRA[k]}"></i>${k.charAt(0).toUpperCase() + k.slice(1)}</li>`).join('')}</ul>`;
}
// tela da unidade: abas Empenhos (NEs do ano) e Ordens bancárias (de empenhos do ano)
function htmlPanEmpUnidade(vm, U){
  const t = U.tot, aba = U.aba;
  const nomeU = nomeUnidadeCurto(nomeUnidade(U.u)) || U.u;
  const abas = `<div class="seg" role="tablist" aria-label="Documentos">${[['ne', 'Empenhos', U.nes.length], ['ob', 'Ordens bancárias', U.obs ? U.obs.length : null]].map(([id, rot, n]) =>
    `<button type="button" role="tab" class="seg-b ${aba === id ? 'ativa' : ''}" aria-selected="${aba === id}" onclick="empAba('${id}')">${rot} <span class="n">${n != null ? igNum(n) : ''}</span></button>`).join('')}</div>`;
  const lst = (xs, fn) => (xs || []).map(fn).join(', ');
  const filtros = [U.f.acao.length && `ação ${U.f.acao.join(', ')}`, U.f.origem.length && lst(U.f.origem, o => EMP_ORIGENS[o].toLowerCase()), U.f.grupo.length && lst(U.f.grupo, g => (EMP_GRUPOS[g] || '').toLowerCase()), U.f.cat.length && lst(U.f.cat, empNomeCat).toLowerCase()].filter(Boolean);
  const neCurta = ne => String(ne).replace(/^\d{11}/, '');
  const corpoNE = `<div class="result-count">${igNum(U.nes.length)} empenho(s) · empenhado ${fmtBRL(t.empenhado)} · liquidado ${fmtBRL(t.liquidado)} · pago ${fmtBRL(t.pago)}</div>
    <div class="panel"><div class="tabela-wrap"><table class="emp-ne">
      <thead><tr><th>Empenho</th><th>Favorecido</th><th>Ação</th><th class="num">Empenhado</th><th class="num">Liquidado</th><th class="num">Pago</th></tr></thead>
      <tbody>${U.nes.map(n => `<tr><td class="emp-cod" title="${escapeAttr(n.ne)}">${escapeHtml(neCurta(n.ne))}<div class="fase-pct">${igData(n.primeiro)}</div></td>
        <td class="desc-cell">${escapeHtml(n.favorecido || '—')}${n.descricao ? `<div class="fase-pct emp-desc">${escapeHtml(n.descricao.slice(0, 140))}</div>` : ''}</td>
        <td>${escapeHtml(n.acao || '')}</td><td class="num">${igValor(n.empenhado)}</td><td class="num">${igValor(n.liquidado)}</td><td class="num">${igValor(n.pago)}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Nenhum empenho.</td></tr>'}</tbody>
      ${U.nes.length ? `<tfoot><tr><td colspan="3">Total</td><td class="num">${igValor(t.empenhado)}</td><td class="num">${igValor(t.liquidado)}</td><td class="num">${igValor(t.pago)}</td></tr></tfoot>` : ''}
    </table></div></div>
    <p class="form-nota ig-nota">Empenho: a nota de empenho (NE), com os reforços e as anulações do ano. Liquidado: o que foi apropriado no SIAFI (documento hábil, que gera a NS). Os valores de cada NE somam exatamente os números da unidade.</p>`;
  const corpoOB = !U.obs ? estadoCarregando('Carregando as ordens bancárias…') : (() => {
    const soma = U.obs.reduce((s, o) => s + (o.valor || 0), 0), dif = t.pago - soma;
    return `<div class="aviso-caixa ig-info emp-conc"><strong>Pago nos empenhos × ordens bancárias</strong>
      <p>Pago nos empenhos da unidade: <b>${fmtBRL(t.pago)}</b> · soma das ordens bancárias: <b>${fmtBRL(soma)}</b> · diferença: <b>${fmtBRL(dif)}</b>.
      A diferença são os pagamentos que não saem em ordem bancária: tributos e contribuições retidos (DARF, GPS, DAR), GRU e compensações por NS${U.f.origem.includes('outros') ? '. O relatório de ordens bancárias não traz a UO: os créditos de outros órgãos não são separados nesta aba' : ''}.</p></div>
    <div class="result-count">${igNum(U.obs.length)} ordem(ns) bancária(s) · ${fmtBRL(soma)}</div>
    <div class="panel"><div class="tabela-wrap"><table class="emp-ob">
      <thead><tr><th>Ordem bancária</th><th>Saque</th><th>Favorecido</th><th>Ação</th><th class="num">Valor</th></tr></thead>
      <tbody>${U.obs.map(o => `<tr><td class="emp-cod" title="${escapeAttr(o.ob)}">${escapeHtml(String(o.ob).replace(/^\d{11}/, ''))}</td><td>${igData(o.dia)}</td>
        <td class="desc-cell">${escapeHtml(o.favorecido || '—')}${o.doc ? `<div class="fase-pct">${escapeHtml(o.tipoDoc === 'CNPJ' ? formatarCNPJ(o.doc) : o.doc)}</div>` : ''}</td><td>${escapeHtml(o.acao || '')}</td><td class="num">${igValor(o.valor)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Nenhuma ordem bancária.</td></tr>'}</tbody>
      ${U.obs.length ? `<tfoot><tr><td colspan="4">Total</td><td class="num">${igValor(soma)}</td></tr></tfoot>` : ''}
    </table></div></div>`;
  })();
  return `<div class="aviso-box discreto emp-aviso"><span>${EMP_AVISO(vm.ano)}${filtros.length ? ` Filtros: ${escapeHtml(filtros.join(' · '))}.` : ''}</span></div>
    <div class="bento pan-bento pan-bento-auto">
      ${panCardFixo('Empenhado', fmtBRL(t.empenhado), `${igNum(U.nes.length)} empenho(s) emitido(s) em ${vm.ano}`, 'bt-cor-azul')}
      ${panCardFixo('Liquidado', fmtBRL(t.liquidado), `${igPct(t.liquidado, t.empenhado)} do empenhado · a liquidar ${fmtBRL(t.empenhado - t.liquidado)}`, 'pnp-cor-raca-forte')}
      ${panCardFixo('Pago', fmtBRL(t.pago), `${igPct(t.pago, t.empenhado)} do empenhado · liquidado a pagar ${fmtBRL(t.liquidado - t.pago)}`, 'pnp-cor-verde')}
    </div>
    ${abas}
    ${aba === 'ob' ? corpoOB : corpoNE}`;
}
// linhas por categoria: só as cinco maiores aparecem de início; as outras se ligam na legenda
function desenharEmpCategorias(E){
  const C = E.porCat, cats = C.cats; if(!cats.length) return;
  const leg = { position: 'bottom', align: 'start', labels: { usePointStyle: true, pointStyle: 'circle', padding: 14 } };
  const ds = (rotulos, dados) => cats.map((c, i) => { const cor = empCorCat(c, cats); return { label: empNomeCat(c), data: dados(c), hidden: !E.f.cat.length && i >= 5,
    borderColor: cor, backgroundColor: cor, borderWidth: 2.5, tension: .3, pointRadius: 3, pointBackgroundColor: cor, pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 }; });
  const op = { interaction: { mode: 'index', intersect: false }, plugins: { legend: leg, tooltip: { itemSort: (a, b) => b.raw - a.raw, callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(c.raw)}` } } },
    scales: { y: { beginAtZero: true, ticks: { callback: v => 'R$ ' + eixoMilhoes(v) }, grid: { color: '#E6E1EA', borderDash: [4, 4] } }, x: { grid: { display: false }, ticks: { autoSkip: false, maxRotation: 60, minRotation: 0 } } } };
  if(E.uni){
    const m = E.catMes, n = m[cats[0]].length;
    novoGrafico('empCatMes', { type: 'line', data: { labels: MESES_NOMES.slice(0, n).map(x => x.slice(0, 3).toLowerCase()), datasets: ds(null, c => m[c]) }, options: op });
  } else {
    const us = E.porUnidade, nome = u => nomeUnidadeCurto(nomeUnidade(u)) || u || 'Sem unidade';
    novoGrafico('empCat', { type: 'line', data: { labels: us.map(x => nome(x.u)), datasets: ds(null, c => us.map(x => C.valor(x.u, c).empenhado)) }, options: op });
  }
}
// gráficos: barras aninhadas por unidade (todas) ou linhas acumuladas mês a mês (uma), no estilo de "oferta e procura" do PNP
const EMP_COR = { empenhado: '#98A4B6', liquidado: '#3D63E0', pago: '#4DA157' };          // linhas: as cores de "oferta e procura" do PNP
const EMP_COR_BARRA = { empenhado: '#C9CED8', liquidado: '#3D63E0', pago: '#4DA157' };   // barras aninhadas: as cores do PNP
function desenharPanEmpenhos(E){
  const leg = { position: 'bottom', align: 'start', labels: { usePointStyle: true, pointStyle: 'circle', padding: 18 } };
  const tip = { callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(c.raw)}` } };
  const eixo = { ticks: { callback: v => 'R$ ' + eixoMilhoes(v) }, grid: { color: '#E6E1EA', borderDash: [4, 4] } };
  if(E.uni){
    desenharEmpCategorias(E);
    novoGrafico('empMes', { type: 'line', data: { labels: E.porMes.map(x => MESES_NOMES[x.mes - 1].slice(0, 3).toLowerCase()),
      datasets: ['empenhado', 'liquidado', 'pago'].map(k => ({ label: k.charAt(0).toUpperCase() + k.slice(1), data: E.porMes.map(x => x[k]),
        borderColor: EMP_COR[k], backgroundColor: EMP_COR[k], borderWidth: 2.5, tension: .3, pointRadius: 3, pointBackgroundColor: EMP_COR[k], pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5 })) },
      options: { plugins: { legend: leg, tooltip: tip }, scales: { y: { ...eixo, beginAtZero: true }, x: { grid: { display: false } } } } });
    return;
  }
  // todas as unidades: barras aninhadas em HTML (htmlEmpAninhadas), sem Chart.js
  desenharEmpCategorias(E);
}

