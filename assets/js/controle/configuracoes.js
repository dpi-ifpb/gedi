/* ================= Administração → Configurações =================
 * Ajustes do sistema que só o administrador altera (o gestor da assistência só os usa). Cada assunto é uma seção;
 * hoje: Assistência Estudantil — as ações que contam como benefício e o cadastro de programas e benefícios (códigos
 * do MEC, cada benefício num programa; carga inicial com a lista do PNAES)
 * Categorias de despesa — consulta da relação categoria × ação/natureza/palavras usada nos Empenhos do exercício;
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
      CFG.assist = (await Repo.config.ler('assistencia')) || { acoes: ASSIST_ACOES_PADRAO.slice(), programas: [], beneficios: [] };
      CFG.assist.programas = CFG.assist.programas || [];
      CFG.assist.beneficios = CFG.assist.beneficios || [];
      CFG.servicos = (await Repo.config.ler('servicos')) || {};
    }
    catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  }
  const a = CFG.assist;
  // sem ações salvas, os módulos usam as padrão (ASSIST_ACOES_PADRAO): a tela mostra as que valem, com o aviso
  const acoesSalvas = !!(a.acoes && a.acoes.length), acoesEf = acoesSalvas ? a.acoes : ASSIST_ACOES_PADRAO.slice();
  const faltaPNAES = cargaPNAES(a).nBen + cargaPNAES(a).nProg > 0;
  const codigosAcoes = [...new Set([...TABELAS.acoes.map(x => x.codigo), ...NOMES_ACOES_TG.keys(), ...acoesEf])].sort();
  const opAcoes = codigosAcoes.map(c => ({ valor: c, texto: `${c} · ${descricaoAcao(c).slice(0, 70) || 'sem nome'}` }));
  el.innerHTML = `
    <h2 class="titulo-n2 pan-n2">Assistência Estudantil</h2>
    <h3 class="ig-h3">Ações da assistência</h3>
    <div class="panel cfg-bloco">
      <p class="form-nota">Os pagamentos a estudantes (CPF) nestas ações formam o módulo Assistência Estudantil e o arquivo do MEC; os empenhos nelas formam a categoria Assistência estudantil do Panorama.</p>
      ${acoesSalvas ? '' : `<p class="form-nota cfg-alerta">Nenhuma ação está salva nas configurações: valem as padrão (${ASSIST_ACOES_PADRAO.join(', ')}), mostradas abaixo. Clique em <b>Salvar ações</b> para registrá-las.</p>`}
      <div class="cfg-linha">
        <div class="cfg-campo">${htmlCombo({ id: 'cfgAcoesAssist', opcoes: opAcoes, valor: acoesEf, multiplo: true, placeholder: 'Digite o código ou parte do nome para incluir ações…' })}</div>
        <button type="button" class="acao-btn" onclick="cfgSalvarAcoes()">Salvar ações</button>
      </div>
    </div>
    ${faltaPNAES ? `<div class="aviso-box cfg-aviso"><span>${a.programas.length || a.beneficios.length ? 'Há programas ou benefícios dos Benefícios do PNAES 2026 que ainda não estão cadastrados.' : 'Nenhum programa cadastrado. Os Benefícios do PNAES 2026 (manual do MEC) têm 9 programas e 25 benefícios diretos.'}</span>
      <button type="button" class="acao-btn" onclick="cfgCargaPNAES()">Carregar os Benefícios do PNAES 2026</button></div>` : ''}
    <div class="cfg-cab"><h3 class="ig-h3">Programas</h3><button type="button" class="acao-btn" onclick="cfgPrograma()">Novo programa</button></div>
    <div class="panel"><div class="tabela-wrap"><table>
      <thead><tr><th>Código</th><th>Programa</th><th class="num">Benefícios</th><th>Situação</th><th></th></tr></thead>
      <tbody>${a.programas.map((p, i) => `<tr${p.ativo === false ? ' class="linha-inativa"' : ''}>
        <td><b>${escapeHtml(p.codigo)}</b></td><td>${escapeHtml(p.nome)}</td><td class="num">${a.beneficios.filter(b => programaDoBeneficio(b) === p.codigo).length}</td>
        <td>${cfgSituacao(p)}</td><td><button type="button" class="link-tabela" onclick="cfgPrograma(${i})">Editar</button></td></tr>`).join('')
        || '<tr><td colspan="5" class="muted">Nenhum programa cadastrado.</td></tr>'}</tbody>
    </table></div></div>
    <div class="cfg-cab"><h3 class="ig-h3">Benefícios</h3><button type="button" class="acao-btn" onclick="cfgBeneficio()"${a.programas.length ? '' : ' disabled title="Cadastre um programa antes"'}>Novo benefício</button></div>
    <div class="panel"><div class="tabela-wrap"><table>
      <thead><tr><th>Código</th><th>Benefício</th><th>Programa</th><th>Ações em que ocorre</th><th>Situação</th><th></th></tr></thead>
      <tbody>${a.beneficios.map((b, i) => `<tr${b.ativo === false ? ' class="linha-inativa"' : ''}>
        <td><b>${escapeHtml(b.codigo)}</b></td><td>${escapeHtml(b.nome)}</td><td>${escapeHtml(programaDoBeneficio(b))}</td><td>${escapeHtml((b.acoes || []).join(', ') || 'todas')}</td>
        <td>${cfgSituacao(b)}</td><td><button type="button" class="link-tabela" onclick="cfgBeneficio(${i})">Editar</button></td></tr>`).join('')
        || '<tr><td colspan="6" class="muted">Nenhum benefício cadastrado.</td></tr>'}</tbody>
    </table></div></div>
    ${htmlCfgCategorias(acoesEf)}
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
  try { await Repo.config.salvar('assistencia', { acoes }); CFG.assist.acoes = acoes; if(typeof AS !== 'undefined'){ AS.cfg = null; AS.tg = null; } mostrarToast('Ações da assistência salvas.'); renderConfiguracoes(); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}

const cfgSituacao = x => x.ativo === false ? '<span class="ig-chip pan-tag pan-tag-falta">inativo</span>' : '<span class="ig-chip pan-tag">ativo</span>';
// salva programas e benefícios juntos (um só documento: config/assistencia)
async function cfgSalvarCadastro(programas, beneficios){
  await Repo.config.salvar('assistencia', { programas, beneficios });
  CFG.assist.programas = programas; CFG.assist.beneficios = beneficios;
  if(typeof AS !== 'undefined'){ AS.cfg = null; AS.tg = null; }
}
// carga inicial: os programas e benefícios diretos do PNAES que faltam (os já cadastrados ficam como estão)
async function cfgCargaPNAES(){
  const r = cargaPNAES(CFG.assist);
  try { await cfgSalvarCadastro(r.programas, r.beneficios); mostrarToast(`Benefícios do PNAES 2026 carregados: ${r.nProg} programa(s) e ${r.nBen} benefício(s) incluídos.`); renderConfiguracoes(); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}
// cadastro de programa: código (prefixo dos benefícios), nome e situação
function cfgPrograma(i){
  const p = i === undefined ? null : CFG.assist.programas[i];
  abrirFormModal({
    titulo: p ? 'Editar programa' : 'Novo programa', trilha: p ? 'Editar programa' : 'Novo programa',
    corpo: `<div class="form-grid">
      <div class="form-field"><label for="cfgProgCod">Código</label><input id="cfgProgCod" placeholder="PAE" value="${p ? escapeAttr(p.codigo) : ''}" ${p ? 'disabled' : ''}>
        <span class="ajuda">Como na lista do MEC: é o começo do código dos benefícios (PAE_01).</span></div>
      <div class="form-field"><label for="cfgProgNome">Programa</label><input id="cfgProgNome" placeholder="Ex.: Programa de Assistência Estudantil" value="${p ? escapeAttr(p.nome) : ''}"></div>
      ${p ? `<div class="form-field span-2"><label class="check-linha"><input type="checkbox" id="cfgProgAtivo" ${p.ativo === false ? '' : 'checked'}><span>Ativo<small>Os benefícios de um programa inativo não aparecem para novas associações; as já feitas continuam.</small></span></label></div>` : ''}
    </div>`,
    aoSalvar: async () => {
      const codigo = (document.getElementById('cfgProgCod').value || '').trim().toUpperCase(), nome = document.getElementById('cfgProgNome').value.trim();
      const okCod = /^[A-Z0-9]+$/.test(codigo);
      marcarInvalido('cfgProgCod', !okCod); marcarInvalido('cfgProgNome', !nome);
      if(!okCod) throw new Error('Informe o código do programa só com letras e números (ex.: PAE).');
      if(!nome) throw new Error('Informe o nome do programa.');
      if(!p && CFG.assist.programas.some(x => x.codigo === codigo)) throw new Error('Este programa já está cadastrado.');
      const lista = CFG.assist.programas.slice(), novo = { codigo, nome, ativo: p ? document.getElementById('cfgProgAtivo').checked : true };
      if(p) lista[i] = novo; else lista.push(novo);
      await cfgSalvarCadastro(lista, CFG.assist.beneficios);
      fecharFormModal(); mostrarToast(p ? 'Programa alterado.' : 'Programa cadastrado.'); renderConfiguracoes();
    },
  });
}

// cadastro de benefício: código do MEC, nome, ações em que pode ocorrer e situação
function cfgBeneficio(i){
  const b = i === undefined ? null : CFG.assist.beneficios[i];
  const opAcoes = (CFG.assist.acoes || []).map(c => ({ valor: c, texto: `${c} · ${descricaoAcao(c).slice(0, 60) || 'sem nome'}` }));
  abrirFormModal({
    titulo: b ? 'Editar benefício' : 'Novo benefício', trilha: b ? 'Editar benefício' : 'Novo benefício',
    corpo: `<div class="form-grid">
      <div class="form-field span-2"><label for="cfgBenProg">Programa</label><select id="cfgBenProg"><option value="">Selecione…</option>${CFG.assist.programas.map(p =>
        `<option value="${escapeAttr(p.codigo)}"${b && programaDoBeneficio(b) === p.codigo ? ' selected' : ''}>${escapeHtml(p.codigo)} · ${escapeHtml(p.nome)}</option>`).join('')}</select></div>
      <div class="form-field"><label for="cfgBenCod">Código do MEC</label><input id="cfgBenCod" placeholder="PAE_01" value="${b ? escapeAttr(b.codigo) : ''}" ${b ? 'disabled' : ''}>
        <span class="ajuda">Como na lista oficial do MEC: PROGRAMA_NÚMERO.</span></div>
      <div class="form-field"><label for="cfgBenNome">Benefício</label><input id="cfgBenNome" placeholder="Ex.: Auxílio transporte" value="${b ? escapeAttr(b.nome) : ''}"></div>
      <div class="form-field span-2"><label for="cfgBenAcoes">Ações em que ocorre</label>${htmlCombo({ id: 'cfgBenAcoes', opcoes: opAcoes, valor: b ? (b.acoes || []) : [], multiplo: true, placeholder: 'Vazio = qualquer ação da assistência' })}</div>
      ${b ? `<div class="form-field span-2"><label class="check-linha"><input type="checkbox" id="cfgBenAtivo" ${b.ativo === false ? '' : 'checked'}><span>Ativo<small>Inativo não aparece para novas associações; as já feitas continuam.</small></span></label></div>` : ''}
    </div>`,
    aoSalvar: async () => {
      const codigo = (document.getElementById('cfgBenCod').value || '').trim().toUpperCase(), nome = document.getElementById('cfgBenNome').value.trim();
      const programa = document.getElementById('cfgBenProg').value;
      const okCod = /^[A-Z0-9]+_[A-Z0-9]+$/.test(codigo) && (!programa || codigo.startsWith(programa + '_'));
      marcarInvalido('cfgBenProg', !programa); marcarInvalido('cfgBenCod', !okCod); marcarInvalido('cfgBenNome', !nome);
      if(!programa) throw new Error('Escolha o programa do benefício.');
      if(codigo === NAO_BENEFICIO) throw new Error('Este código é reservado ao benefício indireto.');
      if(!okCod) throw new Error(`Informe o código no formato PROGRAMA_NÚMERO, começando pelo código do programa (ex.: ${programa}_01).`);
      if(!nome) throw new Error('Informe o nome do benefício.');
      if(!b && CFG.assist.beneficios.some(x => x.codigo === codigo)) throw new Error('Este código já está cadastrado.');
      const novo = { codigo, nome, programa, acoes: (valorCombo('cfgBenAcoes') || []).slice().sort(), ativo: b ? document.getElementById('cfgBenAtivo').checked : true };
      const lista = CFG.assist.beneficios.slice();
      if(b) lista[i] = novo; else lista.push(novo);
      const ordemProg = c => CFG.assist.programas.findIndex(p => p.codigo === c);
      lista.sort((x, y) => ordemProg(programaDoBeneficio(x)) - ordemProg(programaDoBeneficio(y)) || x.codigo.localeCompare(y.codigo, 'pt-BR', { numeric: true }));
      await cfgSalvarCadastro(CFG.assist.programas, lista);
      fecharFormModal(); mostrarToast(b ? 'Benefício alterado.' : 'Benefício cadastrado.'); renderConfiguracoes();
    },
  });
}

/* Categorias de despesa (v6.39): só consulta. A relação sai das mesmas listas que classificam os empenhos
 * (empRegrasCategorias), então o que aparece aqui é o que vale; a única parte editável são as ações da assistência, acima. */
function htmlCfgCategorias(acoesAssist){
  const regras = empRegrasCategorias(acoesAssist);
  const chips = itens => itens.map(i => `<span class="cfg-chip">${escapeHtml(i)}</span>`).join(' ');
  return `<h2 class="titulo-n2 pan-n2">Categorias de despesa</h2>
    <div class="panel cfg-bloco">
      <p class="form-nota">Usadas no Panorama de Orçamento e Finanças › Empenhos do exercício: as mesmas categorias dos contratos, mais Assistência estudantil, Diárias e Demais despesas.
      Primeiro a <b>ação</b>: o que é empenhado numa ação da assistência estudantil (seção acima) é Assistência estudantil, qualquer que seja a natureza.
      Depois a <b>natureza da despesa</b>: vale o código mais detalhado da tabela que seja início da natureza do empenho (3.3.90.39.43 vence 3.3.90.39…).
      Sem palavras-chave. As naturezas são fixas no código e mudam por atualização do GEDI.</p>
    </div>
    <div class="panel"><div class="tabela-wrap"><table class="cfg-cats sem-ordenacao sem-paginacao">
      <thead><tr><th>Categoria</th><th>Critério</th><th>Valores</th></tr></thead>
      <tbody>${regras.map(c => c.regras.map(r => `<tr><td><b>${escapeHtml(c.nome)}</b></td><td>${escapeHtml(r.tipo)}</td><td class="cfg-chips">${c.id === 'demais' ? `<span class="muted">${escapeHtml(r.itens[0])}</span>` : chips(r.itens) || '<span class="muted">nenhuma</span>'}</td></tr>`).join('')).join('')}</tbody>
    </table></div></div>`;
}
