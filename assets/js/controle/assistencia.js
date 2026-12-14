/* ================= Assistência Estudantil — estado e eventos =================
 * Telas: Assistência Estudantil → Panorama (assistPanorama), Execução (assistExecucao) e Benefícios (beneficios).
 * Panorama e Execução leem a dotação, os créditos e as execuções do Tesouro Gerencial; Benefícios, os pagamentos.
 * Base: os pagamentos do exercício (carregarBasePagamentos), filtrados pelas ações de Configurações e por CPF.
 * O gestor da assistência vê só as suas unidades; associa grupos de OBs (mesma observação) a um benefício e a um
 * mês de referência. O arquivo do MEC sai só com a permissão "Exportação para o MEC", depois do código por e-mail.
 */
const AS = {
  ano: null, cfg: null, assoc: null, erro: null, desenho: 0,
  aba: 'associar',                       // 'associados' | 'associar' (abre em A associar, onde está o trabalho)
  abaEx: 'acumulado',                    // tela Execução: 'acumulado' | 'unidade' | 'acao' | 'natureza' (AS_EXEC_ABAS)
  tg: null,                              // { ano, lotes, ex }: dotação, créditos e execuções do exercício (Panorama e Execução)
  f: { unidade: '', beneficio: '', mesRef: '', busca: '' },
  pagina: 1,
  grupo: null,                           // grupo em associação (formulário)
  exp: null,                             // exportação do MEC em andamento
};
// exportar com CPF completo: a permissão e o perfil do módulo com todas as unidades (o serviço confere de novo)
const podeExportarMEC = () => temPerfil(P_EXPORTA_MEC) && (temPerfil(P_ADMIN) || unidadesDoEscopo('assistencia_estudantil') === null);
const unidadesDaAssistencia = () => temPerfil(P_ADMIN) ? null : unidadesDoEscopo('assistencia_estudantil');

async function carregarAssistencia(ano){
  await carregarBasePagamentos(ano);
  if(AS.ano !== ano){ AS.ano = ano; AS.assoc = null; AS.pagina = 1; }
  if(!AS.cfg) AS.cfg = (await Repo.config.ler('assistencia').catch(() => null)) || { acoes: ASSIST_ACOES_PADRAO, beneficios: [] };
  if(!AS.assoc){
    const l = await Repo.assistencia.associacoes(ano);
    AS.assoc = new Map(l.map(a => [a.ob, a]));
  }
}
// pagamentos de benefício que esta pessoa vê
function baseAssistencia(){
  const vis = unidadesDaAssistencia();
  const b = pagamentosDeBeneficio(PG.linhas || [], AS.cfg.acoes);
  return vis ? b.filter(l => vis.includes(unidadeDoPagamento(l))) : b;
}
async function prepararTelaAssistencia(id, pagina){
  const el = document.getElementById(id);
  if(!el || !podeVerPagina(pagina)) return null;
  const tok = ++AS.desenho;
  if(PG.ano !== EXERCICIO.ano || PG.lote === undefined || AS.ano !== EXERCICIO.ano || !AS.assoc){
    el.innerHTML = estadoCarregando('Carregando os pagamentos de benefícios…');
    try { await carregarAssistencia(EXERCICIO.ano); } catch(e){ AS.erro = traduzirErro(e); }
    if(tok !== AS.desenho || paginaAtual !== pagina) return null;
  }
  if(AS.erro || PG.erro){ el.innerHTML = estadoErro(AS.erro || PG.erro); return null; }
  if(!PG.lote){ el.innerHTML = htmlSemPagamentos(EXERCICIO.ano); return null; }
  return el;
}

/* ---------- Panorama e Execução (Tesouro Gerencial; não dependem dos pagamentos) ---------- */
async function prepararTelaExecucao(id, pagina){
  const el = document.getElementById(id);
  if(!el || !podeVerPagina(pagina)) return null;
  const tok = ++AS.desenho;
  try {
    if(!AS.cfg){ el.innerHTML = estadoCarregando('Carregando…'); AS.cfg = (await Repo.config.ler('assistencia').catch(() => null)) || { acoes: ASSIST_ACOES_PADRAO, beneficios: [] }; }
    const ex = await execucaoDaAssistencia(EXERCICIO.ano, el);
    if(tok !== AS.desenho || paginaAtual !== pagina) return null;
    return { el, ex, acoes: AS.cfg.acoes || ASSIST_ACOES_PADRAO };
  } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return null; }
}
async function renderAssistPanorama(){
  const t = await prepararTelaExecucao('contentAssistPanorama', 'assistPanorama');
  if(!t) return;
  // painel único: a execução (Tesouro Gerencial) e, se houver, os pagamentos (estudantes, associação, meses, benefícios)
  let ben = null; const tok = AS.desenho;
  try {
    if(PG.ano !== EXERCICIO.ano || PG.lote === undefined || AS.ano !== EXERCICIO.ano || !AS.assoc) await carregarAssistencia(EXERCICIO.ano);
    if(PG.lote) ben = panoramaAssistencia(baseAssistencia(), AS.assoc, unidadeDoPagamento, AS.cfg.beneficios);
  } catch(e){ console.warn('Panorama da assistência (pagamentos):', e); }
  if(tok !== AS.desenho || paginaAtual !== 'assistPanorama') return;
  const vm = { ex: t.ex, ben, acoes: t.acoes };
  t.el.innerHTML = htmlAssistPainel(vm);
  desenharAsPainel(vm);
}
async function renderAssistExecucao(){
  const t = await prepararTelaExecucao('contentAssistExecucao', 'assistExecucao');
  if(!t) return;
  asEnderecoExecucao();
  t.el.innerHTML = htmlAssistExecucao({ ex: t.ex, acoes: t.acoes, aba: AS.abaEx });
  desenharAsExecucao(t.ex, AS.abaEx);
}
function asAbaExecucao(a){ AS.abaEx = a; renderAssistExecucao(); }
// formulário de associação: benefício ou "não é benefício" (esconde benefício e mês)
function asTipoAssociacao(v){ const c = document.getElementById('asCamposBeneficio'); if(c) c.hidden = v === 'nao'; }
// a aba fica no endereço (#assistExecucao/unidade): dá para mandar o link já aberto
function asEnderecoExecucao(){
  const h = `#assistExecucao/${AS.abaEx}`;
  if(location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h);
}
function asAbrirPeloEndereco(){
  const m = location.hash.match(/^#assistExecucao(?:\/(\w+))?$/);
  if(!m || !podeVerPagina('assistExecucao')) return false;
  if(m[1] && AS_EXEC_ABAS.some(x => x[0] === m[1])) AS.abaEx = m[1];
  if(paginaAtual !== 'assistExecucao') switchPage('assistExecucao'); else renderAssistExecucao();
  return true;
}
// dotação, créditos e execuções vigentes do exercício (Tesouro Gerencial), guardados enquanto nada muda
async function execucaoDaAssistencia(ano, el){
  if(!AS.tg || AS.tg.ano !== ano){
    el.innerHTML = estadoCarregando('Carregando a execução orçamentária…');
    AS.tg = { ano, lotes: await Repo.integracoes.lotesDosTipos(['dotacao', 'nc', 'execucao']), ex: null };
  }
  if(!AS.tg.ex){
    const v = t => loteVigenteEm(AS.tg.lotes, t, ano);
    if(!v('dotacao') && !v('execucao')) return null;
    const l = { dot: await linhasDoLote(v('dotacao')), nc: await linhasDoLote(v('nc')), ex: await linhasDoLote(v('execucao')) };
    AS.tg.ex = execucaoAssistencia(l, AS.cfg.acoes || ASSIST_ACOES_PADRAO, ano, (ug, ugr) => (unidadeDaExecucao(ug, ugr, ano) || {}).unidade || '');
  }
  return AS.tg.ex;
}

/* ---------- Benefícios ---------- */
async function renderBeneficios(){
  const el = await prepararTelaAssistencia('contentBeneficios', 'beneficios');
  if(!el) return;
  const base = baseAssistencia();
  // busca livre: estudante, CPF (dígitos visíveis), unidade, OB, observação e — nos associados — benefício e mês
  const t = normalizarTexto(AS.f.busca || '').trim();
  const casa = l => { const a = AS.assoc.get(l.ob);
    return [l.favorecido, nomeUnidade(unidadeDoPagamento(l)), l.ob, l.obs, l.acao, a && a.beneficio, a && mesRefTexto(a.mesRef)].some(x => x && normalizarTexto(String(x)).includes(t))
      || (/^[\d.\-\s]+$/.test(AS.f.busca) && pagDigitos(AS.f.busca).length >= 3 && casaDocumento(l, AS.f.busca)); };
  const noFiltro = l => (!AS.f.unidade || unidadeDoPagamento(l) === AS.f.unidade) && (!t || casa(l));
  const filtrada = base.filter(noFiltro);
  const grupos = gruposAAssociar(filtrada, AS.assoc, AS.ano);
  let assoc = pagamentosAssociados(filtrada, AS.assoc);
  // "Não é benefício" só aparece quando escolhido no filtro (para conferir ou desfazer)
  assoc = AS.f.beneficio ? assoc.filter(l => l.beneficio === AS.f.beneficio) : assoc.filter(l => l.beneficio !== NAO_BENEFICIO);
  if(AS.f.mesRef) assoc = assoc.filter(l => l.mesRef === AS.f.mesRef);
  const lista = AS.aba === 'associar' ? grupos : assoc;
  const paginas = Math.max(1, Math.ceil(lista.length / PAG_POR_PAGINA));
  if(AS.pagina > paginas) AS.pagina = paginas;
  el.innerHTML = htmlBeneficios({
    ano: AS.ano, lote: PG.lote, aba: AS.aba, f: AS.f, cfg: AS.cfg,
    grupos: AS.aba === 'associar' ? grupos.slice((AS.pagina - 1) * PAG_POR_PAGINA, AS.pagina * PAG_POR_PAGINA) : [],
    associados: AS.aba === 'associados' ? assoc.slice((AS.pagina - 1) * PAG_POR_PAGINA, AS.pagina * PAG_POR_PAGINA) : [],
    nAssocTotal: pagamentosAssociados(base, AS.assoc).filter(l => l.beneficio !== NAO_BENEFICIO).length,
    nGrupos: grupos.length, nPendentes: grupos.reduce((s, g) => s + g.obs_n, 0), nAssociados: assoc.length, totalAssociados: assoc.reduce((s, l) => s + l.valor, 0),
    pagina: AS.pagina, paginas,
    unidades: [...new Set(base.map(unidadeDoPagamento).filter(Boolean))].sort((a, b) => nomeUnidade(a).localeCompare(nomeUnidade(b))),
    mesesRef: [...new Set([...AS.assoc.values()].map(a => a.mesRef).filter(Boolean))].sort().reverse(),
    unidadeDe: unidadeDoPagamento,
    exporta: podeExportarMEC(),
  });
}
function asAba(a){ AS.aba = a; AS.pagina = 1; renderBeneficios(); }
// busca da faixa de filtros: filtra a cada letra, com uma pequena espera
let asBuscaEspera = null;
function asBuscar(el){ clearTimeout(asBuscaEspera); const v = el.value; asBuscaEspera = setTimeout(() => { if(AS.f.busca !== v.trim()) asFiltro('busca', v.trim()); }, 250); }
function asFiltro(campo, valor){ AS.f[campo] = valor; AS.pagina = 1; renderBeneficios(); }
function asLimpar(){ AS.f = { unidade: '', beneficio: '', mesRef: '', busca: '' }; AS.pagina = 1; renderBeneficios(); }
function asPagina(n){ AS.pagina = n; renderBeneficios(); }

// associar um grupo (mesma observação e ação): o gestor confere as OBs, escolhe o benefício e o mês de referência
function asAssociarGrupo(chave){
  const g = gruposAAssociar(baseAssistencia(), AS.assoc, AS.ano).find(x => x.chave === chave);
  if(!g) return;
  AS.grupo = g;
  abrirFormModal({
    titulo: 'Associar pagamentos ao benefício', trilha: 'Associar',
    largo: true,
    corpo: htmlAssociarGrupo({ g, ano: AS.ano, unidadeDe: unidadeDoPagamento, programas: (AS.cfg.programas || []).filter(p => p.ativo !== false),
      beneficios: (AS.cfg.beneficios || []).filter(b => b.ativo !== false && (!b.acoes || !b.acoes.length || b.acoes.includes(g.acao))
        && !(AS.cfg.programas || []).some(p => p.codigo === programaDoBeneficio(b) && p.ativo === false)) }),
    textoSalvar: 'Associar',
    aoSalvar: async () => {
      const naoBen = !!(document.querySelector('input[name="asTipo"]:checked') || {}).value && document.querySelector('input[name="asTipo"]:checked').value === 'nao';
      const obs = [...document.querySelectorAll('#asObs input[type=checkbox]:checked')].map(c => c.value);
      if(naoBen){
        // não é benefício: sai de "A associar", dos indicadores e da exportação; o mês é o do último pagamento marcado
        if(!obs.length) throw new Error('Marque ao menos um pagamento.');
        const dias = AS.grupo.linhas.filter(l => obs.includes(l.ob)).map(l => l.dia).sort();
        const mesPg = (dias[dias.length - 1] || `${AS.ano}-01`).slice(0, 7);
        await Repo.assistencia.associar(AS.ano, [...new Set(obs)], NAO_BENEFICIO, mesPg);
        obs.forEach(ob => AS.assoc.set(ob, { ob, ano: AS.ano, beneficio: NAO_BENEFICIO, mesRef: mesPg, associadoPor: Repo.emailAtual() }));
        fecharFormModal();
        mostrarToast(`${obs.length} pagamento(s) marcado(s) como não benefício. Para conferir ou desfazer: aba Pagamentos, filtro Benefício → Não é benefício.`);
        renderBeneficios();
        return;
      }
      const ben = valorCombo('asBeneficio') || '';
      const m = document.getElementById('asMesRefMes').value, a = document.getElementById('asMesRefAno').value;
      const mes = m && a ? `${a}-${String(m).padStart(2, '0')}` : '';
      marcarInvalido('asBeneficio', !ben); marcarInvalido('asMesRefMes', !m);
      if(!ben) throw new Error('Escolha o benefício.');
      if(!/^\d{4}-\d{2}$/.test(mes)) throw new Error('Informe o mês de referência.');
      if(!obs.length) throw new Error('Marque ao menos um pagamento.');
      await Repo.assistencia.associar(AS.ano, [...new Set(obs)], ben, mes);
      obs.forEach(ob => AS.assoc.set(ob, { ob, ano: AS.ano, beneficio: ben, mesRef: mes, associadoPor: Repo.emailAtual() }));
      fecharFormModal();
      mostrarToast(`${obs.length} pagamento(s) associado(s) a ${ben}, ${mesRefTexto(mes)}.`);
      renderBeneficios();
    },
  });
}
// marcar/desmarcar todos os pagamentos do grupo
function asMarcarTodos(m){ document.querySelectorAll('#asObs input[type=checkbox]').forEach(c => { c.checked = m; }); asContarMarcados(); }
function asContarMarcados(){
  const c = [...document.querySelectorAll('#asObs input[type=checkbox]:checked')];
  const el = document.getElementById('asMarcados');
  if(el) el.textContent = `${c.length} pagamento(s) marcado(s) · ${fmtBRL(c.reduce((s, x) => s + Number(x.dataset.valor || 0), 0))}`;
}
async function asDesfazer(ob){
  await Repo.assistencia.desassociar([ob]);
  AS.assoc.delete(ob);
  mostrarToast('Associação desfeita: o pagamento voltou para "A associar".');
  renderBeneficios();
}

/* ---------- exportação para o MEC (permissão "Exportação para o MEC") ---------- */
function asExportarMEC(){
  if(!podeExportarMEC()) return;
  const meses = [...new Set(pagamentosAssociados(baseAssistencia(), AS.assoc).filter(l => l.beneficio !== NAO_BENEFICIO).map(l => l.mesRef))].sort().reverse();
  AS.exp = { etapa: 'mes', email: Repo.emailAtual(), meses, mesRef: AS.f.mesRef || meses[0] || '' };
  abrirExportacaoMEC();
}
function abrirExportacaoMEC(){
  const linhas = linhasMEC(pagamentosAssociados(baseAssistencia(), AS.assoc).filter(l => !AS.exp.mesRef || l.mesRef === AS.exp.mesRef));
  const pendentes = gruposAAssociar(baseAssistencia(), AS.assoc, AS.ano).reduce((s, g) => s + g.obs_n, 0);
  const codigo = AS.exp.etapa === 'codigo';
  abrirFormModal({
    titulo: 'Exportar para o MEC', trilha: 'Exportar para o MEC',
    corpo: htmlExportacaoMEC({ exp: AS.exp, linhas, pendentes }),
    textoSalvar: codigo ? 'Exportar arquivo' : 'Enviar código por e-mail',
    aoSalvar: codigo ? asConfirmarCodigoMEC : asPedirCodigoMEC,
  });
}
function asMesExportacao(v){ AS.exp.mesRef = v; abrirExportacaoMEC(); }
async function asPedirCodigoMEC(){
  await Repo.pagamentos.pedirCodigo('mec');
  AS.exp.etapa = 'codigo';
  abrirExportacaoMEC();
}
async function asConfirmarCodigoMEC(){
  const codigo = pagDigitos((document.getElementById('pgCodigo') || {}).value);
  if(codigo.length !== 6) throw new Error('Digite os 6 dígitos do código recebido por e-mail.');
  const r = await Repo.pagamentos.exportar({ tipo: 'mec', codigo, ano: AS.ano, loteId: PG.lote.id, mesRef: AS.exp.mesRef || '' });
  baixarArquivo(r.nome, { base64: r.base64 }, r.tipo);
  AS.exp = null;
  fecharFormModal();
  mostrarToast('Arquivo do MEC exportado. A exportação ficou registrada.');
}
