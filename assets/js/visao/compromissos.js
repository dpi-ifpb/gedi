/* ================= Compromissos a pagar — HTML (v6.51) =================
 * Financeiro → Compromissos a pagar: o que foi liquidado e ainda não foi pago ou recolhido (relatório "Compromissos a
 * pagar" do Tesouro Gerencial). Cartões de vencimento (do líquido), alertas que filtram, grupos, filtros, busca pela nota
 * fiscal (e documento hábil, processo, empenho, credor), a tabela e a conferência com o liquidado a pagar da execução.
 * Pessoa física: só o CPF mascarado.
 */
const htmlSemCompromissos = () => `<div class="state-box"><h3>Sem compromissos importados</h3>
  <p>Os compromissos vêm do relatório "Compromissos a pagar" do Tesouro Gerencial (Integrações → Tesouro Gerencial), enviado todo dia por e-mail.</p></div>`;
const cpCredor = l => /^\*\*\*/.test(l.credor) ? `<span class="ct-doc">${escapeHtml(l.credor)}</span> · pessoa física`
  : `${escapeHtml(l.credorNome || '—')}${l.credor ? `<div class="fase-pct ct-doc">${escapeHtml(l.credor.length === 14 ? formatarCNPJ(l.credor) : l.credor.length === 6 ? 'UG ' + l.credor : l.credor)}</div>` : ''}`;
const cpCurto = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t;
const cpChipSit = s => `<span class="cp-sit cp-sit-${s.id}">${escapeHtml(s.nome)}</span>`;
const cpNFs = nfs => {
  const l = String(nfs || '').split(' ').filter(Boolean);
  if(!l.length) return '<span class="muted">—</span>';
  const um = x => `<span class="cp-umanf">${escapeHtml(x)}</span>`;
  if(l.length <= 3) return l.map(um).join('');
  return `${l.slice(0, 2).map(um).join('')}<details class="cp-nfs"><summary>mais ${l.length - 2} notas</summary>${l.slice(2).map(um).join('')}</details>`;
};
function cpEmpenhoCel(l, vm){
  const lk = ne => `<button type="button" class="link-tabela mono" onclick="igVerNE('${escapeAttr(ne)}')" title="Abrir o empenho">${escapeHtml(TG.numeroCurtoNE(ne))}</button>`;
  const ct = ne => (vm.contratos && vm.contratos.get(ne) || []).map(x => `<div class="fase-pct">contrato <button type="button" class="link-tabela" onclick="ctAbrirDeFora('${escapeAttr(x.ct.ug + '|' + x.ct.cc)}')">${escapeHtml(x.ct.num || x.ct.cc)}</button></div>`).join('');
  if(l.rateio){
    const p = cpPartes(l);
    return `<span class="cp-rateio" title="Retenção do documento: dividida entre os empenhos na proporção do líquido">retenção do documento</span>${p.map(x => `<div class="fase-pct">${lk(x.ne)} ≈ ${igValor(x.valor)}</div>`).join('')}`;
  }
  if(!l.ne) return '<span class="muted">sem empenho</span>';
  return lk(l.ne) + ct(l.ne);
}
function htmlCompromissos(vm){
  const { f, r, rg, lote } = vm;
  const opt = (lista, val) => lista.map(([v, t]) => `<option value="${escapeAttr(v)}"${String(val) === String(v) ? ' selected' : ''}>${escapeHtml(t)}</option>`).join('');
  const card = (cls, rot, v, n, sub, filtro) => `<button type="button" class="kpi-card cp-card ${cls}${f.situacao === filtro ? ' ativo' : ''}" onclick="cpFiltro('situacao', '${f.situacao === filtro ? '' : filtro}')" aria-pressed="${f.situacao === filtro}">
      <div class="kpi-label">${rot}</div><div class="kpi-value">${fmtBRL(v)}</div><div class="kpi-sub">${igNum(n)} compromisso${n === 1 ? '' : 's'}${sub ? ' · ' + sub : ''}</div></button>`;
  const faixas = CP_FAIXAS.filter(x => r.faixas[x.id].n).map(x => `${x.nome}: ${fmtBRL(r.faixas[x.id].v)}`).join(' · ');
  const linha = l => { const s = cpSituacao(l, vm.hoje); return `<tr class="cp-${l.comp}">
    <td>${igData(l.venc)}<div>${cpChipSit(s)}</div></td>
    <td>${escapeHtml(nomeUnidadeCurto(nomeUnidade(vm.unidadeDe(l)) || '') || 'UG ' + l.ug)}</td>
    <td class="mono">${escapeHtml(l.dh.slice(11))}<div class="fase-pct">${escapeHtml(CP_COMP[l.comp] || '')}${l.real ? ' · ' + escapeHtml(CP_REAL[l.real] || l.real) : ''}</div>${l.processo ? `<div class="fase-pct cp-proc" title="Processo">${escapeHtml(l.processo)}</div>` : ''}</td>
    <td><span class="mono">${escapeHtml(l.sit)}</span><div class="fase-pct cp-sitnome" title="${escapeAttr(capitalizarNome(l.sitNome || ''))}">${escapeHtml(cpCurto(capitalizarNome(l.sitNome || ''), 48))}</div></td>
    <td class="desc-cell">${cpCredor(l)}</td>
    <td class="cp-nf mono">${cpNFs(l.nfs)}</td>
    <td>${cpEmpenhoCel(l, vm)}</td>
    <td class="num">${igValor(l.valor)}</td></tr>`; };
  const grupos = CP_GRUPOS.filter(g => rg.grupos[g.id].n).map(g => `<button type="button" class="ct-alerta cp-grupo${f.grupo === g.id ? ' ativo' : ''}" aria-pressed="${f.grupo === g.id}" onclick="cpFiltro('grupo', '${f.grupo === g.id ? '' : g.id}')" title="${escapeAttr(g.nota)}"><b>${fmtBRL(rg.grupos[g.id].v)}</b> ${escapeHtml(g.nome)}</button>`).join('');
  return `
    <div class="aviso-box discreto"><span>Situação no dia do relatório (${igData(vm.hoje)}): compromissos de documentos hábeis pendentes de realização, de todos os anos. Os vencimentos são contados até esse dia. Retenções e encargos vencem em outra data, que o relatório não traz: aparecem como "a recolher". Valores em R$.</span></div>
    <div class="kpi-row cp-cards">
      ${card('cp-vencido', 'Vencidos', r.vencido.v, r.vencido.n, '', 'vencido')}
      ${card('cp-hoje', 'Vencem no dia', r.hoje.v, r.hoje.n, '', 'hoje')}
      ${card('cp-semana', 'Nos próximos 7 dias', r.semana.v, r.semana.n, '', 'semana')}
      ${card('cp-recolher', 'Retenções e encargos a recolher', r.recolher.v, r.recolher.n, '', 'recolher')}
    </div>
    ${faixas ? `<p class="form-nota cp-faixas">Vencidos por atraso: ${faixas}.</p>` : ''}
    ${r.mora.n ? `<div class="ct-alertas"><span class="ct-alertas-rot">Atenção</span><button type="button" class="ct-alerta cp-mora${f.mora ? ' ativo' : ''}" onclick="cpFiltro('mora', ${f.mora ? 'false' : 'true'})"><b>${igNum(r.mora.n)}</b> compromisso(s) de juros e encargos de mora · ${fmtBRL(r.mora.v)}</button></div>` : ''}
    <div class="ct-alertas" role="group" aria-label="Grupos"><span class="ct-alertas-rot">Grupos</span>${grupos}</div>
    <div class="filter-bar" id="cpFiltros" data-imprimir="cpPdf">
      <div class="filter-field filter-field-largo"><label for="cpBusca">Buscar</label><input id="cpBusca" autocomplete="off" placeholder="Nota fiscal, documento hábil, processo, empenho, credor ou CNPJ" value="${escapeAttr(f.busca)}" oninput="cpBuscar(this)"></div>
      <div class="filter-field"><label for="cpUnidade">Unidade</label><select id="cpUnidade" onchange="cpFiltro('unidade', this.value)"><option value="">Todas</option>${opt(vm.unidades.map(u => [u, nomeUnidadeCurto(nomeUnidade(u))]), f.unidade)}</select></div>
      <div class="filter-field"><label for="cpSituacao">Vencimento</label><select id="cpSituacao" onchange="cpFiltro('situacao', this.value)"><option value="">Todos</option>${opt([['vencido', 'Vencidos'], ['hoje', 'Vencem no dia'], ['semana', 'Próximos 7 dias'], ['proximos', 'No dia e nos próximos 7 dias'], ['aVencer', 'Depois de 7 dias'], ['recolher', 'A recolher']], f.situacao)}</select></div>
      <div class="filter-field"><label for="cpComp">Tipo</label><select id="cpComp" onchange="cpFiltro('comp', this.value)"><option value="">Todos</option>${opt(Object.entries(CP_COMP), f.comp)}</select></div>
      <div class="filter-field"><label for="cpTipoDH">Documento hábil</label><select id="cpTipoDH" onchange="cpFiltro('tipoDH', this.value)"><option value="">Todos</option>${opt(vm.tiposDH.map(t => [t, t]), f.tipoDH)}</select></div>
      <button type="button" class="filter-clear" onclick="cpLimpar()">Limpar filtros</button>
    </div>
    <div class="result-count">${igNum(vm.total)} compromisso(s) · ${fmtBRL(vm.totalValor)}${f.grupo ? ' · ' + escapeHtml(CP_GRUPO_NOME[f.grupo]) : f.busca ? ' · em todos os grupos' : ' · sem regularizações e pendências de anos anteriores (nos grupos acima)'}</div>
    <div class="panel"><div class="tabela-wrap"><table class="cp-tabela sem-ordenacao">
      <thead><tr><th>Vencimento</th><th>Unidade</th><th>Documento hábil · processo</th><th>Situação</th><th>Credor</th><th>Nota fiscal</th><th>Empenho</th><th class="num">Valor</th></tr></thead>
      <tbody>${vm.linhas.map(linha).join('') || '<tr><td colspan="8" class="muted">Nenhum compromisso nos filtros.</td></tr>'}</tbody>
    </table></div></div>
    ${htmlRodapePaginado(vm.pagina, PAG_POR_PAGINA, vm.total, 'cpPagina')}
    <div id="cpConferencia">${vm.conf ? htmlCpConferencia(vm.conf) : ''}</div>`;
}
// conferência com a execução (liquidado a pagar por empenho ou por conjunto de empenhos)
function htmlCpConferencia(c){
  if(c.carregando) return '<p class="form-nota">Conferindo com as Execuções…</p>';
  if(!c.r) return `<p class="form-nota">Sem o relatório de Execuções de ${c.ano} para conferir.</p>`;
  const r = c.r, dif = cpSoma(r.totalEx, -r.totalCp);
  const lk = ne => `<button type="button" class="link-tabela mono" onclick="igVerNE('${escapeAttr(ne)}')">${escapeHtml(TG.numeroCurtoNE(ne))}</button>`;
  const obs = { soExecucao: 'só na execução', soCompromissos: 'só nos compromissos', diferente: '' };
  const lin = x => `<tr><td>${lk(x.ne)}${x.conjunto ? `<div class="fase-pct">e mais ${x.nes.length - 1} empenho(s) ligados por retenções divididas</div>` : `<div class="fase-pct">UG ${escapeHtml(x.ne.slice(0, 6))}</div>`}</td>
    <td class="num">${igValor(x.execucao)}</td><td class="num">${igValor(x.compromissos)}</td><td class="num">${igValor(x.dif)}</td><td>${obs[x.tipo]}</td></tr>`;
  return `<details class="cp-conf panel">
    <summary><b>Conferência com as Execuções</b> · ${igNum(r.empenhosIguais)} empenho(s) iguais, ${igNum(r.itens.length)} com diferença · execução até ${igData(c.ate)}: ${fmtBRL(r.totalEx)} liquidados a pagar; compromissos: ${fmtBRL(r.totalCp)}${Math.abs(dif) >= 0.005 ? ` (diferença ${fmtBRL(dif)})` : ''}</summary>
    <p class="form-nota">Liquidado a pagar na execução × compromissos (líquido, retenções e encargos), por empenho. Quando uma retenção é dividida entre os empenhos de um documento (a folha, por exemplo), esses empenhos são conferidos juntos. A execução vai até o dia anterior ao relatório de compromissos: o que foi liquidado ou pago no dia aparece como diferença. Compromissos sem empenho (regularizações): ${fmtBRL(r.semEmpenho)}.</p>
    <div class="tabela-wrap"><table class="sem-ordenacao"><thead><tr><th>Empenho</th><th class="num">Execução</th><th class="num">Compromissos</th><th class="num">Diferença</th><th>Observação</th></tr></thead>
    <tbody>${r.itens.slice(0, 50).map(lin).join('') || '<tr><td colspan="5" class="muted">Nenhuma diferença.</td></tr>'}</tbody></table></div>
    ${r.itens.length > 50 ? `<p class="form-nota">As 50 maiores diferenças de ${igNum(r.itens.length)}.</p>` : ''}
  </details>`;
}
