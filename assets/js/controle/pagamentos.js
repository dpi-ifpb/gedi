/* ================= Pagamentos — estado e eventos =================
 * Tela em Orçamento → Pagamentos. Lê a importação vigente do relatório "Ordens bancárias" (Repo.pagamentos),
 * com o CPF mascarado. Quem tem o perfil Exportação de Pagamentos exporta a planilha (colunas à escolha) com o CPF
 * completo, depois de confirmar um código enviado ao próprio e-mail; o serviço de exportação (Apps Script) confere
 * o login, o perfil e o código, e registra cada exportação.
 */
const PG = {
  ano: null, lote: undefined, linhas: null, erro: null, desenho: 0,
  f: { acoes: [], mes: '', unidade: '', item: '', doc: '', nome: '', busca: '' },
  pagina: 1,
  acoesAberta: false,
  exp: null,   // exportação em andamento: { colunas, etapa: 'colunas' | 'codigo', email, pedidoEm }
};
// exportar com CPF completo: a permissão e a visão do IFPB inteiro (o serviço confere de novo)
const podeExportarPagamentos = () => temPerfil(P_EXPORTA_PAGAMENTOS) && visaoSistemicaOrc();
const unidadeDoPagamento = l => (unidadeDaExecucao(l.ug, l.ugr, PG.ano) || {}).unidade || '';

// a base de pagamentos do exercício (importação vigente), comum ao Financeiro e à Assistência Estudantil
let PG_CARGA = null;
async function carregarBasePagamentos(ano){
  if(PG.ano !== ano){ PG.ano = ano; PG.lote = undefined; PG.linhas = null; PG.erro = null; PG.pagina = 1; PG_CARGA = null; }
  if(PG.lote !== undefined) return;
  if(!PG_CARGA) PG_CARGA = (async () => {
    try {
      PG.lote = await Repo.pagamentos.vigente(ano);
      PG.linhas = PG.lote ? capitalizarLinhasTG(await Repo.pagamentos.linhas(PG.lote)) : [];   // nomes com inicial maiúscula na tela
    } catch(e){ PG.erro = traduzirErro(e); PG.lote = null; PG.linhas = []; }
  })();
  await PG_CARGA;
}

async function renderPagamentos(){
  const el = document.getElementById('contentPagamentos');
  if(!el || !podeVerPagina('pagamentos')) return;
  const ano = EXERCICIO.ano;
  const tok = ++PG.desenho;
  if(PG.ano !== ano || PG.lote === undefined){
    el.innerHTML = estadoCarregando('Carregando os pagamentos…');
    await carregarBasePagamentos(ano);
    if(tok !== PG.desenho || paginaAtual !== 'pagamentos') return;
  }
  if(PG.erro){ el.innerHTML = estadoErro(PG.erro); return; }
  if(!PG.lote){ el.innerHTML = htmlSemPagamentos(ano); return; }
  // o leitor por unidade vê só as suas unidades
  const vis = unidadesVisiveisOrc();
  const base = vis ? PG.linhas.filter(l => vis.includes(unidadeDoPagamento(l))) : PG.linhas;
  const filtradas = filtrarPagamentos(base, PG.f, unidadeDoPagamento).sort(ordemPagamentos);
  const paginas = Math.max(1, Math.ceil(filtradas.length / PAG_POR_PAGINA));
  if(PG.pagina > paginas) PG.pagina = paginas;
  el.innerHTML = htmlPagamentos({
    ano, lote: PG.lote, f: PG.f, pagina: PG.pagina, paginas,
    resumo: resumoPagamentos(filtradas),
    linhas: filtradas.slice((PG.pagina - 1) * PAG_POR_PAGINA, PG.pagina * PAG_POR_PAGINA),
    total: filtradas.length,
    acoes: [...new Set(base.map(l => l.acao))].sort(),
    unidades: [...new Set(base.map(unidadeDoPagamento).filter(Boolean))].sort((a, b) => nomeUnidade(a).localeCompare(nomeUnidade(b))),
    meses: [...new Set(base.map(l => Number(l.dia.slice(5, 7))))].sort((a, b) => a - b),
    unidadeDe: unidadeDoPagamento,
    exporta: podeExportarPagamentos(),
  });
  iniciarCombos(el);
  if(PG.acoesAberta){ PG.acoesAberta = false; const i = el.querySelector('#pgAcoes .combo-input'); if(i) i.focus(); }
}

/* ---------- filtros ---------- */
function pgFiltro(campo, valor){ PG.f[campo] = valor; PG.pagina = 1; renderPagamentos(); }
function pgAcoes(id){ PG.f.acoes = (valorCombo(id) || []).slice().sort(); PG.pagina = 1; PG.acoesAberta = true; renderPagamentos(); }
// CPF/CNPJ e nome: filtram ao terminar de digitar (Enter ou sair do campo)
// busca do cabeçalho da tabela: filtra a cada letra, com uma pequena espera
let pgBuscaEspera = null;
function pgBuscar(el){ clearTimeout(pgBuscaEspera); const v = el.value; pgBuscaEspera = setTimeout(() => { if(PG.f.busca !== v.trim()) pgFiltro('busca', v.trim()); }, 250); }
function pgTexto(campo, el){ if(PG.f[campo] !== el.value.trim()) pgFiltro(campo, el.value.trim()); }
function pgLimpar(){ PG.f = { acoes: [], mes: '', unidade: '', item: '', doc: '', nome: '', busca: '' }; PG.pagina = 1; renderPagamentos(); }
function pgPagina(n){ PG.pagina = n; renderPagamentos(); const t = document.getElementById('pgTabela'); if(t) t.scrollIntoView({ block: 'start' }); }

/* ---------- exportação (permissão "Exportação de pagamentos") ----------
 * Exporta a tabela como está na tela (todas as colunas, filtros da tela), com o CPF completo, depois do código. */
function pgExportar(){
  if(!podeExportarPagamentos()) return;
  PG.exp = { etapa: 'confirmar', email: Repo.emailAtual() };
  abrirExportacaoPagamentos();
}
function abrirExportacaoPagamentos(){
  const vis = unidadesVisiveisOrc();
  const base = vis ? PG.linhas.filter(l => vis.includes(unidadeDoPagamento(l))) : PG.linhas;
  const n = filtrarPagamentos(base, PG.f, unidadeDoPagamento).length;
  const codigo = PG.exp.etapa === 'codigo';
  abrirFormModal({
    titulo: 'Exportar pagamentos', trilha: 'Exportar',
    corpo: htmlExportacaoPagamentos({ exp: PG.exp, f: PG.f, linhas: n, ano: PG.ano }),
    textoSalvar: codigo ? 'Exportar planilha' : 'Enviar código por e-mail',
    aoSalvar: codigo ? pgConfirmarCodigo : pgPedirCodigo,
  });
}
async function pgPedirCodigo(){
  await Repo.pagamentos.pedirCodigo('pagamentos');   // o serviço envia o código ao e-mail do login
  PG.exp.etapa = 'codigo';
  abrirExportacaoPagamentos();
}
async function pgConfirmarCodigo(){
  const codigo = pagDigitos((document.getElementById('pgCodigo') || {}).value);
  if(codigo.length !== 6) throw new Error('Digite os 6 dígitos do código recebido por e-mail.');
  // as mesmas OBs da tela (filtros aplicados); o serviço devolve cada uma com o CPF completo
  const vis = unidadesVisiveisOrc();
  const base = vis ? PG.linhas.filter(l => vis.includes(unidadeDoPagamento(l))) : PG.linhas;
  const obs = [...new Set(filtrarPagamentos(base, PG.f, unidadeDoPagamento).map(l => l.ob))];
  const r = await Repo.pagamentos.exportar({ tipo: 'pagamentos', codigo, ano: PG.ano, loteId: PG.lote.id, obs, resumoFiltros: textoFiltrosPagamentos(PG.f) });
  baixarArquivo(r.nome, { base64: r.base64 }, r.tipo);
  PG.exp = null;
  fecharFormModal();
  mostrarToast('Planilha exportada. A exportação ficou registrada.');
}
