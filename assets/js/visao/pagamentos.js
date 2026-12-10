/* ================= Pagamentos — HTML =================
 * Orçamento → Pagamentos: ordens bancárias por favorecido, com o CPF mascarado. Exportar (com o CPF completo) só
 * para o perfil Exportação de Pagamentos, com a escolha das colunas e o código enviado por e-mail.
 */
const htmlSemPagamentos = ano => `<div class="state-box"><h3>Sem pagamentos importados para ${ano}</h3>
  <p>Os pagamentos vêm do relatório "Ordens bancárias" do Tesouro Gerencial, que ainda não foi importado para este exercício.</p></div>`;

const nomeMes = m => MESES_NOMES[m - 1] || '';
const pgDia = d => d ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';

function htmlPagamentos(vm){
  const { f, resumo: r, lote } = vm;
  const opAcoes = vm.acoes.map(a => ({ valor: a, texto: `${a} · ${descricaoAcao(a).slice(0, 70) || 'sem nome nos relatórios importados'}` }));
  const linhaMes = x => `<tr><td>${nomeMes(x.mes)}</td><td class="num">${igNum(x.pagamentos)}</td><td class="num">${igNum(x.favorecidos)}</td><td class="num">${igValor(x.valor)}</td></tr>`;
  const linhaAcao = x => `<tr><td>${escapeHtml(x.acao)}</td><td>${escapeHtml(descricaoAcao(x.acao) || '—')}</td><td class="num">${igNum(x.pagamentos)}</td><td class="num">${igValor(x.valor)}</td></tr>`;
  const paginas = vm.paginas > 1 ? `<nav class="pg-paginas" aria-label="Páginas da tabela">
      <button type="button" class="link-tabela" ${vm.pagina <= 1 ? 'disabled' : ''} onclick="pgPagina(${vm.pagina - 1})">← Anteriores</button>
      <span>Página ${vm.pagina} de ${vm.paginas}</span>
      <button type="button" class="link-tabela" ${vm.pagina >= vm.paginas ? 'disabled' : ''} onclick="pgPagina(${vm.pagina + 1})">Próximos →</button></nav>` : '';
  return `
    <div class="aviso-box discreto"><span>Ordens bancárias pagas até ${pgDia(lote.cobreAte)} · o CPF aparece mascarado (***.456.789-**); só a exportação traz o documento completo · valores em R$</span></div>

    <h2 class="titulo-n2 pan-n2">Resumo</h2>
    <div class="kpi-row">
      <div class="kpi-card"><div class="kpi-label">Valor pago</div><div class="kpi-value">${igValor(r.total)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Pagamentos</div><div class="kpi-value">${igNum(r.pagamentos)}</div><div class="kpi-sub">ordens bancárias</div></div>
      <div class="kpi-card"><div class="kpi-label">Favorecidos</div><div class="kpi-value">${igNum(r.favorecidos)}</div><div class="kpi-sub">pessoas e empresas</div></div>
    </div>
    <div class="pg-resumos">
      <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao">
        <thead><tr><th>Mês</th><th class="num">Pagamentos</th><th class="num">Favorecidos</th><th class="num">Valor</th></tr></thead>
        <tbody>${r.porMes.map(linhaMes).join('') || '<tr><td colspan="4" class="muted">Nenhum pagamento nos filtros.</td></tr>'}</tbody></table></div></div>
      <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao">
        <thead><tr><th>Ação</th><th>Nome</th><th class="num">Pagamentos</th><th class="num">Valor</th></tr></thead>
        <tbody>${r.porAcao.slice(0, 12).map(linhaAcao).join('') || '<tr><td colspan="4" class="muted">Nenhum pagamento nos filtros.</td></tr>'}</tbody></table></div></div>
    </div>

    <div class="pg-cab-tabela">
      <h2 class="titulo-n2 pan-n2" id="pgTabela">Pagamentos</h2>
      ${vm.exporta ? `<button type="button" class="acao-btn" onclick="pgExportar()">Exportar planilha</button>` : ''}
    </div>
    <div class="filter-bar" id="pgFiltros">
      <div class="filter-field filter-field-largo"><label for="pgAcoes">Ações do orçamento</label>${htmlCombo({ id: 'pgAcoes', opcoes: opAcoes, valor: f.acoes, multiplo: true, aoMudar: 'pgAcoes', placeholder: 'Digite o código ou parte do nome para incluir ações…' })}</div>
      <div class="filter-field"><label for="pgMes">Mês</label><select id="pgMes" onchange="pgFiltro('mes', this.value)"><option value="">Todos</option>${vm.meses.map(m => `<option value="${m}"${String(f.mes) === String(m) ? ' selected' : ''}>${nomeMes(m)}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="pgUnidade">Unidade</label><select id="pgUnidade" onchange="pgFiltro('unidade', this.value)"><option value="">Todas</option>${vm.unidades.map(u => `<option value="${u}"${f.unidade === u ? ' selected' : ''}>${escapeHtml(nomeUnidade(u))}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="pgItem">Exercício ou restos a pagar</label><select id="pgItem" onchange="pgFiltro('item', this.value)"><option value="">Todos</option>${Object.entries(PAG_ITENS).map(([k, t]) => `<option value="${k}"${f.item === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="pgDoc">CPF ou CNPJ</label><input id="pgDoc" inputmode="numeric" autocomplete="off" placeholder="Só números" value="${escapeAttr(f.doc)}" onchange="pgTexto('doc', this)"></div>
      <div class="filter-field"><label for="pgNome">Favorecido</label><input id="pgNome" autocomplete="off" placeholder="Parte do nome" value="${escapeAttr(f.nome)}" onchange="pgTexto('nome', this)"></div>
      <button type="button" class="filter-clear" onclick="pgLimpar()">Limpar filtros</button>
    </div>
    <div class="result-count">${igNum(vm.total)} linha(s)${vm.paginas > 1 ? ` · ${PAG_POR_PAGINA} por página` : ''}${pagDigitos(f.doc).length === 11 ? ' · busca por CPF: compara os 6 dígitos que aparecem no CPF mascarado; confira pelo nome' : ''}</div>
    <div class="panel"><div class="tabela-wrap"><table class="pg-tabela sem-ordenacao">
      <thead><tr><th>Dia do saque</th><th>Unidade</th><th>CPF/CNPJ</th><th>Favorecido</th><th>Ação</th><th class="num">Valor</th><th>OB</th><th>Observação</th></tr></thead>
      <tbody>${vm.linhas.map(l => `<tr>
        <td>${pgDia(l.dia)}</td>
        <td>${escapeHtml(nomeUnidade(vm.unidadeDe(l)) || l.ug)}</td>
        <td class="pg-doc">${escapeHtml(docNaTela(l))}</td>
        <td>${escapeHtml(l.favorecido)}</td>
        <td>${escapeHtml(l.acao)}</td>
        <td class="num">${igValor(l.valor)}</td>
        <td class="pg-ob">${escapeHtml(l.ob.slice(-12))}</td>
        <td class="pg-obs">${escapeHtml(l.obs)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Nenhum pagamento nos filtros.</td></tr>'}</tbody>
    </table></div></div>
    ${paginas}`;
}

/* exportação: escolha das colunas → código enviado ao e-mail → planilha */
function htmlExportacaoPagamentos({ exp, f, linhas, ano }){
  const filtros = [
    f.acoes.length ? `ações ${f.acoes.join(', ')}` : 'todas as ações',
    f.mes ? nomeMes(Number(f.mes)).toLowerCase() : 'todos os meses',
    f.unidade ? nomeUnidade(f.unidade) : 'todas as unidades',
    f.item ? PAG_ITENS[f.item].toLowerCase() : 'exercício e restos a pagar',
    ...(f.doc ? ['CPF/CNPJ informado'] : []), ...(f.nome ? [`favorecido "${f.nome}"`] : []),
  ].join(' · ');
  if(exp.etapa === 'codigo') return `
    <div class="aviso-box discreto"><span>Enviamos um código de 6 dígitos para ${escapeHtml(exp.email)}. Ele vale por 10 minutos.</span></div>
    <div class="form-field"><label for="pgCodigo">Código recebido por e-mail</label>
      <input id="pgCodigo" class="pg-codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000000"></div>
    <p class="form-nota">A planilha sai com ${igNum(linhas)} linha(s) (${escapeHtml(filtros)}) e ${exp.colunas.length} coluna(s), com o CPF completo. A exportação fica registrada: quem, quando, filtros e linhas.</p>
    <p><button type="button" class="link-tabela" onclick="pgVoltarColunas()">← Mudar as colunas</button></p>`;
  return `
    <p class="form-nota">Pagamentos de ${ano} nos filtros da tela: ${escapeHtml(filtros)} — ${igNum(linhas)} linha(s).</p>
    <fieldset class="pg-colunas-caixa"><legend>Colunas da planilha</legend>
      <div class="pg-colunas" id="pgColunas">${PAG_COLUNAS.map(c => `<label class="pg-col"><input type="checkbox" value="${c.id}"${exp.colunas.includes(c.id) ? ' checked' : ''}><span>${escapeHtml(c.titulo)}${c.sensivel ? ' <span class="muted">(CPF completo)</span>' : ''}</span></label>`).join('')}</div></fieldset>
    <p class="form-nota">Para exportar, confirme um código enviado ao seu e-mail institucional. A planilha é gerada pelo serviço do GEDI, que confere o seu perfil e o código.</p>`;
}
