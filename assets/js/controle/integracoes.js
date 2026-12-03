/* ================= Controle · Integrações (Tesouro Gerencial) =================
 * Estado da tela (aba, exercício, filtros, arquivo em conferência), carga das importações pelo
 * repositório, leitura dos arquivos e respostas aos cliques. Cálculos em modelo/integracoes.js e
 * modelo/tg-leitor.js; HTML em visao/integracoes.js. Gravação só por Repo.integracoes.
 */
const IG = {
  aba: 'importacoes',
  auto: null, autoEdicao: null, autoSalvando: false,
  ano: null,
  lotes: null, carregando: false, erro: '',
  linhas: {},            // cache: loteId → registros
  previa: null,          // arquivo lido e conferido, aguardando confirmação
  lendo: false,
  dot: { todas: false, acao: '', tipoTempo: '' },
  nc: { acao: '', ug: '', externos: true },
  ex: { todas: false, unidade: '', acao: '', busca: '', ne: '', situacao: '' },
  fila: [],              // arquivos escolhidos juntos, aguardando a vez
  confEx: null,          // conferência execuções × eventos já calculada
};

/* ---------------- carga ---------------- */
async function carregarLotesTG(forcar){
  if(IG.carregando || (IG.lotes && !forcar)) return;
  IG.carregando = true; IG.erro = '';
  try { IG.lotes = await Repo.integracoes.listarLotes(podeVerDotacao()); }
  catch(e){ console.error(e); IG.erro = traduzirErro(e); IG.lotes = IG.lotes || []; }
  IG.carregando = false;
  renderIntegracoes();
}
const anosTG = () => anosDosLotes(IG.lotes);
const loteVigente = (tipo, ano) => loteVigenteEm(IG.lotes, tipo, ano);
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
  IG.ano = EXERCICIO.ano;   // o exercício vem da faixa do topo
  if(IG.aba === 'enviar' && !podeImportarTG()) IG.aba = 'importacoes';
  if(IG.aba === 'dotacao' && !podeVerDotacao()) IG.aba = 'importacoes';
  if(IG.aba === 'automatica' && !podeImportarTG()) IG.aba = 'importacoes';
  const abas = [
    ['importacoes', 'Importações'],
    ...(podeImportarTG() ? [['enviar', 'Enviar arquivo'], ['automatica', 'Importação automática']] : []),
    ...(podeVerDotacao() ? [['dotacao', 'Dotações']] : []),
    ['nc', 'Créditos'],
    ['execucao', 'Execuções'],
    ['como', 'Como funciona'],
  ];
  el.innerHTML = htmlCabIntegracoes({ abas, aba: IG.aba, erro: IG.erro });
  const corpo = document.getElementById('igCorpo');
  ({ importacoes: abaImportacoes, enviar: abaEnviar, automatica: abaAutomatica, dotacao: abaDotacao, nc: abaNC, execucao: abaExecucao, como: abaComo })[IG.aba](corpo);
}
function irAbaTG(aba){ IG.aba = aba; renderIntegracoes(); }
// filtros das abas: grupo = dot | nc | ex
function igFiltro(grupo, campo, valor){
  IG[grupo][campo] = valor;
  if(grupo === 'dot' && campo === 'todas') IG.dot.acao = '';
  if(grupo === 'ex' && campo === 'unidade') IG.ex.ne = '';
  renderIntegracoes();
}
// clicar de novo na mesma linha desmarca
function igAlternar(grupo, campo, valor){ igFiltro(grupo, campo, IG[grupo][campo] === valor ? '' : valor); }
function igVerNE(ne){
  igAlternar('ex', 'ne', ne);
  setTimeout(() => { const d = document.getElementById('igNE'); if(d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
}

/* ---------------- aba: importações ---------------- */
function abaImportacoes(el){
  const lotes = IG.lotes || [], ano = IG.ano;
  const tipos = [...(podeVerDotacao() ? ['dotacao'] : []), 'nc', 'execucao', 'eventos'];
  el.innerHTML = htmlImportacoes({
    lotes, ano, podeEnviar: podeImportarTG(),
    situacoes: new Map(lotes.map(l => [l.id, situacaoDoLote(lotes, l)])),
    cartoes: tipos.map(t => [t, ano ? loteVigente(t, ano) : null]),
    ex: ano ? loteVigente('execucao', ano) : null, ev: ano ? loteVigente('eventos', ano) : null,
    emRevisao: lotes.filter(l => l.status === 'revisao'),
    auto: IG.auto ? IG.auto.agenda : null, proxima: IG.auto ? proximaVerificacao(IG.auto.agenda) : null,
  });
  if(!IG.auto && podeImportarTG()) carregarAutomaticaTG().then(() => { if(IG.aba === 'importacoes' && paginaAtual === 'integracoes') abaImportacoes(el); });
}
// revisão de uma importação automática com diferenças fortes: aprovar ou descartar
function revisarLoteTG(id){
  const l = (IG.lotes || []).find(x => x.id === id);
  if(!l || l.status !== 'revisao') return;
  abrirFormModal({
    titulo: `Revisar a importação automática de ${igDataHora(l.em)}`,
    corpo: htmlFormRevisaoTG(l, loteVigente(l.tipo, l.ano)),
    textoSalvar: 'Confirmar decisão',
    aoSalvar: async () => {
      const aprovar = (document.querySelector('input[name="igRevDecisao"]:checked') || {}).value !== 'descartar';
      const motivo = aprovar ? '' : document.getElementById('igRevMotivo').value.trim();
      if(!aprovar && motivo.length < 5) throw new Error('Escreva o motivo do descarte (pelo menos 5 caracteres).');
      await Repo.integracoes.revisar(id, aprovar, motivo);
      fecharFormModal();
      mostrarToast(aprovar ? 'Importação aprovada: passa a valer.' : 'Importação descartada.');
      await carregarLotesTG(true);
      if(aprovar) descartarLinhasAntigasTG(l.tipo, l.ano);
    },
  });
}

/* ---------------- aba: importação automática ---------------- */
const podeConfigurarAutomatica = () => temPerfil(P_ADMIN);
async function carregarAutomaticaTG(){
  try { IG.auto = await Repo.automatica.ler(); }
  catch(e){ console.warn('Importação automática:', e); IG.auto = { agenda: { ...AUTOMATICA_PADRAO }, estado: null, verificacoes: [] }; }
  IG.autoEdicao = { ativa: IG.auto.agenda.ativa, dias: [...IG.auto.agenda.dias], horarios: [...IG.auto.agenda.horarios] };
}
async function abaAutomatica(el){
  if(!IG.auto){ el.innerHTML = estadoCarregando('Carregando a importação automática…'); await carregarAutomaticaTG(); if(IG.aba !== 'automatica') return; }
  const ag = IG.auto.agenda, ed = IG.autoEdicao;
  el.innerHTML = htmlAbaAutomatica({ agenda: ag, estado: IG.auto.estado, verificacoes: IG.auto.verificacoes, edicao: ed,
    podeEditar: podeConfigurarAutomatica(), proxima: proximaVerificacao(ag), salvando: IG.autoSalvando,
    mudou: JSON.stringify([ag.ativa, ag.dias, ag.horarios]) !== JSON.stringify([ed.ativa, ed.dias, ed.horarios]) });
}
function igAutoRedesenhar(){ const c = document.getElementById('igCorpo'); if(c && IG.aba === 'automatica') abaAutomatica(c); }
function igAutoAtivar(v){ IG.autoEdicao.ativa = !!v; igAutoRedesenhar(); }
function igAutoDia(d){
  const s = new Set(IG.autoEdicao.dias); s.has(d) ? s.delete(d) : s.add(d);
  IG.autoEdicao.dias = [...s].sort(); igAutoRedesenhar();
}
function igAutoAdicionarHora(){
  const v = (document.getElementById('igNovaHora') || {}).value || '';
  if(!/^\d{2}:\d{2}$/.test(v)){ mostrarToast('Escolha um horário.', true); return; }
  if(!IG.autoEdicao.horarios.includes(v)) IG.autoEdicao.horarios = [...IG.autoEdicao.horarios, v].sort();
  igAutoRedesenhar();
}
function igAutoRemoverHora(h){ IG.autoEdicao.horarios = IG.autoEdicao.horarios.filter(x => x !== h); igAutoRedesenhar(); }
async function igAutoSalvar(){
  if(!podeConfigurarAutomatica()) return;
  const ed = IG.autoEdicao;
  if(ed.ativa && (!ed.dias.length || !ed.horarios.length)){ mostrarToast('Para ativar, escolha pelo menos um dia e um horário.', true); return; }
  IG.autoSalvando = true; igAutoRedesenhar();
  try {
    await Repo.automatica.salvarAgenda(ed, IG.auto.agenda);
    mostrarToast('Agenda da importação automática salva.');
    await carregarAutomaticaTG();
  } catch(e){ mostrarToast(`Não foi possível salvar: ${traduzirErro(e)}`, true); }
  IG.autoSalvando = false; igAutoRedesenhar();
}
async function igAutoVerificarAgora(){
  if(!podeConfigurarAutomatica()) return;
  try {
    await Repo.automatica.pedirVerificacao();
    mostrarToast('Verificação pedida: a caixa do GEDI será lida em até 15 minutos.');
    await carregarAutomaticaTG(); igAutoRedesenhar();
  } catch(e){ mostrarToast(`Não foi possível pedir a verificação: ${traduzirErro(e)}`, true); }
}
function pedirRemocaoTG(id){
  const l = (IG.lotes || []).find(x => x.id === id);
  if(!l) return;
  const v = loteVigente(l.tipo, l.ano);
  abrirFormModal({
    titulo: `Remover a importação de ${igDataHora(l.em)}`,
    corpo: htmlFormRemocaoTG(l, !!(v && v.id === l.id), loteAnteriorEm(IG.lotes, l)),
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

/* ---------------- aba: enviar arquivo ---------------- */
function abaEnviar(el){
  el.innerHTML = htmlEnvio({ previa: IG.previa, fila: IG.fila, lendo: IG.lendo });
  const z = document.getElementById('igSoltar');
  ['dragover', 'dragenter'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.add('sobre'); }));
  ['dragleave', 'drop'].forEach(ev => z.addEventListener(ev, e => { e.preventDefault(); z.classList.remove('sobre'); }));
  z.addEventListener('drop', e => { if(e.dataTransfer.files.length) lerArquivosTG(e.dataTransfer.files); });
}
// vários arquivos: lê o primeiro e deixa os outros na fila (o de execuções antes do de eventos, para a conferência cruzada)
function lerArquivosTG(lista){
  const arqs = [...(lista || [])].sort((a, b) => /evento/i.test(a.name) - /evento/i.test(b.name));
  if(!arqs.length) return;
  IG.fila = arqs.slice(1);
  lerArquivoTG(arqs[0]);
}
function proximoDaFilaTG(){
  const f = IG.fila.shift();
  if(f){ lerArquivoTG(f); return true; }
  return false;
}
function igCancelarPrevia(){ IG.fila = []; IG.previa = null; renderIntegracoes(); }
function igSairDaPrevia(){ IG.previa = null; if(!proximoDaFilaTG()) renderIntegracoes(); }
async function digitalSHA256(buffer){
  const h = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}
// planilha Excel: o SheetJS é carregado só quando um .xlsx é escolhido
let IG_SHEETJS = null;
function carregarSheetJS(){
  if(window.XLSX) return Promise.resolve(window.XLSX);
  if(!IG_SHEETJS) IG_SHEETJS = new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
    s.onload = () => window.XLSX ? ok(window.XLSX) : falha(new Error('o leitor de Excel não carregou'));
    s.onerror = () => { IG_SHEETJS = null; falha(new Error('não foi possível carregar o leitor de Excel (verifique a conexão)')); };
    document.head.appendChild(s);
  });
  return IG_SHEETJS;
}
const ehExcel = (arquivo, bytes) => /\.xlsx$/i.test(arquivo.name) || (bytes[0] === 0x50 && bytes[1] === 0x4B);
async function lerArquivoTG(arquivo){
  if(!arquivo) return;
  IG.lendo = true; IG.previa = null; renderIntegracoes();
  try {
    const buffer = await arquivo.arrayBuffer();
    let entrada = buffer;
    if(ehExcel(arquivo, new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength)))){
      const X = await carregarSheetJS();
      const wb = X.read(buffer, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const aoa = X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
      entrada = { texto: TG.planilhaParaTexto(aoa, ws['!merges']), codificacao: 'Excel (.xlsx)' };
    }
    const r = TG.lerRelatorio(entrada);
    r.arquivo = arquivo.name; r.tamanho = arquivo.size;
    r.digital = await digitalSHA256(buffer);
    if(!r.erros.length){
      const vig = loteVigente(r.tipo, r.ano);
      r.vigente = vig;
      r.identico = !!(vig && vig.digital === r.digital);
      r.conferencia = TG.conferir(r.tipo, r.linhas, vig ? await linhasDoLote(vig) : []);
      r.anoNovo = !vig;
      // execuções × eventos: confere com o par já importado
      const par = r.tipo === 'execucao' ? 'eventos' : r.tipo === 'eventos' ? 'execucao' : null;
      const vPar = par ? loteVigente(par, r.ano) : null;
      if(vPar){
        const lPar = await linhasDoLote(vPar);
        r.cruzamento = { ...(r.tipo === 'execucao' ? TG.conferirEventos(r.linhas, lPar) : TG.conferirEventos(lPar, r.linhas)), par: vPar };
      }
    }
    IG.previa = r;
  } catch(e){
    console.error(e);
    IG.previa = { erros: [`Não foi possível ler o arquivo: ${traduzirErro(e)}`], avisos: [], linhas: [], arquivo: arquivo.name };
  }
  IG.lendo = false;
  renderIntegracoes();
}
async function confirmarImportacaoTG(){
  const p = IG.previa;
  if(!p || p.erros.length || p.identico) return;
  const btn = document.getElementById('igConfirmar'); if(btn){ btn.disabled = true; btn.textContent = 'Importando…'; }
  try {
    const { linhas, nomes } = TG.compactar(p.tipo, p.linhas);
    const id = await Repo.integracoes.importar({ tipo: p.tipo, ano: p.ano, arquivo: p.arquivo, digital: p.digital, codificacao: p.codificacao, resumo: resumoDaImportacao(p), nomes }, linhas,
      (feitas, total) => { if(btn && total > 1) btn.textContent = `Gravando… ${Math.round(feitas / total * 100)}%`; });
    IG.linhas[id] = p.linhas;
    IG.previa = null;
    mostrarToast(`Importação de ${TG.RELATORIOS_TG[p.tipo].nome} ${p.ano} concluída.`);
    await carregarLotesTG(true);
    descartarLinhasAntigasTG(p.tipo, p.ano);
    if(p.ano !== EXERCICIO.ano) mudarExercicio(p.ano);
    if(proximoDaFilaTG()) return;
    IG.aba = 'importacoes'; renderIntegracoes();
  } catch(e){
    console.error(e);
    if(btn){ btn.disabled = false; btn.textContent = 'Importar'; }
    mostrarToast(`Não foi possível importar: ${traduzirErro(e)}`, true);
  }
}
// guarda as linhas só das importações mais recentes (o resumo de todas fica no histórico)
async function descartarLinhasAntigasTG(tipo, ano){
  for(const l of lotesParaDescartar(IG.lotes, tipo, ano)){
    try { await Repo.integracoes.descartarPartes(l.id); delete IG.linhas[l.id]; l.partesDescartadas = true; }
    catch(e){ console.warn('Não foi possível descartar as linhas antigas de', l.id, e); }
  }
}

/* ---------------- abas de dados: carrega, calcula, desenha ---------------- */
async function abaDotacao(el){
  const v = loteVigente('dotacao', IG.ano), vNc = loteVigente('nc', IG.ano);
  if(!v){ el.innerHTML = htmlSemLoteTG(`Sem dotações importadas para ${IG.ano}`, 'Envie o relatório de dotações na aba “Enviar arquivo”.', 'Aguardando o envio do relatório de dotações.', podeImportarTG()); return; }
  el.innerHTML = estadoCarregando('Lendo a dotação…');
  let linhas, nc;
  try { linhas = await linhasDoLote(v); nc = vNc ? await linhasDoLote(vNc) : null; }
  catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(IG.aba !== 'dotacao') return;
  el.innerHTML = htmlAbaDotacao({ m: modeloDotacao(linhas, nc, IG.dot), f: IG.dot, v, vNc });
}
async function abaNC(el){
  const v = loteVigente('nc', IG.ano);
  if(!v){ el.innerHTML = htmlSemLoteTG(`Sem créditos importados para ${IG.ano}`, 'Envie o relatório de créditos na aba “Enviar arquivo”.', 'Aguardando o envio do relatório de créditos.', podeImportarTG()); return; }
  el.innerHTML = estadoCarregando('Lendo as notas de crédito…');
  let linhas;
  try { linhas = await linhasDoLote(v); } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(IG.aba !== 'nc') return;
  // leitor por unidade: só as UGs das suas unidades
  el.innerHTML = htmlAbaNC({ m: modeloNC(linhas, IG.nc, IG.ano, unidadesVisiveisOrc()), f: IG.nc, v, linhas, ano: IG.ano });
}
async function abaExecucao(el){
  const v = loteVigente('execucao', IG.ano), vEv = loteVigente('eventos', IG.ano);
  if(!v){ el.innerHTML = htmlSemLoteTG(`Sem execução importada para ${IG.ano}`, 'Envie os relatórios “Execuções” e “Execuções – eventos” na aba “Enviar arquivo” (pode escolher os dois de uma vez).', 'Aguardando o envio do relatório de execuções.', podeImportarTG()); return; }
  el.innerHTML = estadoCarregando('Lendo a execução…');
  let linhas, ev = null;
  try { linhas = await linhasDoLote(v); ev = vEv ? await linhasDoLote(vEv) : null; }
  catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(IG.aba !== 'execucao') return;
  const ano = IG.ano;
  const m = modeloExecucao(linhas, IG.ex, ano, unidadesVisiveisOrc());
  // a conferência com os eventos é pesada: recalcula só quando muda uma das importações
  let conferencia = null;
  if(ev){
    const chave = `${v.id}|${vEv.id}`;
    if(!IG.confEx || IG.confEx.chave !== chave) IG.confEx = { chave, r: TG.conferirEventos(linhas, ev) };
    conferencia = IG.confEx.r;
  }
  el.innerHTML = htmlAbaExecucao({ m, f: IG.ex, ano, v, vEv, linhas, temEventos: !!ev, conferencia,
    detalhe: IG.ex.ne ? detalheNE(IG.ex.ne, linhas, ev, ano, m) : null });
}
function abaComo(el){ el.innerHTML = htmlComoFuncionaTG(); }

// cadastros que mudam a atribuição: redesenha a tela, se aberta e sem formulário por cima
aoMudarDadosRegistrar(['unidades', 'ugrs'], () => {
  if(typeof paginaAtual !== 'undefined' && paginaAtual === 'integracoes' && IG.lotes && !(typeof formularioAberto === 'function' && formularioAberto())) renderIntegracoes();
});
