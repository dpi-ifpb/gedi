/* ================= Orçamento · Demandas =================
 * Abas: Todas · Minhas pendências (com contador) · Em análise. Os demais status ficam no filtro.
 *
 * Fluxo da demanda:
 *   Em análise → (Priorizar → Priorizada, ganha o ID) | (Devolver para ajuste → Em ajuste → reenviar → Em análise)
 *              | (Não priorizar → Não priorizada, sem ID; pode ser reavaliada)
 *   Priorizada → [NC da transferência, se a fonte é outra unidade] → Empenho → Pagamento → Concluída
 *   Cancelar: até o 1º empenho (com NC lançada, é preciso anular a NC antes).
 * Quem faz o quê:
 *   - Demandante de despesas (registrador_despesas): demanda, ajusta e reenvia nas unidades do seu escopo;
 *   - Gestor de planejamento: demanda, prioriza, devolve, não prioriza e cancela nas unidades do seu escopo.
 *     A fonte do recurso é a própria unidade executora ou, se o escopo incluir a Reitoria, a Reitoria;
 *   - Gestor de orçamento: lança a NC da transferência (unidade fonte) e a execução — empenhos, pagamentos
 *     e evolução física (unidade executora). Empenhos e pagamentos passarão a vir do Tesouro Gerencial;
 *   - leitores: consultam.
 * ID: #UU.NNNN.O.FFF[.HEX], gerado na PRIORIZAÇÃO. Depois de gerado, a base nunca muda.
 * (Internamente: status pendente / ajuste / deferida / indeferida; cancelada = ativo false.)
 */
let listaFiltros = { aba: null, ano: 'todos', busca: '', unidade: '', status: '' };

// Desde a v6.18, registrar e alterar demandas é do sistêmico (administrador e gestor de planejamento sistêmico).
const podeAnalisar = d => d.ativo && planejaDemandas();               // priorizar / devolver / não priorizar
const podeExecutar = d => d.ativo && orcaUnidade(d.unidade);          // pagamentos e evolução física
const podeRegistrar = () => planejaDemandas();                         // demandar
const podeCadastrar = () => planejaDemandas();                         // salvar e priorizar (demanda + priorização)
/* Editar: em análise ou em ajuste, só quem registrou (o demandante da unidade, ou o gestor que
 * registrou a própria demanda). Quem analisa não edita a demanda: devolve para ajuste.
 * Priorizada: o gestor de planejamento corrige a priorização (valor, fonte, beneficiárias). */
const ehAutor = d => !!d.criadoPor && d.criadoPor.toLowerCase() === emailLogado();
function editaDemanda(d){ return planejaDemandas(); }
function podeEditarRegistro(d){
  if(!d.ativo) return false;
  return planejaDemandas();
}
// cancelar: até o 1º empenho. Em análise/ajuste, o demandante também pode retirar a demanda.
function podeCancelar(d){
  if(!d.ativo || d.empenhos.length || (d.nes || []).length) return false;
  return planejaDemandas();
}
// fontes possíveis para uma executora: ela mesma e, se o escopo incluir a Reitoria, a Reitoria
function fontesPossiveis(executora, atual){
  const l = [];
  if(executora && planejaUnidade(executora)) l.push(executora);
  if(planejaUnidade(Repo.despesas.FONTE_PADRAO) && !l.includes(Repo.despesas.FONTE_PADRAO)) l.push(Repo.despesas.FONTE_PADRAO);
  if(atual && !l.includes(atual) && planejaUnidade(atual)) l.push(atual);
  return l;
}

/* ---------- status apresentado ---------- */
const ESTADOS_DEMANDA = {
  em_analise:     { nome: 'Em análise',     cls: 'st-analise' },
  em_ajuste:      { nome: 'Em ajuste',      cls: 'st-ajuste' },
  priorizada:     { nome: 'Priorizada',     cls: 'st-priorizada' },
  em_execucao:    { nome: 'Em execução',    cls: 'st-execucao' },
  concluida:      { nome: 'Concluída',      cls: 'st-concluida' },
  nao_priorizada: { nome: 'Não priorizada', cls: 'st-nao' },
  cancelada:      { nome: 'Cancelada',      cls: 'st-cancelada' },
};
function estadoDemanda(d){
  if(!d.ativo) return 'cancelada';
  if(d.status === 'pendente') return 'em_analise';
  if(d.status === 'ajuste') return 'em_ajuste';
  if(d.status === 'indeferida') return 'nao_priorizada';
  const r = resumoExecucao(d);
  if(r.fase === 'Quitada') return 'concluida';
  if(r.empenhado > 0.004) return 'em_execucao';
  return 'priorizada';
}
function statusDemandaTag(d){
  const e = ESTADOS_DEMANDA[estadoDemanda(d)];
  return `<span class="st-pill ${e.cls}">${e.nome}</span>`;
}
// mantidos para outras telas
function resultadoTag(status){
  const cls = status === 'deferida' ? 'sit-atendida' : status === 'indeferida' ? 'sit-indeferida' : 'sit-prevista';
  return `<span class="sit-tag ${cls}">${RESULTADOS_ANALISE[status] || status}</span>`;
}
function faseTag(d){
  if(d.status !== 'deferida' || !d.ativo) return statusDemandaTag(d);
  const pct = d.percentual ? (() => { const r = resumoExecucao(d); return `<div class="fase-pct">${fmtPct(r.fisico)} executado · ${fmtPct(r.pctPago)} pago</div>`; })() : '';
  return `${statusDemandaTag(d)}${pct}`;
}
function fmtPct(v){ return `${(Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`; }
function processoCell(d){
  if(!d.processo && !d.linkSuap) return '<span class="muted">—</span>';
  const num = escapeHtml(d.processo || 'Processo');
  return d.linkSuap
    ? `<a class="link-suap" href="${escapeAttr(d.linkSuap)}" target="_blank" rel="noopener" title="Abrir no SUAP">${num} ↗</a>`
    : num;
}

/* ---------- recurso e próximo passo ---------- */
// o recurso está na executora? (sem transferência automática, ou com ela realizada)
function recursoNaUnidade(d){
  const t = TABELAS.transferencias.find(x => x.docId === `auto_${d.docId}`) || transferenciaDaDespesa(d);
  if(t) return t.status === 'realizada' || t.status === 'cancelada';
  return !Repo.precisaTransferencia(d);
}
function emailLogado(){ return ((firebase.auth().currentUser || {}).email || '').toLowerCase(); }
/* { acao, quem, minha } — o que falta e de quem é a vez */
function proximoPasso(d){
  const e = estadoDemanda(d);
  const go = u => `Gestor de orçamento · ${nomeUnidade(u)}`;
  if(e === 'em_analise') return { acao: 'Analisar', quem: 'Gestor de planejamento', minha: planejaUnidade(d.unidade) };
  if(e === 'em_ajuste'){
    // de quem demandou (ou de qualquer demandante da unidade, se quem demandou não é gestor dela)
    return { acao: 'Editar e reenviar', quem: 'Quem registrou a demanda', minha: editaDemanda(d) };
  }
  if(e === 'priorizada' || e === 'em_execucao'){
    if(!recursoNaUnidade(d)) return { acao: 'Lançar a NC da transferência', quem: go(d.fonte), minha: orcaUnidade(d.fonte) };
    return { acao: e === 'priorizada' ? 'Empenhar' : 'Pagar', quem: go(d.unidade), minha: orcaUnidade(d.unidade) };
  }
  return null;
}
const ehMinha = d => { const p = proximoPasso(d); return !!(p && p.minha); };
function minhasPendencias(){ return TABELAS.despesas.filter(ehMinha); }
function proximoPassoCell(d){
  const p = proximoPasso(d);
  if(!p) return '<span class="muted">—</span>';
  return `<div class="prox-passo${p.minha ? ' minha' : ''}"><strong>${escapeHtml(p.acao)}</strong><span>${p.minha ? 'Com você' : escapeHtml(p.quem)}</span></div>`;
}

/* ---------- contador de pendências (aba e menu) ---------- */
function atualizarContadorPendencias(){
  const n = minhasPendencias().length;
  const badge = document.getElementById('navListaBadge');
  if(badge){ badge.textContent = n; badge.style.display = n ? '' : 'none'; }
  const aba = document.getElementById('abaMinhasContador');
  if(aba){ aba.textContent = n || ''; aba.classList.toggle('alerta', n > 0); }
}
aoMudarDadosRegistrar(['despesas', 'transferencias'], atualizarContadorPendencias);

/* ---------- tela ---------- */
const ABAS_DEMANDAS = [
  { id: 'todas', nome: 'Todas' },
  { id: 'minhas', nome: 'Minhas pendências', contador: 'abaMinhasContador' },
  { id: 'em_analise', nome: 'Em análise', contador: 'abaAnaliseContador' },
];
function renderLista(){
  const el = document.getElementById('contentLista');
  if(!el || !podeVerPagina('lista')) return;
  document.getElementById('btnRegistrarDespesa').style.display = podeRegistrar() ? '' : 'none';
  document.getElementById('btnImportarDespesas').style.display = temPerfil(P_ADMIN) ? '' : 'none';

  if(TABELAS_ERRO.despesas){ el.innerHTML = estadoErro(TABELAS_ERRO.despesas); return; }
  if(!TABELAS_CARREGADAS.despesas || !TABELAS_CARREGADAS.unidades){ el.innerHTML = estadoCarregando('Carregando demandas…'); return; }

  // primeira abertura: Minhas pendências, se houver; senão, Todas
  if(!listaFiltros.aba) listaFiltros.aba = minhasPendencias().length ? 'minhas' : 'todas';
  const anos = [...new Set(TABELAS.despesas.map(d => d.ano))].sort((a, b) => b - a);
  if(listaFiltros.ano !== 'todos' && !anos.includes(Number(listaFiltros.ano))) listaFiltros.ano = 'todos';
  const unidades = unidadesOrdenadas(false).filter(u => !soRegistrador() || demandaUnidade(u.codigo))
    .map(u => ({ valor: u.codigo, texto: u.nome }));
  const estados = Object.entries(ESTADOS_DEMANDA).map(([k, e]) => ({ valor: k, texto: e.nome }));
  const nAnalise = TABELAS.despesas.filter(d => estadoDemanda(d) === 'em_analise').length;

  el.innerHTML = `
    <div class="demandas-topo">
      <div class="seg" role="tablist" aria-label="Visão da lista">
        ${ABAS_DEMANDAS.map(a => { const ativa = !listaFiltros.status && listaFiltros.aba === a.id; return `<button type="button" role="tab" class="seg-b ${ativa ? 'ativa' : ''}" aria-selected="${ativa}" onclick="trocarAbaLista('${a.id}')">
          ${a.nome}${a.contador ? ` <span class="n" id="${a.contador}">${a.id === 'em_analise' ? (nAnalise || '') : ''}</span>` : ''}</button>`; }).join('')}
      </div>
    </div>
    <div class="filter-bar">
      <div class="filter-field" style="min-width:220px; flex:1;">
        <label for="lfBusca">Buscar</label>
        <input type="text" id="lfBusca" placeholder="ID, descrição ou processo…" value="${escapeAttr(listaFiltros.busca)}" oninput="onListaFiltro()">
      </div>
      <div class="filter-field">
        <label for="lfStatus">Situação</label>
        <select id="lfStatus" onchange="onListaFiltro(true)"><option value="">Todas (exceto canceladas)</option>${opcoesSelect(estados, listaFiltros.status)}</select>
      </div>
      <div class="filter-field">
        <label for="lfUnidade">Unidade</label>
        <select id="lfUnidade" onchange="onListaFiltro()"><option value="">Todas</option>${opcoesSelect(unidades, listaFiltros.unidade)}</select>
      </div>
      <div class="filter-field" style="min-width:110px;">
        <label for="lfAno">Ano</label>
        <select id="lfAno" onchange="onListaFiltro()"><option value="todos">Todos</option>${opcoesSelect(anos.map(String), String(listaFiltros.ano))}</select>
      </div>
      <button class="filter-clear" onclick="limparListaFiltros()">Limpar filtros</button>
    </div>
    <div class="result-count" id="listaContagem"></div>
    <div class="panel">
      <table class="tabela-cartoes tabela-demandas">
        <thead><tr>
          <th>Demanda</th><th>Unidade</th><th>Descrição</th>
          <th class="num th-center">Valor</th><th class="th-center">Situação</th><th>Próximo passo</th><th class="th-center">Ações</th>
        </tr></thead>
        <tbody id="listaBody"></tbody>
        <tfoot id="listaFoot"></tfoot>
      </table>
    </div>`;
  atualizarContadorPendencias();
  renderListaTabela();
}
aoMudarDadosRegistrar(['despesas', 'unidades', 'origens', 'financiadores', 'transferencias'], renderLista);

// escolher uma aba limpa a situação; escolher uma situação desmarca as abas (vale para todas as demandas)
function trocarAbaLista(aba){
  listaFiltros.aba = aba;
  listaFiltros.status = '';
  renderLista();
}
function onListaFiltro(mudouSituacao){
  const v = id => (document.getElementById(id) || {}).value || '';
  listaFiltros.ano = v('lfAno') || 'todos';
  listaFiltros.busca = v('lfBusca');
  listaFiltros.unidade = v('lfUnidade');
  listaFiltros.status = v('lfStatus');
  if(mudouSituacao){ if(listaFiltros.status) listaFiltros.aba = 'todas'; renderLista(); return; }
  renderListaTabela();
}
function limparListaFiltros(){
  listaFiltros = { aba: listaFiltros.aba, ano: 'todos', busca: '', unidade: '', status: '' };
  renderLista();
}

function despesasDaAba(){
  const aba = listaFiltros.aba;
  const busca = listaFiltros.busca.trim().toLowerCase();
  const ordem = Object.keys(ESTADOS_DEMANDA);
  return TABELAS.despesas.filter(d => {
    const e = estadoDemanda(d);
    if(listaFiltros.status){ if(e !== listaFiltros.status) return false; }
    else {
      if(e === 'cancelada') return false;
      if(aba === 'minhas' && !ehMinha(d)) return false;
      if(aba === 'em_analise' && e !== 'em_analise') return false;
    }
    if(listaFiltros.ano !== 'todos' && d.ano !== Number(listaFiltros.ano)) return false;
    if(listaFiltros.unidade && d.unidade !== listaFiltros.unidade) return false;
    if(busca && !`${d.id || ''} ${d.descricao} ${d.processo}`.toLowerCase().includes(busca)) return false;
    return true;
  }).sort((a, b) => (ordem.indexOf(estadoDemanda(a)) - ordem.indexOf(estadoDemanda(b)))
    || (a.id || '~').localeCompare(b.id || '~') || ((a.criadoEm || 0) - (b.criadoEm || 0)));
}

function botoesLinha(d){
  const b = [];
  const id = escapeAttr(d.docId);
  const e = estadoDemanda(d);
  if(e === 'em_analise' && podeAnalisar(d)) b.push(`<button class="linha-btn destaque" onclick="abrirAnalise('${id}')">Analisar</button>`);
  if(e === 'em_ajuste' && podeEditarRegistro(d)) b.push(`<button class="linha-btn${ehMinha(d) ? ' destaque' : ''}" onclick="abrirFormRegistro('${id}')">Editar</button>`);
  b.push(`<button class="linha-btn" onclick="verDespesa('${id}')">Ver</button>`);
  if(d.status === 'deferida') b.push(`<button class="linha-btn${podeExecutar(d) && ehMinha(d) ? ' destaque' : ''}" onclick="abrirExecucao('${id}')">Execução</button>`);
  if((e === 'em_analise' || d.status === 'deferida') && podeEditarRegistro(d)) b.push(`<button class="linha-btn" onclick="abrirFormRegistro('${id}')">Editar</button>`);
  if(e === 'nao_priorizada' && podeAnalisar(d)) b.push(`<button class="linha-btn" onclick="abrirAnalise('${id}')">Reavaliar</button>`);
  if(podeCancelar(d)) b.push(`<button class="linha-btn perigo" onclick="abrirCancelamento('${id}')">Cancelar</button>`);
  if(!d.ativo && temPerfil(P_ADMIN)) b.push(`<button class="linha-btn" onclick="reativarDemanda('${id}')">Reativar</button>`);
  return `<div class="linha-acoes">${b.join('')}</div>`;
}

function renderListaTabela(){
  const body = document.getElementById('listaBody');
  if(!body) return;
  const lista = despesasDaAba();
  const cont = {};
  lista.forEach(d => { const e = estadoDemanda(d); cont[e] = (cont[e] || 0) + 1; });
  const partes = Object.keys(ESTADOS_DEMANDA).filter(k => cont[k]).map(k => `${cont[k]} ${ESTADOS_DEMANDA[k].nome.toLowerCase()}`);
  document.getElementById('listaContagem').textContent = `${lista.length} demanda(s) exibida(s)${partes.length > 1 ? ` · ${partes.join(' · ')}` : ''}`;

  const vazio = listaFiltros.aba === 'minhas' ? 'Nenhuma pendência com você.' : 'Nenhuma demanda para os filtros selecionados.';
  body.innerHTML = lista.map(d => `
    <tr class="${d.ativo ? '' : 'linha-inativa'}">
      <td class="id-cell"><div>${d.id ? escapeHtml(d.id) : '<span class="muted">sem ID</span>'}<div class="sub-data">${fmtDataHora(d.criadoEm)}</div></div></td>
      <td>${escapeHtml(nomeUnidade(d.unidade))}</td>
      <td class="desc-cell"><div>${escapeHtml(d.descricao)}<div class="sub-data">${escapeHtml(d.natureza)}${d.origem ? ` · ${escapeHtml(d.origem)}` : ''}${d.processo ? ` · ${escapeHtml(d.processo)}` : ''}</div></div></td>
      <td class="num">${fmtBRLCell(d.valor)}</td>
      <td style="text-align:center;">${faseTag(d)}</td>
      <td>${proximoPassoCell(d)}</td>
      <td>${botoesLinha(d)}</td>
    </tr>`).join('') || `<tr><td colspan="7" class="muted" style="padding:24px 26px;">${vazio}</td></tr>`;

  const total = lista.filter(d => d.ativo).reduce((s, d) => s + d.valor, 0);
  document.getElementById('listaFoot').innerHTML = `<tr><td colspan="3">Total (exceto canceladas)</td><td class="num">${fmtBRLCell(total)}</td><td colspan="3"></td></tr>`;
}

/* ---------- campos da demanda (registro) ---------- */
function camposDemandaHtml(d, unidades, deferida, aoMudarUnidade){
  const anoPadrao = listaFiltros.ano !== 'todos' ? Number(listaFiltros.ano) : new Date().getFullYear();
  return `
      <div class="form-grid">
        <div class="form-field">
          <label for="rfAno">Ano de referência</label>
          <input type="number" id="rfAno" min="2000" max="2100" step="1" value="${d ? d.ano : anoPadrao}" ${deferida ? 'disabled' : ''} ${aoMudarUnidade ? `onchange="${aoMudarUnidade}()"` : ''}>
        </div>
        <div class="form-field">
          <label for="rfUnidade">Unidade executora</label>
          ${htmlCombo({ id: 'rfUnidade', opcoes: unidades, valor: d ? d.unidade : (unidades.length === 1 ? unidades[0].valor : ''), desabilitado: deferida, aoMudar: aoMudarUnidade || null })}
        </div>
        <div class="form-field span-2">
          <label for="rfDescricao">Descrição</label>
          <textarea id="rfDescricao" maxlength="500">${d ? escapeHtml(d.descricao) : ''}</textarea>
        </div>
        <div class="form-field">
          <label for="rfValor">Valor (R$)</label>
          <input type="text" id="rfValor" inputmode="decimal" placeholder="0,00" value="${d ? fmtValorInput(d.valor) : ''}"
            onblur="const v=parseValorBR(this.value); if(!isNaN(v)) this.value=fmtValorInput(v);">
        </div>
        <div class="form-field">
          <label for="rfNatureza">Natureza</label>
          <select id="rfNatureza"><option value="">Selecione…</option>${opcoesSelect(NATUREZAS, d ? d.natureza : '')}</select>
        </div>
        <div class="form-field span-2">
          <label class="check-linha"><input type="checkbox" id="rfPercentual" ${d && d.percentual ? 'checked' : ''}>
            <span>Acompanhar em percentual<small>Para obras e serviços de engenharia: registra a evolução física (0 a 100%) e o percentual pago.</small></span></label>
        </div>
        <div class="form-field">
          <label for="rfProcesso">Nº do processo eletrônico</label>
          <input type="text" id="rfProcesso" maxlength="100" placeholder="Ex.: 23381.000123.2026-45" value="${d ? escapeAttr(d.processo) : ''}">
        </div>
        <div class="form-field">
          <label for="rfLink">Link do processo no SUAP</label>
          <input type="url" id="rfLink" maxlength="500" placeholder="https://suap.ifpb.edu.br/…" value="${d ? escapeAttr(d.linkSuap) : ''}">
        </div>
      </div>`;
}
function lerCamposDemanda(d){
  const dados = {
    ano: parseInt(document.getElementById('rfAno').value, 10),
    unidade: valorCombo('rfUnidade'),
    descricao: document.getElementById('rfDescricao').value.trim(),
    valor: parseValorBR(document.getElementById('rfValor').value),
    natureza: document.getElementById('rfNatureza').value,
    processo: document.getElementById('rfProcesso').value.trim(),
    linkSuap: document.getElementById('rfLink').value.trim(),
    percentual: document.getElementById('rfPercentual').checked,
  };
  dados.fonte = d && d.status === 'deferida' ? d.fonte : dados.unidade;   // a fonte é definida na priorização
  const erros = [];
  const checar = (id, ok, msg) => { marcarInvalido(id, !ok); if(!ok) erros.push(msg); };
  checar('rfAno', dados.ano >= 2000 && dados.ano <= 2100, 'Informe um ano válido.');
  checar('rfUnidade', !!dados.unidade, 'Selecione a unidade.');
  const uVig = dados.unidade && TABELAS.unidades.find(u => u.codigo === dados.unidade);
  if(uVig && !(d && d.status === 'deferida') && dados.ano >= 2000 && !vigenteNoAno(uVig, dados.ano))
    checar('rfUnidade', false, `${uVig.nome} não pertence ao IFPB em ${dados.ano} (vale ${textoVigencia(uVig.vigencia)}).`);
  checar('rfDescricao', dados.descricao.length > 0, 'Informe a descrição.');
  checar('rfValor', !isNaN(dados.valor) && dados.valor >= 0, 'Informe um valor válido (ex.: 12.345,67).');
  checar('rfNatureza', !!dados.natureza, 'Selecione a natureza.');
  checar('rfLink', !dados.linkSuap || /^https:\/\/\S+$/.test(dados.linkSuap), 'O link do SUAP deve começar com https://');
  return { dados, erros };
}

/* ---------- demandar / editar ---------- */
function abrirFormRegistro(docId){
  const d = docId ? TABELAS.despesas.find(x => x.docId === docId) : null;
  if(docId && !d){ mostrarToast('Demanda não encontrada.', true); return; }
  const deferida = d && d.status === 'deferida';
  const emAjuste = d && d.status === 'ajuste';
  const unidades = unidadesOnde(deferida ? planejaUnidade : demandaUnidade, d && d.unidade)
    .map(u => ({ valor: u.codigo, texto: `${u.nome} (${u.codigo})` }));
  if(!unidades.length){ mostrarToast('Nenhuma unidade liberada para você registrar demandas. Fale com o administrador.', true); return; }

  // grava a demanda (nova ou editada) e devolve o id do documento
  const salvarDemanda = async (reenviar) => {
    const { dados, erros } = lerCamposDemanda(d);
    if(erros.length) throw new Error(erros.join(' '));
    if(d){ const avisos = await Repo.despesas.atualizarRegistro(d.docId, dados, { reenviar }); return { docId: d.docId, avisos }; }
    return { docId: await Repo.despesas.registrar(dados), avisos: [] };
  };
  const salvarEFechar = async () => {
    const r = await salvarDemanda();
    fecharFormModal();
    if(!d){ listaFiltros.aba = 'todas'; listaFiltros.status = ''; renderLista(); }
    mostrarToast(r.avisos.length ? r.avisos.join(' ') : (d ? (emAjuste ? 'Ajuste salvo. A demanda continua com você até ser reenviada.' : 'Demanda atualizada.') : 'Demanda registrada. Ela fica "Em análise" até o gestor de planejamento analisar.'), r.avisos.length > 0);
  };
  const reenviar = async () => {
    await salvarDemanda(true);
    fecharFormModal();
    mostrarToast('Demanda reenviada para análise.');
  };
  // "Salvar e priorizar": grava a demanda e segue para a 2ª etapa (priorização)
  const priorizaAqui = !deferida && !emAjuste && podeCadastrar();
  const salvarEPriorizar = async () => {
    const uni = valorCombo('rfUnidade');
    if(uni && !planejaUnidade(uni)) throw new Error(`Você não prioriza demandas de ${nomeUnidade(uni)}. Use "Salvar": a demanda segue para quem prioriza.`);
    const r = await salvarDemanda();
    await esperarDespesa(r.docId);
    abrirAnalise(r.docId, true);
  };

  if(emAjuste){
    abrirFormModal({
      titulo: 'Ajustar demanda',
      descricao: 'A demanda foi devolvida pelo gestor de planejamento. Faça os ajustes e reenvie para análise.',
      corpo: `
        <div class="aviso-caixa aviso-ajuste"><strong>Motivo da devolução</strong><p>${escapeHtml((d.ajuste && d.ajuste.motivo) || '—')}</p>
          ${d.ajuste && d.ajuste.em ? `<small>Devolvida em ${fmtDataHora(d.ajuste.em)}</small>` : ''}</div>
        <div class="form-secao"><h3 class="form-secao-titulo">Demanda</h3>
        ${camposDemandaHtml(d, unidades, false)}</div>`,
      textoSalvar: 'Reenviar para análise',
      aoSalvar: reenviar,
      secundarios: [{ texto: 'Salvar sem reenviar', fn: salvarEFechar }],
    });
    return;
  }

  abrirFormModal({
    titulo: d ? (deferida ? 'Editar demanda priorizada' : 'Editar demanda') : 'Nova demanda',
    descricao: deferida ? `Demanda priorizada com o ID ${d.id}.`
      : (priorizaAqui ? 'Etapa 1 de 2 · Demanda. "Salvar" deixa a demanda em análise; "Salvar e priorizar" segue para a etapa 2.'
                      : 'Preencha a demanda. Ela fica em análise até o gestor de planejamento analisar.'),
    corpo: `
      ${deferida ? `<div class="id-preview"><div class="id-valor">${escapeHtml(d.id)}</div>
        <div class="id-nota">Ano e unidade executora não mudam; origem, financiador, ação e unidades beneficiadas são alterados na priorização.</div></div>` : ''}
      <div class="form-secao"><h3 class="form-secao-titulo">Demanda</h3>
      ${camposDemandaHtml(d, unidades, deferida)}</div>`,
    textoSalvar: priorizaAqui ? 'Salvar e priorizar' : 'Salvar',
    aoSalvar: priorizaAqui ? salvarEPriorizar : salvarEFechar,
    secundarios: priorizaAqui ? [{ texto: 'Salvar', fn: salvarEFechar }] : [],
  });
}
// espera a despesa recém-gravada chegar à lista ao vivo (normalmente é imediato)
async function esperarDespesa(docId){
  for(let i = 0; i < 40; i++){
    if(TABELAS.despesas.some(x => x.docId === docId)) return;
    await new Promise(r => setTimeout(r, 100));
  }
}

/* ---------- campos da priorização (origem, financiador, ação, unidades, fonte) ---------- */
function camposPriorizacaoHtml(d, executora, ano){
  const origens = origensOrdenadas(false).filter(o => o.ativo || (d && o.sigla === d.origem))
    .map(o => ({ valor: o.sigla, texto: `${o.sigla} (código ${o.codigo})` }));
  const financiadores = [{ valor: FINANCIADOR_NENHUM, texto: '000 · Sem financiador' }]
    .concat(financiadoresOrdenados(false).filter(f => f.ativo || (d && f.codigo === d.financiador))
      .map(f => ({ valor: f.codigo, texto: `${f.codigo} · ${f.descricao}` })));
  const deferida = d && d.status === 'deferida';
  return `
        <div class="form-grid">
          <div class="form-field">
            <label for="afOrigem">Origem</label>
            <select id="afOrigem" onchange="previewIdPriorizacao()"><option value="">Selecione…</option>${opcoesSelect(origens, d ? d.origem : '')}</select>
          </div>
          <div class="form-field">
            <label for="afFinanciador">Financiador</label>
            ${htmlCombo({ id: 'afFinanciador', opcoes: financiadores, valor: (d && d.financiador) || FINANCIADOR_NENHUM, aoMudar: 'previewIdPriorizacao' })}
          </div>
          <div class="form-field span-2">
            <label for="afAcao">Ação do orçamento</label>
            ${htmlCombo({ id: 'afAcao', opcoes: opcoesAcao(d && d.acao), valor: d ? d.acao : '', placeholder: 'Digite o código ou parte do nome da ação…' })}
            ${TABELAS.acoes.length ? '' : '<span class="ajuda">Nenhuma ação cadastrada. O administrador cadastra em Administração → Cadastros.</span>'}
          </div>
          <div class="form-field span-2">
            <label for="afBenef">Unidades beneficiadas</label>
            <div id="afBenefWrap">${htmlBenef(d, executora, ano)}</div>
          </div>
          <div class="form-field span-2" id="afDistWrap">${htmlDistribuicao(d, d && d.beneficiarias && d.beneficiarias.length ? d.beneficiarias : [executora], d && d.distribuicao)}</div>
          <div class="form-field span-2">
            <label for="afFonte">Fonte do recurso</label>
            <div id="afFonteWrap">${htmlFonte(d, executora)}</div>
          </div>
          <div class="form-field span-2">
            <label for="afObs">Observação ${deferida || !d ? '' : '(obrigatória para devolver ou não priorizar)'}</label>
            <textarea id="afObs" maxlength="1000" placeholder="${deferida || !d ? '' : 'O que ajustar, se devolver; justificativa, se não priorizar; comentário opcional, se priorizar.'}">${escapeHtml(d ? d.analise.observacao || '' : '')}</textarea>
          </div>
        </div>
        <div class="id-preview" style="margin-top:14px; margin-bottom:0;"><div class="id-valor" id="afIdPreview"></div>
          <div class="id-nota">${deferida ? 'A base do ID não muda; o bloco das beneficiárias acompanha a correção.' : 'ID que será gerado ao priorizar (o número sequencial é reservado no momento de salvar).'}</div></div>
        <p class="form-nota" id="afTransfNota" style="margin-top:12px;"></p>`;
}
function htmlBenef(d, executora, ano){
  const pos = posicoesDoAno(ano);
  const lista = pos || unidadesOrdenadas(true).map(u => u.codigo).filter(c => c !== 'IF');
  const opcoes = lista.map((c, i) => ({ valor: c, texto: pos ? `${nomeUnidade(c)} · posição ${i + 1}` : nomeUnidade(c) }));
  const valor = d && d.beneficiarias && d.beneficiarias.length ? d.beneficiarias : (executora ? [executora] : []);
  return htmlCombo({ id: 'afBenef', opcoes, valor, multiplo: true, aoMudar: 'previewIdPriorizacao', placeholder: 'Digite para buscar e incluir unidades…' })
    + `<span class="ajuda">Por padrão, só a unidade executora. ${pos ? `A posição indica o lugar da unidade no código do ID (tabela de ${ano}).` : `<strong>Não há tabela de posições de ${ano}</strong>: para indicar outras beneficiárias, o administrador precisa criá-la em Cadastros → Posições no ID.`}</span>`;
}
// distribuição por unidade beneficiada: quanto da demanda é de cada uma (R$). Só com mais de uma beneficiada.
// Antes de haver empenho associado, a soma não passa do valor da demanda; depois, a referência é o empenhado.
function htmlDistribuicao(d, bens, valores){
  bens = (bens || []).filter(Boolean);
  if(bens.length <= 1) return '';
  const v = valores || {};
  return `<label>Distribuição por unidade beneficiada</label>
    <div class="dist-campos">${bens.map(u => `<div class="dist-campo"><span>${escapeHtml(nomeUnidade(u))}</span>
      <input type="text" inputmode="decimal" data-dist="${u}" placeholder="0,00" value="${v[u] ? fmtValorInput(Number(v[u])) : ''}" oninput="somarDistribuicao()"></div>`).join('')}</div>
    <span class="ajuda" id="afDistSoma"></span>`;
}
function lerDistribuicao(){
  const out = {};
  document.querySelectorAll('#afDistWrap input[data-dist]').forEach(i => { const n = parseValorBR(i.value); if(i.value.trim()) out[i.dataset.dist] = n; });
  return out;
}
function somarDistribuicao(){
  const el = document.getElementById('afDistSoma');
  if(!el || !priorCtx) return;
  const d = priorCtx.d, v = lerDistribuicao(), soma = Object.values(v).reduce((s, x) => s + (isNaN(x) ? 0 : x), 0);
  const limite = d ? d.valor : 0, temNE = d && (d.nes || []).length;
  el.innerHTML = Object.values(v).some(x => isNaN(x) || x < 0) ? '<span style="color:#B42318;">Valor inválido: use números como 120.000,00.</span>'
    : !soma ? 'Sem distribuição: a execução fica com a unidade executora até a distribuição ser informada.'
    : `Soma: <strong>${fmtBRL(soma)}</strong> de ${fmtBRL(limite)} (valor da demanda)${!temNE && soma - limite >= 0.005 ? ' · <span style="color:#B42318;">acima do valor da demanda</span>' : ''}${temNE ? ' · com empenho associado, confira com o empenhado na revisão das associações' : ''}`;
}
function htmlFonte(d, executora){
  const fontes = fontesPossiveis(executora, d && d.status === 'deferida' ? d.fonte : null);
  // padrão: Reitoria, quando o escopo permite; senão, a própria executora
  const padrao = d && d.status === 'deferida' ? d.fonte : (fontes.includes(Repo.despesas.FONTE_PADRAO) ? Repo.despesas.FONTE_PADRAO : fontes[0]);
  if(!executora) return '<span class="ajuda">Escolha a unidade executora.</span>';
  return `<select id="afFonte" onchange="previewIdPriorizacao()" ${fontes.length < 2 ? 'disabled' : ''}>${opcoesSelect(fontes.map(c => ({ valor: c, texto: nomeUnidade(c) })), padrao)}</select>
    <span class="ajuda">De onde sai o recurso: a própria unidade executora${fontes.includes(Repo.despesas.FONTE_PADRAO) ? ' ou a Reitoria. Se for a Reitoria (e a executora for outra unidade), a priorização gera a transferência automática' : ''}.</span>`;
}
function lerPriorizacao(executora){
  const origem = document.getElementById('afOrigem').value;
  const acao = valorCombo('afAcao');
  const financiador = valorCombo('afFinanciador') || FINANCIADOR_NENHUM;
  const observacao = document.getElementById('afObs').value.trim();
  const b = valorCombo('afBenef') || [];
  const beneficiarias = b.length ? b : [executora];
  const fonteEl = document.getElementById('afFonte');
  const fonte = fonteEl ? fonteEl.value : executora;
  marcarInvalido('afOrigem', !origem); marcarInvalido('afAcao', !acao);
  const erros = [];
  if(!origem || !acao) erros.push('Selecione a origem e a ação do orçamento para priorizar.');
  // distribuição: só das beneficiadas atuais; antes de empenho associado, não passa do valor da demanda
  let distribuicao = null;
  if(beneficiarias.length > 1){
    const v = lerDistribuicao(), d = priorCtx && priorCtx.d;
    if(Object.values(v).some(x => isNaN(x) || x < 0)) erros.push('Há um valor inválido na distribuição por unidade beneficiada.');
    const limpo = {};
    beneficiarias.forEach(u => { if(v[u] > 0) limpo[u] = Math.round(v[u] * 100) / 100; });
    const soma = Object.values(limpo).reduce((s, x) => s + x, 0);
    if(d && !(d.nes || []).length && soma - d.valor >= 0.005) erros.push(`A distribuição (${fmtBRL(soma)}) passa do valor da demanda (${fmtBRL(d.valor)}).`);
    distribuicao = soma > 0 ? limpo : null;
  }
  return { a: { origem, origemCodigo: codigoOrigem(origem), ptres: '', acao, financiador, beneficiarias, observacao, fonte, distribuicao }, erros };
}
// contexto da prévia do ID: despesa em priorização ou cadastro completo
let priorCtx = null;   // { d (ou null), executora(), ano() }
function previewIdPriorizacao(){
  const el = document.getElementById('afIdPreview');
  if(!el || !priorCtx) return;
  const d = priorCtx.d, uni = priorCtx.executora(), ano = priorCtx.ano();
  const ori = codigoOrigem(document.getElementById('afOrigem').value) || '·';
  const fin = valorCombo('afFinanciador') || FINANCIADOR_NENHUM;
  const benef = (valorCombo('afBenef') || []);
  const dw = document.getElementById('afDistWrap');
  if(dw){
    const bens = benef.length ? benef : [uni];
    const atuais = dw.querySelectorAll('input[data-dist]').length ? lerDistribuicao() : ((d && d.distribuicao) || {});
    const chave = bens.join(',');
    if(dw.dataset.bens !== chave){ dw.dataset.bens = chave; dw.innerHTML = htmlDistribuicao(d, bens, atuais); }
    somarDistribuicao();
  }
  const base = (d && d.idBase) || `#${uni || '··'}.····.${ori}.${fin}`;
  try{
    el.textContent = Repo.idCompleto(base, uni, benef.length ? benef : [uni], posicoesDoAno(ano));
    el.style.color = '';
  } catch(e){ el.textContent = e.message; el.style.color = '#B42318'; }
  const nota = document.getElementById('afTransfNota');
  const fonteEl = document.getElementById('afFonte');
  const fonte = fonteEl ? fonteEl.value : uni;
  if(nota){
    const vai = uni && fonte && Repo.precisaTransferencia({ status: 'deferida', ativo: true, unidade: uni, fonte });
    nota.innerHTML = vai ? `${d && d.status === 'deferida' ? 'A transferência' : 'Ao priorizar, será gerada a transferência'} <strong>${escapeHtml(nomeUnidade(fonte))} → ${escapeHtml(nomeUnidade(uni))}</strong>, prevista até a confirmação da nota de crédito.` : '';
    nota.style.display = vai ? '' : 'none';
  }
}

/* ---------- detalhe (somente leitura) ---------- */
function transferenciaDaDespesa(d){
  return d.transferencia ? TABELAS.transferencias.find(t => t.docId === d.transferencia) : null;
}
function dlDespesa(d, semHistorico){
  const t = transferenciaDaDespesa(d);
  const benef = d.beneficiarias.length > 1 || (d.beneficiarias[0] && d.beneficiarias[0] !== d.unidade);
  const p = proximoPasso(d);
  return `
    ${d.status === 'ajuste' && d.ativo && d.ajuste ? `<div class="aviso-caixa aviso-ajuste"><strong>Devolvida para ajuste</strong><p>${escapeHtml(d.ajuste.motivo)}</p>${d.ajuste.em ? `<small>em ${fmtDataHora(d.ajuste.em)}</small>` : ''}</div>` : ''}
    ${!d.ativo && d.cancelamento ? `<div class="aviso-caixa aviso-cancelada"><strong>Demanda cancelada</strong><p>${escapeHtml(d.cancelamento.motivo)}</p>${d.cancelamento.em ? `<small>em ${fmtDataHora(d.cancelamento.em)}</small>` : ''}</div>` : ''}
    <dl class="modal-dl">
      <div class="campo"><span class="rot">Situação</span><span class="val">${statusDemandaTag(d)}${p ? ` · próximo passo: <strong>${escapeHtml(p.acao)}</strong> (${p.minha ? 'com você' : escapeHtml(p.quem)})` : ''}</span></div>
      ${d.id ? `<div class="campo"><span class="rot">ID</span><span class="val" class="id-cell" style="font-size:15.5px;">${escapeHtml(d.id)}</span></div>` : ''}
      <div class="campo"><span class="rot">Ano · Unidade executora</span><span class="val">${d.ano} · ${escapeHtml(nomeUnidade(d.unidade))}</span></div>
      ${d.status === 'deferida' ? `<div class="campo"><span class="rot">Fonte do recurso</span><span class="val">${escapeHtml(nomeUnidade(d.fonte))}</span></div>` : ''}
      <div class="campo"><span class="rot">Descrição</span><span class="val">${escapeHtml(d.descricao)}</span></div>
      <div class="campo"><span class="rot">Valor · Natureza</span><span class="val">${fmtBRL(d.valor)} · ${escapeHtml(d.natureza)}</span></div>
      <div class="campo"><span class="rot">Processo eletrônico</span><span class="val">${processoCell(d)}</span></div>
      ${d.percentual ? '<div class="campo"><span class="rot">Acompanhamento</span><span class="val">Em percentual (evolução física e pagamento)</span></div>' : ''}
      <div class="campo"><span class="rot">Demandada em</span><span class="val">${fmtDataHora(d.criadoEm)}</span></div>
      ${d.status === 'pendente' && d.ajuste ? `<div class="campo"><span class="rot">Ajuste anterior</span><span class="val">${escapeHtml(d.ajuste.motivo)}</span></div>` : ''}
      ${d.status === 'deferida' || d.status === 'indeferida' ? `
      <div class="campo"><span class="rot">Priorização</span><span class="val">${resultadoTag(d.status)}${d.analise.em ? ` em ${fmtDataHora(d.analise.em)}` : ''}</span></div>
      ${d.status === 'deferida' ? `
        <div class="campo"><span class="rot">Origem · Ação</span><span class="val">${escapeHtml(d.origem)} · ${escapeHtml(nomeAcao(d.acao))}</span></div>
        <div class="campo"><span class="rot">Financiador</span><span class="val">${escapeHtml(d.financiador)} · ${escapeHtml(descricaoFinanciador(d.financiador))}</span></div>
        <div class="campo"><span class="rot">Unidades beneficiadas</span><span class="val">${benef ? d.beneficiarias.map(c => `<span class="chip-unid">${escapeHtml(nomeUnidade(c))}</span>`).join('') : 'Somente a unidade executora'}</span></div>
        ${d.beneficiarias.length > 1 ? `<div class="campo"><span class="rot">Distribuição por unidade beneficiada</span><span class="val">${distribuicaoFeita(d)
          ? d.beneficiarias.map(u => `${escapeHtml(nomeUnidade(u))}: ${fmtBRL(Number((d.distribuicao || {})[u]) || 0)}`).join(' · ')
          : '<span class="muted">pendente — a execução fica com a unidade executora até a distribuição</span>'}</span></div>` : ''}
        ${(d.nes || []).length ? `<div class="campo"><span class="rot">Empenhos associados</span><span class="val">${d.nes.map(n => `${escapeHtml(TG.numeroCurtoNE(n.ne))} · ${fmtBRL(n.valor)} na associação${n.via ? ` (${escapeHtml(n.via)})` : ''}`).join('<br>')}</span></div>` : ''}
        <div class="campo"><span class="rot">Descentralização (transferência)</span><span class="val">${t ? `<span class="transf-tag ${t.status}">${ROTULO_STATUS_TRANSF[t.status] || t.status}</span> ${escapeHtml(nomeUnidade(t.de.unidade))} → ${escapeHtml(nomeUnidade(t.para.unidade))} · planejado ${fmtBRL(t.valor)} · realizado ${fmtBRL(t.realizado)}${t.lancamentos.length ? ` · NC: ${t.lancamentos.map(l => escapeHtml(l.numero)).join(', ')}` : ''}` : 'Não se aplica (recurso já está na executora)'}</span></div>` : ''}
      ${d.analise.observacao ? `<div class="campo"><span class="rot">${d.status === 'indeferida' ? 'Justificativa' : 'Observação'}</span><span class="val">${escapeHtml(d.analise.observacao)}</span></div>` : ''}
      ${d.situacaoLegado ? `<div class="campo"><span class="rot">Situação (planilha de origem)</span><span class="val">${escapeHtml(d.situacaoLegado)}</span></div>` : ''}` : ''}
    </dl>
    ${semHistorico ? '' : blocoHistorico('despesas', d.docId)}`;
}
function verDespesa(docId){
  const d = TABELAS.despesas.find(x => x.docId === docId);
  if(!d) return;
  const sec = [];
  const e = estadoDemanda(d);
  if(e === 'em_analise' && podeAnalisar(d)) sec.push({ texto: 'Analisar', fn: async () => abrirAnalise(d.docId) });
  if((e === 'em_ajuste' || e === 'em_analise' || d.status === 'deferida') && podeEditarRegistro(d)) sec.push({ texto: 'Editar', fn: async () => abrirFormRegistro(d.docId) });
  if(d.status === 'deferida') sec.push({ texto: 'Execução', fn: async () => abrirExecucao(d.docId) });
  abrirFormModal({ titulo: d.id ? `Demanda ${d.id}` : 'Demanda', corpo: dlDespesa(d), secundarios: sec, textoCancelar: 'Voltar',
    acaoExtra: podeCancelar(d) ? { texto: 'Cancelar', perigo: true, fn: async () => abrirCancelamento(d.docId) } : null });
  carregarHistorico('despesas', d.docId);
}

/* ---------- priorização: priorizar (gera o ID) ou não priorizar ---------- */
function abrirAnalise(docId, etapa2){
  const d = TABELAS.despesas.find(x => x.docId === docId);
  if(!d) return;
  const deferida = d.status === 'deferida';
  priorCtx = { d, executora: () => d.unidade, ano: () => d.ano };
  abrirFormModal({
    titulo: deferida ? `Editar priorização · ${d.id}` : (d.status === 'indeferida' ? 'Reavaliar demanda' : 'Analisar demanda'),
    descricao: deferida ? 'A base do ID não muda; o bloco das unidades beneficiadas acompanha a correção.'
      : `${etapa2 ? 'Etapa 2 de 2 · Priorização. A demanda já foi salva. ' : ''}Para priorizar, defina origem, financiador, ação, unidades beneficiadas e fonte do recurso (o ID é gerado ao priorizar). Para devolver ou não priorizar, informe o motivo na observação.`,
    corpo: `
      <div class="form-secao"><h3 class="form-secao-titulo">Demanda</h3>${dlDespesa(d, true)}</div>
      <div class="form-secao"><h3 class="form-secao-titulo">Priorização</h3>
        ${camposPriorizacaoHtml(d, d.unidade, d.ano)}
      </div>`,
    textoSalvar: deferida ? 'Salvar priorização' : 'Priorizar e gerar ID',
    aoSalvar: async () => {
      const { a, erros } = lerPriorizacao(d.unidade);
      if(erros.length) throw new Error(erros.join(' '));
      if(deferida){
        const avisos = await Repo.despesas.atualizarAnalise(d.docId, a);
        fecharFormModal(); mostrarToast(avisos.length ? avisos.join(' ') : 'Priorização atualizada.', avisos.length > 0);
      } else {
        if(!a.origemCodigo) throw new Error('A origem selecionada não tem código cadastrado.');
        const id = await Repo.despesas.deferir(d.docId, a);
        const vai = Repo.precisaTransferencia({ status: 'deferida', ativo: true, unidade: d.unidade, fonte: a.fonte });
        fecharFormModal(); mostrarToast(`Demanda priorizada com o ID ${id}.${vai ? ' Transferência prevista gerada.' : ''}`);
      }
    },
    secundarios: deferida || d.status !== 'pendente' ? [] : [{
      texto: 'Devolver para ajuste',
      fn: async () => {
        const motivo = document.getElementById('afObs').value.trim();
        marcarInvalido('afObs', !motivo);
        if(!motivo) throw new Error('Informe na observação o que precisa ser ajustado.');
        await Repo.despesas.devolver(d.docId, motivo);
        fecharFormModal(); mostrarToast('Demanda devolvida para ajuste.');
      },
    }],
    acaoExtra: deferida ? null : {
      texto: 'Não priorizar',
      perigo: true,
      fn: async () => {
        const observacao = document.getElementById('afObs').value.trim();
        marcarInvalido('afObs', !observacao);
        if(!observacao) throw new Error('Informe a justificativa para não priorizar.');
        await Repo.despesas.indeferir(d.docId, observacao);
        fecharFormModal(); mostrarToast('Demanda não priorizada.');
      },
    },
  });
  previewIdPriorizacao();
}

/* ---------- cancelar (até o 1º empenho) ---------- */
function abrirCancelamento(docId){
  const d = TABELAS.despesas.find(x => x.docId === docId);
  if(!d) return;
  const t = d.status === 'deferida' ? (TABELAS.transferencias.find(x => x.docId === `auto_${d.docId}`) || transferenciaDaDespesa(d)) : null;
  const comNC = t && !t.cancelada && t.realizado > 0.004;
  abrirFormModal({
    titulo: `Cancelar demanda${d.id ? ` ${d.id}` : ''}`,
    descricao: 'O cancelamento só é possível antes do primeiro empenho. A demanda sai das listas e do Painel, mas continua registrada no histórico.',
    corpo: `
      ${d.status === 'deferida' ? `<div class="aviso-caixa aviso-cancelada"><strong>Atenção ao empenho em andamento</strong>
        <p>O setor de orçamento pode já ter iniciado o processo de geração do empenho desta demanda. Antes de cancelar, confirme com o gestor de orçamento de ${escapeHtml(nomeUnidade(d.unidade))} que nenhum empenho está sendo emitido.</p></div>` : ''}
      ${comNC ? `<div class="aviso-caixa aviso-cancelada"><strong>NC já lançada</strong>
        <p>A transferência ${escapeHtml(nomeUnidade(t.de.unidade))} → ${escapeHtml(nomeUnidade(t.para.unidade))} já tem ${fmtBRL(t.realizado)} em NC. O gestor de orçamento precisa registrar a anulação da NC antes do cancelamento.</p></div>` : ''}
      <div class="form-secao"><h3 class="form-secao-titulo">Demanda</h3>${dlDespesa(d, true)}</div>
      <div class="form-secao"><h3 class="form-secao-titulo">Cancelamento</h3>
        <div class="form-field"><label for="cfMotivo">Motivo do cancelamento</label>
          <textarea id="cfMotivo" maxlength="1000" placeholder="Por que a demanda está sendo cancelada?"></textarea></div>
        ${d.status === 'deferida' ? `<label class="check-linha" style="margin-top:12px;"><input type="checkbox" id="cfCiente">
          <span>Confirmei com o setor de orçamento que não há empenho em geração para esta demanda.</span></label>` : ''}
      </div>`,
    textoSalvar: 'Confirmar cancelamento',
    textoCancelar: 'Voltar',
    aoSalvar: async () => {
      if(comNC) throw new Error('Anule a NC da transferência antes de cancelar.');
      const motivo = document.getElementById('cfMotivo').value.trim();
      marcarInvalido('cfMotivo', !motivo);
      if(!motivo) throw new Error('Informe o motivo do cancelamento.');
      const ciente = document.getElementById('cfCiente');
      if(ciente && !ciente.checked) throw new Error('Confirme que verificou com o setor de orçamento que não há empenho em geração.');
      const avisos = await Repo.despesas.cancelar(d.docId, motivo);
      fecharFormModal();
      mostrarToast(avisos.length ? avisos.join(' ') : 'Demanda cancelada.', avisos.length > 0);
    },
  });
}
async function reativarDemanda(docId){
  const d = TABELAS.despesas.find(x => x.docId === docId);
  if(!d) return;
  if(!confirm(`Reativar a demanda ${d.id || `"${d.descricao}"`}?`)) return;
  try{
    const avisos = await Repo.despesas.definirAtivo(docId, true);
    mostrarToast(avisos.length ? avisos.join(' ') : 'Demanda reativada.', avisos.length > 0);
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}

/* ================= Importação (administrador) =================
 * Despesas JÁ ANALISADAS da planilha antiga entram como DEFERIDAS.
 * Colunas (separadas por TAB): ID  Unidade  Descrição  Valor  Origem  Natureza  Situação
 * - ID válido: mantido (o financiador vem das 4 últimas posições);
 * - ID vazio ou com "X": gerado pelo sistema, na ordem das linhas.
 * A coluna Situação fica guardada como "situação da planilha de origem".
 */
let importAnalise = null;

function abrirImportacao(){
  importAnalise = null;
  abrirFormModal({
    titulo: 'Importar despesas já analisadas',
    largo: true,
    corpo: `
      <p style="font-size:14.5px; line-height:1.6; margin-bottom:12px;">
        Cole as linhas copiadas da planilha, com as colunas nesta ordem:
        <strong>ID, Unidade, Descrição, Valor, Origem, Natureza, Situação</strong>.
        Elas entram como <strong>deferidas</strong>. IDs válidos são mantidos; IDs vazios ou com "X"
        (ex.: <code>#XX.0XXX.2.0000</code>) são gerados pelo sistema. Linhas já existentes no ano
        (mesmo ID ou, sem ID, mesma unidade, descrição, valor e origem) são ignoradas.
      </p>
      <div class="form-grid" style="margin-bottom:12px;">
        <div class="form-field">
          <label for="impAcao">Ação do orçamento (para todas as linhas)</label>
          ${htmlCombo({ id: 'impAcao', opcoes: opcoesAcao(''), valor: '', placeholder: 'Digite o código ou o nome…' })}
        </div>
        <div class="form-field">
          <label for="impAno">Ano de referência das despesas</label>
          <input type="number" id="impAno" min="2000" max="2100" value="${listaFiltros.ano !== 'todos' ? listaFiltros.ano : new Date().getFullYear()}">
        </div>
      </div>
      <textarea class="import-textarea" id="impTexto" placeholder="#AR.0001.2.0000&#9;Areia&#9;Estruturação de laboratórios…&#9;23926&#9;RP2&#9;Investimento&#9;Atendida"></textarea>
      <div style="margin-top:10px;"><button class="acao-btn secundario" onclick="analisarImportacao()">Analisar linhas</button></div>
      <div id="impResultado"></div>`,
    textoSalvar: 'Importar',
    aoSalvar: executarImportacao,
  });
  document.getElementById('formModalSalvar').disabled = true;
}

function analisarImportacao(){
  const ano = parseInt(document.getElementById('impAno').value, 10);
  const ptresImp = '';
  const acaoImp = valorCombo('impAcao');
  if(!acaoImp){ mostrarErroForm('Selecione a ação do orçamento antes de analisar.'); return; }
  esconderErroForm();
  const linhasBrutas = document.getElementById('impTexto').value.split(/\r?\n/).filter(l => l.trim());
  const porNome = {};
  TABELAS.unidades.forEach(u => { porNome[normalizarTexto(u.nome)] = u; });
  const doAno = TABELAS.despesas.filter(d => d.ano === ano);
  const existentes = new Set(doAno.filter(d => d.idBase).map(d => d.idBase));
  const assinatura = (uni, desc, valor, origem) => [uni, normalizarTexto(desc), Number(valor).toFixed(2), origem].join('|');
  const jaImportadas = new Set(doAno.map(d => assinatura(d.unidade, d.descricao, d.valor, d.origem)));
  const vistos = new Set();

  const linhas = linhasBrutas.map((bruta, i) => {
    const c = bruta.split('\t').map(x => x.trim());
    const r = { n: i + 1, bruta: c, erros: [], avisos: [], status: '' };
    if(i === 0 && normalizarTexto(c[0]) === 'id'){ r.cabecalho = true; return r; }
    if(c.length < 7){ r.erros.push(`Esperava 7 colunas separadas por TAB, encontrei ${c.length}.`); r.status = 'erro'; return r; }
    const [idTxt, unidadeTxt, descricao, valorTxt, origemTxt, naturezaTxt, situacaoTxt] = c;
    const uni = porNome[normalizarTexto(unidadeTxt)];
    if(!uni) r.erros.push(`Unidade "${unidadeTxt}" não está cadastrada (ou não tem código) — cadastre em Unidades e Origens.`);
    const ori = TABELAS.origens.find(o => o.sigla.toUpperCase() === origemTxt.toUpperCase());
    if(!ori) r.erros.push(`Origem "${origemTxt}" não está cadastrada.`);
    const natureza = NATUREZAS.find(x => normalizarTexto(x) === normalizarTexto(naturezaTxt));
    if(!natureza) r.erros.push(`Natureza "${naturezaTxt}" inválida.`);
    const valor = parseValorBR(valorTxt);
    if(isNaN(valor) || valor < 0) r.erros.push(`Valor "${valorTxt}" inválido.`);
    if(!descricao) r.erros.push('Descrição vazia.');

    // formato antigo (financiador com 4 dígitos) → novo (3 dígitos)
    const leg = idTxt.match(Repo.ID_LEGADO_REGEX);
    let idNovo = idTxt;
    if(leg){
      if(leg[4][0] !== '0') r.erros.push(`Financiador ${leg[4]} não cabe em 3 dígitos.`);
      idNovo = `#${leg[1]}.${leg[2]}.${leg[3]}.${leg[4].slice(1)}`;
    }
    const m = idNovo.match(Repo.ID_REGEX);
    let financiador = FINANCIADOR_NENHUM;
    if(m){
      if(m[5]) r.erros.push('IDs com bloco de beneficiárias não são importados por aqui.');
      financiador = m[4];
      if(uni && m[1] !== uni.codigo) r.avisos.push(`Prefixo ${m[1]} diferente do código da unidade (${uni.codigo}) — o ID será mantido.`);
      if(ori && m[3] !== ori.codigo) r.avisos.push(`Código de origem "${m[3]}" diferente do cadastrado para ${ori.sigla} ("${ori.codigo}") — o ID será mantido.`);
      if(financiador !== FINANCIADOR_NENHUM && !TABELAS.financiadores.some(f => f.codigo === financiador))
        r.avisos.push(`Financiador ${financiador} ainda não cadastrado.`);
      if(vistos.has(idNovo)) r.erros.push(`ID ${idNovo} repetido nesta lista.`);
      vistos.add(idNovo);
    } else if(idTxt && !/X/i.test(idTxt)){
      r.erros.push(`ID "${idTxt}" fora do padrão #UU.NNNN.O.FFFF (use vazio ou com X para gerar).`);
    }
    r.registro = {
      id: m ? idNovo : null, ano, unidade: uni && uni.codigo, descricao, valor, ptres: ptresImp, acao: acaoImp,
      origem: ori && ori.sigla, origemCodigo: ori && ori.codigo, natureza, financiador,
      situacaoLegado: situacaoTxt || '',
    };
    if(r.erros.length) r.status = 'erro';
    else if(m && existentes.has(idNovo)) r.status = 'ignorar';
    else if(!m && jaImportadas.has(assinatura(uni.codigo, descricao, valor, ori.sigla))){
      r.status = 'ignorar'; r.avisos.push('Já existe despesa igual (unidade, descrição, valor e origem) neste ano.');
    }
    else r.status = m ? 'ok' : 'gerar';
    return r;
  }).filter(r => !r.cabecalho);

  importAnalise = { ano, linhas };
  const conta = s => linhas.filter(l => l.status === s).length;
  const rotulo = { ok: 'Manter ID', gerar: 'Gerar ID', ignorar: 'Já existe — ignorar', erro: 'Erro' };
  document.getElementById('impResultado').innerHTML = `
    <div class="import-resumo">
      <span>${linhas.length} linha(s)</span>
      <span class="ok">${conta('ok')} com ID mantido</span>
      <span class="gerar">${conta('gerar')} com ID a gerar</span>
      <span class="ignorar">${conta('ignorar')} já existentes</span>
      <span class="erro">${conta('erro')} com erro</span>
    </div>
    <div class="panel import-tabela">
      <table>
        <thead><tr><th>#</th><th>ID informado</th><th>Resultado</th><th>Unidade</th><th>Descrição</th><th class="num">Valor</th><th>Origem</th></tr></thead>
        <tbody>${linhas.map(l => `
          <tr>
            <td>${l.n}</td>
            <td class="id-cell">${escapeHtml(l.bruta[0] || '—')}</td>
            <td class="resultado"><span class="st-${l.status}">${rotulo[l.status]}</span>
              ${l.erros.map(e => `<span class="st-erro" style="display:block;font-weight:500;">${escapeHtml(e)}</span>`).join('')}
              ${l.avisos.map(a => `<span class="st-aviso">${escapeHtml(a)}</span>`).join('')}</td>
            <td>${escapeHtml(l.bruta[1] || '')}</td>
            <td class="desc-cell">${escapeHtml(l.bruta[2] || '')}</td>
            <td class="num">${l.registro && !isNaN(l.registro.valor) ? fmtBRLCell(l.registro.valor) : '—'}</td>
            <td>${escapeHtml(l.bruta[4] || '')}</td>
          </tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="progresso" id="impProgresso" style="display:none;"><div></div></div>
    <p class="result-count" style="margin-top:10px;" id="impNota">
      ${conta('ok') + conta('gerar') > 0
        ? `Serão gravadas ${conta('ok') + conta('gerar')} despesa(s) deferidas em ${ano}. Linhas com erro ou já existentes ficam de fora.`
        : 'Nenhuma linha para importar.'}
    </p>`;
  const btn = document.getElementById('formModalSalvar');
  btn.disabled = conta('ok') + conta('gerar') === 0;
  btn.textContent = `Importar ${conta('ok') + conta('gerar')} despesa(s)`;
}

async function executarImportacao(){
  if(!importAnalise) throw new Error('Clique em "Analisar linhas" antes de importar.');
  const validas = importAnalise.linhas.filter(l => l.status === 'ok' || l.status === 'gerar').map(l => l.registro);
  if(!validas.length) throw new Error('Nenhuma linha válida para importar.');
  const barra = document.getElementById('impProgresso');
  barra.style.display = '';
  const res = await Repo.despesas.importar(validas, (feitos, total) => {
    barra.firstElementChild.style.width = `${Math.round(feitos / total * 100)}%`;
  });
  importAnalise = null;
  listaFiltros.aba = 'analisadas';
  document.getElementById('formModalSalvar').style.display = 'none';
  document.getElementById('impNota').innerHTML =
    `<strong>Importação concluída:</strong> ${res.gravadas} despesa(s) gravada(s)` +
    (res.geradas.length ? `, das quais ${res.geradas.length} com ID gerado agora` : '') +
    (res.ignoradas.length ? `; ${res.ignoradas.length} ignorada(s) por já existirem` : '') + '.' +
    (res.geradas.length ? `<br><br>IDs gerados:<br>${res.geradas.map(g =>
      `<span class="id-cell">${escapeHtml(g.id)}</span> · ${escapeHtml(nomeUnidade(g.linha.unidade))} · ${escapeHtml(g.linha.descricao)}`).join('<br>')}` : '');
  mostrarToast(`Importação concluída: ${res.gravadas} despesa(s).`);
}

/* ================= Execução da demanda priorizada =================
 * Empenhos (empenho, reforço, anulação), pagamentos (parciais) e, se a demanda é
 * acompanhada em percentual, a evolução física (0 a 100%).
 * Lançamento: gestor de orçamento da unidade executora e administrador. Os demais consultam.
 * Empenho só com o recurso na unidade (transferência automática realizada).
 * Empenhos e pagamentos passarão a ser importados do Tesouro Gerencial; o lançamento manual é provisório.
 */
let execDocId = null;

function abrirExecucao(docId){
  execDocId = docId;
  abrirFormModal({ titulo: 'Execução da demanda', largo: true, corpo: '<div id="execCorpo"></div>' });
  renderExecucao();
}
aoMudarDadosRegistrar(['despesas'], () => {
  if(execDocId && !document.getElementById('formModal').classList.contains('hidden') && document.getElementById('execCorpo')) renderExecucao();
  else execDocId = null;
});

function renderExecucao(){
  const el = document.getElementById('execCorpo');
  const d = TABELAS.despesas.find(x => x.docId === execDocId);
  if(!el || !d) return;
  document.getElementById('formModalTitle').textContent = `Execução · ${d.id}`;
  const r = resumoExecucao(d);
  const editar = podeExecutar(d) && d.ativo;
  const recurso = recursoNaUnidade(d);
  const tAuto = TABELAS.transferencias.find(x => x.docId === `auto_${d.docId}`) || transferenciaDaDespesa(d);
  const id = escapeAttr(d.docId);
  const remover = (lista, item) => editar ? `<button class="linha-btn perigo" onclick="removerMovimentoExec('${lista}','${escapeAttr(item.id)}')">Excluir</button>` : '';
  const ordenar = arr => arr.slice().sort((a, b) => (a.data + (a.registradoEm || '')).localeCompare(b.data + (b.registradoEm || '')));
  const tipoEmp = { empenho: 'Empenho', reforco: 'Reforço', anulacao: 'Anulação' };
  const card = (rot, val, sub) => `<div class="exec-card"><div class="kpi-label">${rot}</div><div class="exec-valor">${val}</div>${sub ? `<div class="kpi-sub">${sub}</div>` : ''}</div>`;

  el.innerHTML = `
    <div class="exec-cab">
      <div><strong>${escapeHtml(d.descricao)}</strong><br><span class="muted">${escapeHtml(nomeUnidade(d.unidade))} · ${escapeHtml(d.origem)} · ${escapeHtml(d.natureza)} · ${d.ano}</span></div>
      <div>${faseTag(d)}</div>
    </div>
    <div class="aviso-caixa aviso-info"><strong>Lançamento provisório</strong>
      <p>Empenhos e pagamentos passarão a ser importados diretamente do Tesouro Gerencial. Até lá, o gestor de orçamento da unidade executora os lança aqui.</p></div>
    ${!recurso ? `<div class="aviso-caixa aviso-ajuste"><strong>Aguardando o recurso</strong>
      <p>O empenho fica liberado quando a transferência ${tAuto ? `${escapeHtml(nomeUnidade(tAuto.de.unidade))} → ${escapeHtml(nomeUnidade(tAuto.para.unidade))} ` : ''}estiver realizada (NC lançada pelo gestor de orçamento de ${escapeHtml(nomeUnidade(d.fonte))}).</p></div>` : ''}
    <div class="exec-cards">
      ${card('Valor priorizado', fmtBRL(d.valor))}
      ${card('Empenhado', fmtBRL(r.empenhado), d.valor ? `${fmtPct(r.empenhado / d.valor * 100)} do priorizado` : '')}
      ${card('Pago', fmtBRL(r.pago), r.empenhado ? `${fmtPct(r.pago / r.empenhado * 100)} do empenhado` : '')}
      ${card('A pagar', fmtBRL(r.aPagar))}
      ${d.percentual ? card('Evolução física', fmtPct(r.fisico), `pagamento: ${fmtPct(r.pctPago)} do priorizado`) : ''}
    </div>
    ${d.percentual ? `<div class="exec-barras">
      <div class="exec-barra-rot">Execução física</div><div class="exec-barra"><div style="width:${Math.min(100, r.fisico)}%"></div></div><div class="exec-barra-num">${fmtPct(r.fisico)}</div>
      <div class="exec-barra-rot">Pagamento</div><div class="exec-barra pag"><div style="width:${Math.min(100, r.pctPago)}%"></div></div><div class="exec-barra-num">${fmtPct(r.pctPago)}</div>
    </div>` : ''}

    <h3 class="exec-tit">Empenhos</h3>
    <div class="panel"><table class="exec-tab">
      <thead><tr><th>Data</th><th>Tipo</th><th>Nº do empenho</th><th class="num th-center">Valor</th><th>Lançado por</th><th></th></tr></thead>
      <tbody>${ordenar(d.empenhos).map(e => `<tr><td>${fmtDataISO(e.data)}</td><td>${tipoEmp[e.tipo] || e.tipo}</td><td class="id-cell">${escapeHtml(e.numero)}</td>
        <td class="num">${fmtBRLCell((e.tipo === 'anulacao' ? -1 : 1) * e.valor)}</td><td class="muted" style="font-size:12.5px;">${escapeHtml(e.por || '')}</td><td>${remover('empenhos', e)}</td></tr>`).join('')
        || '<tr><td colspan="6" class="muted">Nenhum empenho lançado.</td></tr>'}</tbody>
    </table></div>
    ${editar && recurso ? `<div class="exec-form">
      <div class="form-field"><label>Data</label><input type="date" id="exEmpData" value="${hojeISO()}"></div>
      <div class="form-field"><label>Tipo</label><select id="exEmpTipo">${opcoesSelect([{ valor: 'empenho', texto: 'Empenho' }, { valor: 'reforco', texto: 'Reforço' }, { valor: 'anulacao', texto: 'Anulação' }], 'empenho')}</select></div>
      <div class="form-field"><label>Nº do empenho</label><input type="text" id="exEmpNum" maxlength="30" placeholder="2026NE000123"></div>
      <div class="form-field"><label>Valor (R$)</label><input type="text" id="exEmpValor" inputmode="decimal" placeholder="0,00"></div>
      <button class="acao-btn" onclick="lancarEmpenho()">Lançar</button>
    </div>` : ''}

    <h3 class="exec-tit">Pagamentos</h3>
    <div class="panel"><table class="exec-tab">
      <thead><tr><th>Data</th><th>Documento</th><th class="num th-center">Valor</th>${d.percentual ? '<th class="num th-center">% do priorizado</th>' : ''}<th>Lançado por</th><th></th></tr></thead>
      <tbody>${ordenar(d.pagamentos).map(pg => `<tr><td>${fmtDataISO(pg.data)}</td><td>${escapeHtml(pg.documento) || '<span class="muted">—</span>'}</td>
        <td class="num">${fmtBRLCell(pg.valor)}</td>${d.percentual ? `<td class="num">${d.valor ? fmtPct(pg.valor / d.valor * 100) : '—'}</td>` : ''}
        <td class="muted" style="font-size:12.5px;">${escapeHtml(pg.por || '')}</td><td>${remover('pagamentos', pg)}</td></tr>`).join('')
        || `<tr><td colspan="${d.percentual ? 6 : 5}" class="muted">Nenhum pagamento lançado.</td></tr>`}</tbody>
    </table></div>
    ${editar ? `<div class="exec-form">
      <div class="form-field"><label>Data</label><input type="date" id="exPagData" value="${hojeISO()}"></div>
      <div class="form-field"><label>Documento</label><input type="text" id="exPagDoc" maxlength="60" placeholder="Ex.: 2026OB000456"></div>
      ${d.percentual ? `<div class="form-field"><label>Informar em</label><select id="exPagModo" onchange="document.getElementById('exPagValorRot').textContent=this.value==='pct'?'Percentual do priorizado (%)':'Valor (R$)'">${opcoesSelect([{ valor: 'rs', texto: 'R$' }, { valor: 'pct', texto: '% do priorizado' }], 'rs')}</select></div>` : ''}
      <div class="form-field"><label id="exPagValorRot">Valor (R$)</label><input type="text" id="exPagValor" inputmode="decimal" placeholder="0,00"></div>
      <button class="acao-btn" onclick="lancarPagamento()">Lançar</button>
    </div>` : ''}

    ${d.percentual ? `
    <h3 class="exec-tit">Evolução física</h3>
    <div class="panel"><table class="exec-tab">
      <thead><tr><th>Data</th><th class="num th-center">% executado (acumulado)</th><th>Observação</th><th>Lançado por</th><th></th></tr></thead>
      <tbody>${ordenar(d.execucao).map(x => `<tr><td>${fmtDataISO(x.data)}</td><td class="num">${fmtPct(x.percentual)}</td><td>${escapeHtml(x.observacao || '')}</td>
        <td class="muted" style="font-size:12.5px;">${escapeHtml(x.por || '')}</td><td>${remover('execucao', x)}</td></tr>`).join('')
        || '<tr><td colspan="5" class="muted">Nenhuma medição lançada.</td></tr>'}</tbody>
    </table></div>
    ${editar ? `<div class="exec-form">
      <div class="form-field"><label>Data</label><input type="date" id="exFisData" value="${hojeISO()}"></div>
      <div class="form-field"><label>% executado (acumulado)</label><input type="text" id="exFisPct" inputmode="decimal" placeholder="Ex.: 35"></div>
      <div class="form-field" style="flex:1; min-width:200px;"><label>Observação</label><input type="text" id="exFisObs" maxlength="200" placeholder="Ex.: 3ª medição"></div>
      <button class="acao-btn" onclick="lancarEvolucao()">Lançar</button>
    </div>` : ''}` : ''}
    ${!editar ? `<p class="form-nota" style="margin-top:14px;">Empenhos, pagamentos e evolução são lançados pelo gestor de orçamento de ${escapeHtml(nomeUnidade(d.unidade))} ou pelo administrador.</p>` : ''}`;
}

async function execAcao(fn, msg){
  esconderErroForm();
  try{ await fn(); mostrarToast(msg); }
  catch(e){ console.error(e); mostrarErroForm(traduzirErro(e)); }
}
function lancarEmpenho(){
  const d = TABELAS.despesas.find(x => x.docId === execDocId);
  const item = { data: document.getElementById('exEmpData').value, tipo: document.getElementById('exEmpTipo').value,
    numero: document.getElementById('exEmpNum').value.trim(), valor: parseValorBR(document.getElementById('exEmpValor').value) };
  if(!/^\d{4}-\d{2}-\d{2}$/.test(item.data)) return mostrarErroForm('Informe a data do empenho.');
  if(!item.numero) return mostrarErroForm('Informe o número do empenho.');
  if(isNaN(item.valor) || item.valor <= 0) return mostrarErroForm('Informe um valor maior que zero.');
  if(!recursoNaUnidade(d)) return mostrarErroForm('O recurso ainda não está na unidade executora: a NC da transferência precisa ser lançada antes do empenho.');
  const r = resumoExecucao(d);
  if(item.tipo === 'anulacao' && item.valor > r.empenhado - r.pago + 0.004) return mostrarErroForm(`A anulação não pode passar do saldo empenhado ainda não pago (${fmtBRL(r.empenhado - r.pago)}).`);
  if(item.tipo !== 'anulacao' && r.empenhado + item.valor > d.valor + 0.004 &&
     !confirm(`O total empenhado (${fmtBRL(r.empenhado + item.valor)}) passará do valor priorizado (${fmtBRL(d.valor)}). Lançar mesmo assim?`)) return;
  execAcao(() => Repo.despesas.adicionarMovimento(execDocId, 'empenhos', item), 'Empenho lançado.');
}
function lancarPagamento(){
  const d = TABELAS.despesas.find(x => x.docId === execDocId);
  const modo = (document.getElementById('exPagModo') || {}).value || 'rs';
  const bruto = parseValorBR(document.getElementById('exPagValor').value);
  const valor = modo === 'pct' ? Math.round(d.valor * bruto) / 100 : bruto;
  const item = { data: document.getElementById('exPagData').value, documento: document.getElementById('exPagDoc').value.trim(), valor };
  if(!/^\d{4}-\d{2}-\d{2}$/.test(item.data)) return mostrarErroForm('Informe a data do pagamento.');
  if(isNaN(valor) || valor <= 0) return mostrarErroForm('Informe um valor maior que zero.');
  const r = resumoExecucao(d);
  if(r.pago + valor > r.empenhado + 0.004) return mostrarErroForm(`O pagamento passa do saldo empenhado a pagar (${fmtBRL(r.aPagar)}). Lance o empenho antes.`);
  execAcao(() => Repo.despesas.adicionarMovimento(execDocId, 'pagamentos', item), `Pagamento de ${fmtBRL(valor)} lançado.`);
}
function lancarEvolucao(){
  const d = TABELAS.despesas.find(x => x.docId === execDocId);
  const item = { data: document.getElementById('exFisData').value, percentual: parseValorBR(document.getElementById('exFisPct').value),
    observacao: document.getElementById('exFisObs').value.trim() };
  if(!/^\d{4}-\d{2}-\d{2}$/.test(item.data)) return mostrarErroForm('Informe a data da medição.');
  if(isNaN(item.percentual) || item.percentual < 0 || item.percentual > 100) return mostrarErroForm('O percentual deve estar entre 0 e 100.');
  const r = resumoExecucao(d);
  if(item.percentual < r.fisico && !confirm(`O percentual informado (${fmtPct(item.percentual)}) é menor que o último lançado (${fmtPct(r.fisico)}). Lançar mesmo assim?`)) return;
  execAcao(() => Repo.despesas.adicionarMovimento(execDocId, 'execucao', item), 'Evolução lançada.');
}
function removerMovimentoExec(lista, itemId){
  if(!confirm('Excluir este lançamento?')) return;
  execAcao(() => Repo.despesas.removerMovimento(execDocId, lista, itemId), 'Lançamento excluído.');
}
