/* ================= Compromissos a pagar — estado e eventos (v6.51) =================
 * Financeiro → Compromissos a pagar. Lê a importação vigente do relatório "Compromissos a pagar" (a mais recente),
 * uma vez por sessão (as partes ficam no navegador). Depois da primeira tela, liga os empenhos aos contratos e confere
 * com o liquidado a pagar da execução (o relatório de Execuções já lido pelo GEDI, também guardado no navegador).
 */
const CP = { lote: undefined, linhas: null, erro: null, desenho: 0, pagina: 1, carga: null,
  f: { busca: '', unidade: '', situacao: '', comp: '', tipoDH: '', grupo: '', mora: false },
  contratos: null, conf: null };
const CP_F_PADRAO = () => ({ busca: '', unidade: '', situacao: '', comp: '', tipoDH: '', grupo: '', mora: false });
// o dia do relatório: o da importação (os vencimentos são contados até ele)
const cpHoje = lote => { const e = lote && lote.em; const d = e && e.toDate ? e.toDate() : e ? new Date(e) : new Date(); return isNaN(d) ? new Date().toLocaleDateString('sv-SE') : d.toLocaleDateString('sv-SE'); };
const cpAno = () => (CP.lote && Number(CP.lote.ano)) || EXERCICIO.ano;
const unidadeDoCompromisso = l => (unidadeDaExecucao(l.ug, null, cpAno()) || {}).unidade || '';

async function carregarCompromissos(){
  if(CP.lote !== undefined) return;
  if(!CP.carga) CP.carga = (async () => {
    try {
      CP.lote = await Repo.compromissos.vigente();
      CP.linhas = CP.lote ? capitalizarLinhasTG(await Repo.compromissos.linhas(CP.lote)) : [];
    } catch(e){ CP.erro = traduzirErro(e); CP.lote = null; CP.linhas = []; }
  })();
  await CP.carga;
}
function cpVisiveis(){
  const vis = unidadesVisiveisOrc();
  return vis ? CP.linhas.filter(l => vis.includes(unidadeDoCompromisso(l))) : CP.linhas;
}
async function renderCompromissos(){
  const el = document.getElementById('contentCompromissos');
  if(!el || !podeVerPagina('compromissos')) return;
  const tok = ++CP.desenho;
  if(CP.lote === undefined){
    el.innerHTML = estadoCarregando('Carregando os compromissos…');
    await carregarCompromissos();
    if(tok !== CP.desenho || paginaAtual !== 'compromissos') return;
  }
  if(CP.erro){ el.innerHTML = estadoErro(CP.erro); return; }
  if(!CP.lote){ el.innerHTML = htmlSemCompromissos(); return; }
  definirBarraIntegracoes('compromissos', [tagFonte(situacaoDaFonte({ em: CP.lote.em, conferidoEm: CP.lote.conferidoEm }, (CP.lote.resumo || {}).cobreAte), 'Compromissos', `Compromissos de ${igData(cpHoje(CP.lote))}`)]);
  const hoje = cpHoje(CP.lote), ano = cpAno(), base = cpVisiveis();
  // sem grupo escolhido, a lista e os cartões deixam de fora as regularizações e as pendências de anos anteriores
  // (ficam nos grupos, a um clique); os cartões seguem os filtros da tela, menos o vencimento
  const atuais = CP.f.grupo || CP.f.busca ? base : base.filter(l => !['regularizacoes', 'antigos'].includes(cpGrupo(l, ano)));
  const filtradas = cpFiltrar(atuais, CP.f, hoje, ano, unidadeDoCompromisso).sort(cpOrdem(hoje, ano));
  const paraCartoes = cpFiltrar(atuais, { ...CP.f, situacao: '', mora: false }, hoje, ano, unidadeDoCompromisso);
  const paginas = Math.max(1, Math.ceil(filtradas.length / PAG_POR_PAGINA));
  if(CP.pagina > paginas) CP.pagina = paginas;
  el.innerHTML = htmlCompromissos({
    f: CP.f, lote: CP.lote, hoje, pagina: CP.pagina, total: filtradas.length,
    totalValor: filtradas.reduce((s, l) => cpSoma(s, l.valor), 0),
    linhas: filtradas.slice((CP.pagina - 1) * PAG_POR_PAGINA, CP.pagina * PAG_POR_PAGINA),
    r: cpResumo(paraCartoes, hoje, ano), rg: cpResumo(base, hoje, ano),
    unidades: [...new Set(base.map(unidadeDoCompromisso).filter(Boolean))].sort((a, b) => nomeUnidade(a).localeCompare(nomeUnidade(b))),
    tiposDH: [...new Set(base.map(l => l.dh.slice(15, 17)))].sort(),
    unidadeDe: unidadeDoCompromisso, contratos: CP.contratos, conf: CP.conf,
  });
  if(!CP.conf) cpLigacoes();
}
// contratos dos empenhos e conferência com a execução (uma vez por importação)
async function cpLigacoes(){
  const ano = cpAno(), lote = CP.lote;
  CP.conf = { carregando: true, ano };
  try {
    const x = typeof ctExecucaoDoAno === 'function' ? await ctExecucaoDoAno(ano) : null;
    if(CP.lote !== lote) return;
    CP.conf = { ano, ate: x && x.lote ? (x.lote.resumo || {}).cobreAte : null, r: x && x.lote ? cpConferir(cpVisiveis(), x.empenhos) : null };
    if(x && podeVerPagina('contratos')){
      await carregarContratos(ano);
      if(CTS.base){
        const nes = new Set(); CP.linhas.forEach(l => cpPartes(l).forEach(p => nes.add(p.ne)));
        CP.contratos = ctVinculos(CTS.base, { empenhos: x.empenhos.filter(e => nes.has(e.ne)), decisoes: x.decisoes }).porNE;
      }
    }
  } catch(e){ console.warn('Compromissos: ligações', e); CP.conf = { ano, r: null }; }
  if(paginaAtual === 'compromissos') renderCompromissos();
}

// para o Panorama Financeiro: os compromissos do dia sem regularizações e pendências de anos anteriores
function cpPanorama(){
  const hoje = cpHoje(CP.lote), ano = cpAno();
  const atuais = cpVisiveis().filter(l => !['regularizacoes', 'antigos'].includes(cpGrupo(l, ano)));
  return { hoje, r: cpResumo(atuais, hoje, ano) };
}
// vindo de um cartão (Panorama): abre a tela já filtrada
function cpAbrirFiltrado(situacao){ CP.f = { ...CP_F_PADRAO(), situacao }; CP.pagina = 1; switchPage('compromissos'); }

/* ---------- filtros ---------- */
function cpFiltro(campo, valor){ CP.f[campo] = valor; CP.pagina = 1; renderCompromissos(); }
let cpBuscaEspera = null;
function cpBuscar(el){ clearTimeout(cpBuscaEspera); const v = el.value; cpBuscaEspera = setTimeout(() => { if(CP.f.busca !== v.trim()){ CP.f.busca = v.trim(); CP.pagina = 1; renderCompromissos(); const i = document.getElementById('cpBusca'); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }, 250); }
function cpLimpar(){ CP.f = CP_F_PADRAO(); CP.pagina = 1; renderCompromissos(); }
function cpPagina(n){ CP.pagina = n; renderCompromissos(); const t = document.querySelector('.cp-tabela'); if(t) t.scrollIntoView({ block: 'start' }); }

/* ---------- PDF: a lista nos filtros da tela, na ordem escolhida ---------- */
async function cpPdf(){
  const hoje = cpHoje(CP.lote), ano = cpAno();
  const base = cpVisiveis(), atuais = CP.f.grupo || CP.f.busca ? base : base.filter(l => !['regularizacoes', 'antigos'].includes(cpGrupo(l, ano)));
  const lista = cpFiltrar(atuais, CP.f, hoje, ano, unidadeDoCompromisso).sort(cpOrdem(hoje, ano));
  const campos = [{ id: 'venc', rotulo: 'Vencimento' }, { id: 'unidade', rotulo: 'Unidade' }, { id: 'credor', rotulo: 'Credor' }, { id: 'valor', rotulo: 'Valor', num: true }];
  const crit = await escolherOrdemPdf({ chave: 'compromissos', campos, ordemTela: 'vencidos primeiro, depois pelo vencimento' });
  if(crit === null) return;
  const valorDe = (l, c) => c === 'unidade' ? nomeUnidade(unidadeDoCompromisso(l)) : c === 'credor' ? (l.credorNome || l.credor) : l[c];
  const ord = crit.length ? ordenarPorCriterios(lista, crit, valorDe) : lista;
  const f = CP.f, filtros = [
    f.grupo && { rotulo: 'Grupo', valor: CP_GRUPO_NOME[f.grupo] }, f.situacao && { rotulo: 'Vencimento', valor: f.situacao },
    f.comp && { rotulo: 'Tipo', valor: CP_COMP[f.comp] }, f.unidade && { rotulo: 'Unidade', valor: nomeUnidade(f.unidade) },
    f.tipoDH && { rotulo: 'Documento hábil', valor: f.tipoDH }, f.busca && { rotulo: 'Busca', valor: f.busca },
    !f.grupo && { rotulo: 'Fora da lista', valor: 'regularizações e pendências de anos anteriores' },
    crit.length && { rotulo: 'Ordem', valor: textoOrdemPdf(crit, campos) }].filter(Boolean);
  await gerarPdfTabela({
    titulo: 'Compromissos a pagar', arquivo: `compromissos-a-pagar-${hoje}.pdf`,
    linhasCab: [`Situação em ${igData(hoje)} · ${ord.length} compromisso(s) · ${fmtBRL(ord.reduce((s, l) => cpSoma(s, l.valor), 0))}`],
    filtros,
    colunas: [{ titulo: 'Vencimento' }, { titulo: 'Situação do vencimento' }, { titulo: 'Unidade' }, { titulo: 'Documento hábil' }, { titulo: 'Situação' }, { titulo: 'Credor' }, { titulo: 'Nota fiscal' }, { titulo: 'Empenho' }, { titulo: 'Processo' }, { titulo: 'Valor', num: true }],
    linhas: ord.map(l => [igData(l.venc), cpSituacao(l, hoje).nome, nomeUnidadeCurto(nomeUnidade(unidadeDoCompromisso(l)) || '') || l.ug, l.dh.slice(11), `${l.sit} ${l.sitNome || ''}`.trim(),
      /^\*\*\*/.test(l.credor) ? `${l.credor} (pessoa física)` : `${l.credorNome || ''} ${l.credor || ''}`.trim(), String(l.nfs || '').split(' ').slice(0, 6).join(', '),
      l.rateio ? 'retenção do documento' : l.ne ? TG.numeroCurtoNE(l.ne) : '—', l.processo || '—', igValor(l.valor)]),
    total: ['Total', '', '', '', '', '', '', '', '', igValor(ord.reduce((s, l) => cpSoma(s, l.valor), 0))],
    rodape: 'GEDI · Compromissos a pagar (Tesouro Gerencial)',
  });
}
