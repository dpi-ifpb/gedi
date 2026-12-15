/* ================= Assistência Estudantil — HTML ================= */
const nomeBeneficio = (cfg, c) => { const b = (cfg.beneficios || []).find(x => x.codigo === c); return b ? b.nome : ''; };
const fmtP = v => `${(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const asSemExecucao = `<div class="aviso-box"><span>Sem dotação, créditos ou execuções importados do Tesouro Gerencial para este exercício.</span></div>`;

// faixas de execução (v6.24): cor do cartão pelo percentual — empenhado sobre o crédito, liquidado sobre o empenhado,
// pago sobre o liquidado. Laranja (abaixo de 50%) → amarelo (50% a 75%) → verde-claro (75% a 90%) → verde (90% ou mais).
const AS_FAIXAS = [[90, 'verde', '90% ou mais'], [75, 'verde-claro', '75% a 90%'], [50, 'amarelo', '50% a 75%'], [0, 'laranja', 'abaixo de 50%']];
const faixaExecucao = pct => (AS_FAIXAS.find(([min]) => (pct || 0) >= min) || AS_FAIXAS[3])[1];
// estágios do crédito: pago, liquidado não pago, empenhado não liquidado, não empenhado
const AS_ESTAGIOS = [['pago', 'Pago'], ['liquidado', 'Liquidado não pago'], ['empenhado', 'Empenhado não liquidado'], ['saldo', 'Não empenhado']];
function asEstagios(x){
  const v = { pago: x.pago, liquidado: x.liquidado - x.pago, empenhado: x.empenhado - x.liquidado, saldo: Math.max(0, x.credito - x.empenhado) };
  const base = Math.max(x.credito, x.empenhado) || 1;
  return AS_ESTAGIOS.map(([k, rot]) => ({ k, rot, valor: Math.max(0, v[k]), pct: Math.max(0, v[k]) / base * 100 }));
}
/* ---------- gráficos (depois de a tela estar na página) ----------
 * Estilo arredondado: pontos com contorno branco, barras com cantos de 6px, grade tracejada clara, legenda em círculos.
 * Cores dos estágios em base.css (--ex-* para as linhas, --cp-* para a composição). */
function asCores(){
  const v = (n, p) => (getComputedStyle(document.documentElement).getPropertyValue(n) || p).trim();
  return { credito: v('--ex-credito', '#6E9CF0'), empenhado: v('--ex-empenhado', '#7FC487'), liquidado: v('--ex-liquidado', '#E18C5C'), pago: v('--ex-pago', '#F1CF66'),
    cp: { pago: v('--cp-pago', '#4DA157'), liquidado: v('--cp-liquidado', '#CB7C2F'), empenhado: v('--cp-empenhado', '#3D63E0'), saldo: v('--cp-saldo', '#98A4B6') } };
}
const asReais = v => 'R$ ' + eixoMilhoes(v);
function asOpcoesRedondas(horizontal){
  const eixoValor = { beginAtZero: true, border: { display: false, dash: [4, 4] }, grid: { color: '#E9E6EA' }, ticks: { callback: asReais, color: '#6B5F69', padding: 8 } };
  const eixoCat = { border: { display: false }, grid: { display: false }, ticks: { color: '#3D3340', padding: 6 } };
  return { indexAxis: horizontal ? 'y' : 'x', layout: { padding: { top: 8 } },
    plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 9, boxHeight: 9, padding: 20, color: '#3D3340', font: { size: 13.5 } } },
      tooltip: { usePointStyle: true, cornerRadius: 10, padding: 12, boxPadding: 4, callbacks: { label: c => `${c.dataset.label}: ${fmtBRL(horizontal ? c.parsed.x : c.parsed.y)}` } } },
    scales: horizontal ? { x: eixoValor, y: eixoCat } : { x: eixoCat, y: eixoValor } };
}
/* ---------- Benefícios ---------- */
function htmlBeneficios(vm){
  const { f, cfg } = vm;
  // seletor no padrão da tela de Demandas: Pagamentos (os já associados a um benefício) e A associar, com a contagem de cada um
  const abas = `<div class="seg" role="tablist" aria-label="Pagamentos">${[['associados', 'Pagamentos', vm.nAssocTotal], ['associar', 'A associar', vm.nPendentes]].map(([id, rot, n]) =>
    `<button type="button" role="tab" class="seg-b ${vm.aba === id ? 'ativa' : ''}" aria-selected="${vm.aba === id}" onclick="asAba('${id}')">${rot} <span class="n">${n ? igNum(n) : ''}</span></button>`).join('')}</div>`;
  const filtros = `<div class="filter-bar" id="asFiltros">
      <div class="filter-field"><label for="asUnidade">Unidade</label><select id="asUnidade" onchange="asFiltro('unidade', this.value)"><option value="">Todas</option>${vm.unidades.map(u => `<option value="${u}"${f.unidade === u ? ' selected' : ''}>${escapeHtml(nomeUnidade(u))}</option>`).join('')}</select></div>
      ${vm.aba === 'associados' ? `
      <div class="filter-field"><label for="asBen">Benefício</label><select id="asBen" onchange="asFiltro('beneficio', this.value)"><option value="">Todos</option>${(cfg.beneficios || []).map(b => `<option value="${escapeAttr(b.codigo)}"${f.beneficio === b.codigo ? ' selected' : ''}>${escapeHtml(b.codigo)} · ${escapeHtml(b.nome)}</option>`).join('')}<option value="${NAO_BENEFICIO}"${f.beneficio === NAO_BENEFICIO ? ' selected' : ''}>${ROTULO_INDIRETO}</option></select></div>
      <div class="filter-field"><label for="asMes">Mês de referência</label><select id="asMes" onchange="asFiltro('mesRef', this.value)"><option value="">Todos</option>${vm.mesesRef.map(m => `<option value="${m}"${f.mesRef === m ? ' selected' : ''}>${mesRefTexto(m)}</option>`).join('')}</select></div>` : ''}
      <div class="filter-field"><label for="asBusca">Buscar</label><input id="asBusca" type="search" autocomplete="off" placeholder="Estudante, CPF, unidade, benefício, OB ou observação" value="${escapeAttr(f.busca)}" oninput="asBuscar(this)"></div>
      <button type="button" class="filter-clear" onclick="asLimpar()">Limpar filtros</button>
    </div>`;
  const corpo = vm.aba === 'associar' ? `
    <div class="result-count">${igNum(vm.nGrupos)} grupo(s) de observação · ${igNum(vm.nPendentes)} pagamento(s) a associar</div>
    <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao as-grupos zebra">
      <thead><tr><th>Observação da OB</th><th>Ação</th><th class="num">Pagamentos</th><th class="num">Estudantes</th><th class="num">Valor</th><th>Pago entre</th><th></th></tr></thead>
      <tbody>${vm.grupos.map(g => `<tr>
        <td class="pg-obs">${escapeHtml(g.obs)}</td><td>${escapeHtml(g.acao)}</td>
        <td class="num">${igNum(g.obs_n)}</td><td class="num">${igNum(g.estudantes)}</td><td class="num">${igValor(g.total)}</td>
        <td>${pgDia(g.de).slice(0, 5)}${g.ate !== g.de ? ` a ${pgDia(g.ate).slice(0, 5)}` : ''}</td>
        <td><button type="button" class="linha-btn destaque" onclick="asAssociarGrupo('${escapeAttr(g.chave).replace(/'/g, "\\'")}')">Associar</button></td></tr>`).join('')
        || '<tr><td colspan="7" class="muted">Nenhum pagamento a associar.</td></tr>'}</tbody></table></div></div>
    ${htmlRodapePaginado(vm.pagina, PAG_POR_PAGINA, vm.nGrupos, 'asPagina')}` : `
    <div class="result-count">${igNum(vm.nAssociados)} pagamento(s) associado(s) · ${igValor(vm.totalAssociados)}</div>
    <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao zebra">
      <thead><tr><th>Estudante</th><th>CPF</th><th>Unidade</th><th>Benefício</th><th>Mês de referência</th><th>Ação</th><th class="num">Valor</th><th>Pago em</th><th></th></tr></thead>
      <tbody>${vm.associados.map(l => `<tr>
        <td>${escapeHtml(l.favorecido)}</td><td class="pg-doc">${escapeHtml(l.doc)}</td><td>${escapeHtml(nomeUnidade(vm.unidadeDe(l)) || l.ug)}</td>
        <td title="${escapeAttr(nomeBeneficio(cfg, l.beneficio))}">${escapeHtml(l.beneficio)}</td><td>${mesRefTexto(l.mesRef)}</td><td>${escapeHtml(l.acao)}</td>
        <td class="num">${igValor(l.valor)}</td><td>${pgDia(l.dia)}</td>
        <td><button type="button" class="linha-btn destaque" onclick="asDesfazer('${escapeAttr(l.ob)}')">Desfazer</button></td></tr>`).join('')
        || '<tr><td colspan="9" class="muted">Nenhum pagamento associado nos filtros.</td></tr>'}</tbody></table></div></div>
    ${htmlRodapePaginado(vm.pagina, PAG_POR_PAGINA, vm.nAssociados, 'asPagina')}`;
  return `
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
    <div class="form-grid">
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
    <div class="as-lista"><table class="ordena-com-marcas zebra" id="asObs">
      <thead><tr><th class="as-marca"><input type="checkbox" id="asTodos" checked onchange="asMarcarTodos(this.checked)" aria-label="Marcar ou desmarcar todos"></th><th>Estudante</th><th>CPF</th><th>Unidade</th><th class="num">Valor</th><th>Pago em</th></tr></thead>
      <tbody>${g.linhas.slice().sort((a, b) => a.favorecido.localeCompare(b.favorecido)).map(l => `<tr>
        <td class="as-marca"><input type="checkbox" value="${escapeAttr(l.ob)}" data-valor="${l.valor}" data-est="${escapeAttr(chaveEstudante(l))}" checked onchange="asContarMarcados()" aria-label="Associar o pagamento de ${escapeAttr(l.favorecido)}"></td>
        <td>${escapeHtml(l.favorecido)}</td><td class="pg-doc">${escapeHtml(l.doc)}</td><td>${escapeHtml(nomeUnidade(unidadeDe(l)) || l.ug)}</td>
        <td class="num">${igValor(l.valor)}</td><td>${pgDia(l.dia)}</td></tr>`).join('')}</tbody></table></div>`;
}
// resumo do grupo (a linha clicada em "A associar"), numa caixa acima do formulário; os números seguem as marcas
function htmlResumoGrupo(g){
  // caixa bege (a das telas) com rótulos e valores no estilo dos formulários
  const est = new Set(g.linhas.map(chaveEstudante)).size;
  const campo = (rot, val, id, largo) => `<div class="form-field${largo ? ' span-2' : ''}"><label>${rot}</label><span class="as-val"${id ? ` id="${id}"` : ''}>${val}</span></div>`;
  return `<div class="caixa as-resumo"><div class="form-grid as-resumo-grade">
    ${campo('Observação da OB', escapeHtml(g.obs), '', true)}
    ${campo('Ação', escapeHtml(g.acao))}
    ${campo('Pago entre', `${pgDia(g.de)}${g.ate !== g.de ? ` e ${pgDia(g.ate)}` : ''}`)}
    ${campo('Pagamentos marcados', `${igNum(g.linhas.length)} de ${igNum(g.linhas.length)}`, 'asResPag')}
    ${campo('Estudantes', igNum(est), 'asResEst')}
    ${campo('Valor marcado', fmtBRL(g.total), 'asResValor')}
  </div></div>`;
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

/* ---------- Panorama em painel único (proposta v6.24): blocos de tamanhos diferentes numa grade ----------
 * Todos os dados do panorama em elementos gráficos (sem tabelas): execução do crédito, composição por ação, pago do
 * crédito, execução acumulada, unidades, naturezas e, dos pagamentos, estudantes, associação, meses e benefícios. */
const asMi = v => { const a = Math.abs(v || 0); return a >= 1e6 ? `R$ ${(v / 1e6).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mi`
  : a >= 1e3 ? `R$ ${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil` : `R$ ${Math.round(v || 0)}`; };
const asP0 = v => `${(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
const asChip = (pct, txt) => `<span class="bt-chip bt-${faixaExecucao(pct)}">${txt || asP0(pct)}</span>`;
// semicírculo em segmentos arredondados (como um medidor): os preenchidos na cor da faixa, em degradê
function svgMedidor(pct, cor, vazio){
  // 17 blocos arredondados ao longo de meia-volta, cada um girado para o centro
  const N = 17, R = 112, cx = 140, cy = 140, on = Math.round(Math.min(100, Math.max(0, pct)) / 100 * N);
  const bloco = i => { const a = Math.PI - (i + .5) * Math.PI / N, x = cx + R * Math.cos(a), y = cy - R * Math.sin(a), rot = 90 - a * 180 / Math.PI;
    return `<rect x="${(x - 7.5).toFixed(1)}" y="${(y - 17).toFixed(1)}" width="15" height="34" rx="7" transform="rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"
      class="seg ${i < on ? 'on' : 'off'}"${cor ? ` fill="${i < on ? cor : (vazio || '#EEE8E4')}"` : ''} fill-opacity="${i < on ? (.55 + .45 * (i + 1) / Math.max(on, 1)).toFixed(2) : 1}"/>`; };
  return `<svg viewBox="0 0 280 156" class="bt-medidor" aria-hidden="true">${Array.from({ length: N }, (_, i) => bloco(i)).join('')}</svg>`;
}
// anel com o arco do percentual e pontos no restante (bloco escuro)
function svgAnel(pct, cor){
  const r = 62, c = 80, f = Math.min(100, Math.max(0, pct)) / 100, ang = f * 2 * Math.PI;
  const pt = a => [c + r * Math.sin(a), c - r * Math.cos(a)];
  const [x1, y1] = pt(ang), arco = f >= .999 ? `<circle cx="${c}" cy="${c}" r="${r}" stroke="${cor}" stroke-width="12" fill="none"/>`
    : `<path d="M ${c} ${c - r} A ${r} ${r} 0 ${ang > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${cor}" stroke-width="12" stroke-linecap="round" fill="none"/>`;
  const nPontos = Math.round((1 - f) * 22), pontos = Array.from({ length: nPontos }, (_, i) => { const a = ang + (i + 1) * (2 * Math.PI - ang) / (nPontos + 1); const [x, y] = pt(a); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="#FFFFFF" fill-opacity=".9"/>`; }).join('');
  return `<svg viewBox="0 0 160 160" class="bt-anel" aria-hidden="true">${arco}${pontos}</svg>`;
}
// bloco Execução do crédito: a cor do bloco e dos textos segue a faixa do % empenhado; o medidor em tons de branco
function htmlAsBlocoExecucao(e){
  const f = faixaExecucao(e.pctEmpenhado);
  return `<section class="bt bt-c4 bt-r2 bt-exec bt-exec-${f}">
      <div class="bt-cab"><h3>Execução do crédito</h3><span class="bt-mini">crédito ${asMi(e.credito)}</span></div>
      <div class="bt-medidor-caixa">${svgMedidor(e.pctEmpenhado)}
        <div class="bt-medidor-txt"><b>${asP0(e.pctEmpenhado)}</b><span>do crédito empenhado</span></div></div>
      <div class="bt-eixo"><span>0%</span><span class="bt-chip bt-chip-exec">${asMi(e.empenhado)} de ${asMi(e.credito)}</span><span>100%</span></div>
      <dl class="bt-lista"><div><dt>Crédito</dt><dd>${asMi(e.credito)}</dd></div><div><dt>Empenhado</dt><dd>${asMi(e.empenhado)}</dd></div><div><dt>Saldo a empenhar</dt><dd>${asMi(e.saldo)}</dd></div></dl>
      <div class="bt-pares">
        <div class="bt-par"><div class="bt-par-cab"><span>Liquidado</span>${asChip(e.pctLiquidado)}</div><b>${asMi(e.liquidado)}</b><small>do empenhado</small></div>
        <div class="bt-par"><div class="bt-par-cab"><span>Pago</span>${asChip(e.pctPago)}</div><b>${asMi(e.pago)}</b><small>do liquidado</small></div>
      </div></section>`;
}
// bloco Benefício direto e indireto (v6.29): o que foi pago por CPF nas ações da assistência, em três partes —
// direto (associado a um benefício ao estudante), indireto (marcado como benefício indireto) e ainda a associar
function htmlAsBlocoDiretoIndireto(b){
  const t = b.tipos, partes = [['direto', 'Benefício direto'], ['indireto', 'Benefício indireto'], ['aAssociar', 'A associar']];
  return `<section class="bt bt-c6 bt-tipos">
      <div class="bt-cab"><h3>Benefício direto e indireto</h3><span class="bt-mini">pago por CPF · ${asMi(b.totalTipos)}</span></div>
      <div class="bt-tipos-barra" role="img" aria-label="${escapeAttr(partes.map(([k, r]) => `${r}: ${asP0(t[k].pct)}`).join('; '))}">${partes.filter(([k]) => t[k].pct >= .05).map(([k, r]) =>
        `<span class="bt-tipo-${k}" style="flex-basis:${t[k].pct.toFixed(2)}%" title="${escapeAttr(`${r}: ${fmtBRL(t[k].valor)} (${asP0(t[k].pct)})`)}">${t[k].pct >= 8 ? Math.round(t[k].pct) + '%' : ''}</span>`).join('')}</div>
      <div class="bt-tipos-grade">${partes.map(([k, r]) => `<div class="bt-tipo">
        <div class="bt-tipo-rot"><i class="bt-tipo-${k}"></i>${r}</div>
        <b>${asMi(t[k].valor)}</b>
        <small>${igNum(t[k].pagamentos)} pagamento(s) · ${igNum(t[k].pessoas)} pessoa(s)</small></div>`).join('')}</div>
    </section>`;
}
function htmlAssistPainel(vm){
  const e = vm.ex, b = vm.ben, cores = asCores();
  if(!e && !b) return asSemExecucao;
  const fx = { laranja: '#E18C5C', amarelo: '#E9B930', 'verde-claro': '#7FC487', verde: '#4DA157' };
  const bl = [];
  if(e){
    const pctPagoCred = e.credito ? e.pago / e.credito * 100 : 0;
    bl.push(htmlAsBlocoExecucao(e));
    bl.push(`<section class="bt bt-c5">
      <div class="bt-cab"><h3>Composição por ação</h3><span class="bt-mini">em % do crédito</span></div>
      <div class="bt-comp">${e.acoes.filter(a => a.credito > 0.005).map(a => `<div class="bt-comp-l"><div class="bt-comp-r"><span title="${escapeAttr(capitalizarNome(a.nome || ''))}">${escapeHtml(a.acao)} · ${escapeHtml(capitalizarNome(a.nome || '').split(' ').slice(0, 4).join(' '))}</span><b>${asMi(a.credito)}</b></div>
        <div class="comp-barra bt-comp-barra">${asEstagios(a).filter(s => s.pct >= .05).map(s => `<span class="comp-${s.k}" style="flex-basis:${s.pct.toFixed(2)}%" title="${escapeAttr(`${s.rot}: ${fmtBRL(s.valor)} (${fmtP(s.pct)})`)}">${s.pct >= 9 ? Math.round(s.pct) + '%' : ''}</span>`).join('')}</div></div>`).join('')}</div>
      <ul class="comp-legenda bt-leg">${AS_ESTAGIOS.map(([k, rot]) => `<li><i class="comp-${k}"></i>${rot}</li>`).join('')}</ul></section>`);
    bl.push(`<section class="bt bt-c3 bt-escuro">
      <div class="bt-cab"><h3>Pago do crédito</h3></div>
      <div class="bt-anel-caixa">${svgAnel(pctPagoCred, fx[faixaExecucao(pctPagoCred)])}<div class="bt-anel-txt"><b>${asP0(pctPagoCred)}</b><span>${asMi(e.pago)}</span></div></div></section>`);
    bl.push(`<section class="bt bt-c8">
      <div class="bt-cab"><h3>Execução acumulada no ano</h3><span class="bt-mini">${nomeMes(e.meses[e.meses.length - 1].mes).toLowerCase()}: ${asP0(e.pctEmpenhado)} empenhado</span></div>
      <div class="bt-grafico" style="height:210px"><canvas id="cv-btAcum"></canvas></div></section>`);
    const maxU = Math.max(...e.unidades.map(u => u.credito), 1);
    bl.push(`<section class="bt bt-c7 bt-unidades">
      <div class="bt-cab"><h3>Pago / Unidade</h3><span class="bt-mini">% do crédito pago</span></div>
      <div class="bt-unis vivo">${e.unidades.filter(u => u.credito > 0.005).map(u => {
        // v6.29: quem executa para outras unidades (ex.: Reitoria) aparece com o % do seu crédito e, logo depois,
        // cada unidade beneficiada, com o valor pago para ela (o crédito é de quem executa)
        const pp = u.pago / u.credito * 100, f = faixaExecucao(pp), outras = u.sub.filter(s => s.unidade !== u.unidade);
        const titular = `<div class="bt-uni bt-${f}" title="${escapeAttr(`${nomeUnidade(u.unidade)}: crédito ${fmtBRL(u.credito)} · empenhado ${fmtBRL(u.empenhado)} · pago ${fmtBRL(u.pago)}${outras.length ? ' · inclui o pago para ' + outras.map(s => nomeUnidade(s.unidade)).join(', ') : ''}`)}">
          <span>${escapeHtml(nomeUnidade(u.unidade) || 'Sem unidade')}</span><b>${asP0(pp)}</b><i style="width:${Math.max(6, u.credito / maxU * 100).toFixed(0)}%"></i></div>`;
        return titular + outras.map(x => `<div class="bt-uni bt-uni-exec" title="${escapeAttr(`${nomeUnidade(x.unidade)}: empenhado ${fmtBRL(x.empenhado)} · pago ${fmtBRL(x.pago)} · com crédito de ${nomeUnidade(u.unidade)}`)}">
          <span>${escapeHtml(nomeUnidade(x.unidade) || 'Sem unidade')}</span><b>${asMi(x.pago)}</b><small>crédito ${escapeHtml(nomeUnidade(u.unidade))}</small></div>`).join(''); }).join('')}</div>
      <ul class="bt-escala">${AS_FAIXAS.slice().reverse().map(([, f, rot]) => `<li><i class="bt-${f}"></i>${rot}</li>`).join('')}<li><i class="bt-exec-leg"></i>executada por outra unidade (valor pago)</li><li class="bt-escala-nota">a barrinha é o tamanho do crédito</li></ul></section>`);
    const nats = e.naturezas.slice(0, 5), maxN = Math.max(...nats.map(n => n.empenhado), 1);
    bl.push(`<section class="bt bt-c5 bt-cor bt-gasto">
      <div class="bt-cab"><h3>Em que se gasta</h3><span class="bt-mini">empenhado por natureza</span></div>
      <div class="bt-cols">${nats.map((n, i) => `<div class="bt-col" title="${escapeAttr(`${n.natureza} · ${capitalizarNome(n.nome || '')}: ${fmtBRL(n.empenhado)}`)}">
        <small>${asP0(e.empenhado ? n.empenhado / e.empenhado * 100 : 0)}</small>
        <div class="bt-col-trilho"><div class="bt-col-barra ${i === 0 ? 'cheia' : ''}" style="height:${Math.max(8, n.empenhado / maxN * 100).toFixed(0)}%"><span>${asMi(n.empenhado).replace('R$ ', '')}</span></div></div>
        <em>${escapeHtml(capitalizarNome(n.nome || n.natureza).split(' ').slice(0, 2).join(' '))}</em></div>`).join('')}</div></section>`);
  }
  if(b){
    bl.push(`<section class="bt bt-c3 bt-cor-azul">
      <div class="bt-cab"><h3>Estudantes atendidos</h3></div>
      <div class="bt-num">${igNum(b.estudantes)}</div>
      <div class="bt-sub">${igNum(b.pagamentos)} pagamentos</div>
      <dl class="bt-lista bt-lista-fim"><div><dt>Pago</dt><dd>${asMi(b.total)}</dd></div><div><dt>Média por estudante</dt><dd>${fmtBRL(b.estudantes ? b.total / b.estudantes : 0)}</dd></div></dl></section>`);
    bl.push(`<section class="bt bt-c3 bt-suave">
      <div class="bt-cab"><h3>Associado a benefício</h3></div>
      <div class="bt-anel-caixa bt-anel-claro">${svgAnel(b.assocPct, fx[faixaExecucao(b.assocPct)])}<div class="bt-anel-txt"><b>${asP0(b.assocPct)}</b><span>do valor pago</span></div></div>
      <div class="bt-sub bt-centro">${igNum(b.pendentes)} pagamento(s) a associar</div></section>`);
    bl.push(htmlAsBlocoDiretoIndireto(b));
    const maxM = Math.max(...b.porMes.map(m => m.valor), 1), ult = b.porMes.length - 1;
    bl.push(`<section class="bt bt-c6">
      <div class="bt-cab"><h3>Pago a estudantes por mês</h3><span class="bt-mini">estudantes no mês</span></div>
      <div class="bt-meses">${b.porMes.map((m, i) => `<div class="bt-mes" title="${escapeAttr(`${nomeMes(m.mes)}: ${fmtBRL(m.valor)} · ${m.estudantes} estudantes`)}"><small>${m.estudantes}</small><div class="bt-mes-trilho"><i class="${i === ult ? 'atual' : ''}" style="height:${Math.max(6, m.valor / maxM * 100).toFixed(0)}%"></i></div><em>${nomeMes(m.mes).slice(0, 3)}</em></div>`).join('')}</div></section>`);
    const bens = b.porBeneficio.slice(0, 6), maxB = Math.max(...bens.map(x => x.valor), 1);
    bl.push(`<section class="bt bt-c6">
      <div class="bt-cab"><h3>Benefícios</h3><span class="bt-mini">valor pago e estudantes</span></div>
      <div class="bt-bens">${bens.map(x => `<div class="bt-ben ${x.beneficio ? '' : 'sem'}"><div class="bt-ben-r"><span>${escapeHtml(x.nome)}</span><b>${asMi(x.valor)} · ${igNum(x.estudantes)} estudantes</b></div><div class="bt-ben-trilho"><i style="width:${Math.max(3, x.valor / maxB * 100).toFixed(1)}%"></i></div></div>`).join('')}</div></section>`);
  }
  return `<div class="bento">${bl.join('')}</div>`;   // sem caixa bege: os blocos ficam direto no fundo branco
}
function desenharAsPainel(vm){
  const e = vm.ex; if(!e) return;
  const cor = asCores(), rot = { credito: 'Crédito', empenhado: 'Empenhado', liquidado: 'Liquidado', pago: 'Pago' };
  const op = asOpcoesRedondas(false); op.interaction = { mode: 'index', intersect: false };
  op.plugins.legend.align = 'start'; op.plugins.legend.labels.padding = 14; op.plugins.legend.labels.font = { size: 12.5 };
  op.scales.y.ticks.maxTicksLimit = 4; op.layout = { padding: { top: 4 } };
  op.scales.x.ticks.maxRotation = 0; op.scales.x.ticks.autoSkipPadding = 6;   // no celular, os meses pulam em vez de girar
  novoGrafico('btAcum', { type: 'line',
    data: { labels: e.meses.map(m => nomeMes(m.mes).slice(0, 3)), datasets: ['credito', 'empenhado', 'liquidado', 'pago'].map(k => ({ label: rot[k], data: e.meses.map(m => m[k]),
      borderColor: cor[k], backgroundColor: cor[k], borderWidth: 2.5, tension: .3, pointRadius: 0, pointHoverRadius: 5, pointBackgroundColor: cor[k], pointBorderColor: '#FFFFFF', pointBorderWidth: 1.5,
      fill: k === 'credito' ? { target: 'origin', above: 'rgba(110,156,240,.08)' } : false })) },
    options: op });
}
