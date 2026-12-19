/* ================= Visão · Obras, ObrasGov e Início =================
 * HTML das telas a partir do que o modelo (modelo/obras.js) calculou. Não grava e não guarda estado:
 * os cliques chamam funções do controle (controle/obras.js).
 */
const obPct = v => v == null ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const obData = v => v ? igData(dataISO(v)) : '—';
const obCard = (rotulo, valor, sub, cls, onclick) => onclick
  ? `<button type="button" class="kpi-card pan-card-ir ${cls || ''}" onclick="${onclick}"><div class="kpi-label">${rotulo}</div><div class="kpi-value">${valor}</div><div class="kpi-sub">${sub}</div></button>`
  : `<div class="kpi-card ${cls || ''}"><div class="kpi-label">${rotulo}</div><div class="kpi-value">${valor}</div><div class="kpi-sub">${sub}</div></div>`;
const chipSituacaoObra = s => `<span class="ig-chip ob-sit ob-sit-${(s || '').normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}">${escapeHtml(s || 'Sem situação')}</span>`;
const obBarra = (pct, cls) => pct == null ? '<span class="muted">—</span>'
  : `<div class="ob-barra" role="img" aria-label="${obPct(pct)}"><span class="ob-barra-trilho"><span class="ob-barra-cheio ${cls || ''}" style="width:${Math.max(0, Math.min(100, pct))}%"></span></span><span class="ob-barra-num">${obPct(pct)}</span></div>`;

/* ---------------- cards de cenário (tela de Obras e Início) ---------------- */
// extras (só no Panorama das Obras): { pago: html, atraso: html }, na ordem valores → alertas
function cardsObras(c, irPara, extras){
  const ir = irPara ? "switchPage('obras')" : null;
  const n = c.desatualizadas.length;
  extras = extras || {};
  return `
    ${obCard('Investido em obras em execução', fmtBRL(c.investido), `${c.emExecucao} ${c.emExecucao === 1 ? 'obra' : 'obras'} em execução · investimento previsto`, '', ir)}
    ${obCard('Execução física em valores', obPct(c.execPonderada == null ? null : c.execPonderada * 100), `${fmtBRL(c.executadoValor)} executados de ${fmtBRL(c.investido)}`, '', ir)}
    ${extras.pago || ''}${extras.atraso || ''}
    ${obCard(`Sem atualização há mais de ${OBRAS.DIAS_DESATUALIZADA} dias`, n ? `${n} ${n === 1 ? 'obra' : 'obras'}` : 'Nenhuma', n ? `${fmtBRL(c.desatualizadas.reduce((s, o) => s + (o.investimentoPrevisto || 0), 0))} em obras sem informação recente de execução` : 'todas as obras em execução foram atualizadas no ObrasGov', n ? 'pan-alerta' : '', ir)}`;
}

/* ---------------- mapa da Paraíba ---------------- */
// municípios do mapa (MAPA_PB, assets/js/dados/mapa-pb.js) + um marcador por obra, na cor da faixa de execução
const OB_COORD_REF = { 'João Pessoa': [-7.1153, -34.861], 'Campina Grande': [-7.2306, -35.8811], 'Patos': [-7.0177, -37.2747], 'Sousa': [-6.7515, -38.2311], 'Cajazeiras': [-6.8897, -38.5577], 'Monteiro': [-7.8836, -37.1263] };
// zoom = { k, x, y } (escala e deslocamento, em unidades do viewBox). Os marcadores e os textos mantêm o tamanho na tela
// ao aproximar (raio ÷ escala), para que obras próximas se separem.
// op = { rotulo, semInfo, pct(o) }: o que a cor mostra (a física do ObrasGov ou a financeira do Tesouro Gerencial)
function htmlMapaObras(lista, zoom, op){
  op = op || { rotulo: 'Execução física', semInfo: 'sem execução informada', pct: o => o.execucaoFisica };
  if(typeof MAPA_PB === 'undefined') return `<div class="state-box"><div class="spinner"></div><h3>Carregando o mapa…</h3></div>`;
  const M = MAPA_PB, comObra = new Set(lista.map(o => String(o.codIbge)));
  const z = zoom || { k: 1, x: 0, y: 0 };
  const visiveis = lista.filter(o => o.lat != null && o.lon != null);
  const semLocal = lista.length - visiveis.length;
  const mun = M.municipios.map(([cod, nome, d]) => `<path d="${d}" class="ob-mun${comObra.has(cod) ? ' ob-mun-obra' : ''}"><title>${escapeHtml(nome)}</title></path>`).join('');
  const refs = Object.keys(OB_COORD_REF).map(nome => {
    const [lat, lon] = OB_COORD_REF[nome], [x, y] = M.ponto(lon, lat);
    return `<text x="${x.toFixed(1)}" y="${(y + 26 / z.k).toFixed(1)}" data-y="${y.toFixed(1)}" class="ob-ref" style="font-size:${(15 / z.k).toFixed(2)}px">${escapeHtml(nome)}</text>`;
  }).join('');
  // dx, dy: afastamento na tela de obras que se sobrepõem — recalculado a cada zoom por obMapaAplicar (controle)
  const pos = visiveis.map(o => { const [x, y] = M.ponto(o.lon, o.lat); return { o, x, y, r: 7 + Math.min(9, Math.sqrt((o.investimentoPrevisto || 0) / 1e6) * 2.6), dx: 0, dy: 0 }; });
  // maiores primeiro, para os pequenos ficarem por cima
  const pins = pos.sort((a, b) => (b.o.investimentoPrevisto || 0) - (a.o.investimentoPrevisto || 0)).map(({ o, x, y, r, dx, dy }) => {
    const rot = `${o.nome || 'Obra'} · ${o.municipio || ''} · ${obPct(op.pct(o))} de ${op.rotulo.toLowerCase()}`;
    return `<g class="ob-pin ${o.faixa ? o.faixa.cls : 'of0'}${o.situacao === 'Paralisada' ? ' ob-pin-paralisada' : ''}" tabindex="0" role="button" aria-label="${escapeAttr(rot)}"
      onclick="obPinClique(event, '${escapeAttr(o.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();obAbrirObra('${escapeAttr(o.id)}')}">
      <circle cx="${(x + dx / z.k).toFixed(2)}" cy="${(y + dy / z.k).toFixed(2)}" r="${(r / z.k).toFixed(2)}" data-r="${r.toFixed(2)}" data-x="${x.toFixed(2)}" data-y="${y.toFixed(2)}" data-dx="${dx.toFixed(2)}" data-dy="${dy.toFixed(2)}"/><title>${escapeHtml(rot)}</title></g>`;
  }).join('');
  const leg = [...OBRAS.FAIXAS.map(f => `<span class="ob-leg"><i class="ob-leg-pt ${f.cls}"></i>${f.rotulo}</span>`),
    `<span class="ob-leg"><i class="ob-leg-pt of0"></i>${op.semInfo}</span>`,
    `<span class="ob-leg"><i class="ob-leg-pt of3 ob-leg-paralisada"></i>paralisada (contorno)</span>`].join('');
  return `<div class="panel ob-mapa-box">
      <div class="ob-mapa-cab"><span class="pan-graf-rot">${op.rotulo} · ${visiveis.length} ${visiveis.length === 1 ? 'obra' : 'obras'} no mapa${semLocal ? ` · ${semLocal} sem localização no ObrasGov` : ''}</span>
        <span class="pan-graf-rot ob-mapa-dica">tamanho = investimento previsto · clique numa obra para ver os dados</span></div>
      <div class="ob-mapa-area">
        <svg class="ob-mapa" id="obMapa" viewBox="-12 -12 ${M.largura + 24} ${M.altura + 24}" role="group" aria-label="Mapa da Paraíba com as obras do IFPB. Use os botões de zoom para aproximar."
          data-k="${z.k}"><g id="obMapaZoom" transform="translate(${z.x.toFixed(2)} ${z.y.toFixed(2)}) scale(${z.k})">${mun}${refs}${pins}</g></svg>
        <div class="ob-zoom" role="group" aria-label="Zoom do mapa">
          <button type="button" class="ob-zoom-b" onclick="obMapaZoomBotao(1.6)" aria-label="Aproximar" title="Aproximar">+</button>
          <button type="button" class="ob-zoom-b" onclick="obMapaZoomBotao(1 / 1.6)" aria-label="Afastar" title="Afastar"${z.k <= 1 ? ' disabled' : ''}>−</button>
          <button type="button" class="ob-zoom-b ob-zoom-rest" onclick="obMapaZoomRestaurar()" aria-label="Ver o estado inteiro" title="Ver o estado inteiro"${z.k <= 1 ? ' disabled' : ''}>⤢</button>
        </div>
      </div>
      <div class="ob-mapa-rodape"><div class="ob-legenda">${leg}</div>
        <span class="ob-mapa-ajuda">Aproxime com os botões, com duplo clique ou com <kbd>Ctrl</kbd> + rolagem (no celular, com dois dedos); arraste para mover.</span></div>
    </div>`;
}

/* ---------------- tela de Obras (Panorama das Obras) ---------------- */
const OB_FILTROS = [['execucao', 'Em execução', o => o.situacao === OBRAS.EM_EXECUCAO], ['paralisada', 'Paralisadas', o => o.situacao === 'Paralisada'],
  ['concluida', 'Concluídas', o => o.situacao === 'Concluída'], ['todas', 'Todas', () => true]];
// situação em uma letra (etiqueta antes do nome da obra); o nome completo fica na dica e para leitores de tela
const OB_SIT_LETRA = { 'Em execução': 'E', 'Paralisada': 'P', 'Cadastrada': 'C', 'Concluída': '✓', 'Cancelada': 'X', 'Inativada': 'I' };
const tagSituacaoObra = s => { const n = s || 'Sem situação';
  return `<span class="ob-sit-letra ob-sit-${n.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}" title="${escapeAttr(n)}" role="img" aria-label="${escapeAttr(n)}">${OB_SIT_LETRA[s] || '?'}</span>`; };
const obCardAtraso = c => { const n = c.atrasadas.length, e = c.entregaNoAno;
  return obCard('Obras em atraso', n ? `${n} ${n === 1 ? 'obra' : 'obras'}` : 'Nenhuma',
    `previsão de término vencida, sem conclusão · ${e.total} ${e.total === 1 ? 'obra deveria' : 'obras deveriam'} ser ${e.total === 1 ? 'entregue' : 'entregues'} em ${e.ano}${e.total ? ` (${e.concluidas} ${e.concluidas === 1 ? 'concluída' : 'concluídas'})` : ''}`, n ? 'pan-alerta' : ''); };
// vm = montarObras(...) + { filtro, comFinanceiro, fonte: { atualizadaEm, obras, execucao, calculadoEm } } (obras e execucao: situacaoDaFonte)
function htmlObras(vm){
  const c = vm.cenario;
  const f = OB_FILTROS.find(x => x[0] === vm.filtro) || OB_FILTROS[0];
  const lista = vm.lista.filter(f[2]);
  const aviso = !vm.comFinanceiro ? '<p class="form-nota ig-nota">Empenhado e pago aparecem depois que a conta do GEDI cruzar as obras com os relatórios de execuções do Tesouro Gerencial (em até 15 minutos de uma importação).</p>'
    : vm.faltamAnos.length ? `<div class="aviso-caixa aviso-cancelada"><strong>Faltam os relatórios de execuções de ${vm.faltamAnos.join(', ')}</strong><p>O empenhado de cada empenho vem do relatório do ano em que foi emitido, e o pago, desse ano e dos seguintes (restos a pagar). Sem esses relatórios no GEDI, o empenhado e o pago das obras em execução ficam menores do que são. ${podeVerPagina('integracoes') ? 'Eles são enviados em Integrações → Tesouro Gerencial → Enviar arquivo; o GEDI reconhece o ano pelo próprio arquivo.' : 'Os relatórios desses anos ainda não foram enviados ao GEDI.'}</p></div>` : '';
  // etiquetas das integrações: todos veem a situação das importações; só quem acessa as telas de integração tem o clique
  const tag = (t, pagina) => htmlTagFonte(t, podeVerPagina(pagina) ? `switchPage('${pagina}')` : null);
  const fin = vm.comFinanceiro;
  const linha = o => {
    const nEmp = (o.empenhos || []).length, achados = o.fin.porEmpenho.filter(e => e.chave).length;
    return `<tr>
      <td class="ob-col-sit">${tagSituacaoObra(o.situacao)}</td>
      <td class="desc-cell ob-nome"><button type="button" class="link-tabela" onclick="obAbrirObra('${escapeAttr(o.id)}')">${escapeHtml(o.nome || 'Obra sem nome')}</button>${o.atraso != null ? `<div class="ob-atualizada ob-atrasada">atrasada há ${o.atraso} ${o.atraso === 1 ? 'dia' : 'dias'}</div>` : ''}</td>
      <td>${escapeHtml(o.municipio || '—')}</td>
      <td class="num">${o.investimentoPrevisto == null ? '<span class="muted">—</span>' : igCel(o.investimentoPrevisto)}</td>
      ${fin ? `<td class="num">${achados ? fmtBRLCell(o.fin.empenhado) : '<span class="muted">—</span>'}${nEmp > 1 ? `<div class="ob-atualizada">${nEmp} empenhos${achados < nEmp ? ` · ${nEmp - achados} sem valor` : ''}</div>` : nEmp && !achados ? '<div class="ob-atualizada">sem valor no Tesouro Gerencial</div>' : ''}</td>
      <td class="num">${achados ? fmtBRLCell(o.fin.pago) : '<span class="muted">—</span>'}${o.pctPago != null ? `<div class="ob-atualizada">${obPct(o.pctPago * 100)} do empenhado</div>` : ''}</td>` : ''}
      ${vm.comContratos ? `<td>${o.ctFin ? obBarra(o.ctFin.pct == null ? null : o.ctFin.pct * 100, 'ob-fin') : '<span class="muted">sem contrato no Tesouro Gerencial</span>'}</td>
      <td>${htmlAtualizacaoObrasGov(o)}</td>`
      : `<td>${obBarra(o.execucaoFisica, o.faixa ? o.faixa.cls : '')}${o.execucaoAtualizadaEm ? `<div class="ob-atualizada${o.desatualizada ? ' ob-atrasada' : ''}">em ${obData(o.execucaoAtualizadaEm)}${o.desatualizada ? ` · há ${o.dias} dias` : ''}</div>` : ''}</td>`}
    </tr>`;
  };
  const presentes = [...new Set(lista.map(o => o.situacao))];
  return `
    <h2 class="titulo-n2 pan-n2">Resumo</h2>
    <div class="kpi-row pan-kpis ob-kpis">${vm.comContratos ? cardsObrasContratos(vm) : cardsObras(c, false, {
      pago: fin ? obCard('Pago nas obras em execução', fmtBRL(c.pago), `${igPct(c.pago, c.empenhado)} do empenhado (${fmtBRL(c.empenhado)})`) : '',
      atraso: obCardAtraso(c) })}
    </div>
    ${aviso}

    <h2 class="titulo-n2 pan-n2">Situação</h2>
    <div class="seg ob-seg" role="group" aria-label="Situação das obras mostradas no mapa e na tabela">${OB_FILTROS.map(([id, rot, teste]) =>
      `<button type="button" class="seg-b${f[0] === id ? ' ativa' : ''}" aria-pressed="${f[0] === id}" onclick="obFiltro('${id}')">${rot} <span class="ob-seg-n">${vm.lista.filter(teste).length}</span></button>`).join('')}</div>
    ${htmlMapaObras(lista, vm.zoom, vm.comContratos ? { rotulo: 'Execução financeira', semInfo: 'sem contrato no Tesouro Gerencial', pct: o => o.ctFin && o.ctFin.pct != null ? o.ctFin.pct * 100 : null } : null)}
    <div class="result-count ob-tab-cab">${lista.length} ${lista.length === 1 ? 'obra' : 'obras'} · ordenadas pelo investimento previsto</div>
    <div class="panel ob-tabela-box"><table class="ob-tabela">
      <thead><tr><th class="ob-col-sit"><span class="sr-only">Situação</span></th><th>Obra</th><th>Município</th><th class="num th-center">Investimento previsto</th>${fin ? '<th class="num th-center">Empenhado</th><th class="num th-center">Pago</th>' : ''}${vm.comContratos ? '<th class="th-center">Execução financeira</th><th>Atualização no ObrasGov</th>' : '<th class="th-center">Execução física</th>'}</tr></thead>
      <tbody>${lista.slice().sort((a, b) => (b.investimentoPrevisto || 0) - (a.investimentoPrevisto || 0)).map(linha).join('') || `<tr><td colspan="8" class="muted" style="padding:24px 26px;">Nenhuma obra nesta situação.</td></tr>`}</tbody>
    </table></div>
    <div class="ob-legenda ob-legenda-sit">${presentes.map(sit => `<span class="ob-leg">${tagSituacaoObra(sit)}${escapeHtml(sit || 'Sem situação')}</span>`).join('')}</div>
    ${vm.comContratos ? `<p class="form-nota ig-nota">Execução financeira: executado ÷ (executado + a executar) dos contratos da obra nas contas de controle do Tesouro Gerencial (o contrato é achado pelo CNPJ do fornecedor e pelo número que o ObrasGov informa).${vm.ctObras.anos && vm.ctObras.anos[0] > 2018 ? ` O executado conta a partir de ${vm.ctObras.anos[0]}: para as obras com contrato anterior, o percentual fica menor do que é até que os relatórios "Contratos" dos anos anteriores sejam importados.` : ''}</p>` : ''}
    <p class="form-nota ig-nota">Investimento previsto, situação, previsão de término, execução física e localização vêm do ObrasGov. ${fin ? `Empenhado e pago somam os empenhos que o ObrasGov liga a cada obra, com os valores dos relatórios de execuções do Tesouro Gerencial importados no GEDI (cruzamento feito pela conta do GEDI em ${igDataHora(vm.fonte.calculadoEm)}): o empenhado no ano de emissão e o pago no ano de emissão mais os restos a pagar pagos depois.${vm.compartilhados.size ? ` ${vm.compartilhados.size} empenho(s) aparecem em mais de uma obra: contam em cada obra, mas uma vez só nos totais.` : ''}` : ''}</p>

    <h2 class="titulo-n2 pan-n2">Integrações</h2>
    <div class="pan-fontes pan-fontes-secao" role="group" aria-label="Dados importados">
      ${tag(tagFonte(vm.fonte.obras, 'ObrasGov', `ObrasGov até ${obData(vm.fonte.atualizadaEm)}`), 'obrasgov')}
      ${fin ? tag(vm.fonte.execucao.situacao === 'falta' ? tagFonte(vm.fonte.execucao, 'Execução')
        : { ...tagFonte(vm.fonte.execucao, 'Execução'), title: `${tagFonte(vm.fonte.execucao, 'Execução').title} · empenhado e pago calculados em ${igDataHora(vm.fonte.calculadoEm)}` }, 'integracoes') : ''}
    </div>`;
}

/* ---------------- execução pelo Tesouro Gerencial; ObrasGov como cadastro a manter atualizado ---------------- */
const obMi = v => `R$ ${eixoMilhoes(Math.round(v))}`;
// célula "Atualização no ObrasGov": a data e, quando devida, o motivo
function htmlAtualizacaoObrasGov(o){
  const a = o.atu;
  if(!a) return '<span class="muted">—</span>';
  const data = o.execucaoAtualizadaEm ? `${obData(o.execucaoAtualizadaEm)} · há ${a.dias} ${a.dias === 1 ? 'dia' : 'dias'}` : 'nunca atualizada';
  const motivos = [a.execucao >= 0.005 ? `${obMi(a.execucao)} executados depois` : '', a.prazo ? `mais de ${OBRAS.DIAS_DESATUALIZADA} dias` : ''].filter(Boolean);
  return `<div class="ob-atu${a.devida ? ' ob-atu-devida' : ''}">${data}</div>${a.devida ? `<div class="ob-atualizada ob-atrasada ob-atu-motivo">atualização devida: ${motivos.join('; ')}</div>` : '<div class="ob-atualizada">em dia</div>'}`;
}
function cardsObrasContratos(vm){
  const ex = vm.lista.filter(o => o.situacao === OBRAS.EM_EXECUCAO);
  const comCt = ex.filter(o => o.ctFin);
  const executado = comCt.reduce((s, o) => s + o.ctFin.executado, 0), total = comCt.reduce((s, o) => s + o.ctFin.total, 0);
  const devidas = ex.filter(o => o.atu && o.atu.devida), comExec = devidas.filter(o => o.atu.execucao >= 0.005);
  const sem = vm.ctObras.semObra || [];
  return `
    ${obCard('Investido em obras em execução', fmtBRL(vm.cenario.investido), `${ex.length} ${ex.length === 1 ? 'obra' : 'obras'} em execução · investimento previsto no ObrasGov`)}
    ${obCard('Execução financeira', total ? obPct(executado / total * 100) : '—', `${obMi(executado)} executados de ${obMi(total)} contratados · ${comCt.length} de ${ex.length} obras com contrato no Tesouro Gerencial`)}
    ${obCardAtraso(vm.cenario)}
    ${obCard('Atualização devida no ObrasGov', devidas.length ? `${devidas.length} ${devidas.length === 1 ? 'obra' : 'obras'}` : 'Nenhuma',
      devidas.length ? `${comExec.length} com execução no Tesouro Gerencial depois da última atualização (${obMi(comExec.reduce((s, o) => s + o.atu.execucao, 0))}) · ${devidas.filter(o => o.atu.prazo).length} há mais de ${OBRAS.DIAS_DESATUALIZADA} dias` : 'todas as obras em execução estão em dia no ObrasGov',
      devidas.length ? 'pan-alerta' : '', devidas.length ? "obIr('devidas')" : null)}
    ${obCard('Contratos de obra fora do ObrasGov', sem.length ? `${sem.length} ${sem.length === 1 ? 'contrato' : 'contratos'}` : 'Nenhum',
      sem.length ? `${obMi(sem.reduce((s, ct) => s + ctUltimo(ct.ax), 0))} a executar sem obra correspondente no ObrasGov: cadastro a conferir` : 'todo contrato de obra com saldo tem obra no ObrasGov',
      sem.length ? 'pan-alerta' : '', sem.length ? "obIr('semcad')" : null)}`;
}

// tela da obra (Panoramas › Obras › obra)
function htmlObraDetalhe(o, vm){
  const dd = (rot, v, largo) => `<div class="form-field${largo ? ' span-2' : ''}"><label>${rot}</label><span class="as-val">${v}</span></div>`;
  const a = o.atu, f = o.ctFin, comFin = vm.comFinanceiro;
  const emp = o.fin.porEmpenho;
  const motivos = a ? [a.execucao >= 0.005 ? `o Tesouro Gerencial registra ${fmtBRL(a.execucao)} executados no contrato depois da última atualização` : '',
    a.prazo ? (o.execucaoAtualizadaEm ? `a última atualização foi há ${a.dias} dias (limite de ${OBRAS.DIAS_DESATUALIZADA})` : 'a execução física nunca foi informada') : ''].filter(Boolean) : [];
  const meses = f ? f.serie.slice(1).map(x => `<tr><td>${MESES_NOMES[x.mes - 1]}</td><td class="num">${igValor(x.executado)}</td><td class="num">${igValor(x.aExecutar)}</td><td class="num-ind">${x.pct == null ? '—' : obPct(x.pct * 100)}</td></tr>`).join('') : '';
  return `
    <div class="caixa as-resumo"><div class="form-grid as-resumo-grade">
      ${dd('Obra', escapeHtml(o.nome || '—'), true)}
      ${dd('Código no ObrasGov', `<span class="ob-mono">${escapeHtml(o.id)}</span>`)}
      ${dd('Município', escapeHtml(o.municipio || '—'))}
      ${dd('Situação', escapeHtml(o.situacao || '—'))}
      ${dd('Investimento previsto', o.investimentoPrevisto == null ? '—' : fmtBRL(o.investimentoPrevisto))}
      ${dd('Previsão', `${obData(o.inicioPrevisto)} a ${obData(o.fimPrevisto)}${o.atraso != null ? `<div class="ob-atrasada">atrasada há ${o.atraso} ${o.atraso === 1 ? 'dia' : 'dias'}</div>` : ''}`)}
      ${dd('Contratos', (o.contratos || []).map(c => escapeHtml(`${c.numero || '—'}${c.fornecedor ? ' · ' + c.fornecedor : ''}${c.vigenciaFim ? ' · vigência até ' + obData(c.vigenciaFim) : ''}`)).join('<br>') || '—', true)}
    </div></div>

    <h2 class="titulo-n2 pan-n2">Execução no Tesouro Gerencial</h2>
    ${f ? `<div class="caixa"><div class="kpi-row">
      ${obCard('Execução financeira', obPct(f.pct == null ? null : f.pct * 100), 'executado ÷ (executado + a executar)')}
      ${obCard('Executado', fmtBRL(f.executado), vm.ctObras.anos ? `desde ${vm.ctObras.anos[0]}` : '')}
      ${obCard('A executar', fmtBRL(f.total - f.executado), `saldo ${o.cts.length === 1 ? 'do contrato' : `dos ${o.cts.length} contratos`} no fim de ${MESES_NOMES[f.serie.length - 2].toLowerCase()}`)}
    </div></div>
    ${htmlIndicador({ id: 'obAvanco', titulo: 'Mês a mês', nivel: 2, altura: 300,
      descricao: 'Execução financeira acumulada (linha) e a execução física informada no ObrasGov (ponto, no mês da atualização).',
      tabela: `<table class="sem-ordenacao"><thead><tr><th>Mês</th><th class="num">Executado</th><th class="num">A executar</th><th class="th-center">Execução financeira</th></tr></thead><tbody>${meses}</tbody></table>` })}`
    : `<div class="state-box"><h3>Contrato não encontrado</h3><p>Nenhum contrato das contas de controle do Tesouro Gerencial corresponde ao CNPJ e ao número de contrato informados no ObrasGov.</p></div>`}

    <h2 class="titulo-n2 pan-n2">ObrasGov</h2>
    <div class="caixa"><div class="kpi-row">
      ${obCard('Execução física informada', obPct(o.execucaoFisica), f && a && a.divergencia != null ? `${Math.abs(Math.round(a.divergencia))} pontos ${a.divergencia > 0 ? 'abaixo' : 'acima'} da financeira` : 'no ObrasGov')}
      ${obCard('Última atualização', o.execucaoAtualizadaEm ? obData(o.execucaoAtualizadaEm) : 'Nunca', a && a.dias != null ? `há ${a.dias} ${a.dias === 1 ? 'dia' : 'dias'}` : 'execução física não informada')}
      ${obCard('Atualização', a && a.devida ? 'Devida' : 'Em dia', a && a.devida ? motivos.join('; ') : 'sem execução no Tesouro Gerencial depois da última atualização', a && a.devida ? 'pan-alerta' : '')}
    </div></div>

    ${emp.length ? `<h2 class="titulo-n2 pan-n2">Empenhos</h2>
    <div class="panel"><table class="sem-ordenacao"><thead><tr><th>Empenho</th>${comFin ? '<th class="num">Empenhado</th><th class="num">Pago</th>' : ''}</tr></thead><tbody>${emp.map(e => `<tr><td class="ob-mono">${escapeHtml(e.nr)}</td>${comFin ? (e.chave ? `<td class="num">${fmtBRL(e.empenhado)}</td><td class="num">${fmtBRL(e.pago)}</td>` : '<td class="num muted" colspan="2">não encontrado no Tesouro Gerencial</td>') : ''}</tr>`).join('')}</tbody></table></div>` : ''}
    <p class="form-nota ig-nota">A execução vem dos contratos da obra nas contas de controle do Tesouro Gerencial (o contrato é achado pelo CNPJ do fornecedor e pelo número informados no ObrasGov). O ObrasGov é o cadastro oficial e precisa ser atualizado: o GEDI aponta a atualização devida quando o Tesouro Gerencial registra execução depois dela ou quando passa de ${OBRAS.DIAS_DESATUALIZADA} dias.${vm.ctObras.anos && vm.ctObras.anos[0] > 2018 ? ` O executado conta a partir de ${vm.ctObras.anos[0]}.` : ''}</p>`;
}

// listas de alerta: obras com atualização devida e contratos de obra fora do ObrasGov
function htmlObrasDevidas(vm){
  const l = vm.lista.filter(o => o.situacao === OBRAS.EM_EXECUCAO && o.atu && o.atu.devida).sort((x, y) => y.atu.execucao - x.atu.execucao || (y.atu.dias || 1e9) - (x.atu.dias || 1e9));
  return `<p class="texto-n2">Obras em execução cuja execução física no ObrasGov precisa ser atualizada: houve execução no Tesouro Gerencial depois da última atualização ou ela passou de ${OBRAS.DIAS_DESATUALIZADA} dias.</p>
    <div class="panel"><table class="ob-tabela"><thead><tr><th>Obra</th><th>Município</th><th class="num">Executado depois da atualização</th><th>Última atualização</th><th class="th-center">Física</th><th class="th-center">Financeira</th></tr></thead>
    <tbody>${l.map(o => `<tr><td class="desc-cell ob-nome"><button type="button" class="link-tabela" onclick="obAbrirObra('${escapeAttr(o.id)}')">${escapeHtml(o.nome || 'Obra')}</button></td><td>${escapeHtml(o.municipio || '—')}</td>
      <td class="num">${o.atu.execucao >= 0.005 ? igValor(o.atu.execucao) : '<span class="muted">—</span>'}</td><td>${o.execucaoAtualizadaEm ? `${obData(o.execucaoAtualizadaEm)} · há ${o.atu.dias} dias` : 'nunca'}</td>
      <td class="num-ind">${obPct(o.execucaoFisica)}</td><td class="num-ind">${o.ctFin && o.ctFin.pct != null ? obPct(o.ctFin.pct * 100) : '—'}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Nenhuma obra com atualização devida.</td></tr>'}</tbody></table></div>`;
}
function htmlObrasSemCadastro(vm){
  const l = (vm.ctObras.semObra || []).slice().sort((x, y) => ctUltimo(y.ax) - ctUltimo(x.ax));
  return `<p class="texto-n2">Contratos de obra com saldo a executar no Tesouro Gerencial que não correspondem a nenhuma obra do ObrasGov pelo CNPJ e pelo número do contrato. Pode ser obra ainda não cadastrada ou contrato cadastrado sem esses dados.</p>
    <div class="panel"><table><thead><tr><th>Contrato</th><th>Contratado</th><th>Unidade</th><th class="num">Executado no ano</th><th class="num">A executar</th></tr></thead>
    <tbody>${l.map(ct => `<tr><td class="ob-mono">${escapeHtml(ct.num || ct.cc)}</td><td>${escapeHtml(ct.nome ? capitalizarNome(ct.nome) : 'Sem identificação')}${ct.tipoFav === 'CNPJ' ? `<div class="ob-atualizada ob-mono">${escapeHtml(formatarCNPJ(ct.fav))}</div>` : ''}</td>
      <td>${escapeHtml(nomeUnidadeCurto(nomeUnidade((unidadeDaExecucao(ct.ug, null, vm.ctObras.ano) || {}).unidade) || ct.ug))}</td><td class="num">${igValor(ctUltimo(ct.ex))}</td><td class="num">${igValor(ctUltimo(ct.ax))}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------------- Integrações · ObrasGov ---------------- */
function htmlCabObrasGov(abas, aba, erro){
  return `<div class="ig-cab"><div class="seg" role="tablist" aria-label="Seções da integração">${abas.map(([id, rot]) =>
    `<button type="button" role="tab" class="seg-b${aba === id ? ' ativa' : ''}" aria-selected="${aba === id}" onclick="obAba('${id}')">${rot}</button>`).join('')}</div></div>
    ${erro ? `<div class="aviso-caixa aviso-ajuste"><strong>Não foi possível ler as importações</strong><p>${escapeHtml(erro)}</p></div>` : ''}
    <div id="ogCorpo"></div>`;
}
const quemPediu = l => l.motivo === 'pedido' ? `<span class="ig-origem">Pedida por ${escapeHtml(l.pedidoPor || l.por || '—')}</span>` : `<span class="ig-origem ig-origem-auto">Importação automática</span>`;
// vm = { lotes, vigente, agenda, proxima, falhas (consultas com erro) }
function htmlImportacoesObras(vm){
  const v = vm.vigente, r = v ? v.resumo : {};
  const recente = v && v.em && (Date.now() - v.em) < 8 * 864e5;
  // importações gravadas e consultas que falharam, da mais recente para a mais antiga
  const linhas = [...vm.lotes.map(l => ({ em: l.em, l })), ...vm.falhas.map(f => ({ em: f.em, f }))].sort((a, b) => (b.em || 0) - (a.em || 0));
  return `
    <div class="kpi-row ig-sits">
      <div class="kpi-card ig-sit"><div class="kpi-label">Obras no ObrasGov</div><div class="ig-sit-v">${v ? `${igNum(r.obras)} obras` : 'Nenhuma importação'}</div>
        <div class="kpi-sub">${v ? `${igNum(r.contratos)} contratos · ${igNum(r.empenhos)} empenhos ligados às obras · CNPJ ${escapeHtml(formatarCNPJ(v.cnpj || OBRAS.CNPJ_IFPB))}` : 'Aguardando a primeira importação.'}</div></div>
      <div class="kpi-card ig-sit"><div class="kpi-label">Dados do ObrasGov</div><div class="ig-sit-v">${v ? `Atualizados em ${obData(v.fonteAtualizadaEm)}` : '—'}</div>
        ${v ? `<div class="kpi-sub"><span class="ig-chip ${recente ? 'ok' : 'alerta'}">${recente ? 'Em dia' : 'Sem importação há mais de uma semana'}</span></div>
        <div class="kpi-sub">Importado em ${igDataHora(v.em)} · ${v.motivo === 'pedido' ? `pedido por ${escapeHtml(v.pedidoPor || '—')}` : 'importação automática'}</div>` : ''}</div>
      <div class="kpi-card ig-sit"><div class="kpi-label">Importação automática</div><div class="ig-sit-v">${vm.agenda.ativa ? 'Ativa' : 'Desativada'}</div>
        <div class="kpi-sub">${vm.agenda.ativa && vm.proxima ? `próxima consulta ${igDataHora(vm.proxima)}` : 'as obras só são atualizadas quando alguém pede'}</div></div>
    </div>
    <p class="form-nota ig-nota">Os dados vêm da <b>API pública do ObrasGov</b>: todas as obras em que o órgão do CNPJ configurado (${escapeHtml(formatarCNPJ(vm.agenda.cnpj))}${soDigitos(vm.agenda.cnpj) === OBRAS.CNPJ_IFPB ? ', o IFPB' : ''}) é o responsável, com execução física, contratos, empenhos e localização. A consulta é feita pela conta do GEDI, na agenda da <b>importação automática</b> ou quando o administrador pede <b>Importar agora</b>. Se a consulta falhar, os dados da importação anterior continuam valendo.</p>
    <div class="result-count">${vm.lotes.length} importação(ões) registrada(s)${vm.falhas.length ? ` · ${vm.falhas.length} consulta(s) com falha` : ''}</div>
    <div class="panel"><table class="tabela-cartoes ig-hist">
      <thead><tr><th>Recebido em</th><th class="num th-center">Obras</th><th class="num th-center">Contratos</th><th class="num th-center">Empenhos</th><th>Mudanças</th><th class="th-center">ObrasGov atualizado em</th><th class="th-center">Situação</th></tr></thead>
      <tbody>${linhas.map(({ l, f }) => {
        if(f) return `<tr><td>${igDataHora(f.em)}<div>${quemPediu({ motivo: f.motivo, pedidoPor: f.por })}</div></td>
          <td colspan="5" class="ob-erro-imp">${escapeHtml(f.erro)} Nada foi gravado; os dados da importação anterior continuam valendo.</td><td style="text-align:center;"><span class="ig-chip removido">Falhou</span></td></tr>`;
        const x = l.resumo || {};
        const mud = x.primeira ? 'primeira importação' : [x.novas ? `${x.novas} nova(s)` : '', x.alteradas ? `${x.alteradas} alterada(s)` : '', x.sairam ? `${x.sairam} saíram` : ''].filter(Boolean).join(' · ') || 'nenhuma';
        const sit = l.id === (v && v.id) ? '<span class="ig-chip ok">Vigente</span>' : '<span class="ig-chip">Substituída</span>';
        return `<tr><td>${igDataHora(l.em)}<div>${quemPediu(l)}</div></td>
          <td class="num">${igNum(x.obras)}</td><td class="num">${igNum(x.contratos)}</td><td class="num">${igNum(x.empenhos)}</td>
          <td>${mud}</td><td style="text-align:center;">${obData(l.fonteAtualizadaEm)}</td><td style="text-align:center;">${sit}</td></tr>`;
      }).join('') || `<tr><td colspan="7" class="muted" style="padding:24px 26px;">Nenhuma importação ainda.</td></tr>`}</tbody>
    </table></div>
    <p class="form-nota ig-nota">Consultas sem mudança em relação à importação vigente não criam nova versão; ficam só em Importação automática → Últimas consultas.</p>`;
}
function htmlAgendaObras(vm){
  const a = vm.edicao, ed = vm.podeEditar, dis = ed ? '' : ' disabled';
  const ult = vm.verificacoes[0];
  const resultado = x => x.erro ? `<span class="ig-chip removido">falhou</span><div class="fase-pct" style="font-family:inherit;">${escapeHtml(x.erro)}</div>`
    : x.mudou ? `<span class="ig-chip ok">nova versão</span>` : `<span class="ig-chip">sem mudanças</span>`;
  return `
    <div class="kpi-row ig-auto-cards">
      <div class="kpi-card"><div class="kpi-label">Situação</div><div class="kpi-value ig-auto-val">${vm.agenda.ativa ? 'Ativa' : 'Desativada'}</div>
        <div class="kpi-sub">${vm.agenda.ativa ? (vm.proxima ? `próxima consulta ${igDataHora(vm.proxima)}` : 'sem dia ou horário na agenda') : 'o ObrasGov não é consultado; Importar agora continua disponível'}</div></div>
      <div class="kpi-card"><div class="kpi-label">Última consulta</div><div class="kpi-value ig-auto-val">${ult ? igDataHora(ult.em) : '—'}</div>
        <div class="kpi-sub">${ult ? `${ult.motivo === 'pedido' ? 'pedida na aplicação' : 'pela agenda'} · ${igNum(ult.chamadas || 0)} chamadas à API em ${escapeHtml(ult.duracao || '—')}` : 'ainda não houve consulta'}</div></div>
      <div class="kpi-card"><div class="kpi-label">Quem importa</div><div class="kpi-value ig-auto-val">Conta do GEDI</div>
        <div class="kpi-sub">o mesmo script da importação do Tesouro Gerencial; registrado como “${IG_AUTOMATICA_POR}”</div></div>
    </div>

    <h3 class="ig-h3 pan-sec">Configuração</h3>
    <div class="panel ig-agenda">
      <label class="ig-interruptor"><input type="checkbox" role="switch" ${a.ativa ? 'checked' : ''}${dis} onchange="obAutoAtivar(this.checked)"><span class="ig-interruptor-trilho" aria-hidden="true"></span>
        <span><b>Importação automática ${a.ativa ? 'ativa' : 'desativada'}</b><small>Desativada, o ObrasGov só é consultado quando o administrador pede Importar agora.</small></span></label>
      <div class="ig-agenda-linha"><div class="ig-agenda-rot" id="obDiasRot">Dias da semana</div>
        <div class="ig-dias" role="group" aria-labelledby="obDiasRot">${DIAS_SEMANA.map((d, i) => `<button type="button" class="ig-dia" aria-pressed="${a.dias.includes(i)}"${dis} onclick="obAutoDia(${i})">${d}</button>`).join('')}</div></div>
      <div class="ig-agenda-linha"><div class="ig-agenda-rot" id="obHorRot">Horários</div>
        <div class="ig-horarios" role="group" aria-labelledby="obHorRot">${a.horarios.map(h => `<span class="ig-hora">${h}${ed ? `<button type="button" onclick="obAutoRemoverHora('${h}')" aria-label="Remover o horário ${h}">×</button>` : ''}</span>`).join('') || '<span class="muted">nenhum horário</span>'}
          ${ed && a.horarios.length < 6 ? `<span class="ig-hora-nova"><label class="sr-only" for="obNovaHora">Novo horário</label><input type="time" id="obNovaHora" step="900" value="07:00"><button type="button" class="acao-btn secundario" onclick="obAutoAdicionarHora()">Adicionar horário</button></span>` : ''}</div></div>
      <div class="ig-agenda-linha"><label class="ig-agenda-rot" for="obCnpj">CNPJ consultado</label>
        <div class="ob-cnpj"><input type="text" id="obCnpj" inputmode="numeric" autocomplete="off" maxlength="18" value="${escapeAttr(formatarCNPJ(a.cnpj))}"${dis}
          oninput="obAutoCnpj(this.value)" onblur="if(cnpjValido(this.value)) this.value = formatarCNPJ(this.value)" aria-describedby="obCnpjAviso">
          <span class="form-nota" id="obCnpjAviso">${soDigitos(a.cnpj) === OBRAS.CNPJ_IFPB ? 'CNPJ do IFPB.' : 'Outro órgão: a próxima importação troca as obras pelas desse CNPJ.'}</span></div></div>
      <p class="form-nota">Horário de Brasília. A consulta acontece até 15 minutos depois do horário marcado (se a importação do Tesouro Gerencial estiver rodando no mesmo momento, na verificação seguinte) e leva alguns minutos: são cerca de 4 chamadas à API por obra, com pausa entre elas. Um dia por semana costuma bastar.</p>
      ${ed ? `<div class="ig-agenda-acoes">
        <button type="button" class="acao-btn" id="obSalvarAgenda" onclick="obAutoSalvar()"${vm.mudou && !vm.salvando ? '' : ' disabled'}>${vm.salvando ? 'Salvando…' : 'Salvar configuração'}</button>
        <button type="button" class="acao-btn secundario" onclick="obImportarAgora()"${vm.agenda.pedido ? ' disabled' : ''}>${vm.agenda.pedido ? `Importação pedida em ${igDataHora(vm.agenda.pedido.em)}` : 'Importar agora'}</button>
      </div>` : '<p class="form-nota">Só o administrador altera a configuração e pede a importação.</p>'}
      ${vm.agenda.atualizadoEm ? `<p class="form-nota muted">Configuração alterada em ${igDataHora(vm.agenda.atualizadoEm)}.</p>` : ''}
    </div>

    <h3 class="ig-h3 pan-sec">Como a importação decide</h3>
    <ul class="ig-lista ig-regras">
      <li>Consulta as obras do <b>CNPJ configurado</b> (o órgão responsável no ObrasGov; padrão: o do IFPB) e, para cada uma, a execução física, os contratos, os empenhos e a localização. Cada chamada que falha é repetida até 3 vezes.</li>
      <li>Se a API não responder ou vier vazia, <b>nada é gravado</b>: a consulta fica registrada como falha e os dados anteriores continuam valendo.</li>
      <li>Se nada mudou desde a importação vigente, a consulta é registrada, mas não cria uma nova versão.</li>
      <li>Campos vazios no ObrasGov ficam vazios no GEDI: nada é estimado ou preenchido. A localização vem do ponto do mapa da obra (a longitude avulsa vem malformada em algumas obras).</li>
      <li>Empenhado e pago não vêm do ObrasGov: depois de cada importação (das obras ou de execuções), a conta do GEDI cruza os empenhos de cada obra com os relatórios de execuções do Tesouro Gerencial e grava um resumo só com os empenhos das obras, que o Panorama das Obras usa.</li>
    </ul>

    <h3 class="ig-h3 pan-sec">Últimas consultas</h3>
    <div class="panel"><table class="ig-verif">
      <thead><tr><th>Quando</th><th>Por quê</th><th class="num th-center">Chamadas à API</th><th class="num th-center">Duração</th><th>Resultado</th></tr></thead>
      <tbody>${vm.verificacoes.map(x => `<tr><td>${igDataHora(x.em)}</td><td>${x.motivo === 'pedido' ? `pedida por ${escapeHtml(x.por || '—')}` : 'agenda'}</td>
        <td class="num">${igNum(x.chamadas || 0)}</td><td class="num">${escapeHtml(x.duracao || '—')}</td><td>${resultado(x)}</td></tr>`).join('')
        || `<tr><td colspan="5" class="muted" style="padding:24px 26px;">Nenhuma consulta ainda.</td></tr>`}</tbody>
    </table></div>`;
}
// aba "Obras importadas": os dados como vieram do ObrasGov, para conferência
function htmlListaObrasImportadas(obras, busca){
  const b = String(busca || '').trim().toLowerCase();
  const lista = obras.filter(o => !b || [o.id, o.nome, o.municipio, o.situacao, ...(o.empenhos || []).map(e => e.nr), ...(o.contratos || []).map(c => c.numero)].some(x => String(x || '').toLowerCase().includes(b)));
  return `<div id="ogObrasLista"><div class="result-count">${lista.length} de ${obras.length} obra(s)</div>
    <div class="panel ob-tabela-box"><table class="ob-tabela ob-importadas">
      <thead><tr><th>Obra</th><th>Município</th><th>Situação</th><th>Natureza · espécie</th><th class="num th-center">Investimento previsto</th><th class="th-center">Execução física</th><th>Contratos</th><th>Empenhos</th></tr></thead>
      <tbody>${lista.map(o => `<tr>
        <td class="desc-cell"><b>${escapeHtml(o.nome || '—')}</b><div class="ob-atualizada">${escapeHtml(o.id)}${o.endereco ? ' · ' + escapeHtml(o.endereco) : ''}${o.cep ? ' · CEP ' + escapeHtml(o.cep) : ''}</div></td>
        <td>${escapeHtml(o.municipio || '—')}${o.lat == null ? '<div class="ob-atualizada ob-atrasada">sem localização</div>' : ''}</td>
        <td>${chipSituacaoObra(o.situacao)}</td>
        <td>${escapeHtml([o.natureza, o.especie].filter(Boolean).join(' · ') || '—')}</td>
        <td class="num">${o.investimentoPrevisto == null ? '<span class="muted">—</span>' : igCel(o.investimentoPrevisto)}${(o.fontes || []).length > 1 ? `<div class="ob-atualizada">${o.fontes.length} fontes</div>` : ''}</td>
        <td style="text-align:center;">${obPct(o.execucaoFisica)}<div class="ob-atualizada">${o.execucaoAtualizadaEm ? 'em ' + obData(o.execucaoAtualizadaEm) : 'sem data'}</div></td>
        <td>${(o.contratos || []).map(c => `${escapeHtml(c.numero || '—')}${c.link ? ` <a href="${escapeAttr(c.link)}" target="_blank" rel="noopener">transparência</a>` : ''}<div class="ob-atualizada">${escapeHtml(c.fornecedor || '')}${c.vigenciaFim ? ' · até ' + obData(c.vigenciaFim) : ''}</div>`).join('') || '<span class="muted">—</span>'}</td>
        <td class="ob-mono">${(o.empenhos || []).map(e => escapeHtml(e.nr)).join('<br>') || '<span class="muted">—</span>'}</td>
      </tr>`).join('') || `<tr><td colspan="8" class="muted" style="padding:24px 26px;">Nenhuma obra encontrada.</td></tr>`}</tbody>
    </table></div></div>`;
}
function htmlObrasImportadas(obras, vigente, busca){
  if(!vigente) return `<div class="state-box"><h3>Nenhuma importação</h3><p>As obras aparecem aqui depois da primeira consulta ao ObrasGov.</p></div>`;
  return `<p class="form-nota ig-nota">As ${igNum(obras.length)} obras da importação vigente (${igDataHora(vigente.em)}), como vieram do ObrasGov.</p>
    <div class="ob-busca"><label class="sr-only" for="obBusca">Buscar obra</label><input type="search" id="obBusca" placeholder="Buscar por obra, município, situação, contrato ou empenho" value="${escapeAttr(busca || '')}" oninput="obBuscar(this.value)"></div>
    ${htmlListaObrasImportadas(obras, busca)}`;
}

/* ---------------- Início ----------------
 * Uma seção (título de nível 2) por módulo que o usuário acessa e, por último, as integrações.
 * vm = { orcamento: { origem } | { vazio, ano } | null, obras: cenario | null, integracoes: [{ nome, onclick, auto, tags: [{ rot, cls, title, onclick }] }] } */
function htmlInicio(vm){
  const o = vm.orcamento;
  const secOrc = !o ? '' : o.vazio ? `
    <h2 class="titulo-n2 pan-n2">Orçamento</h2>
    <div class="state-box ini-vazio"><h3>Nenhum relatório do Tesouro Gerencial de ${o.ano}</h3><p>Escolha outro exercício no alto da tela ou importe os relatórios em Integrações → Tesouro Gerencial.</p></div>` : `
    <h2 class="titulo-n2 pan-n2">Orçamento</h2>
    <div class="caixa"><div class="kpi-row pan-kpis ini-kpis">
      ${obCard('Crédito disponível', fmtBRL(o.origem.disponivel), `${igPct(o.origem.disponivel, o.origem.credito)} do crédito previsto (${fmtBRL(o.origem.credito)})`, '', "switchPage('panorama')")}
      ${obCard('Sem direcionamento', fmtBRL(o.origem.semDir), `${igPct(o.origem.semDir, o.origem.disponivel)} do disponível · ainda sem empenho ou pré-empenho`, o.origem.semDir >= 0.005 ? 'pan-semdir' : '', "switchPage('panorama'); panIr('semdir')")}
      ${obCard('Apropriado (liquidado)', fmtBRL(o.origem.liquidado), `${igPct(o.origem.liquidado, o.origem.empenhado)} do empenhado (${fmtBRL(o.origem.empenhado)})`, '', "switchPage('panorama')")}
      ${obCard('Pago', fmtBRL(o.origem.pago), `${igPct(o.origem.pago, o.origem.empenhado)} do empenhado`, '', "switchPage('panorama')")}
    </div></div>`;
  const secObras = vm.obras ? `
    <h2 class="titulo-n2 pan-n2">Obras</h2>
    <div class="caixa"><div class="kpi-row pan-kpis ini-kpis">${cardsObras(vm.obras, true)}</div></div>` : '';
  const secInt = vm.integracoes.length ? `
    <h2 class="titulo-n2 pan-n2">Integrações</h2>
    <div class="caixa"><div class="ini-integracoes">${vm.integracoes.map(g => `
      <div class="ini-int">
        <div class="ini-int-cab">${g.onclick ? `<button type="button" class="ini-int-nome" onclick="${g.onclick}">${escapeHtml(g.nome)}</button>` : `<span class="ini-int-nome ini-int-sem-link">${escapeHtml(g.nome)}</span>`}
          ${g.auto == null ? '' : `<span class="ini-int-auto">importação automática ${g.auto ? 'ativa' : 'desativada'}</span>`}</div>
        <div class="pan-fontes pan-fontes-secao" role="group" aria-label="${escapeAttr(g.nome)}">${g.tags.map(t => (t.onclick || g.onclick) ? `<button type="button" class="ig-chip pan-tag ${t.cls || ''}" onclick="${t.onclick || g.onclick}"${t.title ? ` title="${escapeAttr(t.title)}"` : ''}>${escapeHtml(t.rot)}</button>` : `<span class="ig-chip pan-tag ${t.cls || ''}"${t.title ? ` title="${escapeAttr(t.title)}"` : ''}>${escapeHtml(t.rot)}</span>`).join('')}</div>
      </div>`).join('')}</div></div>` : '';
  if(!secOrc && !secObras && !secInt) return `<div class="state-box"><h3>Bem-vindo ao GEDI</h3><p>Use o menu ao lado para abrir as telas do seu perfil.</p></div>`;
  return `${secOrc}${secObras}${secInt}
    <p class="form-nota ig-nota ini-nota">Clique num card${vm.integracoes.some(g => g.onclick) ? ' ou numa etiqueta' : ''} para abrir a tela com os detalhes.${secOrc ? ' O orçamento segue o exercício escolhido no alto da tela e as unidades do seu perfil.' : ''}${secObras && secOrc ? ' As obras não dependem do exercício.' : ''}</p>`;
}

// avanço da obra: execução financeira acumulada (linha) e a física do ObrasGov (ponto no mês da atualização)
function desenharAvancoObra(o, ctObras){
  const ano = ctObras.ano, serie = o.ctFin.serie.slice(1);
  const fis = serie.map(() => null);
  if(o.execucaoFisica != null && o.execucaoAtualizadaEm && Number(String(o.execucaoAtualizadaEm).slice(0, 4)) === ano){
    const m = Number(String(o.execucaoAtualizadaEm).slice(5, 7)); if(m >= 1 && m <= serie.length) fis[m - 1] = o.execucaoFisica;
  }
  const fin = corGrafico(3), fisCor = corGrafico('-ok', '#526863');
  novoGrafico('obAvanco', { type: 'line', data: { labels: serie.map(x => MESES_NOMES[x.mes - 1].slice(0, 3).toLowerCase()), datasets: [
    { label: 'Execução financeira (Tesouro Gerencial)', data: serie.map(x => x.pct == null ? null : Math.round(x.pct * 1000) / 10), borderColor: fin, backgroundColor: fin, pointBackgroundColor: fin, pointBorderColor: '#fff', pointBorderWidth: 2, pointRadius: 4, tension: .3, cubicInterpolationMode: 'monotone' },
    { label: `Execução física (ObrasGov, ${obData(o.execucaoAtualizadaEm)})`, data: fis, borderColor: fisCor, backgroundColor: fisCor, pointRadius: 8, pointBorderColor: '#fff', pointBorderWidth: 2, showLine: false },
  ] }, options: { plugins: { legend: { labels: { usePointStyle: true, pointStyle: 'circle' } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${c.raw.toLocaleString('pt-BR')}%` } } },
    scales: { y: { min: 0, max: 100, ticks: { callback: v => v + '%' }, grid: { color: '#E6E1EA', borderDash: [4, 4] } }, x: { grid: { display: false } } } } });
}
