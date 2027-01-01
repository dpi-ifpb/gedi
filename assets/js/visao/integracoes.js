/* ================= Visão · Integrações (Tesouro Gerencial) =================
 * Monta o HTML de cada aba a partir dos dados já calculados (modelo/integracoes.js).
 * Não grava nada e não guarda estado: os cliques chamam funções do controle (controle/integracoes.js).
 */

/* ---------------- cabeçalho ---------------- */
function htmlCabIntegracoes(vm){
  return `
    <div class="ig-cab">
      <div class="seg" role="tablist" aria-label="Seções da integração">${vm.abas.map(([id, rot]) =>
        `<button type="button" role="tab" class="seg-b${vm.aba === id ? ' ativa' : ''}" aria-selected="${vm.aba === id}" onclick="irAbaTG('${id}')">${rot}</button>`).join('')}</div>
    </div>
    ${vm.erro ? `<div class="aviso-caixa aviso-ajuste"><strong>Não foi possível ler as importações</strong><p>${escapeHtml(vm.erro)}</p></div>` : ''}
    <div id="igCorpo"></div>`;
}
const htmlSemLoteTG = (titulo, comoEnviar, aguardando, podeEnviar) => `<div class="state-box"><h3>${titulo}</h3><p>${podeEnviar ? comoEnviar : aguardando}</p></div>`;

/* ---------------- aba: importações ---------------- */
function cartaoSituacao(tipo, v, podeEnviar){
  const rel = TG.RELATORIOS_TG[tipo];
  if(!v) return `<div class="kpi-card ig-sit"><div class="kpi-label">${rel.nome}</div><div class="ig-sit-v">Nenhuma importação</div>
    <div class="kpi-sub">${podeEnviar ? 'Envie o arquivo na aba “Enviar arquivo”.' : 'Aguardando o primeiro envio.'}</div></div>`;
  const atraso = diasUteisDesde(v.resumo.cobreAte);
  const emDia = atraso !== null && atraso <= 1;
  return `<div class="kpi-card ig-sit">
    <div class="kpi-label">${rel.nome} · ${tipo === 'contratosId' && v.resumo.anos && v.resumo.anos.length > 1 ? `${v.resumo.anos[0]}–${v.resumo.anos[v.resumo.anos.length - 1]}` : v.ano}</div>
    <div class="ig-sit-v">Dados até ${igData(v.resumo.cobreAte)}</div>
    <div class="kpi-sub"><span class="ig-chip ${emDia ? 'ok' : 'alerta'}">${emDia ? 'Em dia' : `Atrasado: ${atraso} ${atraso === 1 ? 'dia útil' : 'dias úteis'} sem dados novos`}</span></div>
    <div class="kpi-sub">Importado em ${igDataHora(v.em)} · ${v.origem === 'automatica' ? 'importação automática' : 'envio manual'} · ${igNum(v.resumo.linhas)} linhas</div>
  </div>`;
}
function avisoParExecucao(ano, ex, ev){
  const s = situacaoParExecucao(ex, ev);
  if(s === 'falta_eventos') return `<div class="aviso-caixa aviso-cancelada"><strong>Falta o relatório “Execuções – eventos” de ${ano}</strong><p>Os valores de execução já estão no GEDI. Sem os eventos, emissão, reforço e anulação de cada empenho são deduzidos pelo sinal do movimento.</p></div>`;
  if(s === 'falta_execucao') return `<div class="aviso-caixa aviso-cancelada"><strong>Falta o relatório “Execuções” de ${ano}</strong><p>Os eventos só dão nome aos movimentos; os valores vêm do relatório de execuções.</p></div>`;
  if(s === 'datas') return `<div class="aviso-caixa aviso-cancelada"><strong>Execuções e eventos estão em datas diferentes</strong><p>Execuções até ${igData(ex.resumo.cobreAte)}; eventos até ${igData(ev.resumo.cobreAte)}. Envie os dois do mesmo dia para que se confiram.</p></div>`;
  return '';
}
const chipSituacaoLote = s => s === 'removido' ? `<span class="ig-chip removido">Removida</span>` : s === 'vigente' ? `<span class="ig-chip ok">Vigente</span>` : s === 'revisao' ? `<span class="ig-chip alerta">Aguardando revisão</span>` : `<span class="ig-chip">Substituída</span>`;
const origemDoLote = l => l.origem === 'automatica' ? `<span class="ig-origem ig-origem-auto">Importação automática</span>` : `<span class="ig-origem">Envio manual</span>`;
// vm = { lotes, situacoes (id → situação), cartoes: [[tipo, vigente]], ano, ex, ev, podeEnviar }
function htmlImportacoes(vm){
  return `
    <div class="kpi-row ig-sits">${vm.cartoes.map(([tipo, v]) => cartaoSituacao(tipo, v, vm.podeEnviar)).join('')}</div>
    ${vm.ano ? avisoParExecucao(vm.ano, vm.ex, vm.ev) : ''}
    ${vm.emRevisao.length ? `<div class="aviso-caixa ig-revisao-aviso"><strong>${vm.emRevisao.length} importação(ões) automática(s) aguardando revisão</strong>
      <p>Trouxeram diferenças fortes em relação à importação vigente e só passam a valer depois de aprovadas. ${vm.podeEnviar ? 'Use <b>Revisar</b> na linha da importação.' : 'Quem importa os relatórios pode aprovar ou descartar.'}</p></div>` : ''}
    <p class="form-nota ig-nota">Os relatórios chegam de duas formas, com o mesmo processamento: pela <b>importação automática</b>, que lê as submissões enviadas ao e-mail do GEDI ${vm.auto ? (vm.auto.ativa ? `(ativa${vm.proxima ? `; próxima verificação ${igDataHora(vm.proxima)}` : ''})` : '(desativada)') : ''}, e pelo <b>envio manual</b>, na aba “Enviar arquivo”.</p>
    <div class="result-count">${vm.lotes.length} importação(ões) registrada(s)</div>
    <div class="panel"><table class="tabela-cartoes ig-hist">
      <thead><tr><th>Recebido em</th><th>Relatório</th><th class="th-center">Exercício</th><th>Arquivo</th><th class="num th-center">Linhas</th><th>Mudanças</th><th class="th-center">Dados até</th><th class="th-center">Situação</th><th class="th-center">Ações</th></tr></thead>
      <tbody>${vm.lotes.map(l => {
        const r = l.resumo || {};
        const mud = r.primeira ? 'primeira importação' : [r.novas ? `${igNum(r.novas)} nova(s)` : '', r.alteradas ? `${igNum(r.alteradas)} alterada(s)` : '', r.sairam ? `${igNum(r.sairam)} saíram` : ''].filter(Boolean).join(' · ') || 'nenhuma';
        return `<tr class="${l.status === 'removido' ? 'linha-inativa' : ''}">
          <td>${igDataHora(l.em)}<div>${origemDoLote(l)}</div></td>
          <td>${TG.RELATORIOS_TG[l.tipo] ? TG.RELATORIOS_TG[l.tipo].nome : l.tipo}</td>
          <td style="text-align:center;">${l.ano}</td>
          <td class="desc-cell ig-arq">${escapeHtml(l.arquivo)}${l.status === 'revisao' && l.motivosRevisao.length ? `<span class="ig-nota ig-motivo-rev">${l.motivosRevisao.map(escapeHtml).join('; ')}</span>` : ''}${l.status === 'removido' && l.motivo ? `<span class="ig-nota">Motivo da remoção: ${escapeHtml(l.motivo)}</span>` : ''}${l.partesDescartadas ? `<span class="ig-nota">Linhas descartadas (importação antiga); o resumo foi mantido.</span>` : ''}</td>
          <td class="num">${igNum(r.linhas)}</td>
          <td>${mud}</td>
          <td style="text-align:center;">${igData(r.cobreAte)}</td>
          <td style="text-align:center;">${chipSituacaoLote(vm.situacoes.get(l.id))}</td>
          <td><div class="linha-acoes">${vm.podeEnviar && l.status === 'revisao' ? `<button class="linha-btn" onclick="revisarLoteTG('${escapeAttr(l.id)}')">Revisar</button>` : ''}${vm.podeEnviar && l.status === 'ativo' ? `<button class="linha-btn perigo" onclick="pedirRemocaoTG('${escapeAttr(l.id)}')">Remover</button>` : ''}</div></td>
        </tr>`;
      }).join('') || `<tr><td colspan="9" class="muted" style="padding:24px 26px;">Nenhuma importação ainda.</td></tr>`}</tbody>
    </table></div>`;
}
function htmlFormRemocaoTG(l, ehVigente, anterior){
  return `<p class="form-nota">${TG.RELATORIOS_TG[l.tipo].nome} ${l.ano} · ${escapeHtml(l.arquivo)}.
      ${ehVigente ? (anterior ? `Esta é a importação vigente: ao remover, volta a valer a de ${igDataHora(anterior.em)}.` : 'Esta é a única importação com linhas: ao remover, o GEDI fica sem dados deste relatório até o próximo envio.') : 'Esta importação já foi substituída; remover só a marca no histórico.'}
      Nada é apagado: a importação fica no histórico como removida.</p>
      <div class="form-grid"><div class="form-field span-2"><label for="igMotivo">Motivo da remoção</label><textarea id="igMotivo" maxlength="500" placeholder="Ex.: arquivo exportado com o filtro de ano errado"></textarea></div></div>`;
}

/* ---------------- pendências de cadastro ---------------- */
// o administrador recebe o botão de cadastro já preenchido
function htmlPendenciasTG(linhas, ano, contexto){
  if(!TABELAS_CARREGADAS.unidades || !TABELAS_CARREGADAS.ugrs) return '';
  const p = pendenciasCadastroTG(linhas, ano);
  if(!p.total) return '';
  const adm = temPerfil(P_ADMIN);
  const btn = (fn, rot) => adm ? `<button class="linha-btn destaque" onclick='${fn}'>${rot}</button>` : '';
  const l = [];
  p.semUnidade.forEach(x => l.push(`<div class="ig-pend-l"><span><b>UG ${escapeHtml(x.ug)}</b> · ${escapeHtml(x.nome)} <span class="ig-sub">não está ligada a nenhuma unidade</span></span>
    ${btn(`abrirFormUnidade(null, ${jsArg({ ug: x.ug, nome: nomeLimpoUG(x.nome), tipo: 'campus', vigencia: [{ de: ano, ate: null }], origem: `UG ${x.ug} encontrada na importação de ${contexto} (${ano}).` })})`, 'Cadastrar unidade')}</div>`));
  p.foraDoAno.forEach(x => l.push(`<div class="ig-pend-l"><span><b>UG ${escapeHtml(x.ug)}</b> · ${escapeHtml(x.unidade.nome)} <span class="ig-sub">está no arquivo de ${ano}, mas a unidade vale ${escapeHtml(textoVigencia(x.unidade.vigencia))} no IFPB</span></span>
    ${btn(`abrirFormUnidade(${jsArg(x.unidade.codigo)})`, 'Revisar vigência')}</div>`));
  p.ugrs.forEach(x => l.push(`<div class="ig-pend-l"><span><b>UGR ${escapeHtml(x.ugr)}</b> · ${escapeHtml(x.nome || 'sem nome')} <span class="ig-sub">na UG ${escapeHtml(x.ug)}; sem cadastro, fica somada à UG</span></span>
    ${btn(`abrirFormUgr(null, ${jsArg({ codigo: x.ugr, nome: toTitleCasePt(x.nome || ''), ug: x.ug, tipo: 'setor', vigencia: [{ de: ano, ate: null }], origem: `UGR ${x.ugr} encontrada na importação de ${contexto} (${ano}).` })})`, 'Cadastrar UGR')}</div>`));
  return `<div class="aviso-caixa aviso-cancelada"><strong>Cadastro: ${p.total} pendência(s) para ligar os valores às unidades</strong>
    <p>${adm ? 'Os valores entram normalmente; enquanto não houver cadastro, ficam na UG executora.' : 'Os valores entram normalmente. Peça ao administrador para completar o cadastro de unidades e UGRs.'}</p>
    <div class="ig-pend">${l.join('')}</div></div>`;
}

/* ---------------- aba: enviar arquivo ---------------- */
function htmlEnvio(vm){
  return `
    <div class="panel ig-envio">
      <label class="ig-soltar" for="igArquivo" id="igSoltar">
        <input type="file" id="igArquivo" accept=".zip,.csv,.txt,.xlsx,application/zip,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple onchange="lerArquivosTG(this.files)">
        <b>${vm.lendo ? 'Lendo o arquivo…' : 'Escolha ou arraste os arquivos exportados do Tesouro Gerencial (CSV, Excel ou o zip da submissão)'}</b>
        <small>Relatórios aceitos: ${Object.values(TG.RELATORIOS_TG).map(r => r.nome).join(', ')}. O GEDI reconhece cada relatório pelas colunas. Pode escolher vários arquivos de uma vez (por exemplo, Execuções e Execuções – eventos): eles são conferidos e importados um de cada vez.</small>
      </label>
    </div>
    <div id="igPrevia">${vm.previa ? htmlPrevia(vm.previa, vm.fila) : ''}</div>`;
}
function tabelaAmostra(tipo, itens, alterada){
  const max = 100, lista = itens.slice(0, max);
  if(!lista.length) return '<p class="muted">Nenhuma.</p>';
  let cab, linha;
  if(tipo === 'compromissos'){
    cab = '<th>Documento hábil</th><th>Situação</th><th>Tipo</th><th>Credor</th><th>Vencimento</th><th class="num th-center">Valor</th>';
    linha = l => `<td class="mono">${escapeHtml(l.dh.slice(6))}<div class="fase-pct">UG ${escapeHtml(l.dh.slice(0, 6))}</div></td><td>${escapeHtml(l.sit)}</td><td>${escapeHtml(CP_COMP[l.comp] || l.comp)}</td><td class="mono">${escapeHtml(l.credor.length === 14 ? formatarCNPJ(l.credor) : l.credor)}</td><td>${igData(l.venc)}</td><td class="num">${fmtBRLCell(l.valor)}</td>`;
  } else if(tipo === 'documentos'){
    cab = '<th>Empenho</th><th>Documento</th><th>Favorecido</th><th>Item</th><th class="num th-center">Documentos</th><th class="num th-center">Valor</th>';
    linha = l => `<td class="mono">${escapeHtml(TG.numeroCurtoNE(l.ne))}<div class="fase-pct">UG ${escapeHtml(l.ne.slice(0, 6))}</div></td><td>${escapeHtml(TG.nomeDocPag(l.tipo))}</td><td class="mono">${escapeHtml(l.fav.length === 14 ? formatarCNPJ(l.fav) : l.fav === 'PF' ? 'pessoa física' : l.fav)}</td><td>${l.item === 'rp' ? 'Restos a pagar' : 'Exercício'}</td><td class="num">${igNum(l.n)}</td><td class="num">${fmtBRLCell(l.valor)}</td>`;
  } else if(tipo === 'pagamentos'){
    cab = '<th>Dia do saque</th><th>OB</th><th>Unidade</th><th>Favorecido</th><th>Ação</th><th class="num th-center">Valor</th>';
    linha = l => `<td>${igData(l.dia)}</td><td class="mono">${escapeHtml(l.ob.slice(-12))}</td><td>${escapeHtml(nomeDaUG(l.ug, l.ugNome))}</td><td>${escapeHtml(l.tipoDoc === 'CNPJ' ? formatarCNPJ(l.doc) : l.doc)} · ${escapeHtml(l.favorecido)}</td><td>${escapeHtml(l.acao)}</td><td class="num">${fmtBRLCell(l.valor)}</td>`;
  } else if(tipo === 'execucao' || tipo === 'eventos'){
    cab = tipo === 'eventos' ? '<th>Dia</th><th>Empenho</th><th>Evento</th><th class="num th-center">Valor</th>'
      : '<th>Dia</th><th>Empenho</th><th>Natureza da despesa</th><th>Ação · PO · RP</th><th class="num th-center">Empenhado</th><th class="num th-center">Liquidado</th><th class="num th-center">Pago</th><th class="num th-center">Restos a pagar</th>';
    const rpMov = l => ['rppInscrito', 'rppReinscrito', 'rpnpInscrito', 'rpnpReinscrito'].reduce((a, c) => a + (l[c] || 0), 0) - ['rppCancelado', 'rpnpCancelado', 'rppPago', 'rpnpPago'].reduce((a, c) => a + (l[c] || 0), 0);
    linha = l => tipo === 'eventos'
      ? `<td>${igData(l.dia)}</td><td class="mono">${escapeHtml(TG.numeroCurtoNE(l.ne))}<div class="fase-pct">UG ${escapeHtml(l.ne.slice(0, 6))}</div></td><td>${escapeHtml(`${l.evento} · ${l.eventoNome}`)}</td><td class="num">${fmtBRLCell((l.empenhado || 0) + (l.rppCancelado || 0) + (l.rpnpCancelado || 0))}</td>`
      : `<td>${igData(l.dia)}</td><td class="mono">${escapeHtml(TG.numeroCurtoNE(l.ne))}<div class="fase-pct">UG ${escapeHtml(l.ug)}</div></td><td>${escapeHtml(formatarNatureza(l.natureza))}<div class="fase-pct" style="font-family:inherit;">${escapeHtml(l.naturezaNome || '')}</div></td><td class="mono">${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}</td><td class="num">${igCel(l.empenhado)}</td><td class="num">${igCel(l.liquidado)}</td><td class="num">${igCel(l.pago)}</td><td class="num">${igCel(rpMov(l))}</td>`;
  } else {
    cab = tipo === 'nc'
      ? '<th>Dia</th><th>Documento</th><th>UG executora</th><th>Ação · PO · RP</th><th>Conta</th><th class="num th-center">Valor</th>'
      : '<th>Dia</th><th>Evento</th><th>Ação · PO · RP</th><th class="num th-center">Inicial</th><th class="num th-center">Suplementar</th><th class="num th-center">Canc./reman.</th><th class="num th-center">Indisponível</th>';
    linha = l => tipo === 'nc'
      ? `<td>${igData(l.dia)}</td><td class="mono">${escapeHtml(l.documento)}</td><td>${escapeHtml(nomeDaUG(l.ug, l.ugNome))}</td><td>${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}</td><td>${escapeHtml(l.contaNome || l.conta)}</td><td class="num">${fmtBRLCell(l.valor)}</td>`
      : `<td>${igData(l.dia)}</td><td>${escapeHtml(`${l.evento} ${l.eventoNome}`)}</td><td>${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}</td><td class="num">${igCel(l.inicial)}</td><td class="num">${igCel(l.suplementar)}</td><td class="num">${igCel(l.cancelada)}</td><td class="num">${igCel(l.indisponivel)}</td>`;
  }
  return `<div class="panel ig-amostra"><table><thead><tr>${alterada ? '<th></th>' : ''}${cab}</tr></thead><tbody>${lista.map(x => alterada
      ? `<tr class="ig-antes"><td>antes</td>${linha(x.antes)}</tr><tr><td>agora</td>${linha(x.depois)}</tr>`
      : `<tr>${linha(x)}</tr>`).join('')}</tbody></table></div>
    ${itens.length > max ? `<p class="muted">Mostrando ${max} de ${igNum(itens.length)}.</p>` : ''}`;
}
// p = arquivo lido e conferido; fila = arquivos que aguardam a vez
function htmlPrevia(p, fila){
  const lista = (titulo, itens, cls) => itens.length ? `<div class="aviso-caixa ${cls}"><strong>${titulo}</strong><ul class="ig-lista">${itens.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul></div>` : '';
  if(p.erros && p.erros.length) return `
    <div class="panel ig-res"><h3 class="ig-h3">${escapeHtml(p.arquivo || 'Arquivo')}: não dá para importar</h3>
      ${lista('O que precisa ser corrigido', p.erros, 'aviso-ajuste')}
      <p class="muted">Confira o relatório na aba “Como funciona”: lá estão as colunas e as métricas esperadas.</p></div>`;
  const rel = TG.RELATORIOS_TG[p.tipo], c = p.conferencia, x = totaisDaPrevia(p);
  const tot = p.tipo === 'nc' ? `${igNum(x.documentos)} notas de crédito`
    : p.tipo === 'execucao' ? `${igNum(x.empenhos)} empenhos: empenhado ${igBRL(x.empenhado)}, liquidado ${igBRL(x.liquidado)} e pago ${igBRL(x.pago)} no exercício; restos a pagar pagos ${igBRL(x.rpPago)}`
    : p.tipo === 'pagamentos' ? `${igNum(x.obs)} ordens bancárias pagas, ${igBRL(x.pago)}, das quais ${igNum(x.pessoasFisicas)} a pessoas físicas (CPF mascarado; o completo fica à parte, só para a exportação)`
    : p.tipo === 'documentos' ? `${igNum(x.documentos)} documentos de pagamento de ${igNum(x.empenhos)} empenhos, ${igBRL(x.pago)}: ${Object.entries(x.porTipo).sort((a, b) => b[1].valor - a[1].valor).map(([t, v]) => `${t} ${igBRL(v.valor)}`).join(' · ')}`
    : p.tipo === 'compromissos' ? `${igNum(p.linhas.length)} compromissos em aberto de ${igNum(x.documentosHabeis)} documentos hábeis, ${igBRL(x.aPagar)}: líquido ${igBRL(x.porComp.L)}, retenções ${igBRL(x.porComp.D)} e encargos ${igBRL(x.porComp.E)}${Math.abs(x.brutoArquivo - x.aPagar) >= 0.005 ? ` (o arquivo soma ${igBRL(x.brutoArquivo)} porque repete o compromisso para cada nota fiscal; o valor conta uma vez)` : ''}`
    : p.tipo === 'contratos' ? `${igNum(x.contratos)} contratos: ${igBRL(x.aExecutar)} a executar e ${igBRL(x.executado)} executados no exercício`
    : p.tipo === 'contratosId' ? `identificação de ${igNum(x.contratos)} contratos, lançamentos de ${x.anos.length > 1 ? `${x.anos[0]} a ${x.anos[x.anos.length - 1]}` : x.anos[0]}${x.pessoasFisicas ? ` (${igNum(x.pessoasFisicas)} linha(s) de pessoa física, sem CPF, nome nem observação)` : ''}`
    : p.tipo === 'eventos' ? `${igNum(x.emissoes)} emissões, ${igNum(x.reforcos)} reforços e ${igNum(x.anulacoes)} anulações de empenho, além de ${igNum(x.cancelamentosRP)} cancelamentos de restos a pagar`
    : `dotação atualizada de ${igBRL(x.atualizada)}`;
  const naFila = fila.length ? `<p class="form-nota">Depois deste: ${fila.map(f => escapeHtml(f.name)).join(', ')}.</p>` : '';
  const botoes = p.identico
    ? `<button class="acao-btn secundario" onclick="igSairDaPrevia()">${fila.length ? 'Seguir para o próximo arquivo' : 'Escolher outro arquivo'}</button>`
    : `<button class="acao-btn secundario" onclick="igCancelarPrevia()">Cancelar${fila.length ? ' todos' : ''}</button>
       ${fila.length ? `<button class="acao-btn secundario" onclick="igSairDaPrevia()">Pular este arquivo</button>` : ''}
       <button class="acao-btn" id="igConfirmar" onclick="confirmarImportacaoTG()">${c.novas.length || c.alteradas.length || c.sairam.length || p.anoNovo ? 'Importar' : 'Importar mesmo assim'}</button>`;
  const cr = p.cruzamento;
  const htmlCruz = !cr ? (p.tipo === 'execucao' || p.tipo === 'eventos' ? `<div class="aviso-caixa ig-info"><strong>Conferência com ${p.tipo === 'execucao' ? 'os eventos' : 'as execuções'}</strong><p>Ainda não há ${p.tipo === 'execucao' ? '“Execuções – eventos”' : '“Execuções”'} de ${p.ano} no GEDI. A conferência entre os dois relatórios aparece quando o outro for importado.</p></div>` : '')
    : cr.divergencias.length === 0
    ? `<div class="aviso-caixa ig-info"><strong>Confere com ${p.tipo === 'execucao' ? 'os eventos importados' : 'as execuções importadas'} (dados até ${igData(cr.par.resumo.cobreAte)})</strong><p>O empenhado e os cancelamentos de restos a pagar batem em todas as ${igNum(cr.chaves)} combinações de empenho e dia.</p></div>`
    : `<div class="aviso-caixa aviso-cancelada"><strong>${igNum(cr.divergencias.length)} diferença(s) com ${p.tipo === 'execucao' ? 'os eventos importados' : 'as execuções importadas'} (dados até ${igData(cr.par.resumo.cobreAte)})</strong>
        <p>${cr.par.resumo.cobreAte !== p.cobreAte ? `Os dois arquivos estão em datas diferentes (este vai até ${igData(p.cobreAte)}); envie o outro do mesmo dia e as diferenças devem sumir.` : 'Os dois são do mesmo dia: confira se algum filtro dos relatórios mudou.'} Exemplos: ${cr.divergencias.slice(0, 4).map(d => `${igData(d.dia)} ${TG.numeroCurtoNE(d.ne)} (${igBRL(d.execucao)} × ${igBRL(d.eventos)})`).join('; ')}.</p></div>`;
  return `
    <div class="panel ig-res">
      <h3 class="ig-h3">${escapeHtml(p.arquivo)}</h3>
      <dl class="ig-dl">
        <div><dt>Relatório</dt><dd>${rel.nome}</dd></div>
        <div><dt>Exercício</dt><dd>${p.ano}</dd></div>
        <div><dt>Dados até</dt><dd>${igData(p.cobreAte)}</dd></div>
        <div><dt>Linhas com valor</dt><dd>${igNum(p.linhas.length)}</dd></div>
        <div><dt>Linhas zeradas ignoradas</dt><dd>${igNum(p.ignoradas)}</dd></div>
        <div><dt>Arquivo</dt><dd>${p.codificacao} · ${p.separador}</dd></div>
      </dl>
      <p class="ig-tot">Este arquivo traz ${tot}.</p>
      ${naFila}
      ${lista('Para saber', p.avisos, 'aviso-info')}
      ${htmlCruz}
      ${htmlPendenciasTG(p.linhas, p.ano, rel.nome.toLowerCase())}
      ${p.identico ? `<div class="aviso-caixa aviso-ok"><strong>Já importado: nada a atualizar</strong><p>Este arquivo é idêntico ao da importação vigente, feita em ${igDataHora(p.vigente.em)}${p.vigente.conferidoEm ? '. Ela fica registrada como conferida agora, sem mudanças, e a etiqueta do relatório nos Panoramas fica verde, com a data de hoje' : ''}.</p></div>` : `
      <h4 class="ig-h4">Conferência com ${p.vigente ? `a importação vigente (${igDataHora(p.vigente.em)})` : 'o que já está no GEDI'}</h4>
      ${p.anoNovo ? `<p class="form-nota">Primeira importação de ${rel.nome.toLowerCase()} para ${p.ano}: todas as linhas entram como novas.</p>` : ''}
      <div class="kpi-row ig-conf">
        <div class="kpi-card"><div class="kpi-label">Novas</div><div class="kpi-value">${igNum(c.novas.length)}</div><div class="kpi-sub">não estavam na importação vigente</div></div>
        <div class="kpi-card"><div class="kpi-label">Alteradas</div><div class="kpi-value">${igNum(c.alteradas.length)}</div><div class="kpi-sub">mesma chave, valor diferente</div></div>
        <div class="kpi-card"><div class="kpi-label">Saíram</div><div class="kpi-value">${igNum(c.sairam.length)}</div><div class="kpi-sub">estavam e não vieram agora</div></div>
        <div class="kpi-card"><div class="kpi-label">Iguais</div><div class="kpi-value">${igNum(c.iguais)}</div><div class="kpi-sub">sem mudança</div></div>
      </div>
      ${c.sairam.length && !p.anoNovo ? `<div class="aviso-caixa aviso-ajuste"><strong>Atenção: ${igNum(c.sairam.length)} linha(s) da importação vigente não vieram neste arquivo</strong><p>${p.tipo === 'nc' ? 'Notas de crédito não somem do SIAFI: confira se o filtro de ano ou de UO do relatório mudou.' : p.tipo === 'execucao' || p.tipo === 'eventos' ? 'Lançamentos não somem do SIAFI: confira se o filtro de ano, de órgão ou de itens do relatório mudou. Uma natureza ou UGR corrigida no empenho também aparece como linha que saiu e outra que entrou.' : 'Confira se o relatório perdeu algum filtro ou item. Lançamentos do mesmo dia podem ter sido somados de outra forma.'} Se importar, o GEDI passa a usar só o que está neste arquivo.</p></div>` : ''}
      ${c.novas.length ? `<details class="ig-det"${c.novas.length <= 50 ? ' open' : ''}><summary>Novas (${igNum(c.novas.length)})</summary>${tabelaAmostra(p.tipo, c.novas)}</details>` : ''}
      ${c.alteradas.length ? `<details class="ig-det"><summary>Alteradas (${igNum(c.alteradas.length)})</summary>${tabelaAmostra(p.tipo, c.alteradas, true)}</details>` : ''}
      ${c.sairam.length && !p.anoNovo ? `<details class="ig-det"><summary>Saíram (${igNum(c.sairam.length)})</summary>${tabelaAmostra(p.tipo, c.sairam)}</details>` : ''}`}
      <div class="ig-botoes">${botoes}</div>
    </div>`;
}

/* ---------------- tela Dotações ---------------- */
// vm = { m (modeloDotacao), f (filtros), v (importação), vNc (importação de créditos ou null) }
function htmlAbaDotacao(vm){
  const { m, f, v, vNc } = vm, tot = m.tot, desc = m.comDescentralizado;
  const indisp = g => g.indisponivelPartes.map(p => `${p.rotulo} ${igBRL(p.valor)}`).join(' · ');
  const valorMov = l => [['inicial', 'dotação inicial'], ['suplementar', 'suplementar'], ['especial', 'especial'], ['extraordinaria', 'extraordinária'], ['cancelada', 'cancelada/remanejada'], ['indisponivel', 'indisponível']]
    .filter(([c]) => l[c]).map(([c, rot]) => `<div>${fmtBRLCell(l[c])} <span class="muted">${rot}</span></div>`).join('');
  const linhasTab = m.grupos.map(g => `<tr>
      <td><b class="mono">${escapeHtml(g.acao)}</b> <span class="mono">· ${escapeHtml(g.po)}</span><div class="fase-pct" style="font-family:inherit;">${escapeHtml(g.poNome || g.acaoNome || nomeAcao(g.acao) || '')}</div></td>
      <td><span class="ig-chip rp rp${escapeAttr(g.rp)}">RP ${escapeHtml(g.rp)}</span><div class="fase-pct" style="font-family:inherit;">${escapeHtml(TG.RP_NOMES[g.rp] || g.rpNome || '')}</div></td>
      <td class="num">${igCel(g.inicial)}</td><td class="num">${igCel(g.suplementar)}</td>
      <td class="num">${igCel(g.outros)}</td>
      <td class="num">${igCel(g.cancelada)}</td>
      <td class="num"><b>${igCel(g.atualizada)}</b></td>
      <td class="num">${igCel(g.indisponivel)}${indisp(g) ? `<div class="fase-pct ig-quebra">${escapeHtml(indisp(g))}</div>` : ''}</td>
      ${desc ? `<td class="num">${igCel(g.descentralizado)}</td><td class="num"><b>${igCel(g.saldo)}</b></td>` : ''}
    </tr>`).join('');
  return `
    <div class="filter-bar">
      <div class="filter-field"><label for="igDotMostrar">Mostrar</label><select id="igDotMostrar" onchange="igFiltro('dot', 'todas', this.value==='todas')">
        <option value="acomp"${!f.todas ? ' selected' : ''}>Ações acompanhadas (sem pessoal e benefícios)</option>
        <option value="todas"${f.todas ? ' selected' : ''}>Todo o orçamento, inclusive RP 0 e RP 1</option></select></div>
      <div class="filter-field"><label for="igDotAcao">Ação</label><select id="igDotAcao" onchange="igFiltro('dot', 'acao', this.value)"><option value="">Todas</option>${opcoesAcoes(m.acoes, f.acao)}</select></div>
    </div>
    <div class="result-count">Importação de ${igDataHora(v.em)} · dados até ${igData(v.resumo.cobreAte)}${desc ? ` · descentralizado pelas notas de crédito até ${igData((vNc.resumo || {}).cobreAte)}` : ' · envie o relatório de créditos para ver o que já foi descentralizado'}</div>
    <div class="panel"><table class="ig-dot">
      <thead><tr><th>Ação · plano orçamentário</th><th>Resultado primário</th><th class="num th-center">Inicial</th><th class="num th-center">Suplementar</th><th class="num th-center">Especial e extra.</th><th class="num th-center">Cancelada e reman.</th><th class="num th-center">Atualizada</th><th class="num th-center">Indisponível</th>${desc ? '<th class="num th-center">Descentralizado</th><th class="num th-center">Saldo na setorial</th>' : ''}</tr></thead>
      <tbody>${linhasTab || `<tr><td colspan="10" class="muted" style="padding:24px 26px;">Nenhuma linha para os filtros.</td></tr>`}</tbody>
      <tfoot><tr><td>Total</td><td></td><td class="num">${fmtBRLCell(tot.inicial)}</td><td class="num">${fmtBRLCell(tot.suplementar)}</td><td class="num">${fmtBRLCell(tot.outros)}</td><td class="num">${fmtBRLCell(tot.cancelada)}</td><td class="num">${fmtBRLCell(tot.atualizada)}</td><td class="num">${fmtBRLCell(tot.indisponivel)}</td>${desc ? `<td class="num">${fmtBRLCell(tot.descentralizado)}</td><td class="num">${fmtBRLCell(tot.saldo)}</td>` : ''}</tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">A dotação é do IFPB como um todo (sem divisão por unidade). O que cada unidade recebeu de crédito no ano, por resultado primário e mês a mês, está em <button type="button" class="link-tabela" onclick="switchPage('creditos')">Orçamento → Créditos</button>.</p>
    ${desc ? `<p class="form-nota ig-nota">Saldo na setorial = atualizada − indisponível − descentralizado. Inclui o que a Reitoria executa diretamente: os empenhos entram quando o relatório de execução for integrado.</p>` : ''}
    <h3 class="ig-h3 ig-sec">Linha do tempo da dotação</h3>
    <div class="filter-bar">
      <div class="filter-field"><label for="igDotTipo">Tipo de movimento</label><select id="igDotTipo" onchange="igFiltro('dot', 'tipoTempo', this.value)"><option value="">Todos</option>${Object.entries(TG.TIPOS_EVENTO).filter(([k]) => !['detalhamento', 'pre_empenho'].includes(k)).map(([k, rot]) => `<option value="${k}"${k === f.tipoTempo ? ' selected' : ''}>${rot}</option>`).join('')}</select></div>
    </div>
    <div class="result-count">${igNum(m.linhaTempo.length)} movimento(s). Detalhamentos (que se anulam) e pré-empenhos ficam de fora.</div>
    <div class="panel"><table class="ig-tempo">
      <thead><tr><th>Dia</th><th>Movimento</th><th>Ação · PO · RP</th><th class="num th-center">Valores</th></tr></thead>
      <tbody>${m.linhaTempo.slice(0, 300).map(l => `<tr>
        <td>${igData(l.dia)}</td>
        <td><b>${escapeHtml(TG.TIPOS_EVENTO[l.tipoEvento])}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(`${l.evento} · ${l.eventoNome}`)}</div></td>
        <td class="mono">${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}<div class="fase-pct" style="font-family:inherit;">fonte ${escapeHtml(l.fonte)} · GND ${escapeHtml(l.gnd)}</div></td>
        <td class="num">${valorMov(l)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted" style="padding:24px 26px;">Nenhum movimento.</td></tr>`}</tbody>
    </table></div>`;
}

/* ---------------- tela Créditos (notas de crédito) ---------------- */
// vm = { m (modeloNC), f, v, linhas, ano }
function htmlAbaNC(vm){
  const { m, f, v, linhas, ano } = vm, tot = m.tot, ugSel = m.ugSel;
  return `
    <div class="filter-bar">
      <div class="filter-field"><label for="igNcAcao">Ação</label><select id="igNcAcao" onchange="igFiltro('nc', 'acao', this.value)"><option value="">Todas</option>${opcoesAcoes(m.acoes, f.acao)}</select></div>
      <div class="filter-field"><label for="igNcRp">Resultado primário</label><select id="igNcRp" onchange="igFiltro('nc', 'rp', this.value)"><option value="">Todos</option>${m.rps.map(r => `<option value="${r}"${f.rp === r ? ' selected' : ''}>RP ${r} · ${escapeHtml(TG.RP_NOMES[r] || '')}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="igNcMes">Mês</label><select id="igNcMes" onchange="igFiltro('nc', 'mes', this.value)"><option value="">O ano todo</option>${MESES_NOMES.map((n, i) => { const v = String(i + 1).padStart(2, '0'); return `<option value="${v}"${f.mes === v ? ' selected' : ''}>${n}</option>`; }).join('')}</select></div>
      <div class="filter-field"><label for="igNcExt">Créditos de outros órgãos (destaques)</label><select id="igNcExt" onchange="igFiltro('nc', 'externos', this.value==='sim')"><option value="sim"${f.externos ? ' selected' : ''}>Incluir</option><option value="nao"${!f.externos ? ' selected' : ''}>Só o orçamento do IFPB (UO 26417)</option></select></div>
      <button type="button" class="filter-clear" onclick="igLimparNC()">Limpar filtros</button>
    </div>
    ${htmlPendenciasTG(linhas, ano, 'créditos')}
    <div class="result-count">Importação de ${igDataHora(v.em)} · dados até ${igData(v.resumo.cobreAte)} · ${igNum(v.resumo.documentos || 0)} notas de crédito${f.mes ? ` · <b>${MESES_NOMES[Number(f.mes) - 1]}</b>` : ' · o ano todo'}${f.rp ? ` · <b>RP ${escapeHtml(f.rp)}</b>` : ''} · escolha uma UG para ver os documentos</div>
    <div class="panel"><table class="ig-ugs">
      <thead><tr><th>UG executora</th><th class="num th-center">Provisão recebida</th><th class="num th-center">Destaque recebido</th><th class="num th-center">Concedido</th><th class="num th-center">Crédito líquido</th><th class="num th-center">NCs</th></tr></thead>
      <tbody>${m.porUG.map(u => `<tr class="clicavel${u.chave === f.ug ? ' sel' : ''}" tabindex="0" onclick="igAlternar('nc', 'ug', '${u.chave}')" onkeydown="if(event.key==='Enter') this.click()">
        <td><b>${escapeHtml(u.ugrNome && u.ugr ? `${nomeDaUG(u.ug, u.ugNome)} · ${nomeDaUGR(u.ugr, u.ugrNome)}` : nomeDaUG(u.ug, u.ugNome))}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(u.rotulo)}</div></td>
        <td class="num">${igCel(u.provisaoRecebida)}</td><td class="num">${igCel(u.destaqueRecebido)}</td>
        <td class="num">${igCel(u.provisaoConcedida + u.destaqueConcedido)}</td>
        <td class="num"><b>${fmtBRLCell(u.liquido)}</b></td><td class="num">${igNum(u.documentos)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(tot.provisaoRecebida)}</td><td class="num">${fmtBRLCell(tot.destaqueRecebido)}</td><td class="num">${fmtBRLCell(tot.provisaoConcedida + tot.destaqueConcedido)}</td><td class="num">${fmtBRLCell(tot.liquido)}</td><td></td></tr></tfoot>
    </table></div>
    <h3 class="ig-h3 ig-sec">Crédito líquido por mês</h3>
    <div class="result-count">${f.rp ? `RP ${escapeHtml(f.rp)} · ` : ''}${f.acao ? `ação ${escapeHtml(f.acao)} · ` : ''}valores em R$ · pelo dia de emissão da NC · o ano todo, mesmo com um mês escolhido</div>
    <div class="panel ig-rolagem"><table class="ig-ugs ig-meses">
      <thead><tr><th>UG · unidade</th>${m.meses.map(x => `<th class="num th-center">${MESES_NOMES[Number(x) - 1].slice(0, 3)}</th>`).join('')}<th class="num th-center">Total</th></tr></thead>
      <tbody>${m.porUGAno.map(u => { const x = m.porMes.get(u.chave) || {}; return `<tr>
        <th scope="row">${escapeHtml(u.rotulo)}</th>
        ${m.meses.map(mm => `<td class="num${f.mes === mm ? ' ig-mes-sel' : ''}">${x[mm] ? igValor(x[mm]) : '<span class="muted">—</span>'}</td>`).join('')}
        <td class="num"><b>${igValor(u.liquido)}</b></td></tr>`; }).join('')}</tbody>
      <tfoot><tr><td class="ig-meses-rot">Total</td>${m.meses.map(mm => `<td class="num">${igValor(m.totMes[mm] || 0)}</td>`).join('')}<td class="num">${igValor(Object.values(m.totMes).reduce((a, b) => a + b, 0))}</td></tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">Crédito líquido = o que a UG recebeu menos o que concedeu, pela UG Executora de cada lançamento. Entre UGs do IFPB a soma se anula; o total é o que veio de outros órgãos. A Reitoria fica negativa porque a dotação dela chega pela LOA (tela Dotações), e não por nota de crédito.</p>
    ${ugSel ? `
    <h3 class="ig-h3 ig-sec" id="igDocs">Notas de crédito de ${escapeHtml(nomeDaUG(ugSel.ug, ugSel.ugNome))}</h3>
    <div class="result-count">${igNum(m.docs.length)} lançamento(s) · <a href="#" onclick="igFiltro('nc', 'ug', ''); return false;">fechar</a></div>
    <div class="panel"><table class="ig-docs">
      <thead><tr><th>Dia</th><th>Documento</th><th>De → para</th><th>Ação · PO · RP</th><th class="num th-center">Valor para a UG</th><th>Observação</th></tr></thead>
      <tbody>${m.docs.slice(0, 400).map(l => `<tr>
        <td>${igData(l.dia)}</td>
        <td class="mono">${escapeHtml(l.documento.slice(11))}<div class="fase-pct">${escapeHtml(TG.ehDestaque(l.conta) ? 'destaque' : 'provisão')} ${TG.ehRecebido(l.conta) ? 'recebida' : 'concedida'}${TG.ehOutroOrgao(l) ? ` · UO ${escapeHtml(l.uo || '')}` : ''}</div></td>
        <td>${escapeHtml(nomeDaUG(l.ugEmitente, l.ugEmitenteNome))} → ${escapeHtml(nomeDaUG(l.ugFavorecida, l.ugFavorecidaNome))}</td>
        <td class="mono">${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}<div class="fase-pct">${escapeHtml(formatarNatureza(l.natureza))}</div></td>
        <td class="num">${fmtBRLCell(TG.ehRecebido(l.conta) ? l.valor : -l.valor)}</td>
        <td class="desc-cell ig-obs">${escapeHtml(l.observacao)}</td></tr>`).join('')}</tbody>
    </table></div>` : ''}`;
}

/* ---------------- tela Execuções ---------------- */
// vm = { m (modeloExecucao), f, ano, v, vEv, temEventos, conferencia, linhas }
function htmlAbaExecucao(vm){
  const { m, f, ano, v, vEv } = vm, tot = m.tot;
  let htmlConf = '';
  if(!vm.temEventos) htmlConf = `<div class="aviso-caixa aviso-cancelada"><strong>Sem o relatório “Execuções – eventos” de ${ano}</strong><p>Os valores estão completos. Sem os eventos, emissão, reforço e anulação de cada empenho são deduzidos pelo sinal do movimento.</p></div>`;
  else if(vm.conferencia.divergencias.length) htmlConf = `<div class="aviso-caixa aviso-cancelada"><strong>${igNum(vm.conferencia.divergencias.length)} diferença(s) entre execuções e eventos</strong><p>${v.resumo.cobreAte !== vEv.resumo.cobreAte ? `Execuções até ${igData(v.resumo.cobreAte)}, eventos até ${igData(vEv.resumo.cobreAte)}: envie os dois do mesmo dia.` : 'Os dois são do mesmo dia: confira os filtros dos relatórios.'} Nos dias com diferença, os movimentos sem evento aparecem pelo sinal.</p></div>`;
  const linhaGrupo = g => `<tr class="clicavel${igUnidadesDe(f).includes(g.chave) ? ' sel' : ''}${g.chave.startsWith('u:') ? '' : ' pan-setor'}" tabindex="0" onclick="igAlternarUnidade('${g.chave}')" onkeydown="if(event.key==='Enter') this.click()">
      <td><b>${escapeHtml(g.nome)}</b>${g.setor ? '<div class="fase-pct" style="font-family:inherit;">UGR de setor, somada em todas as UGs</div>' : ''}</td>
      <td class="num">${igCel(g.empenhado)}</td><td class="num">${igCel(g.liquidado)}</td><td class="num">${igCel(g.pago)}</td>
      <td class="num">${igPct(g.pago, g.empenhado)}</td>
      <td class="num">${igCel(g.rpPago)}</td><td class="num">${igCel(g.rpInscrito - g.rpCancelado - g.rpPago)}</td></tr>`;
  return `
    ${htmlFiltrosExecucao(m, f, ano, 'igEx')}
    <div class="kpi-row pan-kpis">
      <div class="kpi-card"><div class="kpi-label">Empenhado em ${ano}</div><div class="kpi-value">${fmtBRL(tot.empenhado)}</div><div class="kpi-sub">a liquidar ${fmtBRL(tot.empenhado - tot.liquidado)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Liquidado</div><div class="kpi-value">${fmtBRL(tot.liquidado)}</div><div class="kpi-sub">${igPct(tot.liquidado, tot.empenhado)} do empenhado · a pagar ${fmtBRL(tot.liquidado - tot.pago)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Pago</div><div class="kpi-value">${fmtBRL(tot.pago)}</div><div class="kpi-sub">${igPct(tot.pago, tot.empenhado)} do empenhado</div></div>
      <div class="kpi-card"><div class="kpi-label">Restos a pagar</div><div class="kpi-value">${fmtBRL(tot.rpPago)}</div><div class="kpi-sub">pagos em ${ano} · saldo ${fmtBRL(tot.rpInscrito - tot.rpCancelado - tot.rpPago)} · cancelados ${fmtBRL(tot.rpCancelado)}</div></div>
    </div>
    ${htmlConf}
    ${htmlPendenciasTG(vm.linhas, ano, 'execuções')}
    <div class="result-count">Importação de ${igDataHora(v.em)} · dados até ${igData(v.resumo.cobreAte)}${vEv ? ` · eventos até ${igData(vEv.resumo.cobreAte)}` : ''} · escolha uma unidade para filtrar</div>
    <div class="panel"><table class="ig-ugs ig-exu">
      <thead><tr><th>Unidade ou setor</th><th class="num th-center">Empenhado</th><th class="num th-center">Liquidado</th><th class="num th-center">Pago</th><th class="num th-center">Pago / empenhado</th><th class="num th-center">Restos a pagar pagos</th><th class="num th-center">Saldo de restos a pagar</th></tr></thead>
      <tbody>${m.grupos.map(linhaGrupo).join('') || `<tr><td colspan="7" class="muted" style="padding:24px 26px;">Nenhuma linha para os filtros.</td></tr>`}</tbody>
    </table></div>
    <p class="form-nota ig-nota">Cada valor vai para a unidade pela UG executora e pela UGR (unidades administradas pela Reitoria, como Pedras de Fogo e Areia, aparecem pela UGR). UGRs de setor, como Projetos de Extensão e Projetos de Pesquisa, aparecem separadas e somadas em todo o IFPB.</p>

    <p class="ig-ir-emp"><button type="button" class="link-tabela" onclick="igVerEmpenhos()">Ver os ${igNum(m.nEmp)} empenho(s) destes filtros →</button></p>`;
}
/* ---------------- filtros das Execuções e dos Empenhos (os mesmos, compartilhados) ----------------
 * v6.43: um filtro por pergunta, combináveis. Nos Empenhos: Buscar, Ano do empenho, Saldo, Movimento, Demanda no GEDI
 * (1ª linha); Unidade ou setor, Ação, Origem do crédito, Resultado primário e Limpar (2ª linha). Nas Execuções (totais),
 * só os que valem para as linhas: Buscar (os empenhos do link), Unidade, Ação, Origem e Resultado primário.
 * px: prefixo dos ids (igEx nas Execuções, igEmp nos Empenhos); op.empenhos: os filtros de empenho */
function htmlFiltrosExecucao(m, f, ano, px, op = {}){
  const opUni = [{ valor: '', texto: 'Todas' }, ...m.grupos.map(g => ({ valor: g.chave, texto: g.nome, chip: nomeUnidadeCurto(g.nome) || g.nome }))];   // chip: nome curto (v6.48)
  const opAcao = [...m.acoes.map(a => ({ valor: a, texto: `${a} · ${(descricaoAcao(a) || 'sem nome nos relatórios importados').slice(0, 70)}` }))];
  const opAnos = [...(m.anosNE.some(a => a !== ano) ? [{ valor: 'rp', texto: 'Restos a pagar (todos os anos)', chip: 'Restos a pagar' }] : []),
    ...m.anosNE.map(a => ({ valor: String(a), texto: a === ano ? `${a} · exercício` : `${a} · restos a pagar`, chip: String(a) }))];
  const opOrigem = [...Object.entries(IG_ORIGENS).map(([valor, texto]) => ({ valor, texto, chip: IG_ORIGENS_CHIP[valor] }))];
  const opRps = m.rpsDados.map(r => ({ valor: r, texto: `RP ${r}${IG_RP_NOMES[r] ? ' · ' + IG_RP_NOMES[r] : ''}`, chip: r }));
  const sel = (id, campo, rotulo, ops, classe) => `<div class="filter-field ${classe}"><label for="${px}${id}">${rotulo}</label><select id="${px}${id}" onchange="igFiltro('ex', '${campo}', this.value)">
        ${ops.map(([k, r]) => `<option value="${k}"${k === (f[campo] || '') ? ' selected' : ''}>${r}</option>`).join('')}</select></div>`;
  const combo = (id, rotulo, opcoes, valor, classe, ph) => `<div class="filter-field ${classe}"><label>${rotulo}</label>${htmlCombo({ id: `${px}${id}`, opcoes, valor, multiplo: true, aoMudar: 'igExCombo', placeholder: ph })}</div>`;
  // v6.43: listas curtas em seleção múltipla com caixas de marcar (aparência de caixa de seleção comum)
  const pad = EX_PADRAO();
  const marcar = (id, rotulo, opcoes, valor, classe, vazio, padrao) => `<div class="filter-field ${classe}"><label>${rotulo}</label>${htmlSelecaoMultipla({ id: `${px}${id}`, opcoes, valor, aoMudar: 'igExSelecao', vazio, rotulo, padrao })}</div>`;
  const painel = (op.empenhos ? ` data-painel="igMovPainel" data-painel-dica="Escolha Movimento: no último dia ou nos últimos 7 dias"` : '')
    + (op.empenhos ? ` data-imprimir="igImprimirEmpenhos"${op.imprimir ? '' : ' data-imprimir-off="O PDF sai da lista de empenhos (Movimento: Qualquer data)"'}` : '');
  const busca = `<div class="filter-field ig-busca"><label for="${px}Busca">Buscar</label><input id="${px}Busca" type="search" value="${escapeAttr(f.busca || '')}" placeholder="NE, processo, favorecido, descrição" onchange="igFiltro('ex', 'busca', this.value)"></div>`;
  const uni = `<div class="filter-field ig-f-uni"><label>Unidade ou setor</label>${htmlCombo({ id: `${px}UniC`, opcoes: opUni.filter(o => o.valor), valor: igUnidadesDe(f), multiplo: true, aoMudar: 'igExCombo', placeholder: 'Todas · escolha uma ou mais' })}</div>`;
  const acao = combo('AcaoC', 'Ação', opAcao, Array.isArray(f.acao) ? f.acao : f.acao ? [f.acao] : [], 'ig-f-acao', 'Todas · digite o código ou o nome');
  const origem = marcar('OrigemS', 'Origem do crédito', opOrigem, f.origem || [], 'ig-f-origem', 'Todas', []);
  const rps = marcar('RpsS', 'Resultado primário', opRps, Array.isArray(f.rps) ? f.rps : [], 'ig-f-rps', 'Todos', pad.rps);
  const fim = `<div class="ig-f-fim"><button type="button" class="filter-clear" onclick="igLimparEx()">Limpar filtros</button></div>`;
  // v6.43 · Empenhos: Ano, Buscar, Ação | Unidade, Movimento, Origem, Resultado primário | Saldo, Demanda, Limpar
  const campos = op.empenhos ? [
    marcar('AnosS', 'Ano do empenho', opAnos, f.anos || [], 'ig-f-anos', 'Todos', pad.anos), busca, acao,
    uni, sel('Mov', 'mov', 'Movimento', [['', 'Qualquer data'], ['ultimo', 'No último dia'], ['7dias', 'Nos últimos 7 dias']], 'ig-f-mov'), origem, rps,
    sel('Saldo', 'saldo', 'Saldo', [['', 'Todos'], ['liquidar', 'Com saldo a liquidar'], ['pagar', 'Com saldo a pagar'], ['algum', 'Com saldo a liquidar ou a pagar'], ['sem', 'Sem saldo']], 'ig-f-saldo'),
    sel('Dem', 'demanda', 'Demanda no GEDI', [['', 'Todos'], ['sim', 'Ligados a demandas'], ['nao', 'Sem demanda']], 'ig-f-dem'), fim]
    : [busca, uni, acao, origem, rps, fim];   // Execuções
  return `    <div class="filter-bar ig-filtros-ex${op.empenhos ? ' ig-filtros-emp' : ''}"${painel}>
      ${campos.join('\n      ')}
    </div>`;
}

/* ---------------- tela Empenhos ---------------- */
// vm = { m (modeloExecucao), f, ano, v, vEv }
function htmlEmpenhos(vm){
  const { m, f, ano } = vm;
  // v6.44: valores sem "R$" (o título diz), sem as marcas "restos a pagar" e "inscrito"; linha de total dos filtros
  const linhaEmp = e => `<tr${f.ne === e.ne ? ' class="sel"' : ''}>
      <td><button type="button" class="link-tabela" onclick="igVerNE('${e.ne}')" title="Ver os dados e a linha do tempo">${escapeHtml(TG.numeroCurtoNE(e.ne))}</button></td>
      <td class="desc-cell"><b>${escapeHtml(e.favorecidoNome || '—')}</b></td>
      <td class="mono">${escapeHtml(e.acao)}</td>
      <td class="mono emp-uni" title="${escapeAttr(e.uniDica)}">${escapeHtml(e.uniCod)}</td>
      <td class="num">${igNumCel(e.v.empenhado)}</td>
      <td class="num">${igNumCel(e.v.liquidado)}</td>
      <td class="num">${igNumCel(e.v.pago)}</td>
      <td class="num"><b>${igNumCel(e.v.saldo)}</b></td>
      <td class="num">${igNumCel(e.v.aPagar)}</td>
      <td class="emp-dem">${iconeDemandaNE(e.vinculo)}</td></tr>`;
  const t = m.totalEmp;
  return `
    ${htmlFiltrosExecucao(m, f, ano, 'igEmp', { empenhos: true, imprimir: 'igImprimirEmpenhos' })}
    <div class="result-count">${igNum(m.nEmp)} empenho(s)${m.nEmp > m.empenhos.length ? `, mostrando os ${m.empenhos.length} maiores` : ''}</div>
    <div class="panel"><table class="ig-docs ig-emp">
      <thead><tr><th>Empenho</th><th>Favorecido</th><th>Ação</th><th>Unidade</th><th class="num th-center">Empenhado</th><th class="num th-center">Liquidado</th><th class="num th-center">Pago</th><th class="num th-center">Saldo</th><th class="num th-center">A pagar</th><th class="th-center">Demanda</th></tr></thead>
      <tbody>${m.empenhos.map(linhaEmp).join('') || `<tr><td colspan="10" class="muted" style="padding:24px 26px;">Nenhum empenho para os filtros.</td></tr>`}</tbody>
      ${m.nEmp ? `<tfoot><tr><td colspan="4">Total${m.nEmp > m.empenhos.length ? ` dos ${igNum(m.nEmp)} empenhos` : ''}</td><td class="num">${igNumCel(t.empenhado)}</td><td class="num">${igNumCel(t.liquidado)}</td><td class="num">${igNumCel(t.pago)}</td><td class="num">${igNumCel(t.saldo)}</td><td class="num">${igNumCel(t.aPagar)}</td><td></td></tr></tfoot>` : ''}
    </table></div>`;
}
// v6.44 · valor sem "R$" (zero vira "—")
const igNumFmt = v => (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const igNumCel = v => Math.abs(Number(v) || 0) < 0.005 ? '<span class="muted">—</span>' : igNumFmt(v);
// ícone da coluna Demanda (o ID da demanda vai na dica)
const ICO_DEM_OK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
// v6.44: processo de mais de uma demanda = "?" (qual delas?), em laranja; antes, "!"
const ICO_DEM_ALERTA = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 9.2a3.1 3.1 0 0 1 6 .9c0 2-3 2.6-3 4.6"/><path d="M12 18.6v.2"/></svg>';
// v6.44: sem demanda = corrente partida (o empenho não está ligado a uma demanda do GEDI); antes, um círculo vazio
const ICO_DEM_NAO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.84 12.25l1.72-1.71a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M5.17 11.75l-1.71 1.71a5 5 0 0 0 7.07 7.07l1.71-1.71"/><path d="M8 2v3M2 8h3M16 22v-3M22 16h-3"/></svg>';
function iconeDemandaNE(x){
  if(x && x.demanda){ const id = x.demanda.id || x.demanda.idBase; return `<span class="emp-ico ok" role="img" aria-label="Demanda ${escapeAttr(id)}" title="Demanda ${escapeAttr(id)} (${escapeAttr(x.via)})">${ICO_DEM_OK}</span>`; }
  if(x && x.ambiguas) return `<span class="emp-ico alerta" role="img" aria-label="Processo de ${x.ambiguas.length} demandas" title="O processo é de ${x.ambiguas.length} demandas; escreva o ID do GEDI na descrição da NE">${ICO_DEM_ALERTA}</span>`;
  return `<span class="emp-ico nao" role="img" aria-label="Sem demanda registrada" title="Sem demanda registrada no GEDI">${ICO_DEM_NAO}</span>`;
}
/* ---------------- Empenhos › Movimentos por dia (v6.30) ---------------- */
const MOV_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const movSemana = iso => MOV_SEMANA[new Date(iso + 'T12:00:00Z').getUTCDay()];
const movSinal = v => `${v > 0.004 ? '+' : v < -0.004 ? '−' : ''}${fmtBRL(Math.abs(v))}`;
const MOV_CLASSE = { emissao: 'mv-emissao', reforco: 'mv-reforco', anulacao: 'mv-anulacao', cancelamento_rp: 'mv-cancrp' };
// vm = { m (modeloExecucao), mv (modeloMovimentos), f (IG.ex), ano }
function htmlMovimentos(vm){
  const { m, mv, f, ano } = vm, r = mv.resumo;
  const ult = mv.ultimo;
  const varia = r.variacao;
  const saldoTxt = Math.abs(varia) < 0.005 ? 'o saldo a empenhar não mudou'
    : varia > 0 ? `o saldo a empenhar diminuiu ${fmtBRL(varia)}` : `o saldo a empenhar aumentou ${fmtBRL(-varia)}`;
  const card = (rot, x, classe) => `<div class="kpi-card mov-kpi ${classe}"><div class="kpi-label">${rot}</div><div class="kpi-value">${igNum(x.n)}</div><div class="kpi-sub">${x.n ? movSinal(x.v) : 'nenhum'}</div></div>`;
  const umDia = mv.de === mv.ate;
  const janela = umDia ? `${movSemana(mv.de)}, ${igData(mv.de)}` : `${igData(mv.de)} a ${igData(mv.ate)}`;
  const maxDia = Math.max(...mv.dias.map(d => Math.abs(d.empenhado)), 0.01);
  const faixaDias = umDia ? '' : `<div class="mov-dias" role="group" aria-label="Escolher um dia">${mv.dias.map(d => {
      const sel = mv.dia === d.dia, vazio = !d.n;
      const h = Math.max(3, Math.round(Math.abs(d.empenhado) / maxDia * 34));
      return `<button type="button" class="mov-dia${sel ? ' sel' : ''}${vazio ? ' vazio' : ''}" aria-pressed="${sel}" ${vazio ? 'disabled' : `onclick="igMovDia('${d.dia}')"`}>
        <span class="mov-dia-cab">${movSemana(d.dia)} <b>${igData(d.dia).slice(0, 5)}</b></span>
        <span class="mov-barra"><i class="${d.empenhado < 0 ? 'neg' : ''}" style="height:${vazio ? 0 : h}px"></i></span>
        <span class="mov-dia-val">${vazio ? 'sem movimento' : movSinal(d.empenhado)}</span>
        <span class="mov-dia-n">${vazio ? '' : `${igNum(d.n)} mov.`}</span></button>`; }).join('')}</div>`;
  const linha = x => { const e = x.e || {}; return `<tr>
      <td class="mov-col-dia">${movSemana(x.dia)} <b>${igData(x.dia).slice(0, 5)}</b></td>
      <td><button type="button" class="link-tabela" onclick="igVerNE('${x.ne}')" title="Ver os dados e a linha do tempo">${escapeHtml(TG.numeroCurtoNE(x.ne))}</button></td>
      <td class="desc-cell"><b>${escapeHtml(e.favorecidoNome || '—')}</b></td>
      <td class="mono">${escapeHtml(e.acao || '—')}</td>
      <td><span class="mov-tipo ${MOV_CLASSE[x.tipo] || 'mv-outro'}">${escapeHtml(x.nome)}</span></td>
      <td class="num">${fmtBRLCell(x.valor)}</td></tr>`; };
  // os filtros no alto, como na lista de empenhos (o campo Empenhos não muda de lugar ao trocar a opção)
  const avisoSemEv = `<div class="aviso-caixa aviso-cancelada"><strong>Sem o relatório “Execuções – eventos” de ${ano}</strong><p>Os movimentos saem do empenhado das execuções, pelo sinal: não dá para separar emissão de reforço.</p></div>`;
  const filtros = htmlFiltrosExecucao(m, f, ano, 'igEmp', { empenhos: true });
  if(!ult) return `${filtros}${mv.semEventos ? avisoSemEv : ''}
    <div class="result-count">Nenhum movimento de empenho em ${ano} para os filtros.</div>
    <div class="panel"><table class="ig-docs mov-tab"><tbody><tr><td class="muted" style="padding:24px 26px;">Nenhum movimento de empenho para os filtros.</td></tr></tbody></table></div>`;
  return `
    ${mv.semEventos ? avisoSemEv : ''}
    ${filtros}
    <div class="result-count">${igNum(mv.movs.length)} movimento(s) em ${mv.dia ? `${movSemana(mv.dia)}, ${igData(mv.dia)} (<a href="#" onclick="igMovDia(''); return false;">ver os 7 dias</a>)` : janela}${r.outros.n ? ` · ${igNum(r.outros.n)} ${mv.semEventos ? 'empenho(s) sem evento' : 'evento(s) não classificado(s)'} somando ${movSinal(r.outros.v)}` : ''}${r.cancRP.n ? ` · ${igNum(r.cancRP.n)} cancelamento(s) de restos a pagar (${movSinal(r.cancRP.v)}), fora do saldo a empenhar` : ''}</div>
    <div class="panel"><table class="ig-docs mov-tab">
      <thead><tr><th>Dia</th><th>Empenho</th><th>Favorecido</th><th>Ação</th><th>Movimento</th><th class="num th-center">Valor</th></tr></thead>
      <tbody>${mv.movs.map(linha).join('') || `<tr><td colspan="6" class="muted" style="padding:24px 26px;">Nenhum movimento de empenho ${umDia ? 'neste dia' : 'nesta janela'} para os filtros.</td></tr>`}</tbody>
    </table></div>
    <div id="igMovPainel" class="mov-painel" hidden>
    <div class="kpi-row pan-kpis mov-kpis">
      <div class="kpi-card mov-kpi mov-var${varia < -0.004 ? ' neg' : ''}"><div class="kpi-label">Variação do empenhado${mv.dia ? ` em ${igData(mv.dia).slice(0, 5)}` : ''}</div><div class="kpi-value">${movSinal(varia)}</div><div class="kpi-sub">${saldoTxt} · ${igNum(r.empenhos)} empenho(s)</div></div>
      ${card('Emissões', r.emissao, 'mv-emissao')}
      ${card('Reforços', r.reforco, 'mv-reforco')}
      ${card('Anulações', r.anulacao, 'mv-anulacao')}
    </div>
    ${faixaDias}
    </div>
    <p class="form-nota ig-nota">O dia é o do lançamento no SIAFI; o que foi lançado hoje só aparece depois da próxima importação. Emissões e reforços aumentam o empenhado (e diminuem o saldo a empenhar); anulações fazem o contrário. Cancelamentos de restos a pagar não mexem no saldo do exercício. O resumo (variação do empenhado, emissões, reforços, anulações e os dias) abre pelo ícone do olho, ao lado do filtro. Clique no número do empenho para ver os demais dados e a linha do tempo.</p>`;
}
// d = detalheNE(...)
// empenho importado sem demanda: associar a uma demanda priorizada (sem empenho) ou cadastrar a demanda a partir dele
function htmlAssociarNE(d){
  const ops = d.demandasLivres.map(x => `<option value="${x.docId}">${escapeHtml(x.id)} · ${escapeHtml((x.descricao || '').slice(0, 70))} · ${fmtBRL(x.valor)}</option>`).join('');
  return `<div class="as-acoes-ne">
    ${ops ? `<select id="igNEDemanda" class="as-sel-ne"><option value="">Associar a uma demanda priorizada…</option>${ops}</select>
      <button class="linha-btn destaque" onclick="igAssociarNE('${escapeHtml(d.ne)}')">Associar</button>` : ''}
    <button class="linha-btn destaque" onclick="igCadastrarDemandaDaNE('${escapeHtml(d.ne)}')">Cadastrar demanda a partir deste empenho</button>
  </div>`;
}
// caixa de dados (como a da associação de benefícios) e, abaixo, a linha do tempo (título de nível 2)
function htmlDetalheNE(d){
  const { ne, e, tl, unidade: a, vinculo: vinc } = d;
  // demanda: a descrição da demanda ligada ou o aviso de que não há; os botões ficam ao lado do texto
  const dem = vinc && vinc.demanda ? `<b>${escapeHtml(vinc.demanda.id || vinc.demanda.idBase)}</b> · ${escapeHtml(vinc.demanda.descricao || '')} <span class="muted">(${escapeHtml(vinc.via)})</span>`
    : vinc && vinc.ambiguas ? `O processo deste empenho é de ${vinc.ambiguas.length} demandas (${vinc.ambiguas.map(x => escapeHtml(x.id || x.idBase)).join(', ')}): escreva o ID do GEDI na descrição da NE para ligar.`
    : 'Este empenho não está associado a uma demanda.';
  const valor = v => `<span class="num">${fmtBRL(v || 0)}</span>`;
  // v6.41: o documento do favorecido com o rótulo do tipo: CNPJ (formatado) ou UG favorecida. Sem documento a mostrar
  // (pessoa física, cujo CPF o GEDI não guarda, ou favorecido em branco), só o favorecido, e a pessoa física como tal.
  const f = e.favorecido || '';
  const docFav = /^\d{14}$/.test(f) ? { rotulo: 'CNPJ', valor: `<span class="mono">${escapeHtml(formatarCNPJ(f))}</span>` }
    : /^\d{6}$/.test(f) ? { rotulo: 'UG favorecida', valor: `<span class="mono">${escapeHtml(f)}</span>` }
    : /^\d{11}$/.test(f) ? { rotulo: 'CPF', valor: `<span class="mono">${escapeHtml(mascararCPF(f))}</span>` }
    : null;
  const nomeFav = /^pf$/i.test(f) ? 'Pessoa física' : e.favorecidoNome || '—';
  // v6.41: saldo do empenho (valor − cancelado − liquidado) e a pagar (liquidado − pago), a mesma regra para todo empenho
  // v6.42: empenhado, liquidado e pago numa barra aninhada (as cores do PNP), com os valores e os % logo abaixo
  const valores = e.exercicio
    ? [['Execução', htmlBarraNE(e.empenhado, e.liquidado, e.pago, ['Empenhado', 'Liquidado', 'Pago'])],
       [['A pagar (liquidado − pago)', valor(e.aPagarNE)], ['Saldo do empenho (empenhado − liquidado)', valor(e.saldoNE)]]]
    : [['Execução', htmlBarraNE((e.rpInscrito || 0) - (e.rpCancelado || 0), (e.rpInscrito || 0) - (e.rpCancelado || 0) - (e.saldoNE || 0), e.rpPago, ['Inscrito − cancelado', 'Liquidado', 'Pago'])
         + `<div class="ne-barra-nota">inscrito ${fmtBRL(e.rpInscrito || 0)} · cancelado ${fmtBRL(e.rpCancelado || 0)} · liquidado no ano (não processados) ${fmtBRL(e.rpnpLiquidado || 0)}</div>`],
       [['A pagar (liquidado − pago)', valor(e.aPagarNE)], ['Saldo do empenho (inscrito − cancelado − liquidado)', valor(e.saldoNE)]]];
  // v6.42: a caixa de dados no layout das Demandas ("Rótulo: valor", pares unidos por "·"), com acordeão
  return `
    ${htmlCaixaDados({ titulo: 'Dados do empenho', classe: 'ne-resumo', linhas: [
      [['Empenho · UG executora', `<b class="mono">${escapeHtml(TG.numeroCurtoNE(ne))}</b>${e.exercicio ? '' : ' (restos a pagar)'} · <span class="mono">${escapeHtml(e.ug)}</span>`],
       ['Unidade · Processo', `${escapeHtml(a.nome)}${e.ugr ? ` (UGR ${escapeHtml(e.ugr)})` : ''} · <span class="mono">${escapeHtml(e.processo || '—')}</span>`]],
      [['Ação · PO', `<span class="mono">${escapeHtml(`${e.acao} · ${e.po}`)}</span>`],
       ['Resultado primário · Fonte · PI', `<span class="mono">RP ${escapeHtml(e.rp)} · ${escapeHtml(e.fonte)} · ${escapeHtml(e.pi || '—')}</span>`]],
      [docFav ? `Favorecido · ${docFav.rotulo}` : 'Favorecido', `${escapeHtml(nomeFav)}${docFav ? ` · ${docFav.valor}` : ''}`],
      ['Natureza da despesa', [...e.naturezas].map(n => `<span class="mono">${escapeHtml(formatarNatureza(n))}</span>${n === e.natureza && e.naturezaNome ? ` - ${escapeHtml(e.naturezaNome)}` : ''}`).join('<br>')],
      e.descricao && ['Descrição', escapeHtml(e.descricao)],
      ...valores,
      d.dadosAte && d.dadosAte.dia && ['Dados do Tesouro Gerencial', `lançamentos até ${igData(d.dadosAte.dia)}${d.dadosAte.em ? ` (importação de ${igData(d.dadosAte.em)})` : ''} <span class="ne-ate">· o SIAFI e o Portal da Transparência podem estar em outra data</span>`],
      d.pd && d.pd.r && ['Pagamentos por documento', `<span class="pd-liq">Pago ao favorecido (líquido) <b class="num">${fmtBRL(d.pd.r.liquido)}</b> de ${fmtBRL(d.pd.r.pago)} pagos (bruto)</span>${htmlPdRetencoes(d.pd.r, 'ao favorecido')}`],
      d.contratos && docFav && ['Contrato', htmlNeContratos(d)],
      ['Demanda no GEDI', `<span class="ne-dem"><span>${dem}</span>${d.podeAssociar && !(vinc && vinc.demanda) ? htmlAssociarNE(d) : ''}</span>`],
    ] })}
    <h2 class="titulo-n2 sem-caixa" id="igNE">Linha do tempo</h2>
    <div class="panel"><table class="ig-tempo">
      <thead><tr><th>Dia</th><th>Movimento</th><th class="num th-center">Valor</th>${tl.exercicio
        ? '<th class="num th-center">Empenhado</th><th class="num th-center">A liquidar</th><th class="num th-center">A pagar</th>'
        : '<th class="num th-center">Saldo de restos a pagar</th>'}</tr></thead>
      <tbody>${htmlLinhasTempoNE(tl, d)}</tbody>
    </table></div>
    ${d.pd && d.pd.docs.length ? '<p class="ne-barra-nota">Em cada pagamento, os documentos que o fizeram (relatório “Pagamentos por documento”), ligados pelo empenho e pelo dia do lançamento; a soma é conferida com o pagamento da execução. O dia do saque aparece quando é outro. Pessoa física: sem CPF nem nome.</p>' : ''}`;
}
// v6.49 · movimentos do empenho; cada pagamento mostra, dentro da própria linha, o(s) documento(s) que o fizeram
// (OB, DARF, DAR, GRU), pela ligação NE + dia do lançamento, sem repetir o valor. Vários documentos: uma sub-linha por
// documento, com a parte de cada um. Soma dos documentos ≠ pagamento: a diferença, com o valor exato.
function htmlLinhasTempoNE(tl, d){
  const cols = tl.exercicio ? 3 : 1, f = d.e.favorecido || '';
  const destino = x => PD_GUIAS[x.tipo] ? 'retenção' : x.modo === 'F' ? 'fatura (banco arrecadador)' : x.modo === 'J' ? 'OB judicial (conta vinculada ou depósito judicial)' : x.fav === 'PF' ? 'a pessoa física' : x.fav === f || x.fav === 'UG' + f ? 'ao favorecido' : x.fav.length === 14 ? `a ${formatarCNPJ(x.fav)}` : x.fav.startsWith('UG') ? `à UG ${x.fav.slice(2)}` : 'a outro favorecido';
  const docTxt = x => `<span class="pd-doc-tipo ${x.tipo === 'OB' ? 'ob' : ''}">${escapeHtml(PD_GUIAS[x.tipo] || x.tipo)}</span><span class="mono">${escapeHtml(pdNumeroCurto(x.doc))}</span> ${escapeHtml(destino(x))}${x.valor < 0 ? ' · <span class="pd-canc">cancelamento ou devolução</span>' : ''}${x.saque && x.saque !== x.dia ? ` · saque ${igData(x.saque).slice(0, 5)}` : ''}`;
  const saldos = m => tl.exercicio ? `<td class="num">${fmtBRLCell(m.saldoEmpenho)}</td><td class="num">${fmtBRLCell(m.aLiquidar)}</td><td class="num">${fmtBRLCell(m.aPagar)}</td>` : `<td class="num">${fmtBRLCell(m.saldoRP)}</td>`;
  let grupo = 0;
  // v6.49: vários documentos ficam recolhidos; "N documentos ▸" abre as sub-linhas ali mesmo (sem popup)
  const botao = (n, g, rot) => `<button type="button" class="pd-abrir" aria-expanded="false" onclick="pdAlternarDocs(this, ${g})">${rot || `${n} documentos`}<span class="pd-seta" aria-hidden="true">▸</span></button>`;
  const subLinhas = (docs, g) => docs.map(x => `<tr class="pd-doc" data-pd="${g}" hidden><td></td><td>↳ ${docTxt(x)}</td><td class="num pd-parte">${fmtBRLCell(x.valor)}</td><td colspan="${cols}"></td></tr>`).join('');
  const temDocs = d.pd && d.pd.docs.length;
  const mov = x => {
    const m = x.mov, docs = x.docs, um = docs && docs.length === 1 && !x.dif;
    const aviso = !temDocs || !docs || x.dif == null ? ''
      : !docs.length ? `<div class="pd-no-mov pd-sem" title="O relatório “Pagamentos por documento” não tem documento lançado neste dia para este empenho.">⚠ sem documento no relatório</div>`
      : x.dif && x.compensa ? `<div class="pd-no-mov pd-comp" title="Os documentos e o pagamento da execução estão em dias diferentes; somados os dois dias, conferem.">↔ ${fmtBRL(Math.abs(x.dif))} ${x.dif > 0 ? 'em documento lançado' : 'de pagamento registrado'} em ${igData(x.compensa)}</div>`
      : x.dif ? `<div class="pd-no-mov pd-sem" title="A soma dos documentos lançados neste dia não é igual ao pagamento da execução.">⚠ documentos somam ${fmtBRL(m.valor - x.dif)}: diferença de ${fmtBRL(x.dif)}</div>` : '';
    const g = ++grupo;
    const extra = !temDocs || !docs || !docs.length ? '' : um ? `<div class="pd-no-mov">${docTxt(docs[0])}</div>` : `<div class="pd-no-mov">${botao(docs.length, g)}</div>`;
    return `<tr${m.semEvento ? ' class="ig-antes"' : ''}>
        <td>${m.dia.endsWith('-01-01') && !tl.exercicio ? 'abertura' : igData(m.dia)}</td>
        <td><b>${escapeHtml(m.nome)}</b>${extra}${aviso}</td>
        <td class="num">${fmtBRLCell(m.valor)}</td>${saldos(m)}
      </tr>${docs && docs.length && !um ? subLinhas(docs, g) : ''}`;
  };
  if(!temDocs) return [...tl.movimentos].reverse().map(m => mov({ mov: m, docs: null })).join('');
  const ate = d.dadosAte && d.dadosAte.dia;
  // documentos num dia sem pagamento na execução; os que se anulam no dia (emitido e cancelado) não mexem no pago
  const solto = x => { const g = ++grupo, soma = x.docs.reduce((s, y) => s + y.valor, 0), zero = Math.abs(soma) < 0.005, muitos = x.docs.length > 1;
    const nota = zero ? '' : ate && x.dia > ate ? `lançado depois dos dados da execução (até ${igData(ate)})` : x.compensa ? `↔ pagamento registrado em ${igData(x.compensa)}` : '⚠ sem pagamento neste dia na execução';
    return `<tr class="pd-doc pd-solto${zero ? ' pd-zero' : ''}"><td>${igData(x.dia)}</td><td>${muitos ? botao(x.docs.length, g, zero ? `${x.docs.length} documentos que se anulam no dia` : '') : docTxt(x.docs[0])}${nota ? `<div class="pd-no-mov">${nota}</div>` : ''}</td><td class="num pd-parte">${fmtBRLCell(soma)}</td><td colspan="${cols}"></td></tr>${muitos ? subLinhas(x.docs, g) : ''}`; };
  return pdLinhaDoTempo(tl.movimentos, d.pd.docs).map(x => x.mov ? mov(x) : solto(x)).join('');
}

// abre ou recolhe os documentos de um pagamento (sub-linhas da mesma tabela)
function pdAlternarDocs(bt, g){
  const abrir = bt.getAttribute('aria-expanded') !== 'true';
  bt.setAttribute('aria-expanded', String(abrir));
  bt.closest('table').querySelectorAll(`tr[data-pd="${g}"]`).forEach(tr => { tr.hidden = !abrir; });
}
// v6.42 · barra aninhada do empenho: o total (cinza) contém o liquidado (azul), que contém o pago (verde)
function htmlBarraNE(total, liq, pago, nomes){
  const pc = (x, y) => y > 0 ? Math.min(100, Math.max(0, x / y * 100)) : 0;
  const cor = ['#C9CED8', '#3D63E0', '#4DA157'];
  const itens = [[nomes[0], total, null], [nomes[1], liq, pc(liq, total)], [nomes[2], pago, pc(pago, total)]];
  return `<div class="ne-barra" title="${escapeAttr(itens.map(([n, v, p]) => `${n} ${fmtBRL(v || 0)}${p == null ? '' : ` (${igPct(v, total)})`}`).join(' · '))}">
      <div class="emp-aninh-barra"><i class="liq" style="width:${pc(liq, total).toFixed(2)}%"><i class="pag" style="width:${pc(pago, liq).toFixed(2)}%"></i></i></div>
      <ul class="ne-barra-leg">${itens.map(([n, v, p], i) => `<li><i style="background:${cor[i]}"></i>${n} <b class="num">${fmtBRL(v || 0)}</b>${p == null ? '' : ` <span class="ne-barra-pct">${igPct(v, total)}</span>`}</li>`).join('')}</ul>
    </div>`;
}

// v6.41/v6.42 · o contrato do empenho: ligação direta ou confirmada (com o motivo e, com permissão, "Não é deste contrato");
// provável ou a confirmar: dropdown com os candidatos (o provável já selecionado) e ✓ para gravar
function htmlNeContratos(d){
  const l = d.contratos || [];
  if(!l.length) return '<span class="muted">Nenhum contrato da mesma UG com este favorecido no período.</span>';
  const abrir = ct => `<button type="button" class="link-tabela" onclick="ctAbrirDeFora('${escapeAttr(ct.ug + '|' + ct.cc)}')" title="Abrir o contrato">${escapeHtml(ct.num || ct.cc)}</button>`;
  if(ctViaCerta(l[0].via)) return l.map(x => `<span class="ne-contrato">${abrir(x.ct)}<span class="muted">${escapeHtml(CT_VIAS[x.via].nome)}</span>
      ${d.podeDecidir ? htmlBotaoConfirmar({ icone: 'Não é deste contrato', classe: 'acao-btn secundario ct-mini', rotuloIcone: 'Desfazer a ligação', sobre: 'Desfazer ligação', titulo: `O empenho ${TG.numeroCurtoNE(d.ne)} não é do contrato ${x.ct.num || x.ct.cc}?`, resumo: '<p>A ligação será desfeita e a decisão fica gravada, com autor e hora.</p>', rotulo: 'Desfazer a ligação', acao: `ctDecidirVinculo('${d.ne}', '${x.ct.ug}', '${x.ct.cc}', 'nao')`, perigo: true }) : ''}</span>`).join('');
  const prov = l[0].via === 'provavel', cands = l.map(x => x.ct);
  const nums = cands.map(ct => ct.num || ct.cc), nomeCt = ct => { const n = ct.num || ct.cc; return nums.filter(x => x === n).length > 1 ? `${n} (${ct.cc})` : n; };
  const explica = prov ? 'Provável: o único contrato conhecido do favorecido nesta UG — confirme.' : `A confirmar: o favorecido tem ${cands.length} contratos possíveis nesta UG.`;
  return `<span class="ne-contrato">${d.podeDecidir ? htmlEscolhaContrato(d.ne, cands, nomeCt, prov) : cands.map(abrir).join(' · ')}<span class="muted">${escapeHtml(explica)}</span></span>
    <span class="ne-contrato ne-contrato-ver">${cands.length > 1 || d.podeDecidir ? `Ver ${cands.length > 1 ? 'os contratos' : 'o contrato'}: ${cands.map(abrir).join('<span class="ct-sep">·</span>')}` : ''}</span>`;
}

/* ---------------- importação automática ---------------- */
// formulário de revisão de uma importação automática com diferenças fortes
function htmlFormRevisaoTG(l, vigente){
  const r = l.resumo || {}, v = vigente ? vigente.resumo || {} : {};
  const lin = (rot, a, b) => `<tr><td>${rot}</td><td class="num">${b}</td><td class="num">${a}</td></tr>`;
  const val = k => r[k] != null ? fmtBRL(r[k]) : '—', valV = k => v[k] != null ? fmtBRL(v[k]) : '—';
  const campo = l.tipo === 'dotacao' ? ['atualizada', 'Dotação atualizada'] : ['execucao', 'eventos'].includes(l.tipo) ? ['empenhado', 'Empenhado'] : null;
  return `
    <p class="form-nota">Importação automática de <b>${TG.RELATORIOS_TG[l.tipo].nome} ${l.ano}</b>${l.email && l.email.recebidoEm ? `, do e-mail recebido em ${igDataHora(l.email.recebidoEm.toDate ? l.email.recebidoEm.toDate() : new Date(l.email.recebidoEm))}` : ''} (arquivo ${escapeHtml(l.arquivo)}).</p>
    <div class="aviso-caixa ig-revisao-aviso"><strong>Por que precisa de revisão</strong><ul class="ig-lista">${l.motivosRevisao.map(m => `<li>${escapeHtml(m)}</li>`).join('')}</ul></div>
    <div class="panel"><table class="ig-rev-tab"><thead><tr><th></th><th class="num th-center">Vigente</th><th class="num th-center">Esta importação</th></tr></thead><tbody>
      ${lin('Linhas', igNum(r.linhas), vigente ? igNum(v.linhas) : '—')}
      ${lin('Dados até', igData(r.cobreAte), vigente ? igData(v.cobreAte) : '—')}
      ${campo ? lin(campo[1], val(campo[0]), valV(campo[0])) : ''}
      <tr><td>Mudanças</td><td class="num" colspan="2">${igNum(r.novas || 0)} nova(s) · ${igNum(r.alteradas || 0)} alterada(s) · ${igNum(r.sairam || 0)} saíram</td></tr>
    </tbody></table></div>
    <fieldset class="ig-rev-escolha"><legend>Decisão</legend>
      <label><input type="radio" name="igRevDecisao" value="aprovar" checked onchange="document.getElementById('igRevMotivoBox').hidden = true"> <span><b>Aprovar</b>: esta importação passa a valer no lugar da vigente.</span></label>
      <label><input type="radio" name="igRevDecisao" value="descartar" onchange="document.getElementById('igRevMotivoBox').hidden = false"> <span><b>Descartar</b>: fica registrada como removida; a vigente continua valendo.</span></label>
    </fieldset>
    <div class="form-field" id="igRevMotivoBox" hidden><label for="igRevMotivo">Motivo do descarte</label><textarea id="igRevMotivo" rows="2" placeholder="Ex.: relatório exportado com filtro errado"></textarea></div>`;
}

// aba Importação automática · vm = { agenda, estado, verificacoes, edicao, podeEditar, proxima, salvando }
function htmlAbaAutomatica(vm){
  const a = vm.edicao, ed = vm.podeEditar, est = vm.estado;
  const dis = ed ? '' : ' disabled';
  const ult = vm.verificacoes[0];
  const resumoVer = x => {
    const p = [];
    if(x.importados) p.push(`<span class="ig-chip ok">${x.importados} importada(s)</span>`);
    if(x.revisao) p.push(`<span class="ig-chip alerta">${x.revisao} aguardando revisão</span>`);
    const soIdenticos = x.identicos && !x.importados && !x.revisao && !(x.erros || []).length;
    if(x.identicos) p.push(`<span class="ig-chip">${soIdenticos ? `todas idêntica(s), ignorada(s) · ${x.identicos}` : `${x.identicos} idêntica(s), ignorada(s)`}</span>`);
    if((x.erros || []).length) p.push(`<span class="ig-chip removido">${x.erros.length} erro(s)</span>`);
    // sem nenhum arquivo: nenhum e-mail novo do Tesouro Gerencial desde a verificação anterior
    return p.join(' ') || '<span class="ig-chip">nenhum e-mail novo</span>';
  };
  return `
    <div class="kpi-row ig-auto-cards">
      <div class="kpi-card"><div class="kpi-label">Situação</div><div class="kpi-value ig-auto-val">${vm.agenda.ativa ? 'Ativa' : 'Desativada'}</div>
        <div class="kpi-sub">${vm.agenda.ativa ? (vm.proxima ? `próxima verificação ${igDataHora(vm.proxima)}` : 'sem dia ou horário na agenda') : 'a caixa do GEDI não é verificada; o envio manual continua disponível'}</div></div>
      <div class="kpi-card"><div class="kpi-label">Última verificação</div><div class="kpi-value ig-auto-val">${ult ? igDataHora(ult.em) : '—'}</div>
        <div class="kpi-sub">${ult ? `${ult.motivo === 'pedido' ? 'pedida na aplicação' : 'pela agenda'} · ${ult.emails || 0} e-mail(s) novo(s)` : 'ainda não houve verificação'}</div></div>
      <div class="kpi-card"><div class="kpi-label">Conta que importa</div><div class="kpi-value ig-auto-val">Caixa do GEDI</div>
        <div class="kpi-sub">registrada nas importações como “${IG_AUTOMATICA_POR}”${est && est.versao ? ` · processamento v${escapeHtml(est.versao)}` : ''}</div></div>
    </div>

    <h3 class="ig-h3 pan-sec">Agenda</h3>
    <div class="panel ig-agenda">
      <label class="ig-interruptor"><input type="checkbox" role="switch" ${a.ativa ? 'checked' : ''}${dis} onchange="igAutoAtivar(this.checked)"><span class="ig-interruptor-trilho" aria-hidden="true"></span>
        <span><b>Importação automática ${a.ativa ? 'ativa' : 'desativada'}</b><small>Desativada, a conta do GEDI não lê a caixa de e-mail e nada é importado automaticamente.</small></span></label>
      <div class="ig-agenda-linha"><div class="ig-agenda-rot" id="igDiasRot">Dias da semana</div>
        <div class="ig-dias" role="group" aria-labelledby="igDiasRot">${DIAS_SEMANA.map((d, i) => `<button type="button" class="ig-dia" aria-pressed="${a.dias.includes(i)}"${dis} onclick="igAutoDia(${i})">${d}</button>`).join('')}</div></div>
      <div class="ig-agenda-linha"><div class="ig-agenda-rot" id="igHorRot">Horários</div>
        <div class="ig-horarios" role="group" aria-labelledby="igHorRot">${a.horarios.map(h => `<span class="ig-hora">${h}${ed ? `<button type="button" onclick="igAutoRemoverHora('${h}')" aria-label="Remover o horário ${h}">×</button>` : ''}</span>`).join('') || '<span class="muted">nenhum horário</span>'}
          ${ed && a.horarios.length < 6 ? `<span class="ig-hora-nova"><label class="sr-only" for="igNovaHora">Novo horário</label><input type="time" id="igNovaHora" step="900" value="13:00"><button type="button" class="acao-btn secundario" onclick="igAutoAdicionarHora()">Adicionar horário</button></span>` : ''}</div></div>
      <p class="form-nota">Horário de Brasília. A verificação acontece até 15 minutos depois do horário marcado. Se a submissão passar a chegar uma vez por semana, basta deixar os horários: em cada verificação o GEDI importa só o que chegou de novo.</p>
      ${ed ? `<div class="ig-agenda-acoes">
        <button type="button" class="acao-btn" onclick="igAutoSalvar()"${vm.mudou ? '' : ' disabled'}>${vm.salvando ? 'Salvando…' : 'Salvar agenda'}</button>
        <button type="button" class="acao-btn secundario" onclick="igAutoVerificarAgora()"${vm.agenda.pedido ? ' disabled' : ''}>${vm.agenda.pedido ? `Verificação pedida em ${igDataHora(vm.agenda.pedido.em)}` : 'Verificar agora'}</button>
      </div>` : '<p class="form-nota">Só o administrador altera a agenda.</p>'}
      ${vm.agenda.atualizadoEm ? `<p class="form-nota muted">Agenda alterada em ${igDataHora(vm.agenda.atualizadoEm)}.</p>` : ''}
    </div>

    <h3 class="ig-h3 pan-sec">Como a importação automática decide</h3>
    <ul class="ig-lista ig-regras">
      <li>Lê só as submissões do Tesouro Gerencial que chegam ao e-mail do GEDI, abre o zip e reconhece cada relatório pelas colunas, com o <b>mesmo processamento do envio manual</b>.</li>
      <li>Arquivo idêntico a uma importação já feita (automática ou manual) é <b>ignorado</b>.</li>
      <li>Diferenças fortes em relação à importação vigente deixam a importação <b>aguardando revisão</b>: mais de ${LIMITES_REVISAO.sairamPct}% das linhas deixaram de vir, o total caiu mais de ${LIMITES_REVISAO.quedaPct}% ou os dados são de antes da vigente.</li>
      <li>Toda importação guarda quem a fez: o e-mail de quem enviou (manual) ou “${IG_AUTOMATICA_POR}” (automática); o histórico fica na auditoria.</li>
    </ul>

    <h3 class="ig-h3 pan-sec">Últimas verificações</h3>
    <div class="panel"><table class="ig-verif">
      <thead><tr><th>Quando</th><th>Por quê</th><th class="num th-center">E-mails novos</th><th class="num th-center">Arquivos</th><th>Resultado</th></tr></thead>
      <tbody>${vm.verificacoes.map(x => `<tr>
        <td>${igDataHora(x.em)}</td><td>${x.motivo === 'pedido' ? 'pedida na aplicação' : 'agenda'}</td>
        <td class="num">${igNum(x.emails || 0)}</td><td class="num">${igNum(x.arquivos || 0)}</td>
        <td>${resumoVer(x)}${(x.erros || []).length ? `<div class="fase-pct" style="font-family:inherit;">${x.erros.map(escapeHtml).join('; ')}</div>` : ''}</td></tr>`).join('')
        || `<tr><td colspan="5" class="muted" style="padding:24px 26px;">Nenhuma verificação ainda.</td></tr>`}</tbody>
    </table></div>`;
}

/* ---------------- tela Balanço ---------------- */
// vm = { m (modeloBalanco), f, ano, vNc, vEx, vDot, sistemico }
function htmlBalanco(vm){
  const { m, f, ano, vNc, vEx, vDot, sistemico } = vm, t = m.tot;
  const sinal = v => Math.abs(v) < 0.005 ? '<span class="muted">—</span>' : `<span class="${v < 0 ? 'ru-menos' : 'ru-mais'}">${v > 0 ? '+' : ''}${igValor(v)}</span>`;
  const traco = '<span class="muted">—</span>';
  const fonte = `${m.peca ? `Previsto: ${escapeHtml(m.peca.nome || PECA_TIPOS[m.peca.tipo] || 'peça')} (versão ${m.peca.numero})` : 'Sem peça orçamentária publicada: o previsto fica em branco'} · créditos até ${igData(vNc.resumo.cobreAte)}${vEx ? ` · execução até ${igData(vEx.resumo.cobreAte)}` : ' · sem execução importada'}${vDot ? ` · dotação até ${igData(vDot.resumo.cobreAte)}` : ''} · valores em R$`;
  const opAcoes = m.acoes.map(a => ({ valor: a, texto: `${a} · ${descricaoAcao(a).slice(0, 70) || 'sem nome nos relatórios importados'}` }));
  return `
    <div class="aviso-box${m.peca ? ' discreto' : ''}"><span>${fonte}${!sistemico ? '<br>A linha da Reitoria precisa da dotação, que só aparece na visão sistêmica.' : ''}</span></div>
    ${m.pendentes.length ? `<div class="aviso-box ru-pendentes"><span>${m.pendentes.length} demanda(s) com mais de uma unidade beneficiada sem a distribuição por unidade beneficiada. A execução delas fica com quem executou até a distribuição ser informada.
      ${planejaDemandas() ? `<button type="button" class="link-tabela" onclick="IG.aba = 'associacoes'; switchPage('integracoes')">Revisar em Demandas × empenhos →</button>` : ''}</span></div>` : ''}
    <div class="filter-bar">
      <div class="filter-field"><label for="igRuTipo">Tipo de receita</label><select id="igRuTipo" onchange="igFiltro('ru', 'tipo', this.value)">${Object.entries(TIPOS_RECEITA).map(([k, n]) => `<option value="${k}"${f.tipo === k ? ' selected' : ''}>${escapeHtml(n)}</option>`).join('')}</select></div>
      <div class="filter-field filter-field-largo"><label for="igRuAcoes">Ações do orçamento</label>${htmlCombo({ id: 'igRuAcoes', opcoes: opAcoes, valor: f.acoes, multiplo: true, aoMudar: 'igRuAcoes', placeholder: 'Digite o código ou parte do nome para incluir ações…' })}</div>
      <button type="button" class="filter-clear" onclick="igLimparBalanco()">Limpar filtros</button>
    </div>
    <div class="panel ig-rolagem"><table class="ig-ugs ru-tabela">
      <thead><tr><th>Unidade</th><th class="num th-center">Previsto (LOA)</th><th class="num th-center">Recebido</th><th class="num th-center">Saiu</th>
        <th class="num th-center">Líquido</th><th class="num th-center">Diferença</th><th class="num th-center">Executado em benefício</th><th class="num th-center">% do líquido</th></tr></thead>
      <tbody>${m.linhas.map(r => `<tr>
        <td><b>${escapeHtml(r.u.nome)}</b></td>
        <td class="num">${r.previsto ? igValor(r.previsto) : traco}</td>
        <td class="num">${igValor(r.recebido)}</td>
        <td class="num">${r.saiu ? igValor(r.saiu) : traco}</td>
        <td class="num"><b>${igValor(r.liquido)}</b></td>
        <td class="num">${m.peca ? sinal(r.diferenca) : traco}</td>
        <td class="num">${igValor(r.executado)}</td>
        <td class="num">${r.liquido >= 0.005 ? `${Math.round(r.executado / r.liquido * 100)}%` : traco}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${igValor(t.previsto)}</td><td class="num">${igValor(t.recebido)}</td><td class="num">${igValor(t.saiu)}</td>
        <td class="num">${igValor(t.liquido)}</td><td class="num">${m.peca ? igValor(t.diferenca) : '—'}</td><td class="num">${igValor(t.executado)}</td>
        <td class="num">${t.liquido >= 0.005 ? `${Math.round(t.executado / t.liquido * 100)}%` : '—'}</td></tr></tfoot>
    </table></div>
    <div class="form-nota ig-nota"><ul class="ig-lista">
      <li><b>Previsto (LOA):</b> a distribuição da LOA na Peça Orçamentária (a versão aprovada mais recente).</li>
      <li><b>Recebido:</b> as notas de crédito recebidas (a parte da LOA, os reforços da Reitoria, destaques de outros órgãos) e o que outra unidade executou em benefício desta (ex.: a Reitoria empenhando para Pedras de Fogo). Na Reitoria, também o que chega ao IFPB: a dotação atualizada (LOA, suplementações e demais créditos adicionais).</li>
      <li><b>Saiu:</b> as notas de crédito concedidas (devoluções, repasses, destaques a outros órgãos) e o que a unidade executou em benefício de outra.</li>
      <li><b>Diferença:</b> líquido − previsto. Positiva: a unidade ficou com mais do que a LOA previa.</li>
      <li><b>Executado em benefício:</b> empenhado no exercício. Com demanda ligada à NE (ID do GEDI na descrição ou o mesmo processo), conta para a beneficiada; se a demanda tem várias beneficiadas, pela distribuição por unidade beneficiada (sem ela, fica com quem executou). Sem demanda, conta para a unidade da UGR ou, sem ela, para quem executou${m.semUnidade >= 0.005 ? ` (${igValor(m.semUnidade)} sem unidade cadastrada)` : ''}.</li>
      <li>Sem pessoal, benefícios e dívida, como no Panorama.</li>
    </ul></div>`;
}

/* ---------------- aba Demandas × empenhos ---------------- */
// vm = { pend: [{ e, d, via }], ajustes: [{ d, a: [{ tipo, ne, texto }] }], ano, v, porNE }
function htmlAssociacoes(vm){
  const { pend, ajustes, ano, v } = vm;
  const demanda = d => `<button type="button" class="link-tabela" onclick="verDespesa('${escapeAttr(d.docId)}')"><b>${escapeHtml(d.id || '')}</b></button>
    <div class="fase-pct" style="font-family:inherit;">${escapeHtml(d.descricao)} · ${fmtBRL(d.valor)}</div>`;
  return `
    <p class="form-nota ig-nota" style="margin-top:0;">A cada importação da execução, o GEDI procura os empenhos das demandas priorizadas — pelo ID do GEDI na descrição da NE ou pelo mesmo processo. Confirme o que for da demanda (o valor do empenho fica guardado para conferência) ou rejeite (não volta a ser sugerido). Execução até ${igData(v.resumo.cobreAte)}.</p>
    <h3 class="ig-h3 ig-sec">Associações encontradas para revisar</h3>
    ${pend.length ? `<div class="result-count">${pend.length} associação(ões) · <button type="button" class="link-tabela" onclick="igConfirmarTodasAssoc()">Confirmar todas</button></div>
    <div class="panel ig-rolagem"><table class="ig-ugs as-tabela sem-ordenacao">
      <thead><tr><th>Empenho</th><th class="num th-center">Empenhado</th><th>Demanda</th><th>Encontrada por</th><th></th></tr></thead>
      <tbody>${pend.map((p, i) => `<tr>
        <td><button type="button" class="link-tabela" onclick="igVerNE('${escapeAttr(p.e.ne)}')"><b>${escapeHtml(TG.numeroCurtoNE(p.e.ne))}</b></button>
          <div class="fase-pct" style="font-family:inherit;">${escapeHtml((x => x ? nomeUnidade(x) : `UG ${p.e.ug}`)(unidadeDaExecucao(p.e.ug, p.e.ugr, ano).unidade))}${p.e.descricao ? ` · ${escapeHtml(String(p.e.descricao).slice(0, 90))}${String(p.e.descricao).length > 90 ? '…' : ''}` : ''}</div></td>
        <td class="num">${fmtBRLCell(p.e.empenhado)}</td>
        <td>${demanda(p.d)}</td>
        <td>${escapeHtml(p.via)}</td>
        <td class="as-acoes"><button type="button" class="linha-btn destaque" onclick="igConfirmarAssoc(${i})">Confirmar</button> <button type="button" class="linha-btn perigo" onclick="igRejeitarAssoc(${i})">Rejeitar</button></td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="muted">Nenhuma associação nova para revisar.</p>'}
    <h3 class="ig-h3 ig-sec">Demandas que precisam de ajuste</h3>
    ${ajustes.length ? `<div class="result-count">${ajustes.length} demanda(s) de ${ano}: o empenho mudou de valor, a distribuição por unidade beneficiada falta ou não bate com o empenhado. Nada é bloqueado; ajuste quando puder.</div>
    <div class="panel ig-rolagem"><table class="ig-ugs as-tabela sem-ordenacao">
      <thead><tr><th>Demanda</th><th>O que ajustar</th><th></th></tr></thead>
      <tbody>${ajustes.map(r => `<tr>
        <td>${demanda(r.d)}</td>
        <td><ul class="ig-lista">${r.a.map(x => `<li>${escapeHtml(x.texto)}${x.tipo === 'ne' && x.ne ? ` <button type="button" class="link-tabela" onclick="igConferirAssoc('${escapeAttr(r.d.docId)}', '${escapeAttr(x.ne)}')">conferido: aceitar o valor atual</button>` : ''}</li>`).join('')}</ul></td>
        <td class="as-acoes">${r.a.some(x => x.tipo === 'distribuicao') ? `<button type="button" class="linha-btn destaque" onclick="abrirAnalise('${escapeAttr(r.d.docId)}')">Distribuir</button>` : ''}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="muted">Nenhuma demanda precisa de ajuste.</p>'}`;
}

/* v6.51.1 · lembrete da virada do ano: os relatórios do Tesouro Gerencial filtrados pelo ano que ainda trazem o anterior */
const tgListaAnoNovo = (pend, ano) => `<ul>${pend.map(p => `<li><b>${escapeHtml(p.nome)}</b> · ${p.tipo === 'contratosId' ? `acrescente ${ano} à lista de anos` : `troque ${escapeHtml(p.filtro)} para ${ano}`}</li>`).join('')}</ul>`;
function htmlTgAvisoAnoNovo(pend, ano){
  return `<div class="cg-modal-fundo" id="tgAvisoAno" role="dialog" aria-modal="true" aria-labelledby="tgAvisoAnoTit">
    <div class="cg-modal">
      <p class="cg-modal-sobre">Tesouro Gerencial · início de ${ano}</p>
      <h2 id="tgAvisoAnoTit">Atualize o ano dos relatórios</h2>
      <p>Estes relatórios são exportados com o filtro do ano e ainda trazem ${ano - 1}. No Tesouro Gerencial, troque o ano nos relatórios agendados:</p>
      ${tgListaAnoNovo(pend, ano)}
      <p class="muted">Os dados de ${ano - 1} continuam no GEDI (escolha o exercício no alto da tela). Nos primeiros dias o relatório de ${ano} pode vir vazio, até os primeiros lançamentos. O aviso aparece a cada acesso até chegar a primeira importação de ${ano} de cada um. O "Compromissos a pagar" não tem filtro de ano.</p>
      <div class="cg-modal-acoes"><button type="button" class="acao-btn" onclick="tgFecharAvisoAno(true)">Ver as importações</button><button type="button" class="acao-btn secundario" onclick="tgFecharAvisoAno(false)">Fechar e continuar</button></div>
    </div></div>`;
}
const htmlTgFaixaAnoNovo = (pend, ano) => `<div class="aviso-box tg-ano-novo"><div><b>Início de ${ano}: atualize o ano dos relatórios do Tesouro Gerencial.</b> Ainda trazem ${ano - 1}:${tgListaAnoNovo(pend, ano)}</div></div>`;

/* v6.52 · faixa da tela quando falta a importação de um relatório do Tesouro Gerencial no exercício escolhido */
function htmlAvisoFaltaTG(falta, ano, anoNovo, importa){
  const nomes = falta.map(t => `“${(TG.RELATORIOS_TG[t] || {}).nome || t}”`);
  const lista = nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0];
  const semAno = falta.length === 1 && falta[0] === 'compromissos';
  return `<div class="aviso-box aviso-falta-tg" role="status"><span>
    <b>Falta a importação ${falta.length > 1 ? 'dos relatórios' : 'do relatório'} ${escapeHtml(lista)}${semAno ? '' : ` de ${ano}`}.</b> Os valores desta tela que ${falta.length > 1 ? 'dependem deles' : 'dependem dele'} ficam vazios ou incompletos.${anoNovo ? ` No início do ano, confira se os relatórios agendados no Tesouro Gerencial já estão com o filtro de ${ano}.` : ''}
    ${importa ? ' <button type="button" class="link-tabela" onclick="IG.aba = \'importacoes\'; switchPage(\'integracoes\')">Ver as importações</button>' : ' Fale com quem importa os relatórios na DPI.'}
  </span></div>`;
}

