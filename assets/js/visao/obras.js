/* ================= Visão · Obras, ObrasGov e Início =================
 * HTML das telas a partir do que o modelo (modelo/obras.js) calculou. Não grava e não guarda estado:
 * os cliques chamam funções do controle (controle/obras.js).
 */
const obPct = v => v == null ? '—' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const obCard = (rotulo, valor, sub, cls, onclick) => onclick
  ? `<button type="button" class="kpi-card pan-card-ir ${cls || ''}" onclick="${onclick}"><div class="kpi-label">${rotulo}</div><div class="kpi-value">${valor}</div><div class="kpi-sub">${sub}</div></button>`
  : `<div class="kpi-card ${cls || ''}"><div class="kpi-label">${rotulo}</div><div class="kpi-value">${valor}</div><div class="kpi-sub">${sub}</div></div>`;
const chipSituacaoObra = s => `<span class="ig-chip ob-sit ob-sit-${(s || '').normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}">${escapeHtml(s || 'Sem situação')}</span>`;
const obBarra = (pct, cls) => pct == null ? '<span class="muted">—</span>'
  : `<div class="ob-barra" role="img" aria-label="${obPct(pct)}"><span class="ob-barra-trilho"><span class="ob-barra-cheio ${cls || ''}" style="width:${Math.max(0, Math.min(100, pct))}%"></span></span><span class="ob-barra-num">${obPct(pct)}</span></div>`;

/* ---------------- cards de cenário (tela de Obras e Início) ---------------- */
function cardsObras(c, irPara){
  const ir = irPara ? "switchPage('obras')" : null;
  const n = c.desatualizadas.length;
  return `
    ${obCard('Investido em obras em execução', fmtBRL(c.investido), `${c.emExecucao} ${c.emExecucao === 1 ? 'obra' : 'obras'} em execução · investimento previsto`, '', ir)}
    ${obCard('Execução física em valores', obPct(c.execPonderada == null ? null : c.execPonderada * 100), `${fmtBRL(c.executadoValor)} executados de ${fmtBRL(c.investido)}`, '', ir)}
    ${obCard(`Sem atualização há mais de ${OBRAS.DIAS_DESATUALIZADA} dias`, n ? `${n} ${n === 1 ? 'obra' : 'obras'}` : 'Nenhuma', n ? `${fmtBRL(c.desatualizadas.reduce((s, o) => s + (o.investimentoPrevisto || 0), 0))} em obras sem informação recente de execução` : 'todas as obras em execução foram atualizadas no ObrasGov', n ? 'pan-alerta' : '', ir)}`;
}

/* ---------------- mapa da Paraíba ---------------- */
// municípios do mapa (MAPA_PB, assets/js/dados/mapa-pb.js) + um marcador por obra, na cor da faixa de execução
const OB_REFERENCIAS = ['João Pessoa', 'Campina Grande', 'Patos', 'Sousa', 'Cajazeiras', 'Monteiro'];
function htmlMapaObras(lista, filtro){
  if(typeof MAPA_PB === 'undefined') return `<div class="state-box"><div class="spinner"></div><h3>Carregando o mapa…</h3></div>`;
  const M = MAPA_PB, comObra = new Set(lista.map(o => String(o.codIbge)));
  const visiveis = lista.filter(o => o.lat != null && o.lon != null);
  const mun = M.municipios.map(([cod, nome, d]) => `<path d="${d}" class="ob-mun${comObra.has(cod) ? ' ob-mun-obra' : ''}"><title>${escapeHtml(nome)}</title></path>`).join('');
  const refs = M.municipios.filter(m => OB_REFERENCIAS.includes(m[1])).map(([cod, nome]) => {
    const o = lista.find(x => String(x.codIbge) === cod); const c = OB_COORD_REF[nome];
    if(!c) return '';
    const [x, y] = M.ponto(c[1], c[0]);
    return `<text x="${x.toFixed(1)}" y="${(y + 26).toFixed(1)}" class="ob-ref">${escapeHtml(nome)}</text>`;
  }).join('');
  // maiores primeiro, para os pequenos ficarem por cima
  const pins = visiveis.slice().sort((a, b) => (b.investimentoPrevisto || 0) - (a.investimentoPrevisto || 0)).map(o => {
    const [x, y] = M.ponto(o.lon, o.lat);
    const r = 7 + Math.min(9, Math.sqrt((o.investimentoPrevisto || 0) / 1e6) * 2.6);
    const cls = o.faixa ? o.faixa.cls : 'of0';
    return `<g class="ob-pin ${cls}${o.situacao === 'Paralisada' ? ' ob-pin-paralisada' : ''}" tabindex="0" role="button" aria-label="${escapeAttr(`${o.nome} · ${o.municipio} · ${obPct(o.execucaoFisica)} executada`)}"
      onclick="obAbrirObra('${escapeAttr(o.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();obAbrirObra('${escapeAttr(o.id)}')}">
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/><title>${escapeHtml(`${o.nome} · ${o.municipio} · ${obPct(o.execucaoFisica)}`)}</title></g>`;
  }).join('');
  const leg = [...OBRAS.FAIXAS.map(f => `<span class="ob-leg"><i class="ob-leg-pt ${f.cls}"></i>${f.rotulo}</span>`),
    `<span class="ob-leg"><i class="ob-leg-pt of0"></i>sem execução informada</span>`,
    `<span class="ob-leg"><i class="ob-leg-pt of3 ob-leg-paralisada"></i>paralisada (contorno)</span>`].join('');
  return `<div class="panel ob-mapa-box">
      <div class="ob-mapa-cab"><span class="pan-graf-rot">Execução física · ${visiveis.length} ${visiveis.length === 1 ? 'obra' : 'obras'} no mapa${filtro ? '' : ''}</span>
        <span class="pan-graf-rot ob-mapa-dica">tamanho = investimento previsto · clique numa obra para ver os dados</span></div>
      <svg class="ob-mapa" viewBox="-12 -12 ${M.largura + 24} ${M.altura + 24}" role="group" aria-label="Mapa da Paraíba com as obras do IFPB">${mun}${refs}${pins}</svg>
      <div class="ob-legenda">${leg}</div>
    </div>`;
}
// coordenadas das cidades de referência (sedes municipais, IBGE)
const OB_COORD_REF = { 'João Pessoa': [-7.1153, -34.861], 'Campina Grande': [-7.2306, -35.8811], 'Patos': [-7.0177, -37.2747], 'Sousa': [-6.7515, -38.2311], 'Cajazeiras': [-6.8897, -38.5577], 'Monteiro': [-7.8836, -37.1263] };

/* ---------------- tela de Obras ---------------- */
// vm = montarObras(...) + { filtro, fonte: { atualizadaEm, importadaEm } }
function htmlObras(vm){
  const c = vm.cenario;
  const filtros = [['execucao', 'Em execução'], ['paralisada', 'Paralisadas'], ['concluida', 'Concluídas'], ['todas', 'Todas']];
  const noFiltro = o => vm.filtro === 'todas' ? true : vm.filtro === 'execucao' ? o.situacao === 'Em execução' : vm.filtro === 'paralisada' ? o.situacao === 'Paralisada' : o.situacao === 'Concluída';
  const lista = vm.lista.filter(noFiltro);
  const atual = vm.fonte.atualizadaEm;
  const emDia = vm.fonte.importadaEm && (Date.now() - vm.fonte.importadaEm) < 8 * 864e5;
  return `
    <h2 class="titulo-n2 pan-n2">Integrações</h2>
    <div class="pan-fontes pan-fontes-secao" role="group" aria-label="Dados importados">
      <span class="ig-chip ${emDia ? 'ok' : 'alerta'}">ObrasGov até ${igData(atual)}</span>
      <span class="ig-chip ok">Execuções até 28/11/2026</span>
    </div>

    <h2 class="titulo-n2 pan-n2">Situação das obras</h2>
    <div class="kpi-row pan-kpis ob-kpis">${cardsObras(c)}
      ${obCard('Pago nas obras em execução', fmtBRL(c.pago), `${igPct(c.pago, c.empenhado)} do empenhado (${fmtBRL(c.empenhado)})`)}
    </div>

    <h2 class="titulo-n2 pan-n2">Mapa das obras</h2>
    <div class="seg ob-seg" role="group" aria-label="Situação das obras mostradas">${filtros.map(([id, rot]) => {
      const n = vm.lista.filter(o => id === 'todas' || (id === 'execucao' ? o.situacao === 'Em execução' : id === 'paralisada' ? o.situacao === 'Paralisada' : o.situacao === 'Concluída')).length;
      return `<button type="button" class="seg-b${vm.filtro === id ? ' ativa' : ''}" aria-pressed="${vm.filtro === id}" onclick="obFiltro('${id}')">${rot} <span class="ob-seg-n">${n}</span></button>`; }).join('')}</div>
    ${htmlMapaObras(lista, vm.filtro)}

    <h2 class="titulo-n2 pan-n2">Obras</h2>
    <div class="result-count">${lista.length} ${lista.length === 1 ? 'obra' : 'obras'} · ordenadas pelo investimento previsto</div>
    <div class="panel ob-tabela-box"><table class="ob-tabela">
      <thead><tr><th>Obra</th><th>Município</th><th class="num th-center">Investimento previsto</th><th class="num th-center">Pago</th><th class="th-center">Execução física</th><th class="th-center">Pagamento</th></tr></thead>
      <tbody>${lista.slice().sort((a, b) => (b.investimentoPrevisto || 0) - (a.investimentoPrevisto || 0)).map(o => `<tr>
        <td class="desc-cell ob-nome"><button type="button" class="link-tabela" onclick="obAbrirObra('${escapeAttr(o.id)}')">${escapeHtml(o.nome || 'Obra sem nome')}</button>${vm.filtro === 'todas' || o.situacao !== 'Em execução' ? `<div>${chipSituacaoObra(o.situacao)}</div>` : ''}</td>
        <td>${escapeHtml(o.municipio || '—')}</td>
        <td class="num">${igCel(o.investimentoPrevisto)}</td>
        <td class="num">${igCel(o.fin.pago)}</td>
        <td>${obBarra(o.execucaoFisica, o.faixa ? o.faixa.cls : '')}${o.execucaoAtualizadaEm ? `<div class="ob-atualizada${o.desatualizada ? ' ob-atrasada' : ''}">em ${igData(o.execucaoAtualizadaEm)}${o.desatualizada ? ` · há ${o.dias} dias` : ''}</div>` : ''}</td>
        <td>${obBarra(o.pctPago == null ? null : o.pctPago * 100, 'ob-pago')}${o.fin.empenhado ? `<div class="ob-atualizada ob-quebra">de ${fmtBRL(o.fin.empenhado)} empenhados</div>` : ''}</td>
      </tr>`).join('') || `<tr><td colspan="6" class="muted" style="padding:24px 26px;">Nenhuma obra nesta situação.</td></tr>`}</tbody>
    </table></div>
    <p class="form-nota ig-nota">Investimento previsto, situação e execução física vêm do ObrasGov. Pago e empenhado vêm dos relatórios de execução do Tesouro Gerencial importados no GEDI, pelos empenhos que o ObrasGov liga a cada obra. Pagamento = pago ÷ empenhado.</p>`;
}

function htmlPopupObra(o){
  const dd = (rot, v, largo) => `<div${largo ? ' class="cv-largo"' : ''}><dt>${rot}</dt><dd>${v}</dd></div>`;
  return `<div class="pan-pop" role="presentation" onclick="if(event.target===this) obFecharObra()">
    <div class="pan-pop-card" role="dialog" aria-modal="true" aria-labelledby="obPopTit">
      <div class="pan-pop-cab"><h3 id="obPopTit">Obra · ${escapeHtml(o.id)}</h3></div>
      <div class="pan-pop-corpo">
        <dl class="chave-valor">
          ${dd('Obra', escapeHtml(o.nome || '—'), true)}
          ${dd('Município', escapeHtml(o.municipio || '—'))}${dd('Situação', escapeHtml(o.situacao || '—'))}
          ${dd('Execução física', obPct(o.execucaoFisica))}${dd('Atualizada em', o.execucaoAtualizadaEm ? `${igData(o.execucaoAtualizadaEm)}${o.dias != null ? ` (há ${o.dias} dias)` : ''}` : '—')}
          ${dd('Investimento previsto', o.investimentoPrevisto == null ? '—' : fmtBRL(o.investimentoPrevisto))}${dd('Empenhado', fmtBRL(o.fin.empenhado))}
          ${dd('Pago', `${fmtBRL(o.fin.pago)}${o.pctPago != null ? ` (${obPct(o.pctPago * 100)})` : ''}`)}${dd('Previsão', `${igData(o.inicioPrevisto)} a ${igData(o.fimPrevisto)}`)}
          ${dd('Contratos', (o.contratos || []).map(c => escapeHtml(`${c.numero || '—'}${c.fornecedor ? ' · ' + c.fornecedor : ''}`)).join('<br>') || '—', true)}
          ${dd('Empenhos', (o.empenhos || []).map(e => escapeHtml(e.nr)).join(' · ') || '—', true)}
        </dl>
        <button type="button" class="pan-pop-fechar" onclick="obFecharObra()">Fechar</button>
      </div>
    </div></div>`;
}

/* ---------------- Integrações · ObrasGov ---------------- */
function htmlCabObrasGov(abas, aba){
  return `<div class="ig-cab"><div class="seg" role="tablist" aria-label="Seções da integração">${abas.map(([id, rot]) =>
    `<button type="button" role="tab" class="seg-b${aba === id ? ' ativa' : ''}" aria-selected="${aba === id}" onclick="obAba('${id}')">${rot}</button>`).join('')}</div></div>
    <div id="ogCorpo"></div>`;
}
// vm = { lotes, vigente, agenda, proxima }
function htmlImportacoesObras(vm){
  const v = vm.vigente, r = v ? v.resumo : {};
  return `
    <div class="kpi-row ig-sits">
      <div class="kpi-card ig-sit"><div class="kpi-label">Obras do IFPB no ObrasGov</div><div class="ig-sit-v">${v ? `${igNum(r.obras)} obras` : 'Nenhuma importação'}</div>
        <div class="kpi-sub">${v ? `${igNum(r.contratos)} contratos · ${igNum(r.empenhos)} empenhos ligados às obras` : 'Aguardando a primeira importação.'}</div></div>
      <div class="kpi-card ig-sit"><div class="kpi-label">Dados do ObrasGov</div><div class="ig-sit-v">${v ? `Atualizados em ${igData(v.fonteAtualizadaEm)}` : '—'}</div>
        <div class="kpi-sub">${v ? `<span class="ig-chip ok">Em dia</span>` : ''}</div>
        <div class="kpi-sub">${v ? `Importado em ${igDataHora(v.em)} · ${v.origem === 'automatica' ? 'importação automática' : `pedido por ${escapeHtml(v.por)}`}` : ''}</div></div>
      <div class="kpi-card ig-sit"><div class="kpi-label">Importação automática</div><div class="ig-sit-v">${vm.agenda.ativa ? 'Ativa' : 'Desativada'}</div>
        <div class="kpi-sub">${vm.agenda.ativa && vm.proxima ? `próxima consulta ${igDataHora(vm.proxima)}` : 'as obras só são atualizadas quando alguém pede'}</div></div>
    </div>
    <p class="form-nota ig-nota">Os dados vêm da <b>API pública do ObrasGov</b>: todas as obras em que o IFPB (CNPJ 10.783.898/0001-75) é o órgão responsável, com execução física, contratos, empenhos e localização. A consulta é feita pela agenda da <b>importação automática</b> ou quando alguém pede <b>Importar agora</b>. Se a consulta falhar, os dados da importação anterior continuam valendo.</p>
    <div class="result-count">${vm.lotes.length} importação(ões) registrada(s)</div>
    <div class="panel"><table class="tabela-cartoes ig-hist">
      <thead><tr><th>Recebido em</th><th class="num th-center">Obras</th><th class="num th-center">Contratos</th><th class="num th-center">Empenhos</th><th>Mudanças</th><th class="th-center">ObrasGov atualizado em</th><th class="th-center">Situação</th></tr></thead>
      <tbody>${vm.lotes.map(l => {
        const x = l.resumo || {};
        const mud = x.primeira ? 'primeira importação' : [x.novas ? `${x.novas} nova(s)` : '', x.alteradas ? `${x.alteradas} alterada(s)` : '', x.sairam ? `${x.sairam} saíram` : ''].filter(Boolean).join(' · ') || 'nenhuma';
        const sit = l.status === 'erro' ? '<span class="ig-chip removido">Falhou</span>' : l.id === (v && v.id) ? '<span class="ig-chip ok">Vigente</span>' : l.identica ? '<span class="ig-chip">Sem mudanças</span>' : '<span class="ig-chip">Substituída</span>';
        const quem = `<td>${igDataHora(l.em)}<div>${l.origem === 'automatica' ? `<span class="ig-origem ig-origem-auto">Importação automática</span>` : `<span class="ig-origem">Pedida por ${escapeHtml(l.por)}</span>`}</div></td>`;
        if(l.status === 'erro') return `<tr>${quem}<td colspan="5" class="ob-erro-imp">${escapeHtml(l.erro || 'A consulta falhou.')} Nada foi gravado; os dados da importação anterior continuam valendo.</td><td style="text-align:center;">${sit}</td></tr>`;
        return `<tr>${quem}
          <td class="num">${igNum(x.obras)}</td><td class="num">${igNum(x.contratos)}</td><td class="num">${igNum(x.empenhos)}</td>
          <td>${mud}</td><td style="text-align:center;">${igData(l.fonteAtualizadaEm)}</td><td style="text-align:center;">${sit}</td></tr>`;
      }).join('')}</tbody>
    </table></div>`;
}
function htmlAgendaObras(vm){
  const a = vm.edicao, ed = vm.podeEditar, dis = ed ? '' : ' disabled';
  const ult = vm.verificacoes[0];
  return `
    <div class="kpi-row ig-auto-cards">
      <div class="kpi-card"><div class="kpi-label">Situação</div><div class="kpi-value ig-auto-val">${vm.agenda.ativa ? 'Ativa' : 'Desativada'}</div>
        <div class="kpi-sub">${vm.agenda.ativa ? (vm.proxima ? `próxima consulta ${igDataHora(vm.proxima)}` : 'sem dia ou horário na agenda') : 'o ObrasGov não é consultado; Importar agora continua disponível'}</div></div>
      <div class="kpi-card"><div class="kpi-label">Última consulta</div><div class="kpi-value ig-auto-val">${ult ? igDataHora(ult.em) : '—'}</div>
        <div class="kpi-sub">${ult ? `${ult.motivo === 'pedido' ? 'pedida na aplicação' : 'pela agenda'} · ${ult.chamadas} chamadas à API em ${ult.duracao}` : 'ainda não houve consulta'}</div></div>
      <div class="kpi-card"><div class="kpi-label">Quem importa</div><div class="kpi-value ig-auto-val">Conta do GEDI</div>
        <div class="kpi-sub">o mesmo script da importação do Tesouro Gerencial; registrado como “Importação automática”</div></div>
    </div>

    <h3 class="ig-h3 pan-sec">Agenda</h3>
    <div class="panel ig-agenda">
      <label class="ig-interruptor"><input type="checkbox" role="switch" ${a.ativa ? 'checked' : ''}${dis} onchange="obAutoAtivar(this.checked)"><span class="ig-interruptor-trilho" aria-hidden="true"></span>
        <span><b>Importação automática ${a.ativa ? 'ativa' : 'desativada'}</b><small>Desativada, o ObrasGov só é consultado quando alguém pede Importar agora.</small></span></label>
      <div class="ig-agenda-linha"><div class="ig-agenda-rot" id="obDiasRot">Dias da semana</div>
        <div class="ig-dias" role="group" aria-labelledby="obDiasRot">${DIAS_SEMANA.map((d, i) => `<button type="button" class="ig-dia" aria-pressed="${a.dias.includes(i)}"${dis} onclick="obAutoDia(${i})">${d}</button>`).join('')}</div></div>
      <div class="ig-agenda-linha"><div class="ig-agenda-rot" id="obHorRot">Horários</div>
        <div class="ig-horarios" role="group" aria-labelledby="obHorRot">${a.horarios.map(h => `<span class="ig-hora">${h}${ed ? `<button type="button" aria-label="Remover o horário ${h}">×</button>` : ''}</span>`).join('') || '<span class="muted">nenhum horário</span>'}
          ${ed && a.horarios.length < 6 ? `<span class="ig-hora-nova"><label class="sr-only" for="obNovaHora">Novo horário</label><input type="time" id="obNovaHora" step="900" value="07:00"><button type="button" class="acao-btn secundario">Adicionar horário</button></span>` : ''}</div></div>
      <p class="form-nota">Horário de Brasília. A consulta acontece até 15 minutos depois do horário marcado e leva alguns minutos (cerca de 650 chamadas à API, com pausa entre elas). O ObrasGov atualiza os dados poucas vezes por semana: um dia por semana costuma bastar.</p>
      ${ed ? `<div class="ig-agenda-acoes">
        <button type="button" class="acao-btn" disabled>Salvar agenda</button>
        <button type="button" class="acao-btn secundario">Importar agora</button>
      </div>` : '<p class="form-nota">Só o administrador altera a agenda.</p>'}
      ${vm.agenda.atualizadoEm ? `<p class="form-nota muted">Agenda alterada em ${igDataHora(vm.agenda.atualizadoEm)}.</p>` : ''}
    </div>

    <h3 class="ig-h3 pan-sec">Como a importação decide</h3>
    <ul class="ig-lista ig-regras">
      <li>Consulta as obras do CNPJ do IFPB e, para cada uma, a execução física, os contratos, os empenhos e a localização. Cada chamada que falha é repetida até 3 vezes.</li>
      <li>Se a API não responder ou vier vazia, <b>nada é gravado</b>: a importação fica registrada como falha e os dados anteriores continuam valendo.</li>
      <li>Se nada mudou desde a importação vigente, a consulta é registrada, mas não cria uma nova versão.</li>
      <li>Campos vazios no ObrasGov ficam vazios no GEDI: nada é estimado ou preenchido.</li>
    </ul>

    <h3 class="ig-h3 pan-sec">Últimas consultas</h3>
    <div class="panel"><table class="ig-verif">
      <thead><tr><th>Quando</th><th>Por quê</th><th class="num th-center">Chamadas à API</th><th class="num th-center">Duração</th><th>Resultado</th></tr></thead>
      <tbody>${vm.verificacoes.map(x => `<tr><td>${igDataHora(x.em)}</td><td>${x.motivo === 'pedido' ? `pedida por ${escapeHtml(x.por)}` : 'agenda'}</td>
        <td class="num">${igNum(x.chamadas)}</td><td class="num">${x.duracao}</td><td>${x.erro ? `<span class="ig-chip removido">falhou</span><div class="fase-pct" style="font-family:inherit;">${escapeHtml(x.erro)}</div>` : x.mudou ? '<span class="ig-chip ok">nova versão</span>' : '<span class="ig-chip">sem mudanças</span>'}</td></tr>`).join('')}</tbody>
    </table></div>`;
}

/* ---------------- Início ---------------- */
// vm = { orcamento: { origem, ano } | null, obras: cenario | null, integracoes: [{ nome, onclick, auto, tags: [{ rot, cls, title, onclick }] }] }
function htmlInicio(vm){
  const o = vm.orcamento;
  const secOrc = o ? `
    <h2 class="titulo-n2 pan-n2">Orçamento ${o.ano}</h2>
    <div class="kpi-row pan-kpis ini-kpis">
      ${obCard('Crédito disponível', fmtBRL(o.origem.disponivel), `${igPct(o.origem.disponivel, o.origem.credito)} do crédito previsto (${fmtBRL(o.origem.credito)})`, '', "switchPage('panorama')")}
      ${obCard('Sem direcionamento', fmtBRL(o.origem.semDir), `${igPct(o.origem.semDir, o.origem.disponivel)} do disponível · ainda sem empenho ou pré-empenho`, o.origem.semDir >= 0.005 ? 'pan-semdir' : '', "switchPage('panorama'); panIr('semdir')")}
      ${obCard('Apropriado (liquidado)', fmtBRL(o.origem.liquidado), `${igPct(o.origem.liquidado, o.origem.empenhado)} do empenhado (${fmtBRL(o.origem.empenhado)})`, '', "switchPage('panorama')")}
      ${obCard('Pago', fmtBRL(o.origem.pago), `${igPct(o.origem.pago, o.origem.empenhado)} do empenhado`, '', "switchPage('panorama')")}
    </div>` : '';
  const secObras = vm.obras ? `
    <h2 class="titulo-n2 pan-n2">Obras</h2>
    <div class="kpi-row pan-kpis ini-kpis">${cardsObras(vm.obras, true)}</div>` : '';
  const secInt = vm.integracoes.length ? `
    <h2 class="titulo-n2 pan-n2">Integrações</h2>
    <div class="ini-integracoes">${vm.integracoes.map(g => `
      <div class="ini-int">
        <div class="ini-int-cab"><button type="button" class="ini-int-nome" onclick="${g.onclick}">${escapeHtml(g.nome)}</button>
          ${g.auto == null ? '' : `<span class="ini-int-auto">importação automática ${g.auto ? 'ativa' : 'desativada'}</span>`}</div>
        <div class="pan-fontes pan-fontes-secao" role="group" aria-label="${escapeAttr(g.nome)}">${g.tags.map(t => `<button type="button" class="ig-chip pan-tag ${t.cls || ''}" onclick="${t.onclick || g.onclick}"${t.title ? ` title="${escapeAttr(t.title)}"` : ''}>${escapeHtml(t.rot)}</button>`).join('')}</div>
      </div>`).join('')}</div>` : '';
  return `${secOrc}${secObras}${secInt}
    <p class="form-nota ig-nota ini-nota">Clique num card ou numa etiqueta para abrir a tela com os detalhes. Os números respeitam as unidades do seu perfil.</p>`;
}
