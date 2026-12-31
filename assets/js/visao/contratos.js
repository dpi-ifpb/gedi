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
    ${vm.filaEntrada ? htmlCtFilaEntrada(vm.filaEntrada.cont) : ''}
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
  const nat = ct.nat ? formatarNatureza(ct.nat) : '';
  const meses = ct.ex.map((v, m) => m ? `<tr><td>${MESES_NOMES[m - 1]}</td><td class="num">${igValor(n.porMes[m])}</td><td class="num">${igValor(v)}</td><td class="num">${igValor(ct.ax[m])}</td></tr>` : '').join('');
  // v6.42: a caixa de dados no layout das Demandas ("Rótulo: valor", pares unidos por "·"), com acordeão
  const doc = ct.tipoFav === 'CNPJ' ? `<span class="ct-doc">${escapeHtml(formatarCNPJ(ct.fav))}</span>` : ct.tipoFav === 'UG' ? `<span class="ct-doc">${escapeHtml(ct.fav)}</span>` : '-';
  const exec = escapeHtml(CT_SITUACOES[n.situacao === 'execucao' ? (n.ultimoMov ? (base.ate - n.ultimoMov >= 3 ? 'parado' : 'execucao') : 'semano') : 'executado']);
  const gov = htmlCtSituacaoGov(ct).replace(/^.*?<span class="as-val">/, '').replace(/<\/span><\/div>$/, '');
  return `
    ${htmlCaixaDados({ titulo: 'Dados do contrato', classe: 'ct-resumo', linhas: [
      [['ContratosGov', gov],
       ['Unidade executora', escapeHtml(ctUnidadeNome(ct, vm))]],
      [['Contrato · Código no SIAFI', `${escapeHtml(ct.num || 'Número não informado no registro')} · <span class="ct-doc">${escapeHtml(ct.cc)}</span>`],
       ['Tipo', escapeHtml(CT_TIPOS[ct.tp] || ct.tp)]],
      [['Categoria · Natureza da despesa', `${escapeHtml(ctCategoria(ct.cat).nome)} · ${nat ? `<span class="ct-doc">${nat}</span>` : 'não identificada'}`],
       ['Execução no SIAFI', exec]],
      [`Contratado · ${ct.tipoFav === 'UG' ? 'UG contratada' : 'CNPJ'}`, `${escapeHtml(ct.nome || 'Sem identificação')} · ${doc}`],
      ct.obj && ['Observação do registro', escapeHtml(ct.obj)],
    ] })}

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

    <div id="ctPagamentos"></div>

    ${htmlIndicador({ id: 'ctDet', titulo: '', altura: 300,
      descricao: 'Executado em cada mês (colunas), executado acumulado no ano e saldo a executar no fim do mês (linhas).',
      tabela: `<table class="sem-ordenacao"><thead><tr><th>Mês</th><th class="num">Executado no mês</th><th class="num">Executado no ano</th><th class="num">A executar</th></tr></thead><tbody>${meses}</tbody></table>` })}

    <h2 class="titulo-n2 sem-caixa">Empenhos</h2>
    <div id="ctEmpenhos">${estadoCarregando('Lendo os empenhos do exercício…')}</div>`;
}

/* v6.49 · pagamentos do contrato (relatório "Pagamentos por documento"), pelos empenhos associados:
 * executado (bruto) ⊃ pago (bruto) ⊃ pago ao contratado (líquido), e as retenções recolhidas por guia */
function htmlPdRetencoes(r, rotuloFav){
  const itens = [...Object.entries(r.guias).filter(([, v]) => Math.abs(v) >= 0.005).sort((a, b) => b[1] - a[1]).map(([t, v]) => [PD_GUIAS[t] || t, v]),
    ...(Math.abs(r.vinculada || 0) >= 0.005 ? [['Conta vinculada ou depósito judicial', r.vinculada]] : []),
    ...(Math.abs(r.banco || 0) >= 0.005 ? [['Via banco', r.banco]] : []),
    ...(Math.abs(r.outros) >= 0.005 ? [[`Pago a outros favorecidos`, r.outros]] : [])];
  const pct = pdPctRetido(r);
  return `<div class="pd-ret"><span class="pd-ret-rot">Retido e pago a terceiros${pct != null ? ` · ${ctPct(pct)} do pago bruto` : ''}</span>
    ${itens.length ? `<ul class="pd-ret-lista">${itens.map(([n, v]) => `<li>${escapeHtml(n)} <b class="num">${fmtBRL(v)}</b></li>`).join('')}</ul>` : `<span class="muted">nenhuma retenção nos pagamentos ${escapeHtml(rotuloFav)}</span>`}</div>`;
}
// dica do líquido: o que não chegou ao favorecido
function pdDicaLiquido(r){
  const p = [`Pago (bruto) ${fmtBRL(r.pago)}`, `líquido ${fmtBRL(r.liquido)}${r.fatura ? ` (inclui ${fmtBRL(r.fatura)} de fatura paga ao banco)` : ''}`];
  if(r.retencoes) p.push(`retenções ${fmtBRL(r.retencoes)}`);
  if(r.vinculada) p.push(`conta vinculada ou depósito judicial ${fmtBRL(r.vinculada)}`);
  if(r.banco) p.push(`via banco ${fmtBRL(r.banco)}`);
  if(r.outros) p.push(`outros favorecidos ${fmtBRL(r.outros)}`);
  return p.join(' · ');
}
function htmlCtPagamentos(ct, o){
  const tit = `<h2 class="titulo-n2 sem-caixa">Pagamentos em ${o.ano}</h2>`;
  if(!o.lote) return `${tit}<p class="muted">Sem o relatório “Pagamentos por documento” de ${o.ano}: com ele, aparecem aqui o pago ao contratado (líquido) e as retenções. Envie em Integrações → Tesouro Gerencial.</p>`;
  if(!o.temExecucao || !o.nAssoc) return `${tit}<p class="muted">Os pagamentos saem dos empenhos associados ao contrato: ${o.temExecucao ? 'nenhum associado ainda.' : `falta a execução de ${o.ano}.`}</p>`;
  const r = o.r, dif = Math.abs(r.pago - o.exec.pago) >= 1;
  const ateDoc = (o.lote.resumo || {}).cobreAte, ateEx = o.ateExec;
  const retido = r.retencoes + r.vinculada + r.banco + r.outros, base = r.pago || 1;
  const partes = [['Líquido ao contratado', r.liquido, 'pg-liq'], ['Retenções (guias)', r.retencoes, 'pg-ret'], ['Conta vinculada ou depósito judicial', r.vinculada, 'pg-vinc'], ['Via banco', r.banco, 'pg-banco'], ['Outros favorecidos', r.outros, 'pg-out']].filter(p => Math.abs(p[1]) >= 0.005);
  return `${tit}
    ${dif ? `<div class="aviso-caixa aviso-cancelada pd-aviso"><strong>Execução e documentos em datas diferentes</strong><p>O pago pelos documentos (${fmtBRL(r.pago)}, até ${igData(ateDoc)}) difere do pago na execução (${fmtBRL(o.exec.pago)}${ateEx ? `, até ${igData(ateEx)}` : ''}). Envie os dois relatórios do mesmo dia para que se confiram.</p></div>` : ''}
    <div class="bento ct-bento pd-cards">
      <section class="bt bt-c4 pd-card-bruto"><div class="bt-cab"><h3>Pago (bruto)</h3></div>
        <div class="bt-num" title="${escapeAttr(fmtBRL(r.pago))}">${ctMi(r.pago)}</div>
        <div class="bt-sub">${igNum(r.n)} documento(s) de ${igNum(o.nAssoc)} empenho(s) associado(s)</div></section>
      <section class="bt bt-c4 pd-card-liq"><div class="bt-cab"><h3>Pago ao contratado (líquido)</h3></div>
        <div class="bt-num" title="${escapeAttr(fmtBRL(r.liquido))}">${ctMi(r.liquido)}</div>
        <div class="bt-sub">${ctPct(r.liquido / base)} do bruto${r.fatura ? ` · inclui ${ctMi(r.fatura)} de fatura paga ao banco` : ''}</div></section>
      <section class="bt bt-c4 pd-card-ret"><div class="bt-cab"><h3>Retido e pago a terceiros</h3></div>
        <div class="bt-num" title="${escapeAttr(fmtBRL(retido))}">${ctMi(retido)}</div>
        <div class="bt-sub">${ctPct(retido / base)} do bruto</div></section>
    </div>
    <div class="panel pd-pag">
      <div class="bt-tipos-barra pf-barra" role="img" aria-label="${escapeAttr(partes.map(p => `${p[0]}: ${fmtBRL(p[1])}`).join('; '))}">${partes.map(([n, v, c]) => { const pc = v / base * 100; return `<span class="${c}" style="flex-basis:${Math.max(0, pc).toFixed(2)}%" title="${escapeAttr(`${n}: ${fmtBRL(v)}`)}">${pc >= 9 ? Math.round(pc) + '%' : ''}</span>`; }).join('')}</div>
      ${htmlPdRetencoes(r, 'ao contratado')}
      <p class="ne-barra-nota">Pelos empenhos associados, restos a pagar inclusive; documentos até ${igData(ateDoc)}. Executado e pago na execução: ${fmtBRL(o.exec.pago + o.exec.aPagar)} executado (liquidado), ${fmtBRL(o.exec.pago)} pago. A glosa não aparece: o valor glosado não é liquidado nem pago.</p>
    </div>`;
}

// confirmar (✓) ou descartar (✕) uma sugestão: botões compactos, com o texto na dica e no leitor de tela
// v6.42.1: decisão sobre uma ligação sempre por diálogo de confirmação. Associados: uma ação (desfazer) → o ícone ✕
// abre a confirmação. A confirmar: duas ações → o ícone "Ações" (⋯) abre o diálogo com as ações em texto.
function htmlBotoesVinculo(x, ct, soDesfazer){
  const e = x.e, v = ctValoresNE(e), a = `'${e.ne}', '${ct.ug}', '${ct.cc}'`;
  const resumo = htmlCaixaDados({ acordeao: false, classe: 'dlg-dados', linhas: [
    ['Empenho · Valor', `${escapeHtml(TG.numeroCurtoNE(e.ne))} · ${fmtBRL(v.valor)}`],
    ['Contrato', `${escapeHtml(ct.num || ct.cc)} · ${escapeHtml(ct.nome || '')}`],
    ['Natureza da despesa', escapeHtml(formatarNatureza(e.natureza) || '—')],
    ['Ligação', escapeHtml(CT_VIAS[x.via].nome)],
  ] });
  if(soDesfazer) return htmlBotaoConfirmar({ icone: '✕', classe: 'acoes-ic ct-ic-nao', rotuloIcone: 'Não é deste contrato: desfazer a ligação',
    sobre: 'Desfazer ligação', titulo: `O empenho ${TG.numeroCurtoNE(e.ne)} não é do contrato ${ct.num || ct.cc}?`, resumo,
    rotulo: 'Desfazer a ligação', acao: `ctDecidirVinculo(${a}, 'nao')`, perigo: true });
  return htmlAcoesLinha({ sobre: 'Empenho a confirmar', titulo: `O empenho ${TG.numeroCurtoNE(e.ne)} é do contrato ${ct.num || ct.cc}?`, resumo, acoes: [
    { rotulo: 'Confirmar', ajuda: 'O empenho é deste contrato', acao: `ctDecidirVinculo(${a}, 'sim')`, destaque: true },
    { rotulo: 'Descartar', ajuda: 'O empenho não é deste contrato', acao: `ctDecidirVinculo(${a}, 'nao')`, perigo: true },
  ] });
}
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
  // Associados: ligação direta (processo) ou confirmada; A confirmar: prováveis (único contrato conhecido) e sugestões
  const certas = lig.filter(x => ctViaCerta(x.via)), sug = lig.filter(x => !ctViaCerta(x.via));
  const ordem = (a, b) => (a.via === 'provavel' ? 0 : 1) - (b.via === 'provavel' ? 0 : 1) || (b.e.exercicio - a.e.exercicio) || String(b.e.ne).localeCompare(String(a.e.ne));
  const nat = e => e.natureza ? `<span class="mono">${escapeHtml(formatarNatureza(e.natureza))}</span>` : '—';
  const via = x => `<td title="${escapeAttr(CT_VIAS[x.via].dica)}">${escapeHtml(CT_VIAS[x.via].nome)}</td>`;
  const ne = e => `<td><button type="button" class="link-tabela" title="Ver os dados e a linha do tempo do empenho" onclick="igVerNE('${escapeAttr(e.ne)}')">${escapeHtml(TG.numeroCurtoNE(e.ne))}</button></td><td class="ct-centro">${htmlIcoRAP(e)}</td>`;
  // Associados: valores completos; com permissão, ✕ desfaz a ligação ("Não é deste contrato")
  // v6.50: pago (bruto) e líquido ao contratado (pagamentos por documento); o Portal fica no detalhe do empenho
  const liq = e => { const p = o.pagoDe && o.pagoDe(e.ne); return p ? `<td class="num" title="${escapeAttr(pdDicaLiquido(p))}">${fmtBRLCell(p.liquido)}</td>` : `<td class="num muted" title="${o.pagoDe ? 'Sem pagamento no relatório Pagamentos por documento' : 'Sem o relatório Pagamentos por documento'}">—</td>`; };
  const linhaAssoc = x => { const e = x.e, v = ctValoresNE(e); return `<tr>${o.podeDecidir ? `<td class="ct-centro ct-col-acoes">${htmlBotoesVinculo(x, ct, true)}</td>` : ''}${ne(e)}<td class="ct-centro">${nat(e)}</td>${via(x)}
      <td class="num">${fmtBRLCell(v.valor)}</td><td class="num">${fmtBRLCell(v.liquidado)}</td><td class="num">${fmtBRLCell(v.pago)}</td>${liq(e)}<td class="num">${fmtBRLCell(v.saldo)}</td></tr>`; };
  const linhaSug = x => { const e = x.e, v = ctValoresNE(e); return `<tr>${o.podeDecidir ? `<td class="ct-centro ct-col-acoes">${htmlBotoesVinculo(x, ct)}</td>` : ''}${ne(e)}<td class="ct-centro">${nat(e)}</td>${via(x)}
      <td class="num">${fmtBRLCell(v.valor)}</td><td class="num">${fmtBRLCell(v.pago)}</td>${liq(e)}<td class="num">${fmtBRLCell(v.saldo)}</td></tr>`; };
  const dec = o.podeDecidir ? '<th class="th-center ct-centro ct-col-acoes">Ações</th>' : '';
  const cabAssoc = `<thead><tr>${dec}<th>Empenho</th><th class="th-center ct-centro">RAP</th><th class="th-center ct-centro">Natureza da despesa</th><th>Ligação</th><th class="num th-center">Valor</th><th class="num th-center">Liquidado</th><th class="num th-center">Pago (bruto)</th><th class="num th-center">Líquido</th><th class="num th-center">Saldo</th></tr></thead>`;
  const cabSug = `<thead><tr>${dec}<th>Empenho</th><th class="th-center ct-centro">RAP</th><th class="th-center ct-centro">Natureza da despesa</th><th>Ligação</th><th class="num th-center">Valor</th><th class="num th-center">Pago (bruto)</th><th class="num th-center">Líquido</th><th class="num th-center">Saldo</th></tr></thead>`;
  const total = l => { const t = l.reduce((s, x) => { const v = ctValoresNE(x.e), p = o.pagoDe && o.pagoDe(x.e.ne); s.valor += v.valor; s.liquidado += v.liquidado; s.pago += v.pago; s.liq += p ? p.liquido : 0; s.saldo += v.saldo; return s; }, { valor: 0, liquidado: 0, pago: 0, liq: 0, saldo: 0 });
    return `<tfoot><tr><td colspan="${o.podeDecidir ? 5 : 4}">Total · ${l.length} empenho(s)</td><td class="num">${fmtBRLCell(t.valor)}</td><td class="num">${fmtBRLCell(t.liquidado)}</td><td class="num">${fmtBRLCell(t.pago)}</td><td class="num">${o.pagoDe ? fmtBRLCell(t.liq) : '—'}</td><td class="num">${fmtBRLCell(t.saldo)}</td></tr></tfoot>`; };
  const semFav = ct.tipoFav === 'PF' || !ct.fav;
  const aba = o.aba === 'confirmar' || (!o.aba && !certas.length && sug.length) ? 'confirmar' : 'associados';
  const abas = [['associados', 'Associados', certas.length], ['confirmar', 'A confirmar', sug.length]];
  const seg = `<div class="seg ct-abas" role="tablist" aria-label="Empenhos do contrato">${abas.map(([id, rot, n]) => `<button type="button" role="tab" class="seg-b ${aba === id ? 'ativa' : ''}" aria-selected="${aba === id}" onclick="ctAbaEmpenhos('${id}')">${rot} · ${n}</button>`).join('')}</div>`;
  const nProv = sug.filter(x => x.via === 'provavel').length;
  const corpo = aba === 'associados'
    ? (certas.length ? `<div class="panel ct-emp-wrap"><table class="sem-ordenacao ct-emp">${cabAssoc}<tbody>${certas.sort(ordem).map(linhaAssoc).join('')}</tbody>${total(certas)}</table></div>`
      : `<p class="muted">${semFav ? 'Contrato sem CNPJ identificado: não há como ligar os empenhos pelo favorecido.' : sug.length ? 'Nenhum empenho associado ainda: veja os que estão a confirmar.' : `Nenhum empenho da UG ${escapeHtml(ct.ug)} para este contratado na execução de ${o.ano}.`}</p>`)
    : (sug.length ? `${o.podeDecidir && nProv > 1 ? `<div class="ct-fila-todos">${htmlBotaoConfirmar({ icone: `Confirmar os ${nProv} prováveis`, classe: 'acao-btn ct-mini', rotuloIcone: `Confirmar os ${nProv} empenhos prováveis neste contrato`, sobre: 'Empenhos prováveis', titulo: `Confirmar os ${nProv} empenhos prováveis no contrato ${ct.num || ct.cc}?`, resumo: '<p>São os empenhos em que este é o único contrato conhecido do fornecedor na UG. Cada ligação poderá ser desfeita depois (✕).</p>', rotulo: `Confirmar os ${nProv} empenhos`, acao: 'ctConfirmarProvaveis()' })}</div>` : ''}
      <div class="panel ct-emp-wrap"><table class="sem-ordenacao ct-emp">${cabSug}<tbody>${sug.sort(ordem).map(linhaSug).join('')}</tbody></table></div>`
      : '<p class="muted">Nenhum empenho a confirmar para este contrato.</p>');
  return `
    ${seg}${corpo}
    <ul class="pnp-leg ct-leg">${htmlLegendaRAP()}${o.podeDecidir ? `<li><span class="acoes-ic ct-leg-ic">${ICO_ACOES}</span>ações da linha</li><li><span class="acoes-ic ct-leg-ic">✕</span>desfazer a ligação</li>` : ''}</ul>`;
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

/* ---------------- v6.42 · fila "Empenhos a associar" ----------------
 * No padrão de "Associar pagamentos ao benefício": a lista de associações e, em cada uma, o formulário. */
// entrada na lista de contratos (com as contagens quando a execução já foi lida nesta sessão)
function htmlCtFilaEntrada(cont){
  const txt = cont ? `<b>${igNum(cont.associar)}</b> a associar · <b>${igNum(cont.sem)}</b> sem contrato` : 'Ver os empenhos a associar';
  return `<div class="ct-alertas" role="group" aria-label="Empenhos a associar">
    <span class="ct-alertas-rot">Empenhos × contratos</span>
    <button type="button" class="ct-alerta ct-alerta-fila" onclick="ctAbrirFila()">${txt} <span aria-hidden="true">›</span></button>
  </div>`;
}
const ctNomeUG = (ug, unidadeDe) => `${nomeUnidadeCurto(nomeUnidade(unidadeDe(ug))) || 'UG ' + ug}`;
// vm = { f, ano, temExecucao, associar, semContrato, total, unidades, unidadeDe, podeDecidir, dadosAte }
function htmlCtFila(vm){
  const f = vm.f;
  if(!vm.temExecucao) return `<p class="muted">Sem execução do Tesouro Gerencial importada para ${vm.ano}: a fila aparece depois do envio do relatório “Execuções”.</p>`;
  const abas = [['associar', 'A associar', vm.total.associar], ['sem', 'Sem contrato', vm.total.sem]];
  const seg = `<div class="seg ct-abas" role="tablist" aria-label="Empenhos a associar">${abas.map(([id, rot, n]) => `<button type="button" role="tab" class="seg-b ${f.aba === id ? 'ativa' : ''}" aria-selected="${f.aba === id}" onclick="ctFilaAba('${id}')">${rot} · ${igNum(n)}</button>`).join('')}</div>`;
  const opt = vm.unidades.map(u => `<option value="${escapeAttr(u)}"${f.unidade === u ? ' selected' : ''}>${escapeHtml(nomeUnidadeCurto(nomeUnidade(u)))}</option>`).join('');
  const filtros = `<div class="filter-bar">
      <div class="filter-field"><label for="ctFilaBusca">Buscar</label><input id="ctFilaBusca" autocomplete="off" placeholder="Fornecedor, CNPJ ou número do empenho" value="${escapeAttr(f.busca)}" oninput="ctFilaBuscar(this)"></div>
      <div class="filter-field"><label for="ctFilaUnidade">Unidade executora</label><select id="ctFilaUnidade" onchange="ctFilaFiltro('unidade', this.value)"><option value="">Todas</option>${opt}</select></div>
      <button type="button" class="filter-clear" onclick="CTS.fila.busca=''; CTS.fila.unidade=''; ctDesenharFila()">Limpar filtros</button>
    </div>`;
  const ate = vm.dadosAte && vm.dadosAte.dia ? `<p class="form-nota ct-fila-ate">Execução do Tesouro Gerencial com lançamentos até ${igData(vm.dadosAte.dia)}${vm.dadosAte.em ? ` (importada em ${igData(vm.dadosAte.em)})` : ''}.</p>` : '';
  const sem = f.aba === 'sem', grupos = sem ? vm.semContrato : vm.associar;
  const nNes = grupos.reduce((s, g) => s + g.nes.length, 0), nValor = grupos.reduce((s, g) => s + g.valor, 0);
  const resumo = `<div class="result-count">${igNum(grupos.length)} ${sem ? 'fornecedor(es)' : 'associação(ões)'} · ${igNum(nNes)} empenho(s) · ${fmtBRL(nValor)}</div>`;
  const pags = Math.max(1, Math.ceil(grupos.length / PAG_POR_PAGINA)); if(f.pagina > pags) f.pagina = pags;
  const vis = grupos.slice((f.pagina - 1) * PAG_POR_PAGINA, f.pagina * PAG_POR_PAGINA);
  const vazio = `<p class="muted">${sem ? 'Nenhum empenho de natureza típica de contrato sem contrato do fornecedor na UG.' : 'Nenhum empenho a associar.'}${f.busca || f.unidade ? ' (com os filtros)' : ''}</p>`;
  const tabela = !grupos.length ? vazio : sem ? htmlCtFilaSem(vis, vm)
    : `<div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao as-grupos zebra ct-fila-lista">
      <thead><tr><th>Fornecedor</th><th>CNPJ</th><th>Unidade</th><th>Contratos possíveis</th><th class="num th-center">Empenhos</th><th class="num th-center">Valor</th><th></th></tr></thead>
      <tbody>${vis.map(g => `<tr>
        <td class="desc-cell"><b>${escapeHtml(g.nome || 'Fornecedor')}</b></td>
        <td class="ct-doc ct-nowrap">${/^\d{14}$/.test(g.fav || '') ? escapeHtml(formatarCNPJ(g.fav)) : '-'}</td>
        <td>${escapeHtml(ctNomeUG(g.ug, vm.unidadeDe))}</td>
        <td>${g.cands.map(ct => { const n = ct.num || ct.cc; return escapeHtml(g.cands.filter(y => (y.num || y.cc) === n).length > 1 ? `${n} (${ct.cc})` : n); }).join(', ')}${g.cands.length === 1 ? '<div class="fase-pct">único conhecido na UG</div>' : ''}</td>
        <td class="num">${igNum(g.nes.length)}</td>
        <td class="num">${fmtBRLCell(g.valor)}</td>
        <td>${vm.podeDecidir ? `<button type="button" class="linha-btn destaque" onclick="ctAssociarGrupo('${escapeAttr(g.k)}')">Associar</button>` : `<button type="button" class="linha-btn" onclick="ctAssociarGrupo('${escapeAttr(g.k)}')">Ver</button>`}</td></tr>`).join('')}</tbody>
      </table></div></div>`;
  const rodape = htmlRodapePaginado(f.pagina, PAG_POR_PAGINA, grupos.length, 'ctFilaPagina');
  const nota = sem
    ? `Empenhos de ${CT_NAT_CONTRATO.map(n => n.nome.toLowerCase()).join(', ')} (naturezas ${CT_NAT_CONTRATO.map(n => n.p.replace(/^(\d)(\d)(\d\d)(\d\d)$/, '$1.$2.$3.$4')).join(', ')}) cujo favorecido não tem contrato registrado no Tesouro Gerencial para a UG: pode ser um contrato que falta na base (registro no SIAFI) ou uma despesa sem contrato. A fila só aponta; não há o que associar.`
    : `Uma associação por UG e fornecedor: os empenhos sem ligação direta (processo) nem confirmada, e os contratos possíveis do fornecedor na UG, no período (e na vigência, quando há o ContratosGov). Quando há um só contrato conhecido, ele já vem escolhido no formulário — confira: a base pode não ter contratos antigos ou a compra pode ter sido fora do contrato. O que ficar sem escolha continua aqui.`;
  return `${seg}${filtros}${resumo}${tabela}${rodape}${ate}<p class="form-nota">${nota} Ligação por campos padronizados (UG, CNPJ, processo, período e natureza), nunca pela descrição.</p>`;
}
// caixa do fornecedor acima do formulário (como o resumo do grupo em "Associar pagamentos")
function htmlCtResumoGrupo(g, unidadeDe){
  return htmlCaixaDados({ titulo: 'Dados do fornecedor', linhas: [
    [['Fornecedor · CNPJ', `${escapeHtml(g.nome || '—')} · ${/^\d{14}$/.test(g.fav || '') ? `<span class="ct-doc">${escapeHtml(formatarCNPJ(g.fav))}</span>` : '-'}`],
     ['Unidade · UG executora', `${escapeHtml(ctNomeUG(g.ug, unidadeDe))} · <span class="ct-doc">${escapeHtml(g.ug)}</span>`]],
  ] });
}
// RAP: restos a pagar (empenho de anos anteriores) com os ícones da lista de Empenhos
// v6.42.1: exercício = seta para baixo em azul; restos a pagar = seta circular para a esquerda em laranja
const ICO_EXERCICIO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
const ICO_RAP = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/></svg>';
const htmlIcoRAP = e => e.exercicio
  ? `<span class="emp-ico ex" title="Empenho do exercício (${escapeAttr(String(ctAnoNE(e) || ''))}), não é restos a pagar">${ICO_EXERCICIO}</span>`
  : `<span class="emp-ico rap" title="Restos a pagar (empenho de ${escapeAttr(String(ctAnoNE(e) || 'ano anterior'))})">${ICO_RAP}</span>`;
const htmlLegendaRAP = () => `<li><span class="emp-ico rap">${ICO_RAP}</span>restos a pagar (empenho de anos anteriores)</li><li><span class="emp-ico ex">${ICO_EXERCICIO}</span>empenho do exercício</li>`;
// o formulário: "Aplicar a todos" e a tabela com todos os empenhos da associação, cada um com o seu contrato
function htmlCtAssociarGrupo(g){
  const nums = g.cands.map(ct => ct.num || ct.cc);
  const nomeCt = ct => { const n = ct.num || ct.cc; return nums.filter(x => x === n).length > 1 ? `${n} (${ct.cc})` : n; };
  const nesOrd = g.nes.slice().sort((a, b) => (b.e.exercicio - a.e.exercicio) || String(b.e.ne).localeCompare(String(a.e.ne)));
  const linha = n => {
    const e = n.e, v = ctValoresNE(e), ks = n.cands.map(ct => ct.ug + '|' + ct.cc), prov = n.via === 'provavel';
    return `<tr>
      <td><span class="mono ct-ne">${escapeHtml(TG.numeroCurtoNE(e.ne))}</span></td>
      <td class="ct-centro">${htmlIcoRAP(e)}</td>
      <td class="ct-centro"><span class="mono">${escapeHtml(formatarNatureza(e.natureza) || '—')}</span></td>
      <td class="num">${igValor(v.valor)}</td>
      <td class="num">${igValor(v.saldo)}</td>
      <td class="ct-centro">${htmlLinkPortalNE(e.ne, '')}</td>
      <td><select class="ct-fila-sel" data-ne="${escapeAttr(e.ne)}" data-cands="${escapeAttr(JSON.stringify(ks))}" data-valor="${v.valor}" aria-label="Contrato do empenho ${escapeAttr(TG.numeroCurtoNE(e.ne))}">
        <option value=""${prov ? '' : ' selected'}>Decidir depois</option>${n.cands.map((ct, i) => `<option value="${escapeAttr(ct.ug + '|' + ct.cc)}"${prov && i === 0 ? ' selected' : ''}>${escapeHtml(nomeCt(ct))}</option>`).join('')}<option value="-">Nenhum destes</option></select></td>
    </tr>`;
  };
  return `
    <div class="form-grid">
      <div class="form-field"><label for="ctTodos">Aplicar a todos</label>
        <select id="ctTodos" onchange="ctAplicarATodos(this.value)"><option value="">Escolher…</option>${g.cands.map(ct => `<option value="${escapeAttr(ct.ug + '|' + ct.cc)}">${escapeHtml(nomeCt(ct))}</option>`).join('')}<option value="-">Nenhum destes</option></select>
        <span class="ajuda">Preenche o contrato dos empenhos que o têm entre os possíveis. Grava só ao salvar.</span></div>
      <div class="form-field"><label>Como decidir</label><span class="ajuda ct-ajuda">RAP: <span class="emp-ico rap">${ICO_RAP}</span> restos a pagar (empenho de anos anteriores); <span class="emp-ico ex">${ICO_EXERCICIO}</span> empenho do exercício. ${g.cands.length === 1 ? 'Há um só contrato conhecido do fornecedor nesta UG: ele já vem escolhido. Troque por “Nenhum destes” se o empenho não for do contrato (compra fora dele ou contrato que falta na base).' : 'O fornecedor tem mais de um contrato possível nesta UG. Abra o empenho no Portal (↗) ou o seu detalhe para conferir o objeto.'} Empenhos em “Decidir depois” continuam na fila.</span></div>
    </div>
    <div class="form-field as-lista-campo"><label for="ctAssoc">Empenhos · ${igNum(g.nes.length)}</label>
    <div class="as-lista"><table class="zebra ct-emp ct-assoc" id="ctAssoc">
      <thead><tr><th>Empenho</th><th class="th-center ct-centro">RAP</th><th class="th-center ct-centro">Natureza da despesa</th><th class="num th-center">Valor</th><th class="num th-center">Saldo</th><th class="th-center ct-centro">Portal</th><th>Contrato</th></tr></thead>
      <tbody>${nesOrd.map(linha).join('')}</tbody></table></div></div>`;
}
// escolha do contrato de um empenho: dropdown (pré-selecionado no provável) + ✓ (grava). Usada na fila e no detalhe.
let ctEscolhaSeq = 0;
function htmlEscolhaContrato(ne, cands, nomeCt, preSel){
  const id = 'ctEsc' + (++ctEscolhaSeq), ks = JSON.stringify(cands.map(ct => ct.ug + '|' + ct.cc));
  const nome = nomeCt || (ct => ct.num || ct.cc);
  return `<span class="ct-escolha"><select id="${id}" class="ct-fila-sel" aria-label="Contrato do empenho ${escapeAttr(TG.numeroCurtoNE(ne))}">
      ${preSel && cands.length === 1 ? '' : '<option value="" selected>Escolher contrato…</option>'}${cands.map((ct, i) => `<option value="${escapeAttr(ct.ug + '|' + ct.cc)}"${preSel && i === 0 ? ' selected' : ''}>${escapeHtml(nome(ct))}</option>`).join('')}<option value="-">Nenhum destes</option></select><button type="button" class="ct-ic ct-ic-sim" onclick="ctEscolherContrato('${escapeAttr(ne)}', '${escapeAttr(ks)}', '${id}')" title="Gravar a escolha" aria-label="Gravar a escolha do contrato">✓</button></span>`;
}
// sem contrato: uma linha por UG + fornecedor, com os empenhos
function htmlCtFilaSem(grupos, vm){
  const linha = g => {
    const nes = g.nes.slice().sort((a, b) => String(b.ne).localeCompare(String(a.ne)));
    const lista = nes.slice(0, 4).map(e => `<button type="button" class="link-tabela" onclick="igVerNE('${escapeAttr(e.ne)}')">${escapeHtml(TG.numeroCurtoNE(e.ne))}</button>`).join(' ') + (nes.length > 4 ? ` <span class="muted">+${nes.length - 4}</span>` : '');
    return `<tr>
      <td class="desc-cell"><b>${escapeHtml(g.nome || 'Fornecedor')}</b></td>
      <td class="ct-doc">${/^\d{14}$/.test(g.fav || '') ? escapeHtml(formatarCNPJ(g.fav)) : '-'}</td>
      <td>${escapeHtml(nomeUnidadeCurto(nomeUnidade(vm.unidadeDe(g.ug))) || 'UG ' + g.ug)}</td>
      <td>${g.nats.map(escapeHtml).join('<br>')}</td>
      <td class="ct-fila-nes">${lista}</td>
      <td class="num">${fmtBRLCell(g.valor)}</td></tr>`;
  };
  return `<div class="panel ct-emp-wrap"><table class="sem-ordenacao ct-emp ct-fila-semtab">
    <thead><tr><th>Fornecedor</th><th>CNPJ</th><th>Unidade</th><th>Natureza da despesa</th><th>Empenhos</th><th class="num th-center">Valor</th></tr></thead>
    <tbody>${grupos.map(linha).join('')}</tbody></table></div>`;
}
