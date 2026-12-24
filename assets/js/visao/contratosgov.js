/* ================= ContratosGov (contratos.gov.br; v6.40) — HTML =================
 * Integrações → ContratosGov: tela própria (quem tem só a permissão de importar não vê as importações do Tesouro
 * Gerencial). Abas: Situação dos contratos · Enviar arquivo · Como funciona. Mais o aviso mensal (janela sobre a tela).
 */
const cgTag = s => `<span class="cg-sit cg-sit-${s}">${escapeHtml(CG_SITUACOES[s].rotulo)}</span>`;
const cgDataBr = iso => iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—';
const cgDocTxt = c => c.tipoDoc === 'CNPJ' ? formatarCNPJ(c.doc) : c.doc;
const cgUgNome = ug => { const n = nomeDaUG(ug, ''); return n && n !== ug ? `${nomeUnidadeCurto(n)} · UG ${ug}` : `UG ${ug}`; };
const CG_VINCULOS = { numero: 'ligado pelo número', fornecedor: 'ligado pelo fornecedor (único na UG)', confirmar: 'TG: a confirmar', semTG: 'sem registro no TG' };

function htmlContratosGov(vm){
  const abas = [['enviar', 'Enviar arquivo'], ['importacoes', 'Importações'], ['como', 'Como funciona']];
  const seg = `<div class="seg cg-abas" role="tablist" aria-label="ContratosGov">${abas.map(([id, rot]) => `<button type="button" role="tab" class="seg-b ${vm.aba === id ? 'ativa' : ''}" aria-selected="${vm.aba === id}" onclick="cgAba('${id}')">${rot}</button>`).join('')}</div>`;
  const corpo = vm.aba === 'importacoes' ? htmlCgImportacoes(vm) : vm.aba === 'como' ? htmlCgComo(vm) : htmlCgEnviar(vm);
  return `${htmlCgPendencia(vm)}${seg}${corpo}`;
}
// faixa do mês: o que falta importar
function htmlCgPendencia(vm){
  if(!vm.pendentes.length) return `<div class="aviso-box discreto cg-ok"><span>Importação de ${vm.mesNome} feita para ${vm.ugs.map(cgUgNome).join(', ')}.${vm.veLista ? ' <button type="button" class="link-tabela" onclick="switchPage(\'contratos\')">Ver os contratos e os alertas em Financeiro → Contratos ›</button>' : ''}</span></div>`;
  return `<div class="cg-pend"><strong>Importação de ${vm.mesNome} pendente</strong>
    <p>Falta a exportação do ContratosGov de: ${vm.pendentes.map(u => `<b>${escapeHtml(cgUgNome(u))}</b>`).join(', ')}.</p></div>`;
}
// importações gravadas: uma linha por UG (a situação dos contratos fica em Financeiro → Contratos)
function htmlCgImportacoes(vm){
  if(!vm.importacoes.length) return `<div class="state-box"><h3>Nenhuma importação ainda</h3><p>Exporte a lista de contratos no ContratosGov e envie o arquivo na aba "Enviar arquivo".</p></div>`;
  const hoje = cgHoje();
  const linha = d => { const n = { vigente: 0, avencer: 0, vencido: 0, encerrado: 0, receita: 0 }; d.contratos.forEach(c => { n[cgSituacao(c, hoje)]++; });
    return `<tr><td>${escapeHtml(cgUgNome(d.ug))}</td><td>${(d.mes || '').split('-').reverse().join('/')}</td>
      <td>${d.enviadoEm instanceof Date ? d.enviadoEm.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}<div class="fase-pct">${escapeHtml(d.enviadoPor || '')}</div></td>
      <td class="desc-cell">${escapeHtml(d.arquivo || '')}</td><td class="num">${igNum(d.total || d.contratos.length)}</td>
      <td>${Object.entries(n).filter(([, v]) => v).map(([k, v]) => `${cgTag(k)} ${v}`).join(' ')}</td></tr>`; };
  return `<div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao sem-paginacao">
      <thead><tr><th>Unidade gestora</th><th>Mês</th><th>Importado em</th><th>Arquivo</th><th class="num">Contratos</th><th>Situação no ContratosGov</th></tr></thead>
      <tbody>${vm.importacoes.map(linha).join('')}</tbody></table></div></div>
    <p class="form-nota ig-nota">Cada UG guarda a última importação (as anteriores ficam registradas, com autor e hora). ${vm.veLista ? 'A situação de cada contrato, cruzada com a execução do Tesouro Gerencial, e os alertas ficam em <button type="button" class="link-tabela" onclick="switchPage(\'contratos\')">Financeiro → Contratos</button>.' : ''}</p>`;
}
function htmlCgEnviar(vm){
  if(!vm.podeImportar) return `<div class="state-box"><h3>Sem permissão para importar</h3><p>A importação é feita pelo administrador, pelo gestor de planejamento ou por quem tem a permissão "Importação do ContratosGov".</p></div>`;
  const p = vm.previa;
  const entrada = `<label class="ig-soltar" for="cgArquivo">
      <input type="file" id="cgArquivo" accept=".csv,text/csv" onchange="cgLerArquivo(this)">
      <b>${p ? escapeHtml(p.arquivo) : 'Escolha ou arraste o CSV exportado do ContratosGov'}</b>
      <small>Lista de contratos de uma ou mais UGs, ativos e inativos. O GEDI lê o arquivo no seu computador: só vão para o banco as colunas usadas, com o CPF de pessoa física mascarado.</small></label>`;
  if(!p) return entrada;
  if(p.erros.length && !p.contratos.length) return entrada + `<div class="aviso-caixa ig-erro"><strong>Arquivo não reconhecido</strong><p>${p.erros.map(escapeHtml).join('<br>')}</p></div>`;
  const linhaUg = u => `<tr><td>${escapeHtml(cgUgNome(u.ug))}</td><td class="num">${igNum(u.total)}</td><td class="num">${igNum(u.novos)}</td><td class="num">${igNum(u.alterados)}</td><td class="num">${igNum(u.saem)}</td>
    <td>${Object.entries(u.porSit).filter(([, n]) => n).map(([s, n]) => `${cgTag(s)} ${n}`).join(' ')}</td><td>${u.acompanhada ? '' : '<span class="muted">UG ainda não acompanhada</span>'}</td></tr>`;
  return entrada + `
    <h2 class="titulo-n2 pan-n2">Prévia da importação</h2>
    <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao sem-paginacao">
      <thead><tr><th>Unidade gestora</th><th class="num">Contratos</th><th class="num">Novos</th><th class="num">Alterados</th><th class="num">Saem</th><th>Situação</th><th></th></tr></thead>
      <tbody>${p.porUg.map(linhaUg).join('')}</tbody></table></div></div>
    ${p.erros.length ? `<div class="aviso-caixa ig-info"><strong>${p.erros.length} linha(s) ignorada(s)</strong><p>${p.erros.slice(0, 5).map(escapeHtml).join('<br>')}</p></div>` : ''}
    <p class="form-nota ig-nota">${igNum(p.ignoradas.length)} coluna(s) do arquivo não são lidas (entre elas o nome do responsável pelo encerramento). CPF de pessoa física é mascarado na leitura. Cada UG do arquivo substitui a importação anterior dela; as outras UGs não mudam.</p>
    <div class="cg-acoes"><button type="button" class="acao-btn" onclick="cgGravar()" ${vm.gravando ? 'disabled' : ''}>${vm.gravando ? 'Gravando…' : 'Gravar importação'}</button> <button type="button" class="acao-btn secundario" onclick="cgDescartar()">Descartar</button></div>
    <h2 class="titulo-n2 pan-n2">Contratos do arquivo</h2>
    <div class="panel"><div class="tabela-wrap"><table class="cg-tabela">
      <thead><tr><th>Contrato</th><th>Fornecedor</th><th class="num">Vigência</th><th class="num">Valor global</th><th class="num">Valor acumulado</th><th>Situação</th></tr></thead>
      <tbody>${p.contratos.map(c => `<tr><td class="ct-cod">${escapeHtml(c.num)}<div class="fase-pct">ID ${escapeHtml(c.id)} · UG ${escapeHtml(c.ug)}</div></td>
        <td class="desc-cell">${escapeHtml(c.nome || '—')}<div class="fase-pct ct-doc">${escapeHtml(cgDocTxt(c))}</div></td>
        <td class="num">${cgDataBr(c.vi)} a ${cgDataBr(c.vf)}</td><td class="num">${igValor(c.vg)}</td><td class="num">${igValor(c.va)}</td>
        <td>${cgTag(c.s)}<div class="fase-pct">${escapeHtml(c.sit)}${c.enc ? ' · encerrado em ' + cgDataBr(c.enc) : ''}</div></td></tr>`).join('')}</tbody></table></div></div>`;
}
function htmlCgComo(vm){
  return `<div class="caixa cg-como">
    <h3>Todo mês, a partir do dia 1</h3>
    <ol>
      <li>No ContratosGov (contratos.gov.br), abra <b>Gestão Contratual → Contratos</b> da sua UG, sem filtrar a situação (ativos e inativos).</li>
      <li>Exporte em <b>CSV</b>. Colunas necessárias: ID do Contrato, Número do instrumento, Unidade Gestora Atual e Origem, Tipo, Fornecedor, Vig. Início, Vig. Fim, Valor Global, Valor Acumulado, Situação, Data Encerramento, Receita / Despesa e Atualizado em. Úteis: Unidades Requisitantes, Processo, Objeto, Categoria, Prorrogável e Código da Emenda. <b>Não inclua "Nome Responável Encerramento"</b> (se vier, o GEDI descarta).</li>
      <li>Aqui, em <b>Enviar arquivo</b>, escolha o CSV, confira a prévia e grave. Um arquivo pode ter uma UG ou várias.</li>
    </ol>
    <h3>Por que todo mês</h3>
    <p>O SIAFI informa a execução (empenhos, pagamentos, saldos) e o GEDI a recebe todo dia. A situação do contrato — vigência, aditivos, encerramento — só existe no ContratosGov, que não tem API aberta desde 09/12/2026. Pode importar a qualquer momento: o cruzamento com o Tesouro Gerencial é feito na tela, então não importa qual dos dois chega primeiro. No dia 1, quem importa recebe um e-mail e, a cada acesso, um aviso até a importação do mês ser feita.</p>
    <h3>Dados pessoais</h3>
    <p>Fornecedor pessoa física: só o CPF mascarado (***.456.789-**), como nos pagamentos; o nome não é guardado. A coluna com o nome do responsável pelo encerramento é descartada na leitura.</p>
    <h3>Quem importa</h3>
    <p>O administrador, o gestor de planejamento e quem tem a permissão "Importação do ContratosGov" (Administração → Usuários). Quem só tem a permissão vê apenas esta tela em Integrações.</p>
  </div>`;
}
// aviso mensal: janela sobre a tela, fechável; volta a cada acesso enquanto a importação do mês não for feita
function htmlCgAvisoMensal(pendentes, mesNome){
  return `<div class="cg-modal-fundo" id="cgAviso" role="dialog" aria-modal="true" aria-labelledby="cgAvisoTit">
    <div class="cg-modal">
      <p class="cg-modal-sobre">ContratosGov · ${escapeHtml(mesNome)}</p>
      <h2 id="cgAvisoTit">Exporte e importe os contratos do mês</h2>
      <p>A situação dos contratos (vigência, aditivos, encerramento) vem da exportação mensal do ContratosGov. Ainda falta a importação de ${escapeHtml(mesNome)} de:</p>
      <ul>${pendentes.map(u => `<li>${escapeHtml(cgUgNome(u))}</li>`).join('')}</ul>
      <p class="muted">Este aviso aparece a cada acesso até a importação do mês ser feita.</p>
      <div class="cg-modal-acoes"><button type="button" class="acao-btn" onclick="cgFecharAviso(true)">Importar agora</button><button type="button" class="acao-btn secundario" onclick="cgFecharAviso(false)">Fechar e continuar</button></div>
    </div></div>`;
}
