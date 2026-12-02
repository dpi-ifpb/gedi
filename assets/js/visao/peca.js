/* ================= Visão · Peça Orçamentária =================
 * HTML da lista de versões, da conferência, da grade de distribuição e dos formulários.
 * Os cliques chamam funções de controle/peca.js.
 */
const pecaRotCol = c => `${c.acao} · ${PECA_GND[c.gnd] || 'GND ' + c.gnd} · RP ${c.rp}`;
const chipSituacaoPeca = s => `<span class="ig-chip ${s === 'vigente' ? 'ok' : s === 'rascunho' ? 'alerta' : ''}">${PECA_SITUACAO[s]}</span>`;

// vm = { ano, anos, versoes, sel, edita, aviso, versao (modeloVersaoPeca ou null), verDotacao }
function htmlPeca(vm){
  return `
    <div class="ig-cab">
      <div class="filter-field ig-ano"><label for="pcAno">Exercício</label>
        <select id="pcAno" onchange="pecaMudarAno(this.value)">${vm.anos.map(a => `<option value="${a}"${a === vm.ano ? ' selected' : ''}>${a}</option>`).join('')}</select></div>
      ${vm.edita ? `<button class="acao-btn" onclick="abrirNovaVersaoPeca()">Nova versão</button>` : ''}
    </div>
    ${vm.aviso ? `<div class="aviso-caixa aviso-cancelada"><strong>Importação</strong><p>${vm.aviso}</p></div>` : ''}
    ${!vm.versoes.length ? `<div class="state-box"><h3>Nenhuma versão da peça para ${vm.ano}</h3><p>${vm.edita ? 'Crie a primeira versão em “Nova versão”: a partir da Formação do Orçamento, em branco ou copiando outro exercício.' : 'Aguardando o setor de orçamento.'}</p></div>` : `
    <div class="panel"><table class="pc-versoes">
      <thead><tr><th>Versão</th><th>Tipo</th><th class="th-center">Situação</th><th class="num th-center">Distribuído</th><th class="th-center">Atualizada em</th></tr></thead>
      <tbody>${vm.versoes.map(x => `<tr class="clicavel${x.id === vm.sel ? ' sel' : ''}" tabindex="0" onclick="pecaSelecionar('${x.id}')" onkeydown="if(event.key==='Enter') this.click()">
        <td><b>${escapeHtml(x.nome)}</b>${x.motivo ? `<div class="fase-pct" style="font-family:inherit;">${escapeHtml(x.motivo)}</div>` : ''}</td>
        <td>${PECA_TIPOS[x.tipo]}</td><td style="text-align:center;">${chipSituacaoPeca(x.situacao)}</td>
        <td class="num">${fmtBRLCell(pecaTotais(x).total)}</td>
        <td style="text-align:center;">${x.situacao === 'vigente' || x.situacao === 'substituida' ? `publicada em ${igDataHora(x.publicadoEm)}` : igDataHora(x.atualizadoEm)}</td></tr>`).join('')}</tbody>
    </table></div>
    ${vm.versao ? htmlVersaoPeca(vm.versao, vm.edita, vm.verDotacao) : ''}`}`;
}

function htmlVersaoPeca(m, edita, verDotacao){
  const { p, conf, emEdicao, t, colunas, valores, unidades, tv, revisar } = m;
  const chipConf = c => c.situacao === 'ok' ? '<span class="ig-chip ok">confere com o disponível</span>'
    : c.situacao === 'revisar' ? `<span class="ig-chip alerta">restrição de ${fmtBRL(c.dif)} a revisar</span>`
    : c.situacao === 'semref' ? '<span class="ig-chip">sem dotação importada</span>'
    : `<span class="ig-chip ${c.situacao === 'acima' ? 'removido' : 'alerta'}">${c.situacao === 'acima' ? 'distribuído acima do disponível' : 'falta distribuir'} ${fmtBRL(Math.abs(c.dif))}</span>`;
  const valorCel = (un, k) => {
    const v = valores.get(`${un}|${k}`) || 0;
    return emEdicao ? `<td class="num"><input class="pc-in" inputmode="decimal" data-un="${un}" data-col="${k}" value="${v ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ''}" oninput="pecaCelulaAlterada()" aria-label="${escapeAttr(un)} ${escapeAttr(k)}"></td>` : `<td class="num">${igCel(v)}</td>`;
  };
  return `
    <h3 class="ig-h3 ig-sec">${escapeHtml(p.nome)} <span class="muted" style="font-weight:400;">· ${PECA_TIPOS[p.tipo]} · ${PECA_SITUACAO[p.situacao].toLowerCase()}</span></h3>
    ${p.situacao === 'rascunho' && edita ? `<div class="ig-botoes pc-botoes" style="justify-content:flex-start; margin-top:0;">
      ${emEdicao ? `<button class="acao-btn" id="pcSalvar" onclick="salvarEdicaoPeca()">Salvar rascunho</button><button class="acao-btn secundario" onclick="pecaSairEdicao()">Sair da edição</button>`
        : `<button class="acao-btn" onclick="editarPeca('${p.id}')">Editar valores</button>`}
      <button class="acao-btn secundario" onclick="publicarPeca('${p.id}')">Publicar esta versão</button>
      <button class="acao-btn secundario perigo" onclick="descartarPeca('${p.id}')">Descartar rascunho</button></div>` : ''}

    ${verDotacao ? `    <h4 class="ig-h4">Conferência com o crédito do exercício${m.temDotacao ? '' : ' (envie o relatório de Dotações em Integrações)'}</h4>
    ${revisar.length && p.situacao !== 'substituida' ? `<div class="aviso-caixa aviso-cancelada"><strong>${revisar.length} restrição(ões) a revisar pelo setor de orçamento</strong><p>Há contingenciamento ou bloqueio em ${revisar.map(c => escapeHtml(pecaRotCol(c))).join(', ')}, e esta versão ainda distribui o crédito cheio. Defina como a restrição afeta as unidades (todas, só algumas ou só a Reitoria) e publique um ajuste.</p></div>` : ''}
    <div class="panel"><table class="pc-conf">
      <thead><tr><th>Ação · GND · RP</th><th class="num th-center">Crédito</th><th class="num th-center">Contingenciado</th><th class="num th-center">Bloqueado</th><th class="num th-center">Disponível</th><th class="num th-center">Distribuído</th><th>Situação</th></tr></thead>
      <tbody>${conf.map(c => `<tr><td><b class="mono">${escapeHtml(c.acao)}</b> <span class="mono">· ${escapeHtml(PECA_GND[c.gnd] || 'GND ' + c.gnd)} · RP ${escapeHtml(c.rp)}</span><div class="fase-pct" style="font-family:inherit;">${escapeHtml((nomeAcao(c.acao) || '').slice(0, 60))}</div></td>
        <td class="num">${igCel(c.credito)}</td><td class="num">${igCel(c.contingenciado)}</td><td class="num">${igCel(c.bloqueado)}</td><td class="num">${igCel(c.disponivel)}</td><td class="num"><b>${igCel(c.distribuido)}</b></td><td>${chipConf(c)}</td></tr>`).join('') || `<tr><td colspan="7" class="muted" style="padding:20px 26px;">Nada a conferir.</td></tr>`}</tbody>
    </table></div>
    <p class="form-nota ig-nota">Crédito = dotação atualizada (Tesouro Gerencial, ações acompanhadas). A versão confere quando distribui exatamente o disponível (crédito − contingenciado − bloqueado) de cada ação · GND · RP. ${p.tipo === 'PLOA' ? 'Numa proposta (PLOA), a referência será a exportação do SIOP; por enquanto a comparação é com a dotação já aprovada.' : ''}</p>
` : ''}

    <h4 class="ig-h4">Distribuição por unidade</h4>
    ${emEdicao ? `<div class="filter-bar pc-addcol">
      <div class="filter-field"><label for="pcAcao">Ação</label><select id="pcAcao">${m.acoesParaColuna.map(a => `<option value="${a}">${a} · ${escapeHtml((nomeAcao(a) || '').slice(0, 50))}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="pcGnd">Grupo de despesa</label><select id="pcGnd"><option value="3">3 · custeio</option><option value="4">4 · investimento</option></select></div>
      <div class="filter-field"><label for="pcRp">Resultado primário</label><select id="pcRp">${PECA_RPS.map(r => `<option value="${r}">RP ${r} · ${TG.RP_NOMES[r]}</option>`).join('')}</select></div>
      <button class="acao-btn secundario" onclick="adicionarColunaPeca()">Adicionar coluna</button>
    </div>` : ''}
    <div class="panel pc-grade-wrap"><table class="pc-grade">
      <thead><tr><th>Unidade</th>${colunas.map(c => `<th class="num th-center">${escapeHtml(c.acao)}<div class="pc-sub">${escapeHtml(PECA_GND[c.gnd] || c.gnd)} · RP ${escapeHtml(c.rp)}</div>${emEdicao ? `<button class="pc-x" title="Retirar coluna" onclick="retirarColunaPeca('${pecaChave(c)}')">×</button>` : ''}</th>`).join('')}<th class="num th-center">Total</th>${tv ? '<th class="num th-center">Diferença para a vigente</th>' : ''}</tr></thead>
      <tbody>${unidades.map(u => `<tr><td><b>${escapeHtml(u.nome)}</b><div class="fase-pct">${escapeHtml(u.codigo)}${u.ug ? ` · UG ${escapeHtml(u.ug)}` : u.administradaPor ? ` · pela ${escapeHtml(nomeUnidade(u.administradaPor))}` : ''}</div></td>
        ${colunas.map(c => valorCel(u.codigo, pecaChave(c))).join('')}
        <td class="num pc-tot-un" data-un="${u.codigo}"><b>${igCel(t.porUn.get(u.codigo) || 0)}</b></td>
        ${tv ? `<td class="num pc-dif-un" data-un="${u.codigo}">${igCel((t.porUn.get(u.codigo) || 0) - (tv.porUn.get(u.codigo) || 0))}</td>` : ''}</tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td>${colunas.map(c => `<td class="num pc-tot-col" data-col="${pecaChave(c)}">${fmtBRLCell(t.porCol.get(pecaChave(c)) || 0)}</td>`).join('')}<td class="num pc-tot-geral">${fmtBRLCell(t.total)}</td>${tv ? `<td class="num pc-dif-geral">${fmtBRLCell(t.total - tv.total)}</td>` : ''}</tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">Previsto para cada unidade no exercício, por ação, grupo de despesa e resultado primário. A Reitoria guarda o que executa diretamente e o que executa pelas unidades sem UG. ${emEdicao ? 'Digite os valores em reais; deixe em branco o que não se aplica. Salve o rascunho antes de sair.' : ''}</p>`;
}
// durante a edição, só os totais da grade mudam (sem redesenhar os campos)
function mostrarTotaisGradePeca(tot, tv){
  document.querySelectorAll('.pc-tot-un').forEach(td => { td.innerHTML = `<b>${fmtBRLCell(tot.porUn.get(td.dataset.un) || 0)}</b>`; });
  document.querySelectorAll('.pc-dif-un').forEach(td => { td.innerHTML = fmtBRLCell((tot.porUn.get(td.dataset.un) || 0) - (tv ? tv.porUn.get(td.dataset.un) || 0 : 0)); });
  document.querySelectorAll('.pc-tot-col').forEach(td => { td.innerHTML = fmtBRLCell(tot.porCol.get(td.dataset.col) || 0); });
  const tg = document.querySelector('.pc-tot-geral'); if(tg) tg.innerHTML = fmtBRLCell(tot.total);
  const dg = document.querySelector('.pc-dif-geral'); if(dg && tv) dg.innerHTML = fmtBRLCell(tot.total - tv.total);
}
// vm = { ano, vig, outrosAnos, tipoPadrao, acoes }
function htmlFormNovaVersaoPeca(vm){
  const { ano, vig, outrosAnos, tipoPadrao, acoes } = vm;
  return `<div class="form-grid">
      <div class="form-field"><label for="pcNTipo">Tipo</label><select id="pcNTipo">${Object.entries(PECA_TIPOS).map(([k, r]) => `<option value="${k}"${k === tipoPadrao ? ' selected' : ''}>${r}</option>`).join('')}</select></div>
      <div class="form-field"><label for="pcNNome">Nome</label><input id="pcNNome" maxlength="120" placeholder="Ex.: LOA ${ano} · distribuição aprovada no CODIR"></div>
      <div class="form-field span-2"><label for="pcNMotivo">Motivo ou observação${tipoPadrao === 'Ajuste' ? ' (obrigatório no ajuste)' : ''}</label><textarea id="pcNMotivo" maxlength="1000" placeholder="Ex.: revisão do contingenciamento da ação 20RG (RP 7), decidida pelo setor de orçamento"></textarea></div>
      <div class="form-field span-2"><label>Começar a partir de</label>
        <div class="pc-origens">
          ${vig ? `<label><input type="radio" name="pcNOrigem" value="copia" checked> Cópia da versão vigente (${escapeHtml(vig.nome)})</label>` : ''}
          <label><input type="radio" name="pcNOrigem" value="formacao"${vig ? '' : ' checked'}> Formação do Orçamento (planilha “Bases e reforços orçamentários”: total de cada unidade)</label>
          ${outrosAnos.length ? `<label><input type="radio" name="pcNOrigem" value="ano"> Cópia da peça vigente de outro exercício: <select id="pcNAno">${outrosAnos.map(a => `<option>${a}</option>`).join('')}</select></label>` : ''}
          <label><input type="radio" name="pcNOrigem" value="branco"> Em branco</label>
        </div></div>
      <div class="form-field span-2 pc-formacao-cl"><label>Na importação da Formação do Orçamento, o total de cada unidade vai para</label>
        <div class="pc-inline"><select id="pcNAcao" aria-label="Ação">${acoes.map(a => `<option${a === '20RL' ? ' selected' : ''}>${a}</option>`).join('')}</select>
        <select id="pcNGnd" aria-label="Grupo de despesa"><option value="3">custeio</option><option value="4">investimento</option></select>
        <select id="pcNRp" aria-label="Resultado primário">${PECA_RPS.map(r => `<option value="${r}">RP ${r}</option>`).join('')}</select></div>
        <p class="form-nota">A planilha traz LOA, eficiência e qualidade e reforços por unidade, sem ação. Depois de criada, a versão pode ser ajustada na grade.</p></div>
    </div>`;
}
const textoAvisoFormacaoPeca = (r, col, ano) => `${r.unidades} unidade(s) importada(s) da Formação do Orçamento para ${col[0]} · ${PECA_GND[col[1]]} · RP ${col[2]}.${r.semPar.length ? ` Sem unidade correspondente no cadastro de ${ano} (não importadas): ${r.semPar.map(escapeHtml).join(', ')}.` : ''}`;
// pend = pontos da conferência ainda abertos
function htmlFormPublicarPeca(p, vig, pend){
  return `<p class="form-nota">Esta versão passa a valer como a peça de ${p.ano}${vig ? `; a versão “${escapeHtml(vig.nome)}” fica substituída (continua guardada)` : ''}. Depois de publicada, não pode mais ser editada: mudanças entram por um novo ajuste.</p>
      ${pend.length ? `<div class="aviso-caixa aviso-cancelada"><strong>A conferência ainda tem ${pend.length} ponto(s)</strong><ul class="ig-lista">${pend.slice(0, 8).map(c => `<li>${escapeHtml(pecaRotCol(c))}: ${c.situacao === 'revisar' ? `restrição de ${fmtBRL(c.dif)} a revisar` : c.situacao === 'acima' ? `distribuído acima do disponível em ${fmtBRL(c.dif)}` : `falta distribuir ${fmtBRL(-c.dif)}`}</li>`).join('')}</ul><p>Pode publicar assim mesmo; os pontos continuam visíveis na conferência e no Panorama.</p></div>` : '<p class="form-nota">A conferência com o crédito do exercício está completa.</p>'}`;
}
