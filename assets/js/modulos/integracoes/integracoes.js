/* ================= Integrações · Tesouro Gerencial =================
 * Tela única com abas: Importações (situação e histórico), Enviar arquivo, Dotação,
 * Notas de crédito e Como funciona. A leitura dos arquivos fica em tg-leitor.js (TG);
 * a gravação, em Repo.integracoes.
 */
const IG = {
  aba: 'importacoes',
  ano: null,
  lotes: null, carregando: false, erro: '',
  linhas: {},            // cache: loteId → registros
  previa: null,          // arquivo lido e conferido, aguardando confirmação
  lendo: false,
  dot: { todas: false, acao: '', tipoTempo: '' },
  nc: { acao: '', ug: '', externos: true },
};
const IG_MANTER_LINHAS = 10;   // importações por relatório e exercício que guardam as linhas

const podeImportarTG = () => temPerfil(P_ADMIN)
  || (temPerfil(['gestor_orcamento']) && !!(ESCOPOS_ATUAIS.gestor_orcamento && ESCOPOS_ATUAIS.gestor_orcamento.todas));

const igData = iso => iso ? iso.split('-').reverse().join('/') : '—';
const igDataHora = d => d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const igNum = v => (Number(v) || 0).toLocaleString('pt-BR');
const igBRL = v => fmtBRL(Number(v) || 0);
const igCel = v => Math.abs(Number(v) || 0) < 0.005 ? '<span class="muted">—</span>' : fmtBRLCell(v);

/* ---------------- carga ---------------- */
async function carregarLotesTG(forcar){
  if(IG.carregando || (IG.lotes && !forcar)) return;
  IG.carregando = true; IG.erro = '';
  try { IG.lotes = await Repo.integracoes.listarLotes(); }
  catch(e){ console.error(e); IG.erro = traduzirErro(e); IG.lotes = IG.lotes || []; }
  IG.carregando = false;
  if(IG.ano === null) IG.ano = anosTG()[0] || new Date().getFullYear();
  renderIntegracoes();
}
const anosTG = () => [...new Set((IG.lotes || []).map(l => l.ano))].sort((a, b) => b - a);
// importação em vigor: a mais recente ativa, com as linhas guardadas
function loteVigente(tipo, ano){
  return (IG.lotes || []).find(l => l.tipo === tipo && l.ano === ano && l.status === 'ativo' && !l.partesDescartadas) || null;
}
async function linhasDoLote(lote){
  if(!lote) return [];
  if(!IG.linhas[lote.id]){
    const textos = await Repo.integracoes.lerPartes(lote.id);
    IG.linhas[lote.id] = TG.expandir(lote.tipo, textos, lote.nomes);
  }
  return IG.linhas[lote.id];
}

/* ---------------- tela ---------------- */
function renderIntegracoes(){
  const el = document.getElementById('contentIntegracoes');
  if(!el || !podeVerPagina('integracoes')) return;
  if(!IG.lotes){ el.innerHTML = estadoCarregando('Carregando as importações…'); carregarLotesTG(); return; }
  if(IG.aba === 'enviar' && !podeImportarTG()) IG.aba = 'importacoes';
  const abas = [
    ['importacoes', 'Importações'],
    ...(podeImportarTG() ? [['enviar', 'Enviar arquivo']] : []),
    ['dotacao', 'Dotação'],
    ['nc', 'Notas de crédito'],
    ['como', 'Como funciona'],
  ];
  el.innerHTML = `
    <div class="ig-cab">
      <div class="seg" role="tablist" aria-label="Seções da integração">${abas.map(([id, rot]) =>
        `<button type="button" role="tab" class="seg-b${IG.aba === id ? ' ativa' : ''}" aria-selected="${IG.aba === id}" onclick="irAbaTG('${id}')">${rot}</button>`).join('')}</div>
      ${['dotacao', 'nc'].includes(IG.aba) && anosTG().length ? `<div class="filter-field ig-ano"><label for="igAno">Exercício</label>
        <select id="igAno" onchange="IG.ano=parseInt(this.value,10); renderIntegracoes()">${anosTG().map(a => `<option value="${a}"${a === IG.ano ? ' selected' : ''}>${a}</option>`).join('')}</select></div>` : ''}
    </div>
    ${IG.erro ? `<div class="aviso-caixa aviso-ajuste"><strong>Não foi possível ler as importações</strong><p>${escapeHtml(IG.erro)}</p></div>` : ''}
    <div id="igCorpo"></div>`;
  const corpo = document.getElementById('igCorpo');
  ({ importacoes: abaImportacoes, enviar: abaEnviar, dotacao: abaDotacao, nc: abaNC, como: abaComo })[IG.aba](corpo);
}
function irAbaTG(aba){ IG.aba = aba; renderIntegracoes(); }

/* ---------------- aba: importações ---------------- */
function diasUteisDesde(iso){
  if(!iso) return null;
  const d = new Date(iso + 'T12:00:00'), hoje = new Date(); hoje.setHours(12, 0, 0, 0);
  let n = 0;
  for(const x = new Date(d); x < hoje; x.setDate(x.getDate() + 1)){ const w = x.getDay(); if(x > d && w !== 0 && w !== 6) n++; }
  return n;
}
function cartaoSituacao(tipo){
  const rel = TG.RELATORIOS_TG[tipo];
  const anoRef = anosTG()[0];
  const v = anoRef ? loteVigente(tipo, anoRef) : null;
  if(!v) return `<div class="kpi-card ig-sit"><div class="kpi-label">${rel.nome}</div><div class="ig-sit-v">Nenhuma importação</div>
    <div class="kpi-sub">${podeImportarTG() ? 'Envie o arquivo na aba “Enviar arquivo”.' : 'Aguardando o primeiro envio.'}</div></div>`;
  const atraso = diasUteisDesde(v.resumo.cobreAte);
  const emDia = atraso !== null && atraso <= 1;
  return `<div class="kpi-card ig-sit">
    <div class="kpi-label">${rel.nome} · ${v.ano}</div>
    <div class="ig-sit-v">Dados até ${igData(v.resumo.cobreAte)}</div>
    <div class="kpi-sub"><span class="ig-chip ${emDia ? 'ok' : 'alerta'}">${emDia ? 'Em dia' : `Atrasado: ${atraso} ${atraso === 1 ? 'dia útil' : 'dias úteis'} sem dados novos`}</span></div>
    <div class="kpi-sub">Importado em ${igDataHora(v.em)} · ${v.origem === 'email' ? 'e-mail' : 'envio manual'} · ${igNum(v.resumo.linhas)} linhas</div>
  </div>`;
}
function situacaoLote(l){
  if(l.status === 'removido') return `<span class="ig-chip removido">Removida</span>`;
  const v = loteVigente(l.tipo, l.ano);
  if(v && v.id === l.id) return `<span class="ig-chip ok">Vigente</span>`;
  return `<span class="ig-chip">Substituída</span>`;
}
function abaImportacoes(el){
  const lotes = IG.lotes || [];
  el.innerHTML = `
    <div class="kpi-row ig-sits">${cartaoSituacao('dotacao')}${cartaoSituacao('nc')}</div>
    <div class="aviso-caixa ig-info"><strong>Como os arquivos chegam</strong>
      <p>Por enquanto, os relatórios do Tesouro Gerencial são enviados aqui, na aba “Enviar arquivo”. A leitura automática das submissões que chegam ao e-mail do GEDI vem numa próxima etapa e vai usar exatamente o mesmo processamento; o envio manual continua disponível para forçar uma atualização.</p></div>
    <div class="result-count">${lotes.length} importação(ões) registrada(s)</div>
    <div class="panel"><table class="tabela-cartoes ig-hist">
      <thead><tr><th>Recebido em</th><th>Relatório</th><th class="th-center">Exercício</th><th>Arquivo</th><th class="num th-center">Linhas</th><th>Mudanças</th><th class="th-center">Dados até</th><th class="th-center">Situação</th><th class="th-center">Ações</th></tr></thead>
      <tbody>${lotes.map(l => {
        const r = l.resumo || {};
        const mud = r.primeira ? 'primeira importação' : [r.novas ? `${igNum(r.novas)} nova(s)` : '', r.alteradas ? `${igNum(r.alteradas)} alterada(s)` : '', r.sairam ? `${igNum(r.sairam)} saíram` : ''].filter(Boolean).join(' · ') || 'nenhuma';
        return `<tr class="${l.status === 'removido' ? 'linha-inativa' : ''}">
          <td>${igDataHora(l.em)}<div class="fase-pct" style="font-family:inherit;">${l.origem === 'email' ? 'por e-mail' : 'envio manual'}</div></td>
          <td>${TG.RELATORIOS_TG[l.tipo] ? TG.RELATORIOS_TG[l.tipo].nome : l.tipo}</td>
          <td style="text-align:center;">${l.ano}</td>
          <td class="desc-cell ig-arq">${escapeHtml(l.arquivo)}${l.status === 'removido' && l.motivo ? `<div class="fase-pct" style="font-family:inherit;">Motivo da remoção: ${escapeHtml(l.motivo)}</div>` : ''}${l.partesDescartadas ? `<div class="fase-pct" style="font-family:inherit;">Linhas descartadas (importação antiga); o resumo foi mantido.</div>` : ''}</td>
          <td class="num">${igNum(r.linhas)}</td>
          <td>${mud}</td>
          <td style="text-align:center;">${igData(r.cobreAte)}</td>
          <td style="text-align:center;">${situacaoLote(l)}</td>
          <td><div class="linha-acoes">${podeImportarTG() && l.status === 'ativo' ? `<button class="linha-btn perigo" onclick="pedirRemocaoTG('${escapeAttr(l.id)}')">Remover</button>` : ''}</div></td>
        </tr>`;
      }).join('') || `<tr><td colspan="9" class="muted" style="padding:24px 26px;">Nenhuma importação ainda.</td></tr>`}</tbody>
    </table></div>`;
}
function pedirRemocaoTG(id){
  const l = (IG.lotes || []).find(x => x.id === id);
  if(!l) return;
  const v = loteVigente(l.tipo, l.ano);
  const anterior = (IG.lotes || []).find(x => x.tipo === l.tipo && x.ano === l.ano && x.status === 'ativo' && !x.partesDescartadas && x.id !== l.id);
  abrirFormModal({
    titulo: `Remover a importação de ${igDataHora(l.em)}`,
    corpo: `<p class="form-nota">${TG.RELATORIOS_TG[l.tipo].nome} ${l.ano} · ${escapeHtml(l.arquivo)}.
      ${v && v.id === l.id ? (anterior ? `Esta é a importação vigente: ao remover, volta a valer a de ${igDataHora(anterior.em)}.` : 'Esta é a única importação com linhas: ao remover, o GEDI fica sem dados deste relatório até o próximo envio.') : 'Esta importação já foi substituída; remover só a marca no histórico.'}
      Nada é apagado: a importação fica no histórico como removida.</p>
      <div class="form-grid"><div class="form-field span-2"><label for="igMotivo">Motivo da remoção</label><textarea id="igMotivo" maxlength="500" placeholder="Ex.: arquivo exportado com o filtro de ano errado"></textarea></div></div>`,
    textoSalvar: 'Remover importação',
    aoSalvar: async () => {
      const motivo = document.getElementById('igMotivo').value.trim();
      if(motivo.length < 5) throw new Error('Escreva o motivo da remoção (pelo menos 5 caracteres).');
      await Repo.integracoes.remover(id, motivo);
      fecharFormModal();
      mostrarToast('Importação removida.');
      await carregarLotesTG(true);
    },
  });
}

/* ---------------- pendências de cadastro (UG e UGR) ----------------
 * Cada linha é atribuída a uma unidade pela UG executora (vigente no exercício) ou pela UGR.
 * O que não tem correspondência vira aviso, com cadastro já preenchido para o administrador. */
const jsArg = o => JSON.stringify(o).replace(/'/g, '\\u0027').replace(/</g, '\\u003c');
const nomeLimpoUG = n => toTitleCasePt(String(n || '').replace(/^IFPB\s*-\s*(CAMPUS\s+(AVANCADO\s+)?)?/i, '').trim());
function pendenciasCadastroTG(linhas, ano){
  const ugs = new Map(), ugrs = new Map();
  linhas.forEach(l => {
    if(l.ug && !ugs.has(l.ug)) ugs.set(l.ug, l.ugNome);
    if(l.ugr && !ugrs.has(l.ugr)) ugrs.set(l.ugr, { nome: l.ugrNome, ug: l.ug });
  });
  const r = { semUnidade: [], foraDoAno: [], ugrs: [] };
  ugs.forEach((nome, ug) => {
    const cad = TABELAS.unidades.find(u => u.ug === ug);
    if(!cad) r.semUnidade.push({ ug, nome });
    else if(!vigenteNoAno(cad, ano)) r.foraDoAno.push({ ug, nome, unidade: cad });
  });
  ugrs.forEach((x, ugr) => { if(!TABELAS.ugrs.some(c => c.codigo === ugr)) r.ugrs.push({ ugr, nome: x.nome, ug: x.ug }); });
  r.total = r.semUnidade.length + r.foraDoAno.length + r.ugrs.length;
  return r;
}
function htmlPendenciasTG(linhas, ano, contexto){
  if(!TABELAS_CARREGADAS.unidades || !TABELAS_CARREGADAS.ugrs) return '';
  const p = pendenciasCadastroTG(linhas, ano);
  if(!p.total) return '';
  const adm = temPerfil(P_ADMIN);
  const origem = escapeAttr(`Encontrada na importação de ${contexto} (${ano}).`);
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
// cadastros que mudam a atribuição: redesenha a tela, se aberta e sem formulário por cima
aoMudarDadosRegistrar(['unidades', 'ugrs'], () => {
  if(typeof paginaAtual !== 'undefined' && paginaAtual === 'integracoes' && IG.lotes && !(typeof formularioAberto === 'function' && formularioAberto())) renderIntegracoes();
});

/* ---------------- aba: enviar arquivo ---------------- */
function abaEnviar(el){
  const p = IG.previa;
  el.innerHTML = `
    <div class="panel ig-envio">
      <label class="ig-soltar" for="igArquivo" id="igSoltar">
        <input type="file" id="igArquivo" accept=".csv,.txt,text/csv" onchange="lerArquivoTG(this.files[0])">
        <b>${IG.lendo ? 'Lendo o arquivo…' : 'Escolha ou arraste o CSV exportado do Tesouro Gerencial'}</b>
        <small>Relatórios aceitos: ${Object.values(TG.RELATORIOS_TG).map(r => r.nome).join(' e ')}. O GEDI reconhece o relatório pelas colunas.</small>
      </label>
    </div>
    <div id="igPrevia">${p ? htmlPrevia(p) : ''}</div>`;
  const z = document.getElementById('igSoltar');
  ['dragover', 'dragenter'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.add('sobre'); }));
  ['dragleave', 'drop'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.remove('sobre'); }));
  z.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if(f) lerArquivoTG(f); });
}
async function digitalSHA256(buffer){
  const h = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function lerArquivoTG(arquivo){
  if(!arquivo) return;
  IG.lendo = true; IG.previa = null; renderIntegracoes();
  try {
    const buffer = await arquivo.arrayBuffer();
    const r = TG.lerRelatorio(buffer);
    r.arquivo = arquivo.name; r.tamanho = arquivo.size;
    r.digital = await digitalSHA256(buffer);
    if(!r.erros.length){
      const vig = loteVigente(r.tipo, r.ano);
      r.vigente = vig;
      r.identico = !!(vig && vig.digital === r.digital);
      r.conferencia = TG.conferir(r.tipo, r.linhas, vig ? await linhasDoLote(vig) : []);
      r.anoNovo = !vig;
    }
    IG.previa = r;
  } catch(e){
    console.error(e);
    IG.previa = { erros: [`Não foi possível ler o arquivo: ${traduzirErro(e)}`], avisos: [], linhas: [], arquivo: arquivo.name };
  }
  IG.lendo = false;
  renderIntegracoes();
}
function tabelaAmostra(tipo, itens, alterada){
  const max = 100, lista = itens.slice(0, max);
  if(!lista.length) return '<p class="muted">Nenhuma.</p>';
  const cab = tipo === 'nc'
    ? '<th>Dia</th><th>Documento</th><th>UG executora</th><th>Ação · PO · RP</th><th>Conta</th><th class="num th-center">Valor</th>'
    : '<th>Dia</th><th>Evento</th><th>Ação · PO · RP</th><th class="num th-center">Inicial</th><th class="num th-center">Suplementar</th><th class="num th-center">Canc./reman.</th><th class="num th-center">Indisponível</th>';
  const linha = l => tipo === 'nc'
    ? `<td>${igData(l.dia)}</td><td class="mono">${escapeHtml(l.documento)}</td><td>${escapeHtml(l.ugNome || l.ug)}</td><td>${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}</td><td>${escapeHtml(l.contaNome || l.conta)}</td><td class="num">${fmtBRLCell(l.valor)}</td>`
    : `<td>${igData(l.dia)}</td><td>${escapeHtml(`${l.evento} ${l.eventoNome}`)}</td><td>${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}</td><td class="num">${igCel(l.inicial)}</td><td class="num">${igCel(l.suplementar)}</td><td class="num">${igCel(l.cancelada)}</td><td class="num">${igCel(l.indisponivel)}</td>`;
  return `<div class="panel ig-amostra"><table><thead><tr>${alterada ? '<th></th>' : ''}${cab}</tr></thead><tbody>${lista.map(x => alterada
      ? `<tr class="ig-antes"><td>antes</td>${linha(x.antes)}</tr><tr><td>agora</td>${linha(x.depois)}</tr>`
      : `<tr>${linha(x)}</tr>`).join('')}</tbody></table></div>
    ${itens.length > max ? `<p class="muted">Mostrando ${max} de ${igNum(itens.length)}.</p>` : ''}`;
}
function htmlPrevia(p){
  const lista = (titulo, itens, cls) => itens.length ? `<div class="aviso-caixa ${cls}"><strong>${titulo}</strong><ul class="ig-lista">${itens.map(i => `<li>${escapeHtml(i)}</li>`).join('')}</ul></div>` : '';
  if(p.erros && p.erros.length) return `
    <div class="panel ig-res"><h3 class="ig-h3">${escapeHtml(p.arquivo || 'Arquivo')}: não dá para importar</h3>
      ${lista('O que precisa ser corrigido', p.erros, 'aviso-ajuste')}
      <p class="muted">Confira o relatório na aba “Como funciona”: lá estão as colunas e as métricas esperadas.</p></div>`;
  const rel = TG.RELATORIOS_TG[p.tipo], c = p.conferencia;
  const tot = p.tipo === 'nc'
    ? `${igNum(new Set(p.linhas.map(l => l.documento)).size)} notas de crédito`
    : `dotação atualizada de ${igBRL(p.linhas.reduce((s, l) => s + TG.atualizada(l), 0))}`;
  const botoes = p.identico
    ? `<button class="acao-btn secundario" onclick="IG.previa=null; renderIntegracoes()">Escolher outro arquivo</button>`
    : `<button class="acao-btn secundario" onclick="IG.previa=null; renderIntegracoes()">Cancelar</button>
       <button class="acao-btn" id="igConfirmar" onclick="confirmarImportacaoTG()">${c.novas.length || c.alteradas.length || c.sairam.length || p.anoNovo ? 'Importar' : 'Importar mesmo assim'}</button>`;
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
      ${lista('Avisos', p.avisos, 'aviso-cancelada')}
      ${htmlPendenciasTG(p.linhas, p.ano, rel.nome.toLowerCase())}
      ${p.identico ? `<div class="aviso-caixa aviso-cancelada"><strong>Este arquivo é idêntico ao da importação vigente</strong><p>Ele já foi importado em ${igDataHora(p.vigente.em)}. Não há nada a atualizar.</p></div>` : `
      <h4 class="ig-h4">Conferência com ${p.vigente ? `a importação vigente (${igDataHora(p.vigente.em)})` : 'o que já está no GEDI'}</h4>
      ${p.anoNovo ? `<p class="form-nota">Primeira importação de ${rel.nome.toLowerCase()} para ${p.ano}: todas as linhas entram como novas.</p>` : ''}
      <div class="kpi-row ig-conf">
        <div class="kpi-card"><div class="kpi-label">Novas</div><div class="kpi-value">${igNum(c.novas.length)}</div><div class="kpi-sub">não estavam na importação vigente</div></div>
        <div class="kpi-card"><div class="kpi-label">Alteradas</div><div class="kpi-value">${igNum(c.alteradas.length)}</div><div class="kpi-sub">mesma chave, valor diferente</div></div>
        <div class="kpi-card"><div class="kpi-label">Saíram</div><div class="kpi-value">${igNum(c.sairam.length)}</div><div class="kpi-sub">estavam e não vieram agora</div></div>
        <div class="kpi-card"><div class="kpi-label">Iguais</div><div class="kpi-value">${igNum(c.iguais)}</div><div class="kpi-sub">sem mudança</div></div>
      </div>
      ${c.sairam.length && !p.anoNovo ? `<div class="aviso-caixa aviso-ajuste"><strong>Atenção: ${igNum(c.sairam.length)} linha(s) da importação vigente não vieram neste arquivo</strong><p>${p.tipo === 'nc' ? 'Notas de crédito não somem do SIAFI: confira se o filtro de ano ou de UO do relatório mudou.' : 'Confira se o relatório perdeu algum filtro ou item. Lançamentos do mesmo dia podem ter sido somados de outra forma.'} Se importar, o GEDI passa a usar só o que está neste arquivo.</p></div>` : ''}
      ${c.novas.length ? `<details class="ig-det"${c.novas.length <= 50 ? ' open' : ''}><summary>Novas (${igNum(c.novas.length)})</summary>${tabelaAmostra(p.tipo, c.novas)}</details>` : ''}
      ${c.alteradas.length ? `<details class="ig-det"><summary>Alteradas (${igNum(c.alteradas.length)})</summary>${tabelaAmostra(p.tipo, c.alteradas, true)}</details>` : ''}
      ${c.sairam.length && !p.anoNovo ? `<details class="ig-det"><summary>Saíram (${igNum(c.sairam.length)})</summary>${tabelaAmostra(p.tipo, c.sairam)}</details>` : ''}`}
      <div class="ig-botoes">${botoes}</div>
    </div>`;
}
async function confirmarImportacaoTG(){
  const p = IG.previa;
  if(!p || p.erros.length || p.identico) return;
  const btn = document.getElementById('igConfirmar'); if(btn){ btn.disabled = true; btn.textContent = 'Importando…'; }
  try {
    const { linhas, nomes } = TG.compactar(p.tipo, p.linhas);
    const c = p.conferencia;
    const resumo = { linhas: p.linhas.length, ignoradas: p.ignoradas, cobreAte: p.cobreAte, novas: c.novas.length, alteradas: c.alteradas.length,
      sairam: p.anoNovo ? 0 : c.sairam.length, primeira: !!p.anoNovo, avisos: p.avisos.slice(0, 20) };
    if(p.tipo === 'nc') resumo.documentos = new Set(p.linhas.map(l => l.documento)).size;
    else resumo.atualizada = Math.round(p.linhas.reduce((s, l) => s + TG.atualizada(l), 0) * 100) / 100;
    const id = await Repo.integracoes.importar({ tipo: p.tipo, ano: p.ano, arquivo: p.arquivo, digital: p.digital, codificacao: p.codificacao, resumo, nomes }, linhas);
    IG.linhas[id] = p.linhas;
    IG.previa = null;
    mostrarToast(`${TG.RELATORIOS_TG[p.tipo].nome} ${p.ano} importada.`);
    await carregarLotesTG(true);
    descartarLinhasAntigasTG(p.tipo, p.ano);
    IG.ano = p.ano; IG.aba = 'importacoes'; renderIntegracoes();
  } catch(e){
    console.error(e);
    if(btn){ btn.disabled = false; btn.textContent = 'Importar'; }
    mostrarToast(`Não foi possível importar: ${traduzirErro(e)}`, true);
  }
}
// guarda as linhas só das importações mais recentes (o resumo de todas fica no histórico)
async function descartarLinhasAntigasTG(tipo, ano){
  const antigas = (IG.lotes || []).filter(l => l.tipo === tipo && l.ano === ano && !l.partesDescartadas).slice(IG_MANTER_LINHAS);
  for(const l of antigas){
    try { await Repo.integracoes.descartarPartes(l.id); delete IG.linhas[l.id]; l.partesDescartadas = true; }
    catch(e){ console.warn('Não foi possível descartar as linhas antigas de', l.id, e); }
  }
}

/* ---------------- aba: dotação ---------------- */
async function abaDotacao(el){
  const v = loteVigente('dotacao', IG.ano);
  if(!v){ el.innerHTML = `<div class="state-box"><h3>Sem dotação importada para ${IG.ano}</h3><p>${podeImportarTG() ? 'Envie o relatório de dotação na aba “Enviar arquivo”.' : 'Aguardando o envio do relatório de dotação.'}</p></div>`; return; }
  el.innerHTML = estadoCarregando('Lendo a dotação…');
  let linhas, nc;
  try {
    linhas = await linhasDoLote(v);
    const vnc = loteVigente('nc', IG.ano);
    nc = vnc ? await linhasDoLote(vnc) : null;
  } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(IG.aba !== 'dotacao') return;
  const f = IG.dot;
  const visiveis = linhas.filter(l => (f.todas || TG.RP_ACOMPANHADOS.includes(l.rp)) && (!f.acao || l.acao === f.acao));
  const grupos = TG.resumoDotacao(visiveis);
  // setorial = UG que guarda a dotação (a Reitoria)
  const ugSet = Object.entries(linhas.reduce((m, l) => (m[l.ug] = (m[l.ug] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1])[0];
  const ugSetorial = ugSet ? ugSet[0] : '';
  const desc = nc ? TG.descentralizadoPelaSetorial(nc, ugSetorial) : null;
  const acoes = [...new Set(linhas.filter(l => f.todas || TG.RP_ACOMPANHADOS.includes(l.rp)).map(l => l.acao))].sort();
  const tot = { inicial: 0, suplementar: 0, outros: 0, cancelada: 0, atualizada: 0, indisponivel: 0, descentralizado: 0, saldo: 0 };
  const indisp = g => {
    const t = g.indisponivelPorTipo, partes = [];
    Object.entries(t).forEach(([k, val]) => { if(Math.abs(val) >= 0.005 && k !== 'cancelamento' && k !== 'bloqueio') partes.push(`${TG.TIPOS_EVENTO[k].toLowerCase()} ${igBRL(val)}`); });
    const bloq = (t.bloqueio || 0) + (t.cancelamento || 0);
    if(Math.abs(bloq) >= 0.005) partes.push(`bloqueio para remanejamento ${igBRL(bloq)}`);
    return partes.join(' · ');
  };
  const linhasTab = grupos.map(g => {
    const outros = (g.especial || 0) + (g.extraordinaria || 0);
    const d = desc ? (desc.get(`${g.acao}|${g.po}|${g.rp}`) || 0) : null;
    const saldo = d === null ? null : g.atualizada - g.indisponivel - d;
    tot.inicial += g.inicial; tot.suplementar += g.suplementar; tot.outros += outros; tot.cancelada += g.cancelada;
    tot.atualizada += g.atualizada; tot.indisponivel += g.indisponivel; if(d !== null){ tot.descentralizado += d; tot.saldo += saldo; }
    return `<tr>
      <td><b class="mono">${escapeHtml(g.acao)}</b> <span class="mono">· ${escapeHtml(g.po)}</span><div class="fase-pct" style="font-family:inherit;">${escapeHtml(g.poNome || g.acaoNome || nomeAcao(g.acao) || '')}</div></td>
      <td><span class="ig-chip rp rp${escapeAttr(g.rp)}">RP ${escapeHtml(g.rp)}</span><div class="fase-pct" style="font-family:inherit;">${escapeHtml(TG.RP_NOMES[g.rp] || g.rpNome || '')}</div></td>
      <td class="num">${igCel(g.inicial)}</td><td class="num">${igCel(g.suplementar)}</td>
      <td class="num">${igCel(outros)}</td>
      <td class="num">${igCel(g.cancelada)}</td>
      <td class="num"><b>${igCel(g.atualizada)}</b></td>
      <td class="num">${igCel(g.indisponivel)}${indisp(g) ? `<div class="fase-pct ig-quebra">${escapeHtml(indisp(g))}</div>` : ''}</td>
      ${desc ? `<td class="num">${igCel(d)}</td><td class="num"><b>${igCel(saldo)}</b></td>` : ''}
    </tr>`;
  }).join('');
  const linhaTempo = linhas.filter(l => (f.todas || TG.RP_ACOMPANHADOS.includes(l.rp)) && (!f.acao || l.acao === f.acao)
      && !['detalhamento', 'pre_empenho'].includes(l.tipoEvento) && (!f.tipoTempo || l.tipoEvento === f.tipoTempo))
    .sort((a, b) => b.dia.localeCompare(a.dia) || a.acao.localeCompare(b.acao));
  const valorMov = l => {
    const itens = [['inicial', 'dotação inicial'], ['suplementar', 'suplementar'], ['especial', 'especial'], ['extraordinaria', 'extraordinária'], ['cancelada', 'cancelada/remanejada'], ['indisponivel', 'indisponível']];
    return itens.filter(([c]) => l[c]).map(([c, rot]) => `<div>${fmtBRLCell(l[c])} <span class="muted">${rot}</span></div>`).join('');
  };
  el.innerHTML = `
    <div class="filter-bar">
      <div class="filter-field"><label for="igDotMostrar">Mostrar</label><select id="igDotMostrar" onchange="IG.dot.todas=this.value==='todas'; IG.dot.acao=''; renderIntegracoes()">
        <option value="acomp"${!f.todas ? ' selected' : ''}>Ações acompanhadas (sem pessoal e benefícios)</option>
        <option value="todas"${f.todas ? ' selected' : ''}>Todo o orçamento, inclusive RP 0 e RP 1</option></select></div>
      <div class="filter-field"><label for="igDotAcao">Ação</label><select id="igDotAcao" onchange="IG.dot.acao=this.value; renderIntegracoes()"><option value="">Todas</option>${acoes.map(a => `<option value="${a}"${a === f.acao ? ' selected' : ''}>${a} · ${escapeHtml((nomeAcao(a) || '').slice(0, 60))}</option>`).join('')}</select></div>
    </div>
    <div class="result-count">Importação de ${igDataHora(v.em)} · dados até ${igData(v.resumo.cobreAte)}${desc ? ` · descentralizado pelas notas de crédito até ${igData((loteVigente('nc', IG.ano).resumo || {}).cobreAte)}` : ' · envie as notas de crédito para ver o que já foi descentralizado'}</div>
    <div class="panel"><table class="ig-dot">
      <thead><tr><th>Ação · plano orçamentário</th><th>Resultado primário</th><th class="num th-center">Inicial</th><th class="num th-center">Suplementar</th><th class="num th-center">Especial e extra.</th><th class="num th-center">Cancelada e reman.</th><th class="num th-center">Atualizada</th><th class="num th-center">Indisponível</th>${desc ? '<th class="num th-center">Descentralizado</th><th class="num th-center">Saldo na setorial</th>' : ''}</tr></thead>
      <tbody>${linhasTab || `<tr><td colspan="10" class="muted" style="padding:24px 26px;">Nenhuma linha para os filtros.</td></tr>`}</tbody>
      <tfoot><tr><td>Total</td><td></td><td class="num">${fmtBRLCell(tot.inicial)}</td><td class="num">${fmtBRLCell(tot.suplementar)}</td><td class="num">${fmtBRLCell(tot.outros)}</td><td class="num">${fmtBRLCell(tot.cancelada)}</td><td class="num">${fmtBRLCell(tot.atualizada)}</td><td class="num">${fmtBRLCell(tot.indisponivel)}</td>${desc ? `<td class="num">${fmtBRLCell(tot.descentralizado)}</td><td class="num">${fmtBRLCell(tot.saldo)}</td>` : ''}</tr></tfoot>
    </table></div>
    ${desc ? `<p class="form-nota ig-nota">Saldo na setorial = atualizada − indisponível − descentralizado. Inclui o que a Reitoria executa diretamente: os empenhos entram quando o relatório de execução for integrado.</p>` : ''}
    <h3 class="ig-h3 ig-sec">Linha do tempo da dotação</h3>
    <div class="filter-bar">
      <div class="filter-field"><label for="igDotTipo">Tipo de movimento</label><select id="igDotTipo" onchange="IG.dot.tipoTempo=this.value; renderIntegracoes()"><option value="">Todos</option>${Object.entries(TG.TIPOS_EVENTO).filter(([k]) => !['detalhamento', 'pre_empenho'].includes(k)).map(([k, rot]) => `<option value="${k}"${k === f.tipoTempo ? ' selected' : ''}>${rot}</option>`).join('')}</select></div>
    </div>
    <div class="result-count">${igNum(linhaTempo.length)} movimento(s). Detalhamentos (que se anulam) e pré-empenhos ficam de fora.</div>
    <div class="panel"><table class="ig-tempo">
      <thead><tr><th>Dia</th><th>Movimento</th><th>Ação · PO · RP</th><th class="num th-center">Valores</th></tr></thead>
      <tbody>${linhaTempo.slice(0, 300).map(l => `<tr>
        <td>${igData(l.dia)}</td>
        <td><b>${escapeHtml(TG.TIPOS_EVENTO[l.tipoEvento])}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(`${l.evento} · ${l.eventoNome}`)}</div></td>
        <td class="mono">${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}<div class="fase-pct" style="font-family:inherit;">fonte ${escapeHtml(l.fonte)} · GND ${escapeHtml(l.gnd)}</div></td>
        <td class="num">${valorMov(l)}</td></tr>`).join('') || `<tr><td colspan="4" class="muted" style="padding:24px 26px;">Nenhum movimento.</td></tr>`}</tbody>
    </table></div>`;
}

/* ---------------- aba: notas de crédito ---------------- */
async function abaNC(el){
  const v = loteVigente('nc', IG.ano);
  if(!v){ el.innerHTML = `<div class="state-box"><h3>Sem notas de crédito importadas para ${IG.ano}</h3><p>${podeImportarTG() ? 'Envie o relatório de notas de crédito na aba “Enviar arquivo”.' : 'Aguardando o envio do relatório de notas de crédito.'}</p></div>`; return; }
  el.innerHTML = estadoCarregando('Lendo as notas de crédito…');
  let linhas;
  try { linhas = await linhasDoLote(v); } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(IG.aba !== 'nc') return;
  const f = IG.nc;
  const filtro = l => (!f.acao || l.acao === f.acao) && (f.externos || !TG.ehDestaque(l.conta));
  const porUG = TG.creditoPorUG(linhas, { filtro }).sort((a, b) => b.liquido - a.liquido);
  const rotuloUnidade = u => {
    const x = unidadeDaExecucao(u.ug, u.ugr, IG.ano);
    if(u.ugr){
      if(x.ugr && x.ugr.tipo === 'unidade') return `UGR ${u.ugr} → ${nomeUnidade(x.unidade)}`;
      if(x.setor) return `UGR ${u.ugr} · setor ${x.setor.nome}`;
      return `UGR ${u.ugr}${x.ugr ? '' : ' (sem cadastro)'}`;
    }
    const cad = TABELAS.unidades.find(c => c.ug === u.ug);
    return x.unidade ? `${u.ug} · ${nomeUnidade(x.unidade)}` : cad ? `${u.ug} · ${cad.nome} (fora do IFPB em ${IG.ano})` : `${u.ug} · sem unidade cadastrada`;
  };
  const acoes = [...new Set(linhas.map(l => l.acao))].sort();
  const tot = porUG.reduce((t, u) => { ['provisaoRecebida', 'destaqueRecebido', 'provisaoConcedida', 'destaqueConcedido', 'liquido'].forEach(k => t[k] += u[k]); return t; },
    { provisaoRecebida: 0, destaqueRecebido: 0, provisaoConcedida: 0, destaqueConcedido: 0, liquido: 0 });
  const docs = f.ug ? linhas.filter(l => `${l.ug}|${l.ugr || ''}` === f.ug && filtro(l)).sort((a, b) => b.dia.localeCompare(a.dia) || a.documento.localeCompare(b.documento)) : [];
  const ugSel = porUG.find(u => u.chave === f.ug);
  el.innerHTML = `
    <div class="filter-bar">
      <div class="filter-field"><label for="igNcAcao">Ação</label><select id="igNcAcao" onchange="IG.nc.acao=this.value; renderIntegracoes()"><option value="">Todas</option>${acoes.map(a => `<option value="${a}"${a === f.acao ? ' selected' : ''}>${a} · ${escapeHtml((nomeAcao(a) || '').slice(0, 60))}</option>`).join('')}</select></div>
      <div class="filter-field"><label for="igNcExt">Créditos de outros órgãos (destaques)</label><select id="igNcExt" onchange="IG.nc.externos=this.value==='sim'; renderIntegracoes()"><option value="sim"${f.externos ? ' selected' : ''}>Incluir</option><option value="nao"${!f.externos ? ' selected' : ''}>Só o orçamento do IFPB (provisões)</option></select></div>
    </div>
    ${htmlPendenciasTG(linhas, IG.ano, 'notas de crédito')}
    <div class="result-count">Importação de ${igDataHora(v.em)} · dados até ${igData(v.resumo.cobreAte)} · ${igNum(v.resumo.documentos || 0)} notas de crédito · escolha uma UG para ver os documentos</div>
    <div class="panel"><table class="ig-ugs">
      <thead><tr><th>UG executora</th><th class="num th-center">Provisão recebida</th><th class="num th-center">Destaque recebido</th><th class="num th-center">Concedido</th><th class="num th-center">Crédito líquido</th><th class="num th-center">NCs</th></tr></thead>
      <tbody>${porUG.map(u => `<tr class="clicavel${u.chave === f.ug ? ' sel' : ''}" tabindex="0" onclick="IG.nc.ug=IG.nc.ug==='${u.chave}'?'':'${u.chave}'; renderIntegracoes()" onkeydown="if(event.key==='Enter') this.click()">
        <td><b>${escapeHtml(u.ugrNome && u.ugr ? `${u.ugNome} · ${u.ugrNome}` : (u.ugNome || u.ug))}</b><div class="fase-pct" style="font-family:inherit;">${escapeHtml(rotuloUnidade(u))}</div></td>
        <td class="num">${igCel(u.provisaoRecebida)}</td><td class="num">${igCel(u.destaqueRecebido)}</td>
        <td class="num">${igCel(u.provisaoConcedida + u.destaqueConcedido)}</td>
        <td class="num"><b>${fmtBRLCell(u.liquido)}</b></td><td class="num">${igNum(u.documentos)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td class="num">${fmtBRLCell(tot.provisaoRecebida)}</td><td class="num">${fmtBRLCell(tot.destaqueRecebido)}</td><td class="num">${fmtBRLCell(tot.provisaoConcedida + tot.destaqueConcedido)}</td><td class="num">${fmtBRLCell(tot.liquido)}</td><td></td></tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">Crédito líquido = o que a UG recebeu menos o que concedeu, pela UG Executora de cada lançamento. Entre UGs do IFPB a soma se anula; o total é o que veio de outros órgãos. A Reitoria fica negativa porque a dotação dela chega pela LOA (aba Dotação), e não por nota de crédito.</p>
    ${ugSel ? `
    <h3 class="ig-h3 ig-sec" id="igDocs">Notas de crédito de ${escapeHtml(ugSel.ugNome || ugSel.ug)}</h3>
    <div class="result-count">${igNum(docs.length)} lançamento(s) · <a href="#" onclick="IG.nc.ug=''; renderIntegracoes(); return false;">fechar</a></div>
    <div class="panel"><table class="ig-docs">
      <thead><tr><th>Dia</th><th>Documento</th><th>De → para</th><th>Ação · PO · RP</th><th class="num th-center">Valor para a UG</th><th>Observação</th></tr></thead>
      <tbody>${docs.slice(0, 400).map(l => `<tr>
        <td>${igData(l.dia)}</td>
        <td class="mono">${escapeHtml(l.documento.slice(11))}<div class="fase-pct">${escapeHtml(TG.ehDestaque(l.conta) ? 'destaque' : 'provisão')} ${TG.ehRecebido(l.conta) ? 'recebida' : 'concedida'}</div></td>
        <td>${escapeHtml(l.ugEmitenteNome || l.ugEmitente)} → ${escapeHtml(l.ugFavorecidaNome || l.ugFavorecida)}</td>
        <td class="mono">${escapeHtml(`${l.acao} · ${l.po} · RP ${l.rp}`)}<div class="fase-pct">${escapeHtml(l.natureza)}</div></td>
        <td class="num">${fmtBRLCell(TG.ehRecebido(l.conta) ? l.valor : -l.valor)}</td>
        <td class="desc-cell ig-obs">${escapeHtml(l.observacao)}</td></tr>`).join('')}</tbody>
    </table></div>` : ''}`;
}

/* ---------------- aba: como funciona ---------------- */
function abaComo(el){
  const R = TG.RELATORIOS_TG, G = TG.GRUPOS;
  const col = (rel, g, opcional) => `<tr><td>${escapeHtml(g)}</td><td>${G[g].length > 1 ? `${G[g].length} colunas` : '1 coluna'}</td><td>${opcional ? 'opcional' : '<b>obrigatória</b>'}</td></tr>`;
  const tabelaCols = rel => `<div class="panel"><table class="ig-como-t"><thead><tr><th>Coluna no Tesouro Gerencial</th><th>Ocupa</th><th>Situação</th></tr></thead><tbody>
    ${rel.obrigatorios.map(g => col(rel, g)).join('')}${rel.opcionais.map(g => col(rel, g, true)).join('')}</tbody></table></div>`;
  const eventosPorTipo = Object.entries(TG.TIPOS_EVENTO).filter(([k]) => k !== 'outro').map(([k, rot]) =>
    `<tr><td>${rot}</td><td class="mono">${Object.entries(TG.EVENTOS).filter(([, t]) => t === k).map(([c]) => c).join(', ')}</td></tr>`).join('');
  el.innerHTML = `
    <div class="ig-como">
      <section>
        <h3 class="ig-h3">Como os dados chegam</h3>
        <p>O GEDI lê relatórios exportados do Tesouro Gerencial em CSV. Cada arquivo traz o ano inteiro e substitui o anterior do mesmo relatório e exercício; a cada envio o GEDI compara com a importação vigente e mostra o que entrou, o que mudou e o que saiu antes de gravar.</p>
        <p>Hoje o envio é manual, na aba “Enviar arquivo”, por administradores e gestores de orçamento com acesso a todas as unidades. Em seguida, a leitura será automática a partir das submissões do Tesouro Gerencial que chegam ao e-mail do GEDI, com o mesmo processamento. O envio manual continua disponível para forçar uma atualização.</p>
        <ul class="ig-lista">
          <li>O GEDI reconhece o relatório pelas colunas e aceita arquivos em UTF-16, UTF-8 ou Latin-1, separados por vírgula ou tabulação.</li>
          <li>Um arquivo idêntico ao da importação vigente é recusado. Linhas em que todos os valores são zero ou vazios são ignoradas.</li>
          <li>Uma importação pode ser removida, com motivo; a anterior volta a valer. Nada é apagado do histórico. As linhas das ${IG_MANTER_LINHAS} importações mais recentes de cada relatório ficam guardadas; das mais antigas, só o resumo.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Relatório 1 · ${R.dotacao.nome}</h3>
        <p>${R.dotacao.descricao} Uma linha por dia, evento e classificação (UG, fonte, resultado primário, ação, plano orçamentário e grupo de despesa).</p>
        <h4 class="ig-h4">Colunas</h4>${tabelaCols(R.dotacao)}
        <h4 class="ig-h4">Itens de informação (nas colunas, cada um com Movim. Credor e Movim. Devedor)</h4>
        <div class="panel"><table><thead><tr><th>Item</th><th>Nome no Tesouro Gerencial</th><th>Uso no GEDI</th></tr></thead><tbody>
          ${Object.entries(TG.ITENS_DOTACAO).map(([c, it]) => `<tr><td class="mono">${c}</td><td>${it.nome}</td><td>${c === '20' ? 'bloqueios, contingenciamentos e pré-empenhos' : 'compõe a dotação atualizada'}</td></tr>`).join('')}
          ${Object.entries(TG.ITENS_IGNORADOS).map(([c, t]) => `<tr><td class="mono">${c}</td><td>${t.split(':')[0]}</td><td>não enviar: ${escapeHtml(t.split(':')[1].trim())}</td></tr>`).join('')}
        </tbody></table></div>
        <h4 class="ig-h4">Regras de leitura</h4>
        <ul class="ig-lista">
          <li>O valor de cada item é a soma de Movim. Credor e Movim. Devedor. O Tesouro Gerencial já entrega o credor com sinal negativo.</li>
          <li>A métrica “Saldo” não é aceita: ela soma o saldo de cada mês e multiplica os valores.</li>
          <li>A coluna Evento diz o que cada lançamento é. Um evento novo, ainda não classificado, entra nos totais normalmente e aparece como aviso na importação.</li>
        </ul>
        <div class="panel"><table><thead><tr><th>Tipo de movimento</th><th>Eventos do SIAFI</th></tr></thead><tbody>${eventosPorTipo}</tbody></table></div>
      </section>
      <section>
        <h3 class="ig-h3">Relatório 2 · ${R.nc.nome}</h3>
        <p>${R.nc.descricao} O relatório traz as duas pontas de cada nota: a provisão ou destaque <b>recebido</b> (contas 5222…) e o <b>concedido</b> (contas 6222…).</p>
        <h4 class="ig-h4">Colunas</h4>${tabelaCols(R.nc)}
        <h4 class="ig-h4">Regras de leitura</h4>
        <ul class="ig-lista">
          <li>A métrica é Movim. Líquido. Cada lançamento pertence à <b>UG Executora</b>: o crédito de uma UG é o que recebeu menos o que concedeu. Assim as devoluções (nota emitida por quem devolve, com valor negativo) ficam certas.</li>
          <li>Provisão é crédito do próprio IFPB, entre as suas UGs; destaque é crédito de outro órgão (MEC, FNDE, Saúde…) ou enviado a outro órgão.</li>
          <li>Cada linha é identificada pelo documento completo (23 caracteres: UG, gestão, ano e número), pela UG, pela favorecida e pela classificação. O número curto da NC se repete entre UGs e não serve como chave.</li>
          <li>As observações do SIAFI chegam com caracteres de controle no lugar das quebras de linha; o GEDI limpa o texto.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Como cada valor chega a uma unidade</h3>
        <ul class="ig-lista">
          <li>Pela <b>UG executora</b>, ligada à unidade no cadastro (Administração → Cadastros → Unidades). A ligação respeita o exercício: as unidades que passam ao IF Sertão-PB valem até 2026; as novas, a partir do ano em que começam.</li>
          <li>Pela <b>UG Responsável (UGR)</b>, quando o relatório traz essa coluna. Uma UGR pode ser <b>unidade administrada</b> (os valores vão para a unidade, ex.: Pedras de Fogo, executada pela Reitoria), <b>setor gestor</b> (aparece separado dentro da UG, ex.: Extensão, sem virar unidade) ou <b>outra</b> (fica somada à UG).</li>
          <li>UG ou UGR sem cadastro não trava a importação: os valores ficam na UG executora e a tela mostra a pendência, com o cadastro já preenchido para o administrador.</li>
        </ul>
      </section>
      <section>
        <h3 class="ig-h3">Do arquivo às análises e projeções</h3>
        <div class="panel"><table class="ig-formulas"><thead><tr><th>Número</th><th>Como é calculado</th><th>Onde aparece</th></tr></thead><tbody>
          <tr><td>Dotação atualizada</td><td>inicial + suplementar + especial + extraordinária + cancelada e remanejada (os remanejamentos entram positivos)</td><td>Dotação</td></tr>
          <tr><td>Indisponível</td><td>item 20, separado pelo evento em contingenciamento, bloqueio para remanejamento e pré-empenho</td><td>Dotação</td></tr>
          <tr><td>Descentralizado</td><td>provisões concedidas pela setorial (a UG que guarda a dotação, a Reitoria) às outras UGs do IFPB, por ação, PO e RP</td><td>Dotação</td></tr>
          <tr><td>Saldo na setorial</td><td>atualizada − indisponível − descentralizado; inclui o que a Reitoria executa diretamente</td><td>Dotação</td></tr>
          <tr><td>Crédito líquido da UG</td><td>recebido − concedido, pela UG Executora</td><td>Notas de crédito</td></tr>
          <tr class="ig-prox"><td>Falta descentralizar à unidade</td><td>previsto na peça (PLOA/LOA) − crédito líquido recebido pela UG da unidade</td><td>Panorama · próxima etapa</td></tr>
          <tr class="ig-prox"><td>Bloqueios por ação</td><td>contingenciamentos e bloqueios do item 20 aplicados à projeção da peça</td><td>Panorama · próxima etapa</td></tr>
          <tr class="ig-prox"><td>Comprometido, a pagar e pago</td><td>relatório de execução (empenhos, liquidações e pagamentos), ligado às demandas</td><td>Panorama · próxima etapa</td></tr>
        </tbody></table></div>
        <p class="form-nota ig-nota">O GEDI acompanha as ações da peça orçamentária. Fora dela, as despesas obrigatórias (RP 1: pessoal e benefícios) e financeiras (RP 0) ficam guardadas, mas não entram nas análises por padrão.</p>
      </section>
    </div>`;
}
