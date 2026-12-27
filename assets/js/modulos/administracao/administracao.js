/* ================= Telas de administração (somente perfil administrador) =================
 * Financiadores · Unidades e Origens · Usuários
 */

/* ---------------- Financiadores ---------------- */
let finFiltros = { busca: '', inativos: false };

function renderFinanciadores(){
  const el = document.getElementById('contentFinanciadores');
  if(!el || !podeVerPagina('tabelas')) return;
  if(TABELAS_ERRO.financiadores){ el.innerHTML = estadoErro(TABELAS_ERRO.financiadores); return; }
  if(!TABELAS_CARREGADAS.financiadores){ el.innerHTML = estadoCarregando('Carregando financiadores…'); return; }

  el.innerHTML = `
    <div class="filter-bar">
      <div class="filter-field" style="min-width:240px;">
        <label>Buscar</label>
        <input type="text" id="ffBusca" placeholder="Código ou descrição…" value="${escapeAttr(finFiltros.busca)}" oninput="finFiltros.busca=this.value; renderFinanciadoresTabela()">
      </div>
      <label class="filter-check"><input type="checkbox" ${finFiltros.inativos ? 'checked' : ''} onchange="finFiltros.inativos=this.checked; renderFinanciadoresTabela()"> Mostrar inativos</label>
    </div>
    <div class="result-count" id="finContagem"></div>
    <div class="panel">
      <table class="tabela-cartoes">
        <thead><tr>
          <th style="width:110px;">Código</th><th>Descrição</th><th class="th-center" style="width:120px;">Situação</th><th class="th-center" style="width:190px;">Ações</th>
        </tr></thead>
        <tbody id="finBody"></tbody>
      </table>
    </div>`;
  renderFinanciadoresTabela();
}
aoMudarDadosRegistrar(['financiadores'], () => { if(cadAba === 'financiadores') renderTabelasApoio(); });

function renderFinanciadoresTabela(){
  const body = document.getElementById('finBody');
  if(!body) return;
  const busca = finFiltros.busca.trim().toLowerCase();
  const lista = financiadoresOrdenados(false).filter(f =>
    (finFiltros.inativos || f.ativo) && (!busca || (f.codigo + ' ' + f.descricao).toLowerCase().includes(busca)));
  const usos = {};
  TABELAS.despesas.forEach(d => { usos[d.financiador] = (usos[d.financiador] || 0) + 1; });
  document.getElementById('finContagem').textContent =
    `${lista.length} exibido(s) · o código 000 é reservado para "sem financiador"`;
  body.innerHTML = lista.map(f => `
    <tr class="${f.ativo ? '' : 'linha-inativa'}">
      <td class="id-cell">${escapeHtml(f.codigo)}</td>
      <td class="desc-cell" style="max-width:none;">${escapeHtml(f.descricao)}${usos[f.codigo] ? ` <span class="muted" style="font-size:12.5px;">· ${usos[f.codigo]} despesa(s)</span>` : ''}</td>
      <td style="text-align:center;">${f.ativo ? '<span class="tag-ativa">Ativo</span>' : '<span class="tag-inativa" style="margin:0;">Inativo</span>'}</td>
      <td><div class="linha-acoes" style="justify-content:center;">
        <button class="linha-btn" onclick="abrirFormFinanciador('${escapeAttr(f.codigo)}')">Editar</button>
        <button class="linha-btn ${f.ativo ? 'perigo' : ''}" onclick="alternarAtivoFinanciador('${escapeAttr(f.codigo)}', ${!f.ativo})">${f.ativo ? 'Inativar' : 'Reativar'}</button>
      </div></td>
    </tr>`).join('') || `<tr><td colspan="4" class="muted" style="padding:24px 26px;">Nenhum financiador cadastrado.</td></tr>`;
}

function abrirFormFinanciador(codigo){
  const f = codigo ? TABELAS.financiadores.find(x => x.codigo === codigo) : null;
  abrirFormModal({
    titulo: f ? 'Editar financiador' : 'Novo financiador',
    corpo: `
      <div class="form-grid">
        <div class="form-field">
          <label for="ffCodigo">Código</label>
          <input type="text" id="ffCodigo" maxlength="3" inputmode="numeric" placeholder="001" value="${f ? escapeAttr(f.codigo) : ''}" ${f ? 'disabled' : ''}>
          <span class="ajuda">3 dígitos. Compõe o 4º bloco do ID da despesa e não pode ser alterado depois.</span>
        </div>
        <div class="form-field span-2">
          <label for="ffDescricao">Descrição</label>
          <input type="text" id="ffDescricao" maxlength="200" placeholder="Ex.: Dep. Fulano de Tal (emenda individual)" value="${f ? escapeAttr(f.descricao) : ''}">
        </div>
      </div>`,
    aoSalvar: async () => {
      const descricao = document.getElementById('ffDescricao').value.trim();
      marcarInvalido('ffDescricao', !descricao);
      if(f){
        if(!descricao) throw new Error('Informe a descrição.');
        await Repo.financiadores.atualizar(f.codigo, { descricao });
        fecharFormModal(); mostrarToast(`Financiador ${f.codigo} atualizado.`);
      } else {
        const cod = document.getElementById('ffCodigo').value.trim();
        const codOk = /^\d{3}$/.test(cod) && cod !== FINANCIADOR_NENHUM;
        marcarInvalido('ffCodigo', !codOk);
        if(!codOk) throw new Error('O código deve ter exatamente 3 dígitos e não pode ser 000.');
        if(!descricao) throw new Error('Informe a descrição.');
        await Repo.financiadores.criar(cod, descricao);
        fecharFormModal(); mostrarToast(`Financiador ${cod} cadastrado.`);
      }
    },
  });
  if(f && f.codigo) anexarHistorico('financiadores', f && f.codigo);
}

async function alternarAtivoFinanciador(codigo, ativo){
  if(!(await confirmarGedi(ativo ? { titulo: `Reativar o financiador ${codigo}?`, rotulo: 'Reativar' } : { titulo: `Inativar o financiador ${codigo}?`, texto: 'Ele deixa de aparecer para novas despesas, mas as despesas que já o usam não mudam.', rotulo: 'Inativar', perigo: true }))) return;
  try{
    await Repo.financiadores.atualizar(codigo, { ativo });
    mostrarToast(`Financiador ${codigo} ${ativo ? 'reativado' : 'inativado'}.`);
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}

/* ---------------- Cadastros (abas: unidades, origens, ações, financiadores, posições) ---------------- */
let cadAba = 'unidades';
const ABAS_CAD = [['unidades', 'Unidades'], ['ugrs', 'UGRs'], ['origens', 'Origens'], ['acoes', 'Ações do orçamento'], ['financiadores', 'Financiadores'], ['posicoes', 'Posições no ID']];
function trocarAbaCad(aba){ cadAba = aba; renderTabelasApoio(); }
function cabSecao(titulo, botoes){ return `<div class="cad-section-head"><h2>${titulo}</h2><div class="linha-acoes">${botoes || ''}</div></div>`; }
function tabelaCad(cab, linhas, vazio){
  return `<div class="panel"><table class="tabela-cartoes"><thead><tr>${cab}</tr></thead><tbody>${linhas || `<tr><td colspan="9" class="muted" style="padding:20px 26px;">${vazio}</td></tr>`}</tbody></table></div>`;
}
const btnEditarInativar = (fnEd, fnAt, chave, ativo) => `<td><div class="linha-acoes" style="justify-content:center;">
  <button class="linha-btn" onclick="${fnEd}('${escapeAttr(chave)}')">Editar</button>
  <button class="linha-btn ${ativo ? 'perigo' : ''}" onclick="${fnAt}('${escapeAttr(chave)}', ${!ativo})">${ativo ? 'Inativar' : 'Reativar'}</button></div></td>`;

function renderTabelasApoio(){
  const el = document.getElementById('contentTabelas');
  if(!el || !podeVerPagina('tabelas')) return;
  if(TABELAS_ERRO.unidades || TABELAS_ERRO.origens){ el.innerHTML = estadoErro(TABELAS_ERRO.unidades || TABELAS_ERRO.origens); return; }
  if(!TABELAS_CARREGADAS.unidades || !TABELAS_CARREGADAS.origens){ el.innerHTML = estadoCarregando(); return; }

  const base = resumoDadosBasicos();
  const usosUni = {}, usosOri = {}, usosAcao = {};
  TABELAS.despesas.forEach(d => {
    usosUni[d.unidade] = (usosUni[d.unidade] || 0) + 1; usosOri[d.origem] = (usosOri[d.origem] || 0) + 1;
    if(d.acao) usosAcao[d.acao] = (usosAcao[d.acao] || 0) + 1;
  });
  let corpo = '';
  if(cadAba === 'unidades'){
    corpo = cabSecao('Unidades', `<button class="acao-btn" onclick="abrirFormUnidade()">+ Nova unidade</button>`)
      + tabelaCad(`<th style="width:90px;">Sigla</th><th>Nome</th><th class="th-center">UG</th><th class="th-center">No IFPB</th><th class="th-center">Despesas</th><th class="th-center">Ações</th>`,
        unidadesOrdenadas(false).map(u => `<tr class="${u.ativo ? '' : 'linha-inativa'}">
          <td class="id-cell">${escapeHtml(u.codigo)}</td>
          <td>${escapeHtml(u.nome)}${u.ativo ? '' : '<span class="tag-inativa">Inativa</span>'}${u.tipo ? `<div class="fase-pct" style="font-family:inherit;">${escapeHtml(u.tipo)}</div>` : ''}</td>
          <td style="text-align:center;" class="id-cell">${escapeHtml(u.ug) || (u.administradaPor ? `<span class="muted" title="Sem UG própria">pela ${escapeHtml(nomeUnidade(u.administradaPor))}</span>` : '<span class="muted">—</span>')}</td>
          <td style="text-align:center;">${escapeHtml(textoVigencia(u.vigencia))}</td>
          <td style="text-align:center;">${usosUni[u.codigo] || '—'}</td>
          ${btnEditarInativar('abrirFormUnidade', 'alternarAtivoUnidade', u.codigo, u.ativo)}</tr>`).join(''), 'Nenhuma unidade cadastrada.')
      + `<p class="result-count" style="margin-top:10px;">A sigla compõe o ID das despesas e não muda. A UG (6 dígitos) cruza com o Tesouro Gerencial; sem UG, a unidade é executada por outra (em geral, a Reitoria). “No IFPB” são os exercícios em que a unidade conta (ex.: as unidades que passam ao IF Sertão-PB valem até 2026).</p>`;
  } else if(cadAba === 'ugrs'){
    corpo = cabSecao('UGRs (UG Responsável)', `<button class="acao-btn" onclick="abrirFormUgr()">+ Nova UGR</button>`)
      + tabelaCad(`<th style="width:100px;">Código</th><th>Nome</th><th class="th-center">Tipo</th><th>UG executora</th><th>Unidade ligada</th><th class="th-center">Vigência</th><th class="th-center">Ações</th>`,
        TABELAS.ugrs.slice().sort((a, b) => a.codigo.localeCompare(b.codigo)).map(r => `<tr class="${r.ativo ? '' : 'linha-inativa'}">
          <td class="id-cell">${escapeHtml(r.codigo)}</td>
          <td>${escapeHtml(r.nome)}${r.ativo ? '' : '<span class="tag-inativa">Inativa</span>'}</td>
          <td style="text-align:center;">${escapeHtml(TIPOS_UGR[r.tipo] || r.tipo)}</td>
          <td>${escapeHtml(r.ug)}${(TABELAS.unidades.find(u => u.ug === r.ug) || {}).nome ? ` · ${escapeHtml(TABELAS.unidades.find(u => u.ug === r.ug).nome)}` : ''}</td>
          <td>${r.unidade ? escapeHtml(nomeUnidade(r.unidade)) : '<span class="muted">—</span>'}</td>
          <td style="text-align:center;">${escapeHtml(textoVigencia(r.vigencia))}</td>
          ${btnEditarInativar('abrirFormUgr', 'alternarAtivoUgr', r.codigo, r.ativo)}</tr>`).join(''), 'Nenhuma UGR cadastrada. Elas aparecem nos relatórios do Tesouro Gerencial que trazem a coluna UG Responsável.')
      + `<p class="result-count" style="margin-top:10px;">A UGR separa o que uma UG executora gasta por responsável. <b>Unidade administrada</b>: os valores vão para a unidade ligada (ex.: Pedras de Fogo, executada pela Reitoria). <b>Setor gestor</b>: aparece separado dentro da UG (ex.: Extensão), sem virar unidade. <b>Outro</b>: fica somado à UG.</p>`;
  } else if(cadAba === 'origens'){
    corpo = cabSecao('Origens', `<button class="acao-btn" onclick="abrirFormOrigem()">+ Nova origem</button>`)
      + tabelaCad(`<th>Sigla</th><th class="th-center">Código no ID</th><th class="th-center">Despesas</th><th class="th-center">Ações</th>`,
        origensOrdenadas(false).map(o => `<tr class="${o.ativo ? '' : 'linha-inativa'}">
          <td><span class="badge ${origemBadgeClass(o.sigla)}">${escapeHtml(o.sigla)}</span>${o.ativo ? '' : '<span class="tag-inativa">Inativa</span>'}</td>
          <td class="id-cell" style="text-align:center;">${escapeHtml(o.codigo)}</td>
          <td style="text-align:center;">${usosOri[o.sigla] || '—'}</td>
          <td><div class="linha-acoes" style="justify-content:center;"><button class="linha-btn ${o.ativo ? 'perigo' : ''}" onclick="alternarAtivoOrigem('${escapeAttr(o.sigla)}', ${!o.ativo})">${o.ativo ? 'Inativar' : 'Reativar'}</button></div></td></tr>`).join(''), 'Nenhuma origem cadastrada.')
      + `<p class="result-count" style="margin-top:10px;">Sigla e código não mudam depois de criados, porque fazem parte dos IDs. Uma origem inativa deixa de aparecer para novas despesas.</p>`;
  } else if(cadAba === 'acoes'){
    corpo = cabSecao('Ações do orçamento', `<button class="acao-btn secundario" onclick="abrirImportTabela('acoes')">Importar lista</button><button class="acao-btn" onclick="abrirFormAcao()">+ Nova ação</button>`)
      + tabelaCad(`<th style="width:90px;">Código</th><th>Descrição</th><th class="th-center">Despesas</th><th class="th-center">Ações</th>`,
        acoesOrdenadas(false).map(a => `<tr class="${a.ativo ? '' : 'linha-inativa'}">
          <td class="id-cell">${escapeHtml(a.codigo)}</td>
          <td>${escapeHtml(a.descricao) || '<span class="muted">—</span>'}${a.ativo ? '' : '<span class="tag-inativa">Inativa</span>'}</td>
          <td style="text-align:center;">${usosAcao[a.codigo] || '—'}</td>
          ${btnEditarInativar('abrirFormAcao', 'alternarAtivoAcao', a.codigo, a.ativo)}</tr>`).join(''), 'Nenhuma ação cadastrada.')
      + `<p class="result-count" style="margin-top:10px;">A ação é estável de um ano para o outro e identifica o recurso nos lançamentos (o PTRES não é usado porque pode mudar a cada exercício).</p>`;
  } else if(cadAba === 'financiadores'){
    corpo = cabSecao('Financiadores', `<button class="acao-btn" onclick="abrirFormFinanciador()">+ Novo financiador</button>`)
      + `<p class="form-nota">Parlamentares (emendas), empresas parceiras e outros. O código de 3 dígitos compõe o ID da despesa.</p><div id="contentFinanciadores"></div>`;
  } else {
    corpo = secaoPosicoes();
  }
  el.innerHTML = `
    <div class="aviso-box${base && base.total ? '' : ' discreto'}">
      <span>${!base ? 'Lendo os dados básicos do repositório…' : base.erro ? `Não foi possível ler os dados básicos do repositório: ${escapeHtml(base.erro)}`
        : base.total ? `Os dados básicos do repositório (versão ${escapeHtml(base.versao)}) têm ${base.novos} registro(s) novo(s) e ${base.diferentes} com diferença em relação ao cadastro.`
        : `O cadastro está igual aos dados básicos do repositório (versão ${escapeHtml(base.versao)}).`}</span>
      <button class="acao-btn${base && base.total ? '' : ' secundario'}" onclick="abrirConferenciaDadosBasicos()" ${base && !base.erro ? '' : 'disabled'}>Conferir dados básicos</button>
    </div>
    <div class="lista-abas" role="tablist">${ABAS_CAD.map(([k, t]) => `<button type="button" role="tab" class="lista-aba ${cadAba === k ? 'ativa' : ''}" onclick="trocarAbaCad('${k}')">${t}</button>`).join('')}</div>
    ${corpo}`;
  if(cadAba === 'financiadores') renderFinanciadores();
}

/* ---------- tabela de posições das unidades no ID (por ano) ---------- */
let posAno = new Date().getFullYear();
function secaoPosicoes(){
  const pos = posicoesDoAno(posAno);
  const anos = [...new Set([new Date().getFullYear(), new Date().getFullYear() + 1, ...TABELAS.posicoes.map(p => p.ano)])].sort((a, b) => b - a);
  const fora = unidadesOrdenadas(true).filter(u => u.codigo !== 'IF' && (!pos || !pos.includes(u.codigo)));
  const hex = pos ? Math.ceil(pos.length / 4) : 0;
  return `
    <div class="cad-section-head">
      <h2>Posições das unidades no ID (beneficiárias)</h2>
      <div class="filter-field" style="min-width:110px;"><select onchange="posAno=parseInt(this.value,10); renderTabelasApoio()">${opcoesSelect(anos.map(String), String(posAno))}</select></div>
    </div>
    <p class="form-nota">Ordem das unidades no bloco hexadecimal do ID das despesas de ${posAno}. Cada caractere representa 4 unidades: a 1ª da tabela é o bit mais à esquerda do 1º caractere. <strong>Posições não mudam depois de criadas</strong>; unidades novas entram no fim.</p>
    ${pos ? `
      <div class="panel"><table>
        <thead><tr><th class="th-center">Posição</th><th class="th-center">Caractere</th><th class="th-center">Bit</th><th>Unidade</th></tr></thead>
        <tbody>${pos.map((c, i) => `<tr><td style="text-align:center;">${i + 1}</td><td style="text-align:center;">${Math.floor(i / 4) + 1}º</td>
          <td style="text-align:center;" class="id-cell">${[8, 4, 2, 1][i % 4]}</td><td>${escapeHtml(nomeUnidade(c))} <span class="muted">(${escapeHtml(c)})</span></td></tr>`).join('')}</tbody>
      </table></div>
      <p class="result-count" style="margin-top:8px;">${pos.length} unidade(s) · bloco de ${hex} caractere(s). Para ler um caractere, some os bits das unidades beneficiadas do grupo (ex.: 8 + 1 = 9).</p>
      ${fora.length ? `<div class="filter-bar filtro-fixo" style="margin-top:10px;"><div class="filter-field"><label>Acrescentar ao fim</label>
        <select id="posNova">${opcoesSelect(fora.map(u => ({ valor: u.codigo, texto: u.nome })), '')}</select></div>
        <button class="acao-btn" onclick="acrescentarPosicao()">Acrescentar</button></div>` : ''}`
    : `<div class="aviso-box"><span>Ainda não há tabela de posições de ${posAno}. Ela será criada com as unidades ativas (sem "- Institucional -"), em ordem alfabética. Confira antes: depois de criada, a ordem não muda.</span>
        <button class="acao-btn" onclick="criarPosicoes()">Criar tabela de ${posAno}</button></div>`}`;
}
async function criarPosicoes(){
  const lista = unidadesOrdenadas(true).filter(u => u.codigo !== 'IF').map(u => u.codigo);
  if(!(await confirmarGedi({ titulo: `Criar a tabela de ${posAno} com ${lista.length} unidades nesta ordem?`, texto: lista.map((c, i) => `${i + 1}. ${nomeUnidade(c)}`).join('\n'), rotulo: 'Criar a tabela' }))) return;
  try{ await Repo.posicoes.criar(posAno, lista); mostrarToast(`Tabela de posições de ${posAno} criada.`); } catch(e){ mostrarToast(traduzirErro(e), true); }
}
async function acrescentarPosicao(){
  const c = document.getElementById('posNova').value;
  try{ await Repo.posicoes.acrescentar(posAno, c); mostrarToast(`${nomeUnidade(c)} acrescentada ao fim da tabela de ${posAno}.`); } catch(e){ mostrarToast(traduzirErro(e), true); }
}

/* ---------- ações do orçamento ---------- */
function abrirFormAcao(codigo){
  const a = codigo ? TABELAS.acoes.find(x => x.codigo === codigo) : null;
  abrirFormModal({
    titulo: a ? 'Editar ação do orçamento' : 'Nova ação do orçamento',
    corpo: `
      <div class="form-grid">
        <div class="form-field"><label for="faCodigo">Código</label>
          <input type="text" id="faCodigo" maxlength="8" placeholder="Ex.: 20RL" style="text-transform:uppercase;" value="${a ? escapeAttr(a.codigo) : ''}" ${a ? 'disabled' : ''}>
          <span class="ajuda">Letras e números (2 a 8). Não muda depois de criado.</span></div>
        <div class="form-field span-2"><label for="faDesc">Descrição</label>
          <input type="text" id="faDesc" maxlength="200" placeholder="Ex.: Funcionamento de Instituições Federais de Educação Profissional e Tecnológica" value="${a ? escapeAttr(a.descricao) : ''}"></div>
      </div>
      ${a ? blocoHistorico('acoes', a.codigo) : ''}`,
    aoSalvar: async () => {
      const descricao = document.getElementById('faDesc').value.trim();
      marcarInvalido('faDesc', !descricao);
      if(!descricao) throw new Error('Informe a descrição.');
      if(a){ await Repo.acoes.atualizar(a.codigo, { descricao }); fecharFormModal(); mostrarToast(`Ação ${a.codigo} atualizada.`); return; }
      const cod = document.getElementById('faCodigo').value.trim().toUpperCase();
      const ok = /^[0-9A-Z]{2,8}$/.test(cod);
      marcarInvalido('faCodigo', !ok);
      if(!ok) throw new Error('O código deve ter de 2 a 8 letras ou números.');
      await Repo.acoes.criar(cod, descricao);
      fecharFormModal(); mostrarToast(`Ação ${cod} cadastrada.`);
    },
  });
  if(a) carregarHistorico('acoes', a.codigo);
}
async function alternarAtivoAcao(codigo, ativo){
  if(!(await confirmarGedi(ativo ? { titulo: `Reativar a ação ${codigo}?`, rotulo: 'Reativar' } : { titulo: `Inativar a ação ${codigo}?`, texto: 'Ela deixa de aparecer em novos lançamentos.', rotulo: 'Inativar', perigo: true }))) return;
  try{ await Repo.acoes.atualizar(codigo, { ativo }); mostrarToast(`Ação ${codigo} ${ativo ? 'reativada' : 'inativada'}.`); } catch(e){ mostrarToast(traduzirErro(e), true); }
}
aoMudarDadosRegistrar(['unidades', 'ugrs', 'origens', 'acoes', 'posicoes', 'despesas'], renderTabelasApoio);

// quantos itens dos valores padrão ainda não existem no banco
const TIPOS_UNIDADE = ['reitoria', 'campus', 'campus avançado', 'em implantação', 'institucional'];
const TIPOS_UGR = { unidade: 'Unidade administrada', setor: 'Setor gestor', outro: 'Outro (somado à UG)' };
// campos de vigência (um período: de / até; vazio = sem limite)
function camposVigencia(prefixo, v, ajuda){
  const p = (v && v[0]) || {};
  return `<div class="form-field"><label for="${prefixo}De">No IFPB a partir de</label><input type="number" id="${prefixo}De" min="2000" max="2100" placeholder="sem limite" value="${p.de == null ? '' : p.de}"></div>
    <div class="form-field"><label for="${prefixo}Ate">Até o exercício</label><input type="number" id="${prefixo}Ate" min="2000" max="2100" placeholder="sem limite" value="${p.ate == null ? '' : p.ate}">
    <span class="ajuda">${ajuda}</span></div>`;
}
function lerVigencia(prefixo){
  const n = id => { const v = document.getElementById(prefixo + id).value.trim(); return v === '' ? null : parseInt(v, 10); };
  const de = n('De'), ate = n('Ate');
  if((de !== null && (de < 2000 || de > 2100)) || (ate !== null && (ate < 2000 || ate > 2100))) throw new Error('Informe os anos com 4 dígitos.');
  if(de !== null && ate !== null && ate < de) throw new Error('O ano final não pode ser anterior ao inicial.');
  return [{ de, ate }];
}

// pre: valores sugeridos (ex.: vindos de uma importação do Tesouro Gerencial)
function abrirFormUnidade(codigo, pre){
  const u = codigo ? TABELAS.unidades.find(x => x.codigo === codigo) : null;
  const v = u || pre || {};
  const comUG = unidadesOrdenadas(false).filter(x => x.ug && (!u || x.codigo !== u.codigo));
  abrirFormModal({
    titulo: u ? 'Editar unidade' : 'Nova unidade',
    descricao: pre && pre.origem ? pre.origem : '',
    corpo: `
      <div class="form-grid">
        <div class="form-field">
          <label for="fuCodigo">Código</label>
          <input type="text" id="fuCodigo" maxlength="2" placeholder="AR" style="text-transform:uppercase;" value="${u ? escapeAttr(u.codigo) : escapeAttr(v.codigo || '')}" ${u ? 'disabled' : ''}>
          <span class="ajuda">2 letras. Início do ID das despesas; não pode ser alterado depois.</span>
        </div>
        <div class="form-field span-2">
          <label for="fuNome">Nome</label>
          <input type="text" id="fuNome" maxlength="80" placeholder="Ex.: Cajazeiras" value="${escapeAttr(v.nome || '')}">
          <span class="ajuda">É o nome mostrado nas telas e o usado para reconhecer a unidade na importação.</span>
        </div>
        <div class="form-field">
          <label for="fuTipo">Tipo</label>
          <select id="fuTipo"><option value="">Selecione…</option>${opcoesSelect(TIPOS_UNIDADE, v.tipo || '')}</select>
        </div>
        <div class="form-field">
          <label for="fuUg">UG (SIAFI)</label>
          <input type="text" id="fuUg" maxlength="6" inputmode="numeric" placeholder="158xxx" value="${escapeAttr(v.ug || '')}">
          <span class="ajuda">Unidade gestora executora, com 6 dígitos. Vazio se a unidade ainda não tem UG.</span>
        </div>
        <div class="form-field">
          <label for="fuAdm">Executada por (sem UG própria)</label>
          <select id="fuAdm"><option value="">—</option>${opcoesSelect(comUG.map(x => ({ valor: x.codigo, texto: `${x.nome} (${x.ug})` })), v.administradaPor || '')}</select>
          <span class="ajuda">Ex.: Pedras de Fogo e Areia são executadas pela Reitoria.</span>
        </div>
        ${camposVigencia('fuVig', v.vigencia, 'Exercícios em que a unidade pertence ao IFPB. Ex.: Sousa até 2026; Sapé a partir de 2027.')}
      </div>`,
    aoSalvar: async () => {
      const nome = document.getElementById('fuNome').value.trim();
      const ug = document.getElementById('fuUg').value.trim();
      const tipo = document.getElementById('fuTipo').value;
      const administradaPor = ug ? '' : document.getElementById('fuAdm').value;
      marcarInvalido('fuUg', ug && !/^\d{6}$/.test(ug));
      if(ug && !/^\d{6}$/.test(ug)) throw new Error('A UG deve ter 6 dígitos.');
      const ugRep = ug && TABELAS.unidades.find(x => x.ug === ug && (!u || x.codigo !== u.codigo));
      if(ugRep) throw new Error(`A UG ${ug} já está na unidade ${ugRep.nome}.`);
      marcarInvalido('fuNome', !nome);
      if(!nome) throw new Error('Informe o nome da unidade.');
      const repetido = TABELAS.unidades.find(x => normalizarTexto(x.nome) === normalizarTexto(nome) && (!u || x.codigo !== u.codigo));
      if(repetido) throw new Error(`Já existe a unidade "${repetido.nome}" (${repetido.codigo}).`);
      const vigencia = lerVigencia('fuVig');
      if(u){
        await Repo.unidades.atualizar(u.codigo, { nome, ug, tipo, administradaPor, vigencia });
        fecharFormModal(); mostrarToast(`Unidade ${u.codigo} atualizada.`);
      } else {
        const cod = document.getElementById('fuCodigo').value.trim().toUpperCase();
        marcarInvalido('fuCodigo', !/^[A-Z]{2}$/.test(cod));
        if(!/^[A-Z]{2}$/.test(cod)) throw new Error('O código deve ter exatamente 2 letras.');
        await Repo.unidades.criar(cod, nome, ug, { tipo, administradaPor, vigencia });
        fecharFormModal(); mostrarToast(`Unidade ${nome} (${cod}) cadastrada.`);
      }
    },
  });
  if(u && u.codigo) anexarHistorico('unidades', u && u.codigo);
}

// UGR: pre = { codigo, nome, ug, origem } quando vem de uma importação
function abrirFormUgr(codigo, pre){
  const r = codigo ? TABELAS.ugrs.find(x => x.codigo === codigo) : null;
  const v = r || pre || {};
  const ugs = unidadesOrdenadas(false).filter(x => x.ug);
  abrirFormModal({
    titulo: r ? `Editar UGR ${r.codigo}` : 'Nova UGR',
    descricao: pre && pre.origem ? pre.origem : '',
    corpo: `
      <p class="form-nota">A UG Responsável separa o que uma UG executora gasta por responsável. Escolha o tipo: <b>unidade administrada</b> (os valores vão para a unidade, ex.: Pedras de Fogo), <b>setor gestor</b> (aparece separado dentro da UG, ex.: Extensão) ou <b>outro</b> (fica somado à UG).</p>
      <div class="form-grid">
        <div class="form-field"><label for="frCodigo">Código da UGR</label>
          <input type="text" id="frCodigo" maxlength="6" inputmode="numeric" placeholder="158xxx" value="${escapeAttr(v.codigo || '')}" ${r ? 'disabled' : ''}></div>
        <div class="form-field span-2"><label for="frNome">Nome</label><input type="text" id="frNome" maxlength="120" value="${escapeAttr(v.nome || '')}"></div>
        <div class="form-field"><label for="frTipo">Tipo</label>
          <select id="frTipo" onchange="document.getElementById('frUnidadeCampo').style.display=this.value==='unidade'?'':'none'">${opcoesSelect(Object.entries(TIPOS_UGR).map(([valor, texto]) => ({ valor, texto })), v.tipo || 'setor')}</select></div>
        <div class="form-field"><label for="frUg">UG executora</label>
          <select id="frUg"><option value="">Selecione…</option>${opcoesSelect(ugs.map(x => ({ valor: x.ug, texto: `${x.nome} (${x.ug})` })), v.ug || '')}</select></div>
        <div class="form-field" id="frUnidadeCampo" style="${(v.tipo || 'setor') === 'unidade' ? '' : 'display:none;'}"><label for="frUnidade">Unidade ligada</label>
          <select id="frUnidade"><option value="">Selecione…</option>${opcoesSelect(unidadesOrdenadas(false).map(x => ({ valor: x.codigo, texto: `${x.nome} (${x.codigo})` })), v.unidade || '')}</select></div>
        ${camposVigencia('frVig', v.vigencia, 'Exercícios em que a UGR vale. Vazio = sem limite.')}
      </div>`,
    aoSalvar: async () => {
      const cod = r ? r.codigo : document.getElementById('frCodigo').value.trim();
      const nome = document.getElementById('frNome').value.trim();
      const tipo = document.getElementById('frTipo').value;
      const ug = document.getElementById('frUg').value;
      const unidade = tipo === 'unidade' ? document.getElementById('frUnidade').value : '';
      if(!/^\d{6}$/.test(cod)) throw new Error('O código da UGR tem 6 dígitos.');
      if(!nome) throw new Error('Informe o nome.');
      if(!ug) throw new Error('Escolha a UG executora a que a UGR pertence.');
      if(tipo === 'unidade' && !unidade) throw new Error('Escolha a unidade ligada a esta UGR.');
      const dados = { nome, tipo, ug, unidade, vigencia: lerVigencia('frVig') };
      if(!r) dados.ativo = true;
      await Repo.ugrs.salvar(cod, dados, !r);
      fecharFormModal(); mostrarToast(`UGR ${cod} ${r ? 'atualizada' : 'cadastrada'}.`);
    },
  });
  if(r) anexarHistorico('ugrs', r.codigo);
}
async function alternarAtivoUgr(codigo, ativo){
  try { await Repo.ugrs.salvar(codigo, { ativo }, false); mostrarToast(`UGR ${codigo} ${ativo ? 'reativada' : 'inativada'}.`); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}

async function alternarAtivoUnidade(codigo, ativo){
  if(!(await confirmarGedi(ativo ? { titulo: `Reativar a unidade ${nomeUnidade(codigo)}?`, rotulo: 'Reativar' } : { titulo: `Inativar a unidade ${nomeUnidade(codigo)}?`, texto: 'Ela deixa de aparecer para novas despesas; as despesas existentes não mudam.', rotulo: 'Inativar', perigo: true }))) return;
  try{
    await Repo.unidades.atualizar(codigo, { ativo });
    mostrarToast(`Unidade ${codigo} ${ativo ? 'reativada' : 'inativada'}.`);
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}

function abrirFormOrigem(sigla){
  const o = sigla ? TABELAS.origens.find(x => x.sigla === sigla) : null;
  abrirFormModal({
    titulo: o ? `Origem ${o.sigla}` : 'Nova origem',
    corpo: `
      <div class="form-grid">
        <div class="form-field">
          <label for="foSigla">Sigla</label>
          <input type="text" id="foSigla" maxlength="6" placeholder="LOA" style="text-transform:uppercase;" value="${o ? escapeAttr(o.sigla) : ''}" ${o ? 'disabled' : ''}>
        </div>
        <div class="form-field">
          <label for="foCodigo">Código no ID</label>
          <input type="text" id="foCodigo" maxlength="1" placeholder="Ex.: 2, R, P" style="text-transform:uppercase;" value="${o ? escapeAttr(o.codigo) : ''}" ${o ? 'disabled' : ''}>
          <span class="ajuda">1 caractere, único entre as origens; não muda depois de criado. Já usados: ${origensOrdenadas(false).map(x => `${x.codigo} (${x.sigla})`).join(', ') || 'nenhum'}.</span>
        </div>
      </div>`,
    aoSalvar: async () => {
      if(o){ fecharFormModal(); return; }
      const sg = document.getElementById('foSigla').value.trim().toUpperCase();
      const codigo = document.getElementById('foCodigo').value.trim().toUpperCase();
      const siglaOk = /^[A-Z0-9]{2,6}$/.test(sg), codOk = /^[0-9A-Z]$/.test(codigo);
      marcarInvalido('foSigla', !siglaOk); marcarInvalido('foCodigo', !codOk);
      if(!siglaOk) throw new Error('A sigla deve ter de 2 a 6 letras/números.');
      if(!codOk) throw new Error('O código deve ser 1 número ou letra.');
      await Repo.origens.criar(sg, codigo);
      fecharFormModal(); mostrarToast(`Origem ${sg} cadastrada com o código ${codigo}.`);
    },
  });
  if(o) anexarHistorico('origens', o.sigla);
}

async function alternarAtivoOrigem(sigla, ativo){
  if(!(await confirmarGedi(ativo ? { titulo: `Reativar a origem ${sigla}?`, rotulo: 'Reativar' } : { titulo: `Inativar a origem ${sigla}?`, texto: 'Ela deixa de aparecer para novas despesas; as despesas existentes não mudam.', rotulo: 'Inativar', perigo: true }))) return;
  try{
    await Repo.origens.atualizar(sigla, { ativo });
    mostrarToast(`Origem ${sigla} ${ativo ? 'reativada' : 'inativada'}.`);
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}

/* ---------------- Usuários ---------------- */
let usuBusca = '';

function renderUsuarios(){
  const el = document.getElementById('contentUsuarios');
  if(!el || !podeVerPagina('usuarios')) return;
  if(TABELAS_ERRO.usuarios){ el.innerHTML = estadoErro(TABELAS_ERRO.usuarios); return; }
  if(!TABELAS_CARREGADAS.usuarios){ el.innerHTML = estadoCarregando('Carregando usuários…'); return; }

  const legados = TABELAS.usuarios.filter(u => u.legado).length;
  el.innerHTML = `
    ${legados ? `<div class="aviso-box"><span>${legados} usuário(s) ainda usam o cadastro antigo (grupo "completo"/"limitado").
      Eles continuam acessando normalmente, com os perfis equivalentes. Abra e salve cada um para gravar os perfis novos.</span></div>` : ''}
    <div class="filter-bar">
      <div class="filter-field" style="min-width:260px;">
        <label>Buscar</label>
        <input type="text" placeholder="E-mail…" value="${escapeAttr(usuBusca)}" oninput="usuBusca=this.value; renderUsuariosTabela()">
      </div>
    </div>
    <div class="result-count" id="usuContagem"></div>
    <div class="panel">
      <table>
        <thead><tr><th>E-mail</th><th>Perfis</th><th class="th-center">Ações</th></tr></thead>
        <tbody id="usuBody"></tbody>
      </table>
    </div>`;
  renderUsuariosTabela();
}
aoMudarDadosRegistrar(['usuarios', 'unidades'], renderUsuarios);

function renderUsuariosTabela(){
  const body = document.getElementById('usuBody');
  if(!body) return;
  const eu = (firebase.auth().currentUser || {}).email || '';
  const busca = usuBusca.trim().toLowerCase();
  const lista = TABELAS.usuarios.filter(u => !busca || u.email.includes(busca)).sort((a, b) => a.email.localeCompare(b.email));
  document.getElementById('usuContagem').textContent = `${lista.length} usuário(s)`;
  body.innerHTML = lista.map(u => `
    <tr>
      <td>${escapeHtml(u.email)}${u.email === eu.toLowerCase() ? ' <span class="muted" style="font-size:12.5px;">(você)</span>' : ''}</td>
      <td>${u.perfis.map(p => `<span class="perfil-chip">${escapeHtml(PERFIS[p] || p)}</span>`).join('')}
          ${PERFIS_COM_UNIDADES.filter(p => u.perfis.includes(p)).map(p => `<div class="muted" style="font-size:12.5px; margin-top:3px;">${escapeHtml(PERFIS[p])}: ${escapeHtml(textoEscopo(u.escopos[p]))}</div>`).join('')}
          ${u.legado ? `<span class="perfil-chip legado">cadastro antigo: ${escapeHtml(u.legado)}</span>` : ''}</td>
      <td><div class="linha-acoes" style="justify-content:center;">
        <button class="linha-btn" onclick="abrirFormUsuario('${escapeAttr(u.email)}')">Editar</button>
        ${u.email === eu.toLowerCase() ? '' : `<button class="linha-btn perigo" onclick="removerUsuario('${escapeAttr(u.email)}')">Remover</button>`}
      </div></td>
    </tr>`).join('') || `<tr><td colspan="4" class="muted" style="padding:24px 26px;">Nenhum usuário encontrado.</td></tr>`;
}

const DESCRICAO_PERFIS = {
  administrador: 'Tudo, inclusive usuários, cadastros e importações.',
  gestor_planejamento: 'Demanda, cadastra (demanda já priorizada) e prioriza despesas; lança a execução. Fonte do recurso: a própria unidade ou, se tiver a Reitoria, a Reitoria.',
  gestor_orcamento: 'Lança as transferências (repasses, trocas e NCs) e consulta o Orçamento e o Financeiro.',
  registrador_despesas: 'Demanda despesas e as edita enquanto aguardam priorização.',
  leitor_orcamentario_financeiro: 'Consulta os módulos Orçamento e Financeiro (execuções e pagamentos, com o CPF mascarado).',
  exporta_pagamentos: 'Permissão: exporta a tabela de Financeiro → Pagamentos com o CPF completo, depois de confirmar um código enviado ao próprio e-mail. Só vale para quem já vê o Financeiro.',
  assistencia_estudantil: 'Consulta o módulo Assistência Estudantil e associa cada pagamento de benefício ao benefício e ao mês de referência.',
  exporta_mec: 'Permissão: exporta o arquivo do MEC (beneficiários diretos) com o CPF completo, depois de confirmar um código enviado ao próprio e-mail. Só vale para quem já vê a Assistência Estudantil.',
  leitor_recursos_humanos: 'Consulta Estrutura Organizacional e Funções Gratificadas.',
  leitor_obras: 'Consulta as obras (mapa, situação, execução física, empenhado e pago), do IFPB inteiro. Não vê o orçamento, as integrações nem os indicadores. Quem já lê o orçamento vê as obras sem precisar deste perfil.',
  importador_automatico: 'Só para a conta do GEDI: lê as agendas e grava as importações automáticas do Tesouro Gerencial e do ObrasGov. Não abre nenhuma tela.',
};
// texto curto do escopo: "Todas as unidades" ou a lista
function textoEscopo(e){
  if(!e) return '—';
  if(e.todas) return 'Todas as unidades';
  return e.unidades.length ? e.unidades.map(c => nomeUnidade(c)).join(', ') : 'nenhuma unidade';
}
function alternarTodasEscopo(perfil, marcado){
  const w = document.getElementById(`fuEsc_${perfil}_lista`);
  if(w) w.style.display = marcado ? 'none' : '';
}

function abrirFormUsuario(email){
  const u = email ? TABELAS.usuarios.find(x => x.email === email) : null;
  const eu = ((firebase.auth().currentUser || {}).email || '').toLowerCase();
  const atuais = u ? u.perfis : [];
  const opUni = unidadesOrdenadas(false).filter(x => x.ativo).map(x => ({ valor: x.codigo, texto: `${x.nome} (${x.codigo})` }));
  const blocoEscopo = p => {
    const e = (u && u.escopos[p]) || { todas: false, unidades: [] };
    return `<div class="escopo-bloco" id="fuEsc_${p}" style="${atuais.includes(p) ? '' : 'display:none;'}">
      <div class="escopo-titulo">Unidades em que vale: <strong>${escapeHtml(PERFIS[p])}</strong></div>
      <label class="check-linha"><input type="checkbox" id="fuEsc_${p}_todas" ${e.todas ? 'checked' : ''} onchange="alternarTodasEscopo('${p}', this.checked)">
        <span>Todas as unidades<small>Vale também para unidades cadastradas depois.</small></span></label>
      <div id="fuEsc_${p}_lista" style="${e.todas ? 'display:none;' : ''} margin-top:8px;">
        ${htmlCombo({ id: `fuEsc_${p}_unid`, opcoes: opUni, valor: e.unidades, multiplo: true, placeholder: 'Digite para buscar e incluir unidades…' })}
      </div></div>`;
  };
  abrirFormModal({
    titulo: u ? 'Editar usuário' : 'Novo usuário',
    corpo: `
      <div class="form-grid">
        <div class="form-field span-2">
          <label for="fuEmail">E-mail institucional</label>
          <input type="email" id="fuEmail" placeholder="nome.sobrenome@ifpb.edu.br" value="${u ? escapeAttr(u.email) : ''}" ${u ? 'disabled' : ''}>
          <span class="ajuda">O login é feito com a conta Google deste e-mail.</span>
        </div>
        <div class="form-field span-2">
          <label>Perfis e permissões, por módulo (pode marcar mais de um)</label>
          ${GRUPOS_PERFIS.map(g => `<div class="perfis-grupo"><div class="perfis-grupo-titulo">${escapeHtml(g.titulo)}</div>
          <div class="form-checks">
            ${g.perfis.map(p => `
              <label${PERMISSOES_EXPORTACAO.includes(p) ? ' class="perfil-permissao"' : ''}><input type="checkbox" name="fuPerfil" value="${p}" ${atuais.includes(p) ? 'checked' : ''}
                ${PERFIS_COM_UNIDADES.includes(p) ? `onchange="document.getElementById('fuEsc_${p}').style.display=this.checked?'':'none'"` : ''}
                ${u && u.email === eu && p === 'administrador' ? 'disabled' : ''}>
                <span>${escapeHtml(PERFIS[p])}<small>${escapeHtml(DESCRICAO_PERFIS[p])}${u && u.email === eu && p === 'administrador' ? ' Você não pode remover este perfil de si mesmo.' : ''}</small></span>
              </label>`).join('')}
          </div></div>`).join('')}
        </div>
        <div class="form-field span-2">${PERFIS_COM_UNIDADES.map(blocoEscopo).join('')}</div>
      </div>`,
    aoSalvar: async () => {
      const mail = u ? u.email : document.getElementById('fuEmail').value.trim().toLowerCase();
      const okMail = /^[^\s@]+@(academico\.)?ifpb\.edu\.br$/.test(mail);
      marcarInvalido('fuEmail', !okMail);
      if(!okMail) throw new Error('Informe um e-mail @ifpb.edu.br ou @academico.ifpb.edu.br válido.');
      if(!u && TABELAS.usuarios.some(x => x.email === mail)) throw new Error('Este e-mail já está cadastrado.');
      const perfis = [...document.querySelectorAll('input[name="fuPerfil"]')].filter(c => c.checked).map(c => c.value);
      if(!perfis.length) throw new Error('Marque pelo menos um perfil.');
      // alcance sistêmico: as unidades já gravadas ficam guardadas como estão (não valem enquanto ALCANCE_SISTEMICO)
      const escopos = ALCANCE_SISTEMICO ? ((u && u.escopos) || {}) : {};
      for(const p of PERFIS_COM_UNIDADES.filter(x => perfis.includes(x))){
        const todas = document.getElementById(`fuEsc_${p}_todas`).checked;
        const unidades = todas ? [] : valorCombo(`fuEsc_${p}_unid`);
        if(!todas && !unidades.length){ marcarInvalido(`fuEsc_${p}_unid`, true); throw new Error(`Indique as unidades (ou "Todas as unidades") do perfil ${PERFIS[p]}.`); }
        escopos[p] = { todas, unidades };
      }
      await Repo.usuarios.salvar(mail, perfis, escopos, !u);
      fecharFormModal();
      mostrarToast(u ? `Perfis de ${mail} atualizados.` : `${mail} cadastrado.`);
    },
  });
}

async function removerUsuario(email){
  if(!(await confirmarGedi({ titulo: `Remover o acesso de ${email} ao GEDI?`, rotulo: 'Remover o acesso', perigo: true }))) return;
  try{
    await Repo.usuarios.excluir(email);
    mostrarToast(`${email} removido.`);
  } catch(e){ mostrarToast(traduzirErro(e), true); }
}

/* ---------- PTRES ---------- */
/* ---------- importação de ações e PTRES por colagem ----------
 * Aceita: linhas "código<TAB>descrição" (ou ";"), "20RL - Funcionamento…" (Painel do Orçamento/SIOP),
 * ou um CSV com cabeçalho (Portal da Transparência), localizando as colunas de código e nome da ação.
 * PTRES: "ptres<TAB>ação<TAB>descrição". */
let importTabela = null;
const RE_ACAO = /^[0-9A-Z]{4}$/, RE_PTRES = /^[0-9]{4,8}$/;
function abrirImportTabela(tipo){
  importTabela = { tipo, itens: [] };
  const acoes = tipo === 'acoes';
  abrirFormModal({
    titulo: acoes ? 'Importar ações do orçamento' : 'Importar PTRES',
    largo: true,
    corpo: `
      <p style="font-size:14.5px; line-height:1.6; margin-bottom:12px;">${acoes
        ? `Cole as linhas copiadas de uma planilha. Formatos aceitos:<br>
           • <strong>código</strong> e <strong>descrição</strong> em colunas (ex.: <code>20RL</code> · <code>Funcionamento de Instituições…</code>);<br>
           • uma coluna como <code>20RL - Funcionamento de Instituições…</code> (exportação do Painel do Orçamento Federal);<br>
           • o CSV baixado do Portal da Transparência (com cabeçalho): o GEDI localiza as colunas de código e nome da ação e remove as repetições.`
        : `Cole as linhas com as colunas <strong>PTRES, ação e descrição</strong> (a descrição é opcional),
           por exemplo copiadas de uma consulta do Tesouro Gerencial ou de uma planilha da Coordenação de Orçamento.
           Ações ainda não cadastradas são criadas junto (sem descrição; complete depois).`}</p>
      <textarea class="import-textarea" id="itTexto" placeholder="${acoes ? '20RL&#9;Funcionamento de Instituições Federais de Educação Profissional e Tecnológica' : '169970&#9;20RL&#9;Funcionamento - PB'}"></textarea>
      <label class="check-linha" style="margin-top:10px;"><input type="checkbox" id="itAtualizar"> <span>Atualizar a descrição dos que já existem</span></label>
      <div style="margin-top:10px;"><button class="acao-btn secundario" onclick="analisarImportTabela()">Analisar linhas</button></div>
      <div id="itResultado"></div>`,
    textoSalvar: 'Importar',
    aoSalvar: executarImportTabela,
  });
  document.getElementById('formModalSalvar').disabled = true;
}

function celulasLinha(linha){
  const sep = linha.includes('\t') ? '\t' : (linha.includes(';') ? ';' : null);
  const cel = sep ? linha.split(sep) : [linha];
  return cel.map(c => c.trim().replace(/^"(.*)"$/, '$1').trim());
}
function semAcento(s){ return normalizarTexto(s); }

function lerLinhasAcoes(linhas){
  const itens = new Map(), ignoradas = [];
  let iCod = -1, iNome = -1, inicio = 0;
  // cabeçalho de CSV (Portal da Transparência e similares)
  const cab = celulasLinha(linhas[0] || '').map(semAcento);
  const achar = (f) => cab.findIndex(f);
  const c1 = achar(h => /acao/.test(h) && /codigo|cod\b/.test(h));
  const c2 = achar(h => /acao/.test(h) && /nome|descricao|titulo/.test(h));
  if(c1 >= 0){ iCod = c1; iNome = c2; inicio = 1; }
  linhas.slice(inicio).forEach((l, k) => {
    const c = celulasLinha(l);
    let cod = '', desc = '';
    if(iCod >= 0){ cod = (c[iCod] || '').toUpperCase(); desc = iNome >= 0 ? (c[iNome] || '') : ''; }
    else {
      const m = (c[0] || '').match(/^([0-9A-Za-z]{4})\s*[-–—:]\s*(.+)$/);
      if(m){ cod = m[1].toUpperCase(); desc = m[2]; }
      else { cod = (c[0] || '').toUpperCase(); desc = c.slice(1).filter(Boolean).join(' '); }
    }
    if(!RE_ACAO.test(cod)){ if(k > 0 || inicio) ignoradas.push(l.slice(0, 60)); return; }
    if(!itens.has(cod) || (!itens.get(cod).descricao && desc)) itens.set(cod, { codigo: cod, descricao: desc.slice(0, 300) });
  });
  return { itens: [...itens.values()], ignoradas };
}
function lerLinhasPtres(linhas){
  const itens = new Map(), ignoradas = [];
  linhas.forEach(l => {
    const c = celulasLinha(l);
    const cod = (c[0] || '').replace(/\D/g, '') === c[0] ? c[0] : '';
    let acao = (c[1] || '').toUpperCase(), desc = c.slice(2).filter(Boolean).join(' ');
    const m = acao.match(/^([0-9A-Z]{4})\s*[-–—:]/); if(m) acao = m[1];
    if(!RE_PTRES.test(cod) || !RE_ACAO.test(acao)){ ignoradas.push(l.slice(0, 60)); return; }
    itens.set(cod, { codigo: cod, acao, descricao: desc.slice(0, 300) });
  });
  return { itens: [...itens.values()], ignoradas };
}

function analisarImportTabela(){
  const linhas = document.getElementById('itTexto').value.split(/\r?\n/).filter(l => l.trim());
  const acoes = importTabela.tipo === 'acoes';
  const { itens, ignoradas } = acoes ? lerLinhasAcoes(linhas) : lerLinhasPtres(linhas);
  const atualizar = document.getElementById('itAtualizar').checked;
  const existentes = new Map((acoes ? TABELAS.acoes : TABELAS.ptres).map(x => [x.codigo, x]));
  itens.forEach(it => {
    const ex = existentes.get(it.codigo);
    it.situacao = !ex ? 'nova'
      : (atualizar && ((it.descricao && it.descricao !== ex.descricao) || (!acoes && it.acao !== ex.acao)) ? 'atualizar' : 'existe');
  });
  importTabela.itens = itens;
  const novas = itens.filter(i => i.situacao === 'nova').length, atu = itens.filter(i => i.situacao === 'atualizar').length;
  const acoesNovas = acoes ? [] : [...new Set(itens.filter(i => i.situacao !== 'existe').map(i => i.acao))].filter(a => !TABELAS.acoes.some(x => x.codigo === a));
  const rot = { nova: 'Nova', atualizar: 'Atualizar', existe: 'Já existe' };
  document.getElementById('itResultado').innerHTML = `
    <p class="result-count" style="margin:12px 0 8px;">${itens.length} encontrada(s): <strong>${novas}</strong> nova(s), <strong>${atu}</strong> a atualizar,
      ${itens.length - novas - atu} já existente(s)${ignoradas.length ? `; ${ignoradas.length} linha(s) ignorada(s) (código inválido ou cabeçalho)` : ''}.
      ${acoesNovas.length ? `<br>Ações que serão criadas sem descrição: ${acoesNovas.map(escapeHtml).join(', ')}.` : ''}</p>
    <div class="panel" style="max-height:320px; overflow:auto;"><table>
      <thead><tr><th>${acoes ? 'Código' : 'PTRES'}</th>${acoes ? '' : '<th>Ação</th>'}<th>Descrição</th><th>Situação</th></tr></thead>
      <tbody>${itens.map(i => `<tr class="${i.situacao === 'existe' ? 'linha-inativa' : ''}"><td class="id-cell">${escapeHtml(i.codigo)}</td>${acoes ? '' : `<td class="id-cell">${escapeHtml(i.acao)}</td>`}
        <td>${escapeHtml(i.descricao || '—')}</td><td>${rot[i.situacao]}</td></tr>`).join('') || `<tr><td colspan="4" class="muted">Nenhuma linha válida.</td></tr>`}</tbody>
    </table></div>`;
  document.getElementById('formModalSalvar').disabled = !(novas + atu);
}

async function executarImportTabela(){
  const acoes = importTabela.tipo === 'acoes';
  const fila = importTabela.itens.filter(i => i.situacao !== 'existe');
  let ok = 0; const erros = [];
  if(!acoes){
    const faltam = [...new Set(fila.map(i => i.acao))].filter(a => !TABELAS.acoes.some(x => x.codigo === a));
    for(const a of faltam){ try{ await Repo.acoes.criar(a, ''); } catch(e){ erros.push(`${a}: ${traduzirErro(e)}`); } }
  }
  for(const it of fila){
    try{
      if(acoes){
        if(it.situacao === 'nova') await Repo.acoes.criar(it.codigo, it.descricao);
        else await Repo.acoes.atualizar(it.codigo, { descricao: it.descricao });
      } else {
        if(it.situacao === 'nova') await Repo.ptres.criar(it.codigo, it.acao, it.descricao);
        else await Repo.ptres.atualizar(it.codigo, { acao: it.acao, ...(it.descricao ? { descricao: it.descricao } : {}) });
      }
      ok++;
    } catch(e){ erros.push(`${it.codigo}: ${traduzirErro(e)}`); }
  }
  if(erros.length){ mostrarErroForm(`${ok} gravado(s). Falhas: ${erros.slice(0, 5).join(' · ')}${erros.length > 5 ? '…' : ''}`); return; }
  fecharFormModal();
  mostrarToast(`${ok} ${acoes ? 'ação(ões)' : 'PTRES'} importado(s).`);
}

/* ---------- carga automática dos valores padrão ----------
 * Logo após a implantação, no primeiro acesso de um administrador, o GEDI cria sozinho as unidades,
 * origens e ações do orçamento que ainda não existem (nada é sobrescrito). Roda uma vez por sessão. */

