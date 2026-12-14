/* ================= Assistência Estudantil — HTML ================= */
const asFonte = (lote, cfg) => `<div class="aviso-box discreto"><span>Pagamentos a estudantes (CPF) nas ações ${escapeHtml((cfg.acoes || []).join(', '))}, até ${pgDia(lote.cobreAte)}</span></div>`;
const nomeBeneficio = (cfg, c) => { const b = (cfg.beneficios || []).find(x => x.codigo === c); return b ? b.nome : ''; };

/* ---------- Panorama ---------- */
function htmlAssistPanorama({ p, lote, cfg }){
  return `
    ${asFonte(lote, cfg)}
    <h2 class="titulo-n2 pan-n2">Resumo</h2>
    <div class="kpi-row">
      <div class="kpi-card"><div class="kpi-label">Valor pago</div><div class="kpi-value">${igValor(p.total)}</div><div class="kpi-sub">${igNum(p.pagamentos)} ordens bancárias</div></div>
      <div class="kpi-card"><div class="kpi-label">Estudantes atendidos</div><div class="kpi-value">${igNum(p.estudantes)}</div><div class="kpi-sub">média de ${igValor(p.estudantes ? p.total / p.estudantes : 0)} por estudante</div></div>
      <div class="kpi-card"><div class="kpi-label">Associado a benefício</div><div class="kpi-value">${fmtPct(p.assocPct)}</div><div class="kpi-sub">${igNum(p.pendentes)} pagamento(s) a associar</div></div>
    </div>
    <div class="pg-resumos">
      <div><h3 class="ig-h3">Por unidade</h3><div class="panel"><div class="tabela-wrap"><table>
        <thead><tr><th>Unidade</th><th class="num">Estudantes</th><th class="num">Valor</th><th class="num">Associado</th></tr></thead>
        <tbody>${p.porUnidade.map(x => `<tr><td>${escapeHtml(nomeUnidade(x.unidade) || 'Sem unidade')}</td><td class="num">${igNum(x.estudantes)}</td><td class="num">${igValor(x.valor)}</td><td class="num">${fmtPct(x.assocPct)}</td></tr>`).join('')}</tbody></table></div></div></div>
      <div><h3 class="ig-h3">Por mês do pagamento</h3><div class="panel"><div class="tabela-wrap"><table>
        <thead><tr><th>Mês</th><th class="num">Estudantes</th><th class="num">Valor</th><th class="num">Média</th></tr></thead>
        <tbody>${p.porMes.map(x => `<tr><td>${nomeMes(x.mes)}</td><td class="num">${igNum(x.estudantes)}</td><td class="num">${igValor(x.valor)}</td><td class="num">${igValor(x.media)}</td></tr>`).join('')}</tbody></table></div></div></div>
    </div>
    <h3 class="ig-h3">Por benefício</h3>
    <div class="panel"><div class="tabela-wrap"><table>
      <thead><tr><th>Programa</th><th>Código</th><th>Benefício</th><th class="num">Estudantes</th><th class="num">Valor</th></tr></thead>
      <tbody>${p.porBeneficio.map(x => `<tr><td>${escapeHtml(x.beneficio ? programaDoBeneficio({ codigo: x.beneficio, programa: ((cfg.beneficios || []).find(b => b.codigo === x.beneficio) || {}).programa }) : '—')}</td><td>${escapeHtml(x.beneficio || '—')}</td><td>${escapeHtml(x.nome)}</td><td class="num">${igNum(x.estudantes)}</td><td class="num">${igValor(x.valor)}</td></tr>`).join('')}</tbody></table></div></div>`;
}

/* ---------- Pagamento de Benefícios ---------- */
function htmlBeneficios(vm){
  const { f, cfg } = vm;
  // seletor no padrão da tela de Demandas: Pagamentos (os já associados a um benefício) e A associar, com a contagem de cada um
  const abas = `<div class="seg" role="tablist" aria-label="Pagamentos">${[['associados', 'Pagamentos', vm.nAssocTotal], ['associar', 'A associar', vm.nPendentes]].map(([id, rot, n]) =>
    `<button type="button" role="tab" class="seg-b ${vm.aba === id ? 'ativa' : ''}" aria-selected="${vm.aba === id}" onclick="asAba('${id}')">${rot} <span class="n">${n ? igNum(n) : ''}</span></button>`).join('')}</div>`;
  const filtros = `<div class="filter-bar" id="asFiltros">
      <div class="filter-field"><label for="asUnidade">Unidade</label><select id="asUnidade" onchange="asFiltro('unidade', this.value)"><option value="">Todas</option>${vm.unidades.map(u => `<option value="${u}"${f.unidade === u ? ' selected' : ''}>${escapeHtml(nomeUnidade(u))}</option>`).join('')}</select></div>
      ${vm.aba === 'associados' ? `
      <div class="filter-field"><label for="asBen">Benefício</label><select id="asBen" onchange="asFiltro('beneficio', this.value)"><option value="">Todos</option>${(cfg.beneficios || []).map(b => `<option value="${escapeAttr(b.codigo)}"${f.beneficio === b.codigo ? ' selected' : ''}>${escapeHtml(b.codigo)} · ${escapeHtml(b.nome)}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="asMes">Mês de referência</label><select id="asMes" onchange="asFiltro('mesRef', this.value)"><option value="">Todos</option>${vm.mesesRef.map(m => `<option value="${m}"${f.mesRef === m ? ' selected' : ''}>${mesRefTexto(m)}</option>`).join('')}</select></div>` : ''}
      <div class="filter-field"><label for="asBusca">Buscar</label><input id="asBusca" type="search" autocomplete="off" placeholder="Estudante, CPF, unidade, benefício, OB ou observação" value="${escapeAttr(f.busca)}" oninput="asBuscar(this)"></div>
      <button type="button" class="filter-clear" onclick="asLimpar()">Limpar filtros</button>
    </div>`;
  const corpo = vm.aba === 'associar' ? `
    <div class="result-count">${igNum(vm.nGrupos)} grupo(s) de observação · ${igNum(vm.nPendentes)} pagamento(s) a associar</div>
    <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao as-grupos">
      <thead><tr><th>Observação da OB</th><th>Ação</th><th class="num">Pagamentos</th><th class="num">Estudantes</th><th class="num">Valor</th><th>Pago entre</th><th></th></tr></thead>
      <tbody>${vm.grupos.map(g => `<tr>
        <td class="pg-obs">${escapeHtml(g.obs)}</td><td>${escapeHtml(g.acao)}</td>
        <td class="num">${igNum(g.obs_n)}</td><td class="num">${igNum(g.estudantes)}</td><td class="num">${igValor(g.total)}</td>
        <td>${pgDia(g.de).slice(0, 5)}${g.ate !== g.de ? ` a ${pgDia(g.ate).slice(0, 5)}` : ''}</td>
        <td><button type="button" class="linha-btn destaque" onclick="asAssociarGrupo('${escapeAttr(g.chave).replace(/'/g, "\\'")}')">Associar</button></td></tr>`).join('')
        || '<tr><td colspan="7" class="muted">Nenhum pagamento a associar.</td></tr>'}</tbody></table></div></div>
    ${htmlRodapePaginado(vm.pagina, PAG_POR_PAGINA, vm.nGrupos, 'asPagina')}` : `
    <div class="result-count">${igNum(vm.nAssociados)} pagamento(s) associado(s) · ${igValor(vm.totalAssociados)}</div>
    <div class="panel"><div class="tabela-wrap"><table class="sem-ordenacao">
      <thead><tr><th>Estudante</th><th>CPF</th><th>Unidade</th><th>Benefício</th><th>Mês de referência</th><th>Ação</th><th class="num">Valor</th><th>Pago em</th><th></th></tr></thead>
      <tbody>${vm.associados.map(l => `<tr>
        <td>${escapeHtml(l.favorecido)}</td><td class="pg-doc">${escapeHtml(l.doc)}</td><td>${escapeHtml(nomeUnidade(vm.unidadeDe(l)) || l.ug)}</td>
        <td title="${escapeAttr(nomeBeneficio(cfg, l.beneficio))}">${escapeHtml(l.beneficio)}</td><td>${mesRefTexto(l.mesRef)}</td><td>${escapeHtml(l.acao)}</td>
        <td class="num">${igValor(l.valor)}</td><td>${pgDia(l.dia)}</td>
        <td><button type="button" class="link-tabela" onclick="asDesfazer('${escapeAttr(l.ob)}')">Desfazer</button></td></tr>`).join('')
        || '<tr><td colspan="9" class="muted">Nenhum pagamento associado nos filtros.</td></tr>'}</tbody></table></div></div>
    ${htmlRodapePaginado(vm.pagina, PAG_POR_PAGINA, vm.nAssociados, 'asPagina')}`;
  return `
    ${asFonte(vm.lote, cfg)}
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
    <p class="form-nota">Pagamentos da ação ${escapeHtml(g.acao)} com a observação:</p>
    <blockquote class="as-obs">${escapeHtml(g.obs)}</blockquote>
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
    <div class="as-lista-cab"><span id="asMarcados">${igNum(g.linhas.length)} pagamento(s) marcado(s) · ${fmtBRL(g.total)}</span>
      <span><button type="button" class="link-tabela" onclick="asMarcarTodos(true)">Marcar todos</button> · <button type="button" class="link-tabela" onclick="asMarcarTodos(false)">Desmarcar todos</button></span></div>
    <div class="panel"><div class="tabela-wrap as-lista"><table class="ordena-com-marcas" id="asObs">
      <thead><tr><th></th><th>Estudante</th><th>CPF</th><th>Unidade</th><th class="num">Valor</th><th>Pago em</th></tr></thead>
      <tbody>${g.linhas.slice().sort((a, b) => a.favorecido.localeCompare(b.favorecido)).map(l => `<tr>
        <td><input type="checkbox" value="${escapeAttr(l.ob)}" data-valor="${l.valor}" checked onchange="asContarMarcados()" aria-label="Associar o pagamento de ${escapeAttr(l.favorecido)}"></td>
        <td>${escapeHtml(l.favorecido)}</td><td class="pg-doc">${escapeHtml(l.doc)}</td><td>${escapeHtml(nomeUnidade(unidadeDe(l)) || l.ug)}</td>
        <td class="num">${igValor(l.valor)}</td><td>${pgDia(l.dia)}</td></tr>`).join('')}</tbody></table></div></div>`;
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
