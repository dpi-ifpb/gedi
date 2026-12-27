/* ================= Planejamento · Transferências =================
 * Repasses e trocas entre unidades, com as NCs lançadas. (O Painel do Orçamento e as Receitas manuais saíram na
 * v6.20: o que chega e sai de cada unidade vem do Tesouro Gerencial, em Orçamento → Créditos e Balanço.)
 */
// transferências: gestor de orçamento, nas unidades do seu escopo (administrador: todas)
const podeEditarOrc = () => temFuncao(orcaUnidade);
const opUnidadesOrc = atual => unidadesOnde(orcaUnidade, atual).map(u => ({ valor: u.codigo, texto: u.nome }));
const anoAtual = () => new Date().getFullYear();

function anosOrcamento(){
  const anos = new Set([anoAtual()]);
  TABELAS.transferencias.forEach(t => anos.add(t.ano));
  TABELAS.despesas.forEach(d => anos.add(d.ano));
  return [...anos].filter(Boolean).sort((a, b) => b - a);
}
function valorCell(v){ return `<td class="num">${Math.abs(v) > 0.004 ? fmtBRLCell(v) : '<span class="muted">—</span>'}</td>`; }
function saldoCell(v){
  const cor = v < -0.004 ? ' style="color:#B42318; font-weight:600;"' : '';
  return `<td class="num"${cor}>${Math.abs(v) > 0.004 ? fmtBRLCell(v) : '<span class="muted">—</span>'}</td>`;
}
function fmtDataISO(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return '—';
  const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`;
}
function hojeISO(){
  const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const opUnidades = (filtroAtivo, atual) => unidadesOrdenadas(false).filter(u => !filtroAtivo || u.ativo || u.codigo === atual).map(u => ({ valor: u.codigo, texto: u.nome }));
const opOrigens = (atual) => origensOrdenadas(false).filter(o => o.ativo || o.sigla === atual).map(o => o.sigla);
const opAcoes = (atual) => acoesOrdenadas(false).filter(a => a.ativo || a.codigo === atual).map(a => ({ valor: a.codigo, texto: `${a.codigo} · ${a.descricao}` }));
// quem criou/alterou não aparece nas telas: consulte a página de histórico (index.html#auditoria)
function auditoriaTexto(){ return ''; }

/* =============== Painel do Orçamento =============== */
let trFiltros = { ano: null, status: '', unidade: '', tipo: '' };

function pontaHtml(p){
  return `<div class="ponta"><strong>${escapeHtml(nomeUnidade(p.unidade))}</strong><br><small>${escapeHtml(p.origem || '')} · ${escapeHtml(p.acao || '')} · ${escapeHtml(p.natureza || '')}</small></div>`;
}
// "Reitoria → Areia" + classificação (uma linha se igual dos dois lados; duas, se mudou)
function deParaHtml(t){
  const cls = p => `${escapeHtml(p.origem || '')} · ${escapeHtml(p.acao || '')} · ${escapeHtml(p.natureza || '')}`;
  const igual = cls(t.de) === cls(t.para);
  const unid = t.de.unidade === t.para.unidade ? escapeHtml(nomeUnidade(t.de.unidade)) : `${escapeHtml(nomeUnidade(t.de.unidade))} → ${escapeHtml(nomeUnidade(t.para.unidade))}`;
  return `<div class="ponta"><strong>${unid}</strong><br><small>${igual ? cls(t.de) : `${cls(t.de)}<br>→ ${cls(t.para)}`}</small></div>`;
}
function statusTag(t){ return `<span class="transf-tag ${t.status}">${ROTULO_STATUS_TRANSF[t.status] || t.status}</span>`; }
const rotuloDoc = t => t.tipo === 'troca' ? 'documento da alteração' : 'NC';

function renderTransferencias(){
  const el = document.getElementById('contentTransferencias');
  if(!el || !podeVerPagina('transferencias')) return;
  ['btnNovoRepasse', 'btnNovaTroca'].forEach(id => { const b = document.getElementById(id); if(b) b.style.display = podeEditarOrc() ? '' : 'none'; });
  if(TABELAS_ERRO.transferencias){ el.innerHTML = estadoErro(TABELAS_ERRO.transferencias); return; }
  if(!TABELAS_CARREGADAS.transferencias || !TABELAS_CARREGADAS.unidades){ el.innerHTML = estadoCarregando(); return; }
  if(trFiltros.ano === null) trFiltros.ano = anoAtual();
  const sel = (id, lista, todos) => `<select onchange="trFiltros.${id}=this.value; renderTransferenciasTabela()"><option value="">${todos}</option>${opcoesSelect(lista, trFiltros[id])}</select>`;
  el.innerHTML = `
    <div class="filter-bar">
      <div class="filter-field" style="min-width:100px;"><label>Ano</label>
        <select onchange="trFiltros.ano=parseInt(this.value,10); renderTransferenciasTabela()">${opcoesSelect(anosOrcamento().map(String), String(trFiltros.ano))}</select></div>
      <div class="filter-field"><label>Tipo</label>${sel('tipo', Object.entries(ROTULO_TIPO_TRANSF).map(([valor, texto]) => ({ valor, texto })), 'Todos')}</div>
      <div class="filter-field"><label>Situação</label>${sel('status', Object.entries(ROTULO_STATUS_TRANSF).map(([valor, texto]) => ({ valor, texto })), 'Todas')}</div>
      <div class="filter-field"><label>Unidade (origem ou destino)</label>${sel('unidade', opUnidades(false), 'Todas')}</div>
    </div>
    <div class="result-count" id="trContagem"></div>
    <div class="panel"><table class="tabela-cartoes">
      <thead><tr><th>Código</th><th class="th-center">Situação</th><th>De → Para</th><th class="num th-center">Planejado</th><th class="num th-center">Realizado</th><th>Objetivo</th><th class="th-center">Ações</th></tr></thead>
      <tbody id="trBody"></tbody>
    </table></div>`;
  renderTransferenciasTabela();
}
aoMudarDadosRegistrar(['transferencias', 'unidades', 'despesas', 'acoes'], renderTransferencias);

function renderTransferenciasTabela(){
  const body = document.getElementById('trBody');
  if(!body) return;
  const f = trFiltros;
  const ordem = { prevista: 0, parcial: 1, realizada: 2, cancelada: 3 };
  const lista = TABELAS.transferencias.filter(t => t.ano === f.ano && (!f.status || t.status === f.status)
    && (!f.unidade || t.de.unidade === f.unidade || t.para.unidade === f.unidade) && (!f.tipo || t.tipo === f.tipo))
    .sort((a, b) => (ordem[a.status] - ordem[b.status]) || a.codigo.localeCompare(b.codigo));
  const ativos = lista.filter(t => t.status !== 'cancelada');
  document.getElementById('trContagem').textContent =
    `${lista.length} transferência(s) · planejado ${fmtBRL(ativos.reduce((s, t) => s + t.valor, 0))} · realizado ${fmtBRL(lista.reduce((s, t) => s + t.realizado, 0))}`;
  body.innerHTML = lista.map(t => {
    const id = escapeAttr(t.docId);
    const b = [];
    const editar = orcaUnidade(t.de.unidade);
    if(editar && t.status !== 'cancelada') b.push(`<button class="linha-btn destaque" onclick="abrirLancamentos('${id}')">${t.tipo === 'troca' ? 'Documentos' : 'NCs'}</button>`);
    b.push(`<button class="linha-btn" onclick="verTransferencia('${id}')">Ver</button>`);
    if(editar && t.tipo !== 'despesa'){
      if(t.status === 'prevista') b.push(`<button class="linha-btn" onclick="abrirFormTransferencia('${t.tipo}', '${id}')">Editar</button>`, `<button class="linha-btn perigo" onclick="cancelarTransferencia('${id}', true)">Cancelar</button>`);
      if(t.status === 'cancelada') b.push(`<button class="linha-btn" onclick="cancelarTransferencia('${id}', false)">Reativar</button>`);
    }
    const diff = t.valor - t.realizado;
    return `<tr class="${t.status === 'cancelada' ? 'linha-inativa' : ''}">
      <td class="id-cell">${escapeHtml(t.codigo)}<div class="fase-pct" style="font-family:inherit;">${ROTULO_TIPO_TRANSF[t.tipo]}</div></td>
      <td style="text-align:center;">${statusTag(t)}</td>
      <td>${deParaHtml(t)}</td>
      <td class="num">${fmtBRLCell(t.valor)}</td>
      <td class="num">${fmtBRLCell(t.realizado)}${t.status !== 'cancelada' && Math.abs(diff) > 0.004 && t.realizado !== 0 ? `<div class="fase-pct">${diff > 0 ? 'falta' : 'excede'} ${fmtBRL(Math.abs(diff))}</div>` : ''}</td>
      <td class="desc-cell">${escapeHtml(t.justificativa)}${t.processo ? `<div class="fase-pct">processo ${escapeHtml(t.processo)}</div>` : ''}</td>
      <td><div class="linha-acoes">${b.join('')}</div></td></tr>`;
  }).join('') || `<tr><td colspan="7" class="muted" style="padding:24px 26px;">Nenhuma transferência para os filtros selecionados.</td></tr>`;
}

function camposPonta(prefixo, p, opcoes){
  const o = opcoes || {};
  return `
    ${o.semUnidade ? '' : `<div class="form-field"><label for="${prefixo}Unidade">Unidade</label><select id="${prefixo}Unidade"><option value="">Selecione…</option>${opcoesSelect(o.unidades || opUnidades(true, p && p.unidade), p ? p.unidade : '')}</select></div>`}
    <div class="form-field"><label for="${prefixo}Acao">Ação do orçamento</label>${htmlCombo({ id: prefixo + 'Acao', opcoes: opcoesAcao(p && p.acao), valor: p ? p.acao : '', placeholder: 'Digite o código ou o nome…' })}</div>
    <div class="form-field"><label for="${prefixo}Origem">Origem</label><select id="${prefixo}Origem"><option value="">Selecione…</option>${opcoesSelect(opOrigens(p && p.origem), p ? p.origem : '')}</select></div>
    <div class="form-field"><label for="${prefixo}Natureza">Natureza</label><select id="${prefixo}Natureza"><option value="">Selecione…</option>${opcoesSelect(NATUREZAS, p ? p.natureza : '')}</select></div>`;
}
function lerPonta(prefixo, unidadeFixa){
  const v = s => (document.getElementById(prefixo + s) || {}).value || '';
  return { unidade: unidadeFixa || v('Unidade'), ptres: '', acao: valorCombo(prefixo + 'Acao'), origem: v('Origem'), natureza: v('Natureza') };
}
function copiarPontaDe(){
  definirCombo('tparaAcao', valorCombo('tdeAcao'));
  ['Origem', 'Natureza'].forEach(s => { document.getElementById('tpara' + s).value = document.getElementById('tde' + s).value; });
}

/* repasse (entre unidades) ou troca orçamentária (mesma unidade) */
function abrirFormTransferencia(tipo, docId){
  const t = docId ? TABELAS.transferencias.find(x => x.docId === docId) : null;
  const troca = tipo === 'troca';
  abrirFormModal({
    titulo: t ? `Editar ${troca ? 'troca orçamentária' : 'repasse'} ${t.codigo}` : (troca ? 'Nova troca orçamentária' : 'Novo repasse'),
    corpo: `
      <p class="form-nota">${troca
        ? 'Troca orçamentária: a mesma unidade passa recurso de uma ação, origem ou natureza para outra. Exige pedido formal; registre o processo. Ela nasce <strong>prevista</strong> e é realizada quando a alteração aparece no Tesouro Gerencial.'
        : 'Repasse: recurso enviado a outra unidade sem objeto definido (a unidade prioriza os pagamentos). Ele nasce <strong>previsto</strong> e é realizado pelas NCs.'}
        O código gerado (${troca ? '#TO' : '#TR'}.NNNN) deve constar na observação do documento no SIAFI.</p>
      <div class="form-grid">
        <div class="form-field"><label for="tAno">Ano</label><input type="number" id="tAno" min="2000" max="2100" value="${t ? t.ano : (trFiltros.ano || anoAtual())}"></div>
        <div class="form-field"><label for="tValor">Valor planejado (R$)</label><input type="text" id="tValor" inputmode="decimal" placeholder="0,00" value="${t ? fmtValorInput(t.valor) : ''}" onblur="const v=parseValorBR(this.value); if(!isNaN(v)) this.value=fmtValorInput(v);"></div>
        ${troca ? `<div class="form-field span-2"><label for="tUnidade">Unidade</label><select id="tUnidade"><option value="">Selecione…</option>${opcoesSelect(opUnidadesOrc(t && t.de.unidade), t ? t.de.unidade : '')}</select></div>` : ''}
      </div>
      <div class="bloco-drawer"><h4>De (sai daqui)</h4><div class="form-grid">${camposPonta('tde', t && t.de, { semUnidade: troca, unidades: opUnidadesOrc(t && t.de.unidade) })}</div></div>
      <div class="bloco-drawer"><h4>Para (entra aqui)${troca ? '' : ` · <a href="#" onclick="copiarPontaDe(); return false;" style="text-transform:none; letter-spacing:0; color:var(--c2);">copiar ação, origem e natureza</a>`}</h4><div class="form-grid">${camposPonta('tpara', t && t.para, { semUnidade: troca })}</div></div>
      <div class="bloco-drawer"><div class="form-grid">
        <div class="form-field span-2"><label for="tJust">Objetivo / justificativa</label><textarea id="tJust" maxlength="500">${t ? escapeHtml(t.justificativa) : ''}</textarea></div>
        <div class="form-field"><label for="tProc">Processo${troca ? ' do pedido formal' : ' (opcional)'}</label><input type="text" id="tProc" maxlength="100" placeholder="23381.000000.2026-00" value="${t ? escapeAttr(t.processo) : ''}"></div>
        <div class="form-field"><label for="tDoc">Documento de referência (opcional)</label><input type="text" id="tDoc" maxlength="100" placeholder="Ex.: memorando" value="${t ? escapeAttr(t.documento) : ''}"></div>
      </div></div>
      ${auditoriaTexto(t)}${t ? blocoHistorico('transferencias', t.docId) : ''}`,
    textoSalvar: t ? 'Salvar alterações' : 'Registrar',
    aoSalvar: async () => {
      const uni = troca ? document.getElementById('tUnidade').value : null;
      const x = { tipo, ano: parseInt(document.getElementById('tAno').value, 10), valor: parseValorBR(document.getElementById('tValor').value),
        de: lerPonta('tde', uni), para: lerPonta('tpara', uni), justificativa: document.getElementById('tJust').value,
        processo: document.getElementById('tProc').value, documento: document.getElementById('tDoc').value };
      const ids = [...(troca ? ['tUnidade'] : ['tdeUnidade', 'tparaUnidade']), 'tdeAcao', 'tdeOrigem', 'tdeNatureza', 'tparaAcao', 'tparaOrigem', 'tparaNatureza'];
      const faltam = ids.filter(id => COMBOS[id] ? !valorCombo(id) : !document.getElementById(id).value);
      ids.forEach(id => marcarInvalido(id, faltam.includes(id)));
      if(faltam.length) throw new Error('Preencha todos os campos de origem e destino.');
      if(!troca && x.de.unidade === x.para.unidade) throw new Error('No repasse, as unidades de origem e destino devem ser diferentes. Para mudar ação, origem ou natureza na mesma unidade, use a troca orçamentária.');
      if(troca && JSON.stringify(x.de) === JSON.stringify(x.para)) throw new Error('Na troca, ação, origem ou natureza precisam mudar.');
      if(isNaN(x.valor) || x.valor <= 0) throw new Error('Informe um valor maior que zero.');
      if(!x.justificativa.trim()){ marcarInvalido('tJust', true); throw new Error('Informe o objetivo / justificativa.'); }
      if(troca && !x.processo.trim()){ marcarInvalido('tProc', true); throw new Error('Informe o processo do pedido formal.'); }
      if(t){ await Repo.transferencias.atualizar(t.docId, x); fecharFormModal(); mostrarToast(`${t.codigo} atualizada.`); }
      else { const codigo = await Repo.transferencias.criar(x); fecharFormModal(); mostrarToast(troca ? `Troca ${codigo} registrada como prevista.` : `Repasse ${codigo} registrado como previsto.`); }
    },
  });
  if(t) carregarHistorico('transferencias', t.docId);
}

function detalheTransferencia(t){
  const desp = t.despesa ? TABELAS.despesas.find(d => d.docId === t.despesa) : null;
  return `
    <dl class="modal-dl">
      <div class="campo"><span class="rot">Código · tipo</span><span class="val"><span class="id-cell" style="font-size:15.5px;">${escapeHtml(t.codigo)}</span> · ${ROTULO_TIPO_TRANSF[t.tipo]}</span></div>
      <div class="campo"><span class="rot">Situação</span><span class="val">${statusTag(t)} · planejado ${fmtBRL(t.valor)} · realizado ${fmtBRL(t.realizado)}</span></div>
      <div class="campo"><span class="rot">De</span><span class="val">${pontaHtml(t.de)}</span></div>
      <div class="campo"><span class="rot">Para</span><span class="val">${pontaHtml(t.para)}</span></div>
      <div class="campo"><span class="rot">Objetivo / justificativa</span><span class="val">${escapeHtml(t.justificativa)}</span></div>
      ${desp ? `<div class="campo"><span class="rot">Despesa</span><span class="val"><a href="#" onclick="verDespesa('${escapeAttr(desp.docId)}'); return false;" class="link-suap">${escapeHtml(desp.id || desp.descricao)}</a></span></div>` : ''}
      ${t.processo ? `<div class="campo"><span class="rot">Processo</span><span class="val">${escapeHtml(t.processo)}</span></div>` : ''}
      ${t.documento ? `<div class="campo"><span class="rot">Documento de referência</span><span class="val">${escapeHtml(t.documento)}</span></div>` : ''}
    </dl>`;
}
function tabelaLancamentos(t, editar){
  const ord = t.lancamentos.slice().sort((a, b) => (a.data + (a.registradoEm || '')).localeCompare(b.data + (b.registradoEm || '')));
  return `<div class="panel"><table class="exec-tab">
    <thead><tr><th>Data</th><th>Tipo</th><th>Nº do ${rotuloDoc(t)}</th><th class="num th-center">Valor</th><th>Lançado por</th><th></th></tr></thead>
    <tbody>${ord.map(l => `<tr><td>${fmtDataISO(l.data)}</td><td>${l.valor < 0 ? 'Anulação' : (t.tipo === 'troca' ? 'Alteração' : 'NC')}</td>
      <td class="id-cell">${escapeHtml(l.numero)}</td><td class="num">${fmtBRLCell(l.valor)}</td><td class="muted" style="font-size:12.5px;">${escapeHtml(l.por || '')}</td>
      <td>${editar ? `<button class="linha-btn perigo" onclick="removerLancamentoTransf('${escapeAttr(l.id)}')">Excluir</button>` : ''}</td></tr>`).join('')
      || `<tr><td colspan="6" class="muted">Nenhum ${rotuloDoc(t)} lançado.</td></tr>`}</tbody>
    <tfoot><tr><td colspan="3">Realizado</td><td class="num">${fmtBRLCell(t.realizado)}</td><td colspan="2">${Math.abs(t.valor - t.realizado) > 0.004 ? `${t.valor > t.realizado ? 'falta' : 'excede'} ${fmtBRL(Math.abs(t.valor - t.realizado))}` : 'bate com o planejado'}</td></tr></tfoot>
  </table></div>`;
}
function verTransferencia(docId){
  const t = TABELAS.transferencias.find(x => x.docId === docId);
  if(!t) return;
  abrirFormModal({ titulo: `Transferência ${t.codigo}`, corpo: `${detalheTransferencia(t)}
    <div class="bloco-drawer"><h4>${t.tipo === 'troca' ? 'Documentos da alteração' : 'Notas de crédito (NC)'}</h4>${tabelaLancamentos(t, false)}</div>
    ${auditoriaTexto(t)}${blocoHistorico('transferencias', t.docId)}` });
  carregarHistorico('transferencias', t.docId);
}

/* lançamentos: NCs / anulações / documentos da alteração (depois virão da importação do Tesouro Gerencial) */
let lancDocId = null;
function abrirLancamentos(docId){
  lancDocId = docId;
  abrirFormModal({ titulo: 'Lançamentos', largo: true, corpo: '<div id="lancCorpo"></div>' });
  renderLancamentos();
}
aoMudarDadosRegistrar(['transferencias'], () => {
  if(lancDocId && document.getElementById('lancCorpo') && !document.getElementById('formModal').classList.contains('hidden')) renderLancamentos();
});
function renderLancamentos(){
  const el = document.getElementById('lancCorpo');
  const t = TABELAS.transferencias.find(x => x.docId === lancDocId);
  if(!el || !t) return;
  document.getElementById('formModalTitle').textContent = `${t.tipo === 'troca' ? 'Documentos' : 'NCs'} · ${t.codigo}`;
  el.innerHTML = `${detalheTransferencia(t)}
    <div class="bloco-drawer"><h4>${t.tipo === 'troca' ? 'Documentos da alteração' : 'Notas de crédito (NC)'}</h4>
      ${tabelaLancamentos(t, true)}
      <div class="exec-form">
        <div class="form-field"><label>Tipo</label><select id="lcTipo">${opcoesSelect([{ valor: 'nc', texto: t.tipo === 'troca' ? 'Alteração' : 'NC' }, { valor: 'anulacao', texto: 'Anulação' }], 'nc')}</select></div>
        <div class="form-field"><label>Número</label><input type="text" id="lcNum" maxlength="40" placeholder="${t.tipo === 'troca' ? 'Nº do documento' : '2026NC000123'}"></div>
        <div class="form-field"><label>Data</label><input type="date" id="lcData" value="${hojeISO()}"></div>
        <div class="form-field"><label>Valor (R$)</label><input type="text" id="lcValor" inputmode="decimal" placeholder="${fmtValorInput(Math.max(0, t.valor - t.realizado))}"></div>
        <button class="acao-btn" onclick="lancarDocumentoTransf()">Lançar</button>
      </div>
      <p class="form-nota" style="margin-top:10px;">A transferência fica <strong>realizada</strong> quando a soma bate com o planejado. Anulação reduz o realizado (informe o valor positivo). Por enquanto o lançamento é manual; depois virá da importação do Tesouro Gerencial, reconhecendo o código <strong>${escapeHtml(t.codigo)}</strong> na observação.</p>
    </div>`;
}
async function lancarDocumentoTransf(){
  const t = TABELAS.transferencias.find(x => x.docId === lancDocId);
  const tipo = document.getElementById('lcTipo').value, numero = document.getElementById('lcNum').value.trim();
  const data = document.getElementById('lcData').value;
  let valor = parseValorBR(document.getElementById('lcValor').value);
  if(!numero) return mostrarErroForm('Informe o número do documento.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(data)) return mostrarErroForm('Informe a data.');
  if(isNaN(valor) || valor <= 0) return mostrarErroForm('Informe um valor maior que zero.');
  if(tipo === 'anulacao'){
    if(valor > t.realizado + 0.004) return mostrarErroForm(`A anulação não pode passar do realizado (${fmtBRL(t.realizado)}).`);
    valor = -valor;
  } else if(t.realizado + valor > t.valor + 0.004 && !(await confirmarGedi({ titulo: 'Lançar mesmo assim?', texto: `O realizado (${fmtBRL(t.realizado + valor)}) passará do planejado (${fmtBRL(t.valor)}).`, rotulo: 'Lançar' }))) return;
  esconderErroForm();
  try{ await Repo.transferencias.adicionarLancamento(t.docId, { tipo, numero, data, valor }); mostrarToast(tipo === 'anulacao' ? 'Anulação lançada.' : 'Documento lançado.'); }
  catch(e){ mostrarErroForm(traduzirErro(e)); }
}
async function removerLancamentoTransf(lancId){
  if(!(await confirmarGedi({ titulo: 'Excluir este lançamento?', rotulo: 'Excluir', perigo: true }))) return;
  try{ await Repo.transferencias.removerLancamento(lancDocId, lancId); mostrarToast('Lançamento excluído.'); } catch(e){ mostrarErroForm(traduzirErro(e)); }
}
async function cancelarTransferencia(docId, cancelar){
  if(!(await confirmarGedi(cancelar ? { titulo: 'Cancelar esta transferência?', texto: 'Ela deixa de contar nos saldos.', rotulo: 'Cancelar a transferência', perigo: true } : { titulo: 'Reativar esta transferência?', texto: 'Ela volta a contar nos saldos.', rotulo: 'Reativar' }))) return;
  try{ await Repo.transferencias.definirCancelada(docId, cancelar); mostrarToast(cancelar ? 'Transferência cancelada.' : 'Transferência reativada.'); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}
