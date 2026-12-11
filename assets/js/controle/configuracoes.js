/* ================= Administração → Configurações =================
 * Ajustes do sistema que só o administrador altera (o gestor da assistência só os usa). Cada assunto é uma seção;
 * hoje: Assistência Estudantil — as ações que contam como benefício e o cadastro de benefícios (códigos do MEC).
 * e Serviços — o endereço do serviço de exportação com CPF completo (aplicativo web do Apps Script).
 * Dados: config/assistencia e config/servicos (Repo.config).
 */
const CFG = { assist: null, servicos: null, carregando: false };
const URL_SERVICO_RE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

async function renderConfiguracoes(){
  const el = document.getElementById('contentConfiguracoes');
  if(!el || !podeVerPagina('configuracoes')) return;
  if(!CFG.assist){
    el.innerHTML = estadoCarregando('Carregando as configurações…');
    try {
      CFG.assist = (await Repo.config.ler('assistencia')) || { acoes: ASSIST_ACOES_PADRAO.slice(), beneficios: [] };
      CFG.servicos = (await Repo.config.ler('servicos')) || {};
    }
    catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  }
  const a = CFG.assist;
  const codigosAcoes = [...new Set([...TABELAS.acoes.map(x => x.codigo), ...NOMES_ACOES_TG.keys(), ...(a.acoes || [])])].sort();
  const opAcoes = codigosAcoes.map(c => ({ valor: c, texto: `${c} · ${descricaoAcao(c).slice(0, 70) || 'sem nome'}` }));
  el.innerHTML = `
    <h2 class="titulo-n2 pan-n2">Assistência Estudantil</h2>
    <h3 class="ig-h3">Ações da assistência</h3>
    <div class="panel cfg-bloco">
      <p class="form-nota">Os pagamentos a estudantes (CPF) nestas ações formam o módulo Assistência Estudantil e o arquivo do MEC.</p>
      <div class="cfg-linha">
        <div class="cfg-campo">${htmlCombo({ id: 'cfgAcoesAssist', opcoes: opAcoes, valor: a.acoes || [], multiplo: true, placeholder: 'Digite o código ou parte do nome para incluir ações…' })}</div>
        <button type="button" class="acao-btn" onclick="cfgSalvarAcoes()">Salvar ações</button>
      </div>
    </div>
    <div class="cfg-cab"><h3 class="ig-h3">Benefícios (códigos do MEC)</h3><button type="button" class="acao-btn" onclick="cfgBeneficio()">Novo benefício</button></div>
    <div class="panel"><div class="tabela-wrap"><table>
      <thead><tr><th>Código</th><th>Benefício</th><th>Ações em que ocorre</th><th>Situação</th><th></th></tr></thead>
      <tbody>${(a.beneficios || []).map((b, i) => `<tr${b.ativo === false ? ' class="linha-inativa"' : ''}>
        <td><b>${escapeHtml(b.codigo)}</b></td><td>${escapeHtml(b.nome)}</td><td>${escapeHtml((b.acoes || []).join(', ') || 'todas')}</td>
        <td>${b.ativo === false ? '<span class="ig-chip pan-tag pan-tag-falta">inativo</span>' : '<span class="ig-chip pan-tag">ativo</span>'}</td>
        <td><button type="button" class="link-tabela" onclick="cfgBeneficio(${i})">Editar</button></td></tr>`).join('')
        || '<tr><td colspan="5" class="muted">Nenhum benefício cadastrado. Use a lista oficial do MEC (formato PROGRAMA_NÚMERO, ex.: PAE_01).</td></tr>'}</tbody>
    </table></div></div>
    <h2 class="titulo-n2 pan-n2">Serviços</h2>
    <h3 class="ig-h3">Exportação com CPF completo</h3>
    <div class="panel cfg-bloco">
      <p class="form-nota">Endereço do aplicativo web publicado na conta do GEDI (Apps Script da importação automática). É ele que confere a permissão e o código enviado por e-mail e monta as planilhas de pagamentos e do MEC.</p>
      <div class="cfg-linha">
        <div class="cfg-campo form-field"><input id="cfgUrlExport" placeholder="https://script.google.com/macros/s/…/exec" value="${escapeAttr(CFG.servicos.exportacaoUrl || '')}"></div>
        <button type="button" class="acao-btn" onclick="cfgSalvarServico()">Salvar endereço</button>
      </div>
    </div>`;
  iniciarCombos(el);
}

async function cfgSalvarServico(){
  const url = (document.getElementById('cfgUrlExport').value || '').trim();
  const ok = !url || URL_SERVICO_RE.test(url);
  marcarInvalido('cfgUrlExport', !ok);
  if(!ok){ mostrarToast('Use o endereço do aplicativo web: https://script.google.com/macros/s/…/exec', true); return; }
  try { await Repo.config.salvar('servicos', { exportacaoUrl: url }); CFG.servicos.exportacaoUrl = url; mostrarToast(url ? 'Endereço do serviço salvo.' : 'Endereço removido: a exportação fica indisponível.'); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}

async function cfgSalvarAcoes(){
  const acoes = (valorCombo('cfgAcoesAssist') || []).slice().sort();
  if(!acoes.length){ mostrarToast('Indique ao menos uma ação.', true); return; }
  try { await Repo.config.salvar('assistencia', { acoes }); CFG.assist.acoes = acoes; if(typeof AS !== 'undefined') AS.cfg = null; mostrarToast('Ações da assistência salvas.'); renderConfiguracoes(); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}

// cadastro de benefício: código do MEC, nome, ações em que pode ocorrer e situação
function cfgBeneficio(i){
  const b = i === undefined ? null : CFG.assist.beneficios[i];
  const opAcoes = (CFG.assist.acoes || []).map(c => ({ valor: c, texto: `${c} · ${descricaoAcao(c).slice(0, 60) || 'sem nome'}` }));
  abrirFormModal({
    titulo: b ? 'Editar benefício' : 'Novo benefício', trilha: b ? 'Editar benefício' : 'Novo benefício',
    corpo: `<div class="form-grid">
      <div class="form-field"><label for="cfgBenCod">Código do MEC</label><input id="cfgBenCod" placeholder="PAE_01" value="${b ? escapeAttr(b.codigo) : ''}" ${b ? 'disabled' : ''}>
        <span class="ajuda">Como na lista oficial do MEC: PROGRAMA_NÚMERO.</span></div>
      <div class="form-field"><label for="cfgBenNome">Benefício</label><input id="cfgBenNome" placeholder="Ex.: Auxílio transporte" value="${b ? escapeAttr(b.nome) : ''}"></div>
      <div class="form-field span-2"><label for="cfgBenAcoes">Ações em que ocorre</label>${htmlCombo({ id: 'cfgBenAcoes', opcoes: opAcoes, valor: b ? (b.acoes || []) : [], multiplo: true, placeholder: 'Vazio = qualquer ação da assistência' })}</div>
      ${b ? `<div class="form-field span-2"><label class="check-linha"><input type="checkbox" id="cfgBenAtivo" ${b.ativo === false ? '' : 'checked'}><span>Ativo<small>Inativo não aparece para novas associações; as já feitas continuam.</small></span></label></div>` : ''}
    </div>`,
    aoSalvar: async () => {
      const codigo = (document.getElementById('cfgBenCod').value || '').trim().toUpperCase(), nome = document.getElementById('cfgBenNome').value.trim();
      const okCod = /^[A-Z0-9]+_[A-Z0-9]+$/.test(codigo);
      marcarInvalido('cfgBenCod', !okCod); marcarInvalido('cfgBenNome', !nome);
      if(!okCod) throw new Error('Informe o código no formato PROGRAMA_NÚMERO (ex.: PAE_01).');
      if(!nome) throw new Error('Informe o nome do benefício.');
      if(!b && CFG.assist.beneficios.some(x => x.codigo === codigo)) throw new Error('Este código já está cadastrado.');
      const novo = { codigo, nome, acoes: (valorCombo('cfgBenAcoes') || []).slice().sort(), ativo: b ? document.getElementById('cfgBenAtivo').checked : true };
      const lista = CFG.assist.beneficios.slice();
      if(b) lista[i] = novo; else lista.push(novo);
      lista.sort((x, y) => x.codigo.localeCompare(y.codigo));
      await Repo.config.salvar('assistencia', { beneficios: lista });
      CFG.assist.beneficios = lista; if(typeof AS !== 'undefined') AS.cfg = null;
      fecharFormModal(); mostrarToast(b ? 'Benefício alterado.' : 'Benefício cadastrado.'); renderConfiguracoes();
    },
  });
}
