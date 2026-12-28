/* ================= Panorama Financeiro (v6.47) =================
 * Restos a pagar (do relatório Execuções) e contratos (contas de controle do Tesouro Gerencial), no estilo do Panorama
 * da Assistência Estudantil: blocos (.bento .bt) com medidor, anel, barras, colunas e meses, além dos números. Os blocos
 * clicáveis abrem os desdobramentos (RAP Parados, Contratos), cada um com o próprio título. */
const pfMi = v => asMi(v);
// a barra "para onde foi o inscrito": pago, a pagar, a liquidar e cancelado, em % do inscrito
const PF_PARTES = [['pago', 'Pago', 'pf-pago'], ['aPagar', 'A pagar', 'pf-apagar'], ['aLiquidar', 'A liquidar', 'pf-aliquidar'], ['cancelado', 'Cancelado', 'pf-cancelado']];
/* Organização (v6.47), padrão dos panoramas: sem títulos de nível 2. Com um tema só (ou poucos blocos), tudo junto num
 * bento; com mais temas, abas numa caixa à direita (na altura dos itens, acompanhando a rolagem; no celular, em cima),
 * sempre com a aba Principal: os blocos sensíveis (alertas) e um resumo de cada tema, que abre a aba dele. Os blocos
 * sensíveis ficam só na Principal. Cada bloco diz o tema no próprio título ("RAP…", "Contratos…"). */
function pfBlocos(vm){
  const { r, ct, ano } = vm, B = {};
  if(r && r.n){
    const base = r.inscrito || 1, pctPago = r.inscrito ? r.pago / r.inscrito * 100 : 0, f = faixaExecucao(pctPago);
    const partes = PF_PARTES.map(([k, rot, cls]) => ({ k, rot, cls, valor: Math.max(0, r[k]), pct: Math.max(0, r[k]) / base * 100 }));
    const barra = `<div class="bt-tipos-barra pf-barra" role="img" aria-label="${escapeAttr(partes.map(p => `${p.rot}: ${asP0(p.pct)}`).join('; '))}">${partes.filter(p => p.pct >= .05).map(p =>
        `<span class="${p.cls}" style="flex-basis:${p.pct.toFixed(2)}%" title="${escapeAttr(`${p.rot}: ${fmtBRL(p.valor)} (${asP0(p.pct)})`)}">${p.pct >= 9 ? Math.round(p.pct) + '%' : ''}</span>`).join('')}</div>`;
    B.rapMedidor = `<section class="bt bt-c4 bt-r2 bt-exec bt-exec-${f}">
      <div class="bt-cab"><h3>RAP pagos</h3><span class="bt-mini">inscrito ${pfMi(r.inscrito)}</span></div>
      <div class="bt-medidor-caixa">${svgMedidor(pctPago)}<div class="bt-medidor-txt"><b>${asP0(pctPago)}</b><span>do inscrito já pago</span></div></div>
      <div class="bt-eixo"><span>0%</span><span class="bt-chip bt-chip-exec">${pfMi(r.pago)} de ${pfMi(r.inscrito)}</span><span>100%</span></div>
      <dl class="bt-lista"><div><dt>Inscrito</dt><dd>${pfMi(r.inscrito)}</dd></div><div><dt>Pago</dt><dd>${pfMi(r.pago)}</dd></div><div><dt>Cancelado</dt><dd>${pfMi(r.cancelado)}</dd></div></dl>
      <div class="bt-pares">
        <div class="bt-par"><div class="bt-par-cab"><span>A liquidar</span><span class="bt-chip">${asP0(r.aLiquidar / base * 100)}</span></div><b>${pfMi(r.aLiquidar)}</b><small>${igNum(r.nALiquidar)} empenhos</small></div>
        <div class="bt-par"><div class="bt-par-cab"><span>A pagar</span><span class="bt-chip">${asP0(r.aPagar / base * 100)}</span></div><b>${pfMi(r.aPagar)}</b><small>liquidado, não pago</small></div>
      </div></section>`;
    B.rapPartes = `<section class="bt bt-c5">
      <div class="bt-cab"><h3>RAP: para onde foi o inscrito</h3><span class="bt-mini">${igNum(r.n)} empenhos</span></div>${barra}
      <div class="pf-partes">${partes.map(p => `<div class="bt-tipo"><div class="bt-tipo-rot"><i class="${p.cls}"></i>${p.rot}</div><b>${pfMi(p.valor)}</b></div>`).join('')}</div></section>`;
    // resumo do tema (aba Principal): o a liquidar e a barra do inscrito; abre a aba Restos a Pagar
    B.rapResumo = `<section class="bt bt-c6 pnp-clica pan-bt-ir" role="button" tabindex="0" onclick="pfAba('rap')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pfAba('rap')}">
      <div class="bt-cab"><h3>Restos a pagar</h3><span class="bt-mini">inscrito ${pfMi(r.inscrito)} · ${igNum(r.n)} empenhos</span></div>
      <div class="bt-num">${pfMi(r.aLiquidar)} <span class="pf-num-rot">a liquidar</span></div>${barra}
      <div class="bt-sub">${asP0(pctPago)} do inscrito já pago · a pagar ${pfMi(r.aPagar)}</div><div class="pnp-ver">Ver os restos a pagar ›</div></section>`;
    const P = r.parados;
    B.rapParados = panBt({ tela: 'rapParados', fn: 'pfIr', rotulo: 'RAP Parados', valor: igNum(P.n),
      extra: `<div class="pf-parado-valor">empenho${P.n === 1 ? '' : 's'} · ${pfMi(P.saldo)} <span>a liquidar</span></div>`,
      sub: `sem liquidação em ${ano}, com empenho de ${ano} do mesmo processo já liquidando · ${igNum(P.fornecedores)} fornecedor${P.fornecedores === 1 ? '' : 'es'}`,
      ir: 'Ver os pares', cls: P.n ? 'pan-alerta' : '', col: 'bt-c3' });
    let anos = r.porAno.slice().reverse();
    if(anos.length > 5){ const velhos = anos.slice(0, anos.length - 4); anos = [{ ano: `até ${velhos[velhos.length - 1].ano}`, valor: velhos.reduce((s, a) => s + a.valor, 0), n: velhos.reduce((s, a) => s + a.n, 0) }, ...anos.slice(-4)]; }
    const maxA = Math.max(...anos.map(a => a.valor), 1);
    B.rapAnos = `<section class="bt bt-c5 bt-cor bt-gasto">
      <div class="bt-cab"><h3>RAP a liquidar por ano do empenho</h3><span class="bt-mini">${pfMi(r.aLiquidar)}</span></div>
      <div class="bt-cols">${anos.map(a => `<div class="bt-col" title="${escapeAttr(`${a.ano}: ${fmtBRL(a.valor)} · ${a.n} empenhos`)}">
        <small>${a.n}</small><div class="bt-col-trilho"><div class="bt-col-barra ${a.ano === anos[anos.length - 1].ano ? 'cheia' : ''}" style="height:${Math.max(8, a.valor / maxA * 100).toFixed(0)}%"><span>${pfMi(a.valor).replace('R$ ', '')}</span></div></div>
        <em>${a.ano}</em></div>`).join('')}</div></section>`;
    const pSem = r.aLiquidar ? r.semMov.valor / r.aLiquidar * 100 : 0;
    B.rapSemMov = `<section class="bt bt-c3 bt-escuro">
      <div class="bt-cab"><h3>RAP sem movimento em ${ano}</h3></div>
      <div class="bt-anel-caixa">${svgAnel(pSem, '#E8988A')}<div class="bt-anel-txt"><b>${asP0(pSem)}</b><span>${pfMi(r.semMov.valor)}</span></div></div>
      <div class="bt-sub bt-centro">do a liquidar · ${igNum(r.semMov.n)} empenhos sem liquidação, pagamento nem cancelamento</div></section>`;
    const maxM = Math.max(...r.porMes.map(m => m.pago), 1), ult = r.porMes.length - 1;
    B.rapMeses = `<section class="bt bt-c6">
      <div class="bt-cab"><h3>RAP pagos por mês</h3><span class="bt-mini">liquidado no mês, na dica</span></div>
      <div class="bt-meses">${r.porMes.map((m, i) => `<div class="bt-mes" title="${escapeAttr(`${nomeMes(m.mes)}: pago ${fmtBRL(m.pago)} · liquidado ${fmtBRL(m.liquidado)}`)}"><small>${pfCurto(m.pago)}</small><div class="bt-mes-trilho"><i class="${i === ult ? 'atual' : ''}" style="height:${Math.max(6, m.pago / maxM * 100).toFixed(0)}%"></i></div><em>${nomeMes(m.mes).slice(0, 3)}</em></div>`).join('')}</div></section>`;
    const unis = r.porUnidade.slice(0, 8), maxU = Math.max(...unis.map(u => u.valor), 1);
    B.rapUnidades = `<section class="bt bt-c6 pf-cats">
      <div class="bt-cab"><h3>RAP a liquidar por unidade</h3><span class="bt-mini">${unis.length < r.porUnidade.length ? `as ${unis.length} maiores` : 'valor e empenhos'}</span></div>
      <div class="bt-bens">${unis.map(u => `<div class="bt-ben${u.unidade ? '' : ' sem'}"><div class="bt-ben-r"><span>${escapeHtml(nomeUnidadeCurto(nomeUnidade(u.unidade)) || 'Sem unidade identificada')}</span><b>${pfMi(u.valor)} · ${igNum(u.n)}</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(3, u.valor / maxU * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></section>`;
  }
  if(ct){
    const c = ct.r, tot = c.executado + c.aExecutar, pctEx = tot ? c.executado / tot * 100 : 0, a = ct.base.ano;
    B.ctAExecutar = panBt({ tela: 'contratos', fn: 'pfIr', rotulo: 'Contratos a executar', valor: fmtBRL(c.aExecutar), sub: `saldo de ${igNum(c.ativos)} dos ${igNum(c.contratos)} contratos`, ir: 'Por categoria', cls: 'bt-cor', col: 'bt-c3' });
    B.ctExecutado = `<section class="bt bt-c3 bt-escuro pnp-clica pan-bt-ir" role="button" tabindex="0" onclick="pfIr('contratos')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pfIr('contratos')}">
      <div class="bt-cab"><h3>Contratos executados em ${a}</h3></div>
      <div class="bt-anel-caixa">${svgAnel(pctEx, '#7FC487')}<div class="bt-anel-txt"><b>${asP0(pctEx)}</b><span>${pfMi(c.executado)}</span></div></div>
      <div class="bt-sub bt-centro">do executado + a executar</div></section>`;
    B.ctResumo = `<section class="bt bt-c6 pnp-clica pan-bt-ir" role="button" tabindex="0" onclick="pfAba('contratos')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();pfAba('contratos')}">
      <div class="bt-cab"><h3>Contratos</h3><span class="bt-mini">${igNum(c.contratos)} contratos · até ${ctMesLongo(ct.base.ate, a)}</span></div>
      <div class="bt-num">${pfMi(c.aExecutar)} <span class="pf-num-rot">a executar</span></div>
      <div class="bt-tipos-barra pf-barra"><span class="pf-pago" style="flex-basis:${pctEx.toFixed(2)}%" title="${escapeAttr(`Executado em ${a}: ${fmtBRL(c.executado)}`)}">${pctEx >= 9 ? Math.round(pctEx) + '%' : ''}</span><span class="pf-cancelado" style="flex-basis:${(100 - pctEx).toFixed(2)}%" title="${escapeAttr(`A executar: ${fmtBRL(c.aExecutar)}`)}">${100 - pctEx >= 9 ? Math.round(100 - pctEx) + '%' : ''}</span></div>
      <div class="bt-sub">executado em ${a} ${pfMi(c.executado)} · saldo de ${igNum(c.ativos)} contratos</div><div class="pnp-ver">Ver os contratos ›</div></section>`;
    B.ctParados = panBt({ tela: 'contratos', fn: 'pfIr', rotulo: 'Contratos parados', valor: igNum(ct.parados.n), extra: `<div class="pf-parado-valor">contratos · ${pfMi(ct.parados.valor)} <span>a executar</span></div>`, sub: 'executaram no ano e estão há 3 meses ou mais sem execução', ir: 'Ver', cls: ct.parados.n ? 'pan-alerta' : '', col: 'bt-c3' });
    B.ctSemAno = panBt({ tela: 'contratos', fn: 'pfIr', rotulo: `Contratos sem execução em ${a}`, valor: igNum(ct.semAno.n), extra: `<div class="pf-parado-valor">contratos · ${pfMi(ct.semAno.valor)} <span>a executar</span></div>`, sub: `${igNum(ct.semAno.antigos)} de anos anteriores: saldos a conferir`, ir: 'Ver', cls: ct.semAno.n ? 'pan-alerta' : '', col: 'bt-c3' });
    const ms = c.porMes, maxC = Math.max(...ms.map(m => m.executado), 1), ultC = ms.length - 1;
    B.ctMeses = `<section class="bt bt-c7">
      <div class="bt-cab"><h3>Contratos: executado por mês</h3><span class="bt-mini">a executar no fim do mês, na dica</span></div>
      <div class="bt-meses">${ms.map((m, i) => `<div class="bt-mes" title="${escapeAttr(`${nomeMes(m.mes)}: executado ${fmtBRL(m.executado)} · a executar ${fmtBRL(m.aExecutar)}`)}"><small>${pfCurto(m.executado)}</small><div class="bt-mes-trilho"><i class="${i === ultC ? 'atual' : ''}" style="height:${Math.max(6, m.executado / maxC * 100).toFixed(0)}%"></i></div><em>${nomeMes(m.mes).slice(0, 3)}</em></div>`).join('')}</div></section>`;
    const cats = c.porCategoria.slice().sort((x, y) => y.aExecutar - x.aExecutar).slice(0, 6), maxK = Math.max(...cats.map(x => x.aExecutar), 1);
    B.ctCats = `<section class="bt bt-c5 pf-cats">
      <div class="bt-cab"><h3>Contratos a executar por categoria</h3><span class="bt-mini">valor e contratos</span></div>
      <div class="bt-bens">${cats.map(x => `<div class="bt-ben"><div class="bt-ben-r"><span>${escapeHtml(x.nome)}</span><b>${pfMi(x.aExecutar)} · ${igNum(x.contratos)}</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(3, x.aExecutar / maxK * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></section>`;
  }
  return B;
}
const pfCurto = v => v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : Math.round(v / 1e3).toLocaleString('pt-BR') + ' mil';
// as abas: Principal sempre primeiro; os temas depois
const PF_ABAS = [['principal', 'Principal'], ['rap', 'Restos a Pagar'], ['contratos', 'Contratos']];
function htmlPanoramaFin(vm){
  const B = pfBlocos(vm), junta = ks => ks.map(k => B[k]).filter(Boolean).join('');
  if(!Object.keys(B).length) return `<div class="aviso-box discreto"><p>Sem restos a pagar nem contratos importados para ${vm.ano}. As importações ficam em Integrações.</p></div>`;
  const temRap = !!B.rapMedidor, temCt = !!B.ctAExecutar;
  // um tema só: tudo junto, sem abas
  if(!(temRap && temCt)) return `<div class="bento pf-bento">${junta(['rapParados', 'rapSemMov', 'rapMedidor', 'rapPartes', 'rapAnos', 'rapMeses', 'rapUnidades', 'ctParados', 'ctSemAno', 'ctAExecutar', 'ctExecutado', 'ctMeses', 'ctCats'])}</div>`;
  const aba = PF_ABAS.some(([id]) => id === vm.aba) ? vm.aba : 'principal';
  const nav = `<nav class="pf-nav" role="tablist" aria-label="Temas do Panorama Financeiro">${PF_ABAS.map(([id, rot]) => `<button type="button" role="tab" class="pf-nav-b ${aba === id ? 'ativa' : ''}" aria-selected="${aba === id}" onclick="pfAba('${id}')">${rot}</button>`).join('')}</nav>`;
  // nas abas dos temas, larguras próprias para a grade fechar sem vãos
  const larg = (k, c) => B[k] ? B[k].replace(/\bbt-c\d+\b/, c) : '';
  const corpo = aba === 'rap' ? [B.rapMedidor, larg('rapPartes', 'bt-c8'), larg('rapAnos', 'bt-c8'), B.rapMeses, B.rapUnidades].filter(Boolean).join('')
    : aba === 'contratos' ? [larg('ctAExecutar', 'bt-c6'), larg('ctExecutado', 'bt-c6'), B.ctMeses, B.ctCats].filter(Boolean).join('')
    : junta(['rapParados', 'rapSemMov', 'ctParados', 'ctSemAno', 'rapResumo', 'ctResumo']);   // Principal: os sensíveis e um resumo de cada tema
  return `<div class="pf-layout">${nav}<div class="bento pf-bento pf-aba-${aba}">${corpo}</div></div>`;
}

/* ---------------- RAP Parados (desdobramento dos restos a pagar) ----------------
 * Um grupo por processo (favorecido, UG, natureza, ação e processo iguais): os restos a pagar parados e os empenhos do
 * exercício que estão liquidando, lado a lado. O valor de cada empenho vai na dica; o total do grupo, na coluna. */
function htmlPfRapParados(vm, r, F){
  const ano = vm.ano, b = (F.busca || '').trim().toLowerCase();
  const unidades = [...new Set(r.grupos.map(g => g.unidade).filter(Boolean))].sort((x, y) => nomeUnidade(x).localeCompare(nomeUnidade(y), 'pt-BR'));
  const gs = r.grupos.filter(g => (!F.uni || g.unidade === F.uni) && (!b || [g.favorecidoNome, g.processo, g.acao, ...g.parados.map(e => e.ne), ...g.novos.map(e => e.ne)].join(' ').toLowerCase().includes(b)));
  const t = { n: gs.reduce((s, g) => s + g.parados.length, 0), saldo: gs.reduce((s, g) => s + g.saldo, 0), novos: gs.reduce((s, g) => s + g.novos.length, 0), liq: gs.reduce((s, g) => s + g.liquidadoNovos, 0) };
  const ne = (e, dica) => `<div class="rpp-ne"><button type="button" class="link-tabela" onclick="igVerNE('${e.ne}')" title="${escapeAttr(dica)}">${escapeHtml(TG.numeroCurtoNE(e.ne))}</button></div>`;
  const linha = g => `<tr>
      <td class="desc-cell"><b>${escapeHtml(g.favorecidoNome || '—')}</b></td>
      <td class="mono rpp-proc">${escapeHtml(g.processo || '—')}</td>
      <td class="mono emp-uni" title="${escapeAttr(g.uniDica)}">${escapeHtml(g.uniCod)}</td>
      <td class="mono" title="${escapeAttr(g.naturezaNome)}">${escapeHtml(formatarNatureza(g.natureza))}</td>
      <td class="mono">${escapeHtml(g.acao)}</td>
      <td class="rpp-lista">${g.parados.map(e => ne(e, `Resto a pagar de ${e.anoNE} · saldo a liquidar ${fmtBRL(e.saldoNE)} · último movimento ${e.ultimoDia ? igData(e.ultimoDia) : '—'}`)).join('')}</td>
      <td class="num"><b>${igNumFmt(g.saldo)}</b></td>
      <td class="rpp-lista">${g.novos.map(e => ne(e, `Empenho de ${ano} · liquidado ${fmtBRL(e.liquidado)} · empenhado ${fmtBRL(e.empenhado)}`)).join('')}</td>
      <td class="num">${igNumFmt(g.liquidadoNovos)}</td></tr>`;
  const sel = (v, rot) => `<option value="${escapeAttr(v)}"${v === (F.uni || '') ? ' selected' : ''}>${escapeHtml(rot)}</option>`;
  return `<p class="texto-n2">Restos a pagar de anos anteriores <b>sem nenhuma liquidação em ${ano}</b>, enquanto um empenho de ${ano} do <b>mesmo processo</b> — mesmo favorecido, UG executora, natureza da despesa e ação — já está sendo liquidado. É um indício a verificar: o empenho antigo ainda será usado ou deveria ser cancelado?</p>
    <div class="filter-bar rpp-filtros">
      <div class="filter-field ig-busca"><label for="rppBusca">Buscar</label><input id="rppBusca" type="search" value="${escapeAttr(F.busca || '')}" placeholder="favorecido, processo, ação ou empenho" onchange="pfRapFiltro('busca', this.value)"></div>
      <div class="filter-field"><label for="rppUni">Unidade</label><select id="rppUni" onchange="pfRapFiltro('uni', this.value)">${sel('', 'Todas')}${unidades.map(u => sel(u, nomeUnidadeCurto(nomeUnidade(u)) || u)).join('')}</select></div>
    </div>
    <div class="result-count">${igNum(gs.length)} processo(s) · ${igNum(t.n)} resto(s) a pagar parado(s) · saldo a liquidar ${fmtBRL(t.saldo)} · ${igNum(t.novos)} empenho(s) de ${ano} com ${fmtBRL(t.liq)} liquidados</div>
    <div class="panel"><table class="ig-docs ig-emp rpp-tabela">
      <thead><tr><th>Favorecido</th><th>Processo</th><th>Unidade</th><th>Natureza da despesa</th><th>Ação</th><th>Restos a pagar parados</th><th class="num th-center">Saldo a liquidar</th><th>Empenhos de ${ano}</th><th class="num th-center">Liquidado em ${ano}</th></tr></thead>
      <tbody>${gs.map(linha).join('') || `<tr><td colspan="9" class="muted" style="padding:24px 26px;">Nenhum caso${F.uni || b ? ' nos filtros' : ''}.</td></tr>`}</tbody>
      ${gs.length ? `<tfoot><tr><td colspan="5">Total · ${igNum(gs.length)} processo(s)</td><td>${igNum(t.n)} empenho(s)</td><td class="num">${igNumFmt(t.saldo)}</td><td>${igNum(t.novos)} empenho(s)</td><td class="num">${igNumFmt(t.liq)}</td></tr></tfoot>` : ''}
    </table></div>`;
}
