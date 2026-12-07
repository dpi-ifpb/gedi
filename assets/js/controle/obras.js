/* ================= Controle · Obras, ObrasGov e Início =================
 * Carrega as importações do ObrasGov pelo repositório, junta os empenhos do Tesouro Gerencial (relatórios de
 * execuções de cada ano em que as obras têm empenho), pede os números ao modelo (modelo/obras.js), entrega à
 * visão (visao/obras.js) e responde aos cliques. As obras não dependem do exercício escolhido no topo.
 * O mapa (assets/js/dados/mapa-pb.js, ~90 KB) só é baixado quando a tela de Obras abre.
 */
const OB = { finCarregado: false, lotes: null, obras: null, vigente: null, auto: null, autoEdicao: null, autoSalvando: false, carregando: null, erro: '',
  filtro: 'execucao', aba: 'importacoes', fin: null, finChave: '', calc: null, focoAntes: null, busca: '' };
const OBRAS_AGENDA_PADRAO = { ativa: false, dias: [0], horarios: ['07:00'], cnpj: OBRAS.CNPJ_IFPB };
const podeConfigurarObras = () => temPerfil(P_ADMIN);

/* ---------------- carga ---------------- */
function carregarObras(forcar){
  if(forcar){ OB.lotes = null; OB.calc = null; OB.finCarregado = false; }
  if(OB.lotes) return Promise.resolve();
  if(!OB.carregando) OB.carregando = (async () => {
    OB.erro = '';
    try {
      const [lotes, auto] = await Promise.all([Repo.obras.listarLotes(), !podeVerPagina('obrasgov') ? { agenda: { ...OBRAS_AGENDA_PADRAO }, verificacoes: [] } : Repo.obras.lerAutomatica().catch(e => { console.warn('ObrasGov · agenda:', e); return { agenda: { ...OBRAS_AGENDA_PADRAO }, verificacoes: [] }; })]);
      OB.vigente = loteObrasVigente(lotes);
      OB.obras = OB.vigente ? await Repo.obras.lerObras(OB.vigente.id) : [];
      OB.lotes = lotes; OB.auto = auto; OB.calc = null;
      OB.autoEdicao = { ativa: auto.agenda.ativa, dias: [...auto.agenda.dias], horarios: [...auto.agenda.horarios], cnpj: auto.agenda.cnpj };
    } catch(e){ console.error(e); OB.erro = traduzirErro(e); OB.lotes = []; OB.obras = []; OB.auto = { agenda: { ...OBRAS_AGENDA_PADRAO }, verificacoes: [] }; OB.autoEdicao = { ...OBRAS_AGENDA_PADRAO }; }
    OB.carregando = null;
  })();
  return OB.carregando;
}
// empenhado e pago das obras: o resumo que a conta do GEDI calcula a partir dos relatórios de execuções
// (obras_financeiro/atual). Todos leem o mesmo resumo, inclusive o Leitor de Obras, que não vê o Tesouro Gerencial.
async function carregarFinanceiroObras(forcar){
  if(OB.finCarregado && !forcar) return;
  const r = await Repo.obras.lerFinanceiro();
  OB.fin = r ? { ...finDoResumo(r.empenhos), anos: r.anos || [], calculadoEm: r.calculadoEm, execucaoAte: r.execucaoAte || null, loteObras: r.loteObras } : null;
  OB.finCarregado = true; OB.calc = null;
}
function carregarMapaPB(){
  if(typeof MAPA_PB !== 'undefined' || document.getElementById('scriptMapaPB')) return;
  const s = document.createElement('script');
  s.id = 'scriptMapaPB'; s.src = 'assets/js/dados/mapa-pb.js?v=' + (window.GEDI_VERSAO || '');
  s.onload = () => { if(paginaAtual === 'obras') renderObras(); };
  document.head.appendChild(s);
}
function calcularObras(){
  if(!OB.calc) OB.calc = montarObras(OB.obras || [], OB.fin, OB.fin ? OB.fin.anos : []);
  return OB.calc;
}
/* ---------------- tela de Obras ---------------- */
async function renderObras(){
  const el = document.getElementById('contentObras');
  if(!el || !podeVerPagina('obras')) return;
  if(!OB.lotes){ el.innerHTML = estadoCarregando('Carregando as obras…'); await carregarObras(); if(paginaAtual !== 'obras') return; }
  carregarMapaPB();
  if(OB.erro){ el.innerHTML = estadoErro(OB.erro); return; }
  if(!OB.vigente){ el.innerHTML = `<div class="state-box"><h3>Nenhuma obra importada</h3><p>As obras chegam pela integração com o ObrasGov (Integrações → ObrasGov).</p></div>`; return; }
  if(!OB.finCarregado){
    el.innerHTML = estadoCarregando('Lendo o empenhado e o pago das obras…');
    try { await carregarFinanceiroObras(); } catch(e){ console.warn('Obras · empenhos:', e); }
    if(paginaAtual !== 'obras') return;
  }
  const vm = { ...calcularObras(), filtro: OB.filtro, comFinanceiro: !!OB.fin,
    fonte: { atualizadaEm: OB.vigente.fonteAtualizadaEm, importadaEm: OB.vigente.em, execucao: OB.fin ? OB.fin.execucaoAte : null,
      calculadoEm: OB.fin ? OB.fin.calculadoEm : null } };
  el.innerHTML = htmlObras(vm) + '<div id="obPopup"></div>';
}
function obFiltro(f){ OB.filtro = f; renderObras(); }
function obAbrirObra(id){
  const caixa = document.getElementById('obPopup');
  const o = calcularObras().lista.find(x => x.id === id);
  if(!caixa || !o) return;
  OB.focoAntes = document.activeElement;
  caixa.innerHTML = htmlPopupObra(o, !!OB.fin);
  const b = caixa.querySelector('.pan-pop-fechar'); if(b) b.focus();
  document.addEventListener('keydown', obTeclaPopup);
}
function obFecharObra(){
  const caixa = document.getElementById('obPopup'); if(caixa) caixa.innerHTML = '';
  document.removeEventListener('keydown', obTeclaPopup);
  if(OB.focoAntes && OB.focoAntes.focus) OB.focoAntes.focus();
  OB.focoAntes = null;
}
function obTeclaPopup(e){ if(e.key === 'Escape') obFecharObra(); }

/* ---------------- Integrações · ObrasGov ---------------- */
async function renderObrasGov(){
  const el = document.getElementById('contentObrasGov');
  if(!el || !podeVerPagina('obrasgov')) return;
  if(!OB.lotes){ el.innerHTML = estadoCarregando('Carregando as importações…'); await carregarObras(); if(paginaAtual !== 'obrasgov') return; }
  const abas = [['importacoes', 'Importações'], ['automatica', 'Importação automática'], ['obras', 'Obras importadas']];
  el.innerHTML = htmlCabObrasGov(abas, OB.aba, OB.erro);
  obDesenharAba();
}
function obDesenharAba(){
  const corpo = document.getElementById('ogCorpo');
  if(!corpo) return;
  const proxima = proximaVerificacao(OB.auto.agenda);
  if(OB.aba === 'automatica'){
    const a = OB.auto.agenda, e = OB.autoEdicao;
    const mudou = obAgendaMudou();
    corpo.innerHTML = htmlAgendaObras({ ...OB.auto, edicao: e, podeEditar: podeConfigurarObras(), proxima, mudou, salvando: OB.autoSalvando });
  } else if(OB.aba === 'obras') corpo.innerHTML = htmlObrasImportadas(OB.obras || [], OB.vigente, OB.busca);
  else corpo.innerHTML = htmlImportacoesObras({ lotes: OB.lotes, vigente: OB.vigente, agenda: OB.auto.agenda, proxima,
    falhas: (OB.auto.verificacoes || []).filter(v => v.erro) });
}
function obAba(a){ OB.aba = a; renderObrasGov(); }
function obBuscar(v){ OB.busca = v; const c = document.getElementById('ogObrasLista'); if(c) c.outerHTML = htmlListaObrasImportadas(OB.obras || [], v); }
// agenda (só o administrador altera)
function obAgendaMudou(){
  const a = OB.auto.agenda, e = OB.autoEdicao;
  return e.ativa !== a.ativa || JSON.stringify(e.dias) !== JSON.stringify(a.dias) || JSON.stringify(e.horarios) !== JSON.stringify(a.horarios) || soDigitos(e.cnpj) !== soDigitos(a.cnpj);
}
// CNPJ: guarda o que foi digitado e só atualiza o aviso e o botão (sem redesenhar, para não perder o foco)
function obAutoCnpj(v){
  OB.autoEdicao.cnpj = v;
  const valido = cnpjValido(v);
  const aviso = document.getElementById('obCnpjAviso'), campo = document.getElementById('obCnpj'), salvar = document.getElementById('obSalvarAgenda');
  if(campo) campo.setAttribute('aria-invalid', String(!valido));
  if(aviso) aviso.textContent = valido ? (soDigitos(v) === OBRAS.CNPJ_IFPB ? 'CNPJ do IFPB.' : 'Outro órgão: a próxima importação troca as obras pelas desse CNPJ.') : 'CNPJ inválido: confira os 14 dígitos.';
  if(aviso) aviso.classList.toggle('ob-cnpj-erro', !valido);
  if(salvar) salvar.disabled = !obAgendaMudou() || OB.autoSalvando;
}
function obAutoAtivar(v){ OB.autoEdicao.ativa = !!v; obDesenharAba(); }
function obAutoDia(d){
  const dias = OB.autoEdicao.dias;
  OB.autoEdicao.dias = dias.includes(d) ? dias.filter(x => x !== d) : [...dias, d].sort();
  obDesenharAba();
}
function obAutoAdicionarHora(){
  const v = (document.getElementById('obNovaHora') || {}).value || '';
  if(!/^\d{2}:\d{2}$/.test(v)){ mostrarToast('Escolha um horário.', true); return; }
  if(!OB.autoEdicao.horarios.includes(v)) OB.autoEdicao.horarios = [...OB.autoEdicao.horarios, v].sort();
  obDesenharAba();
}
function obAutoRemoverHora(h){ OB.autoEdicao.horarios = OB.autoEdicao.horarios.filter(x => x !== h); obDesenharAba(); }
async function obAutoSalvar(){
  if(!podeConfigurarObras()) return;
  const ed = OB.autoEdicao;
  if(ed.ativa && (!ed.dias.length || !ed.horarios.length)){ mostrarToast('Para ativar, escolha pelo menos um dia e um horário.', true); return; }
  if(!cnpjValido(ed.cnpj)){ mostrarToast('Informe um CNPJ válido (14 dígitos).', true); return; }
  OB.autoSalvando = true; obDesenharAba();
  try {
    await Repo.obras.salvarAgenda({ ...ed, cnpj: soDigitos(ed.cnpj) }, OB.auto.agenda);
    mostrarToast('Configuração da importação das obras salva.');
    OB.auto = await Repo.obras.lerAutomatica();
    OB.autoEdicao.cnpj = OB.auto.agenda.cnpj;
  } catch(e){ mostrarToast(`Não foi possível salvar a agenda: ${traduzirErro(e)}`, true); }
  OB.autoSalvando = false; obDesenharAba();
}
async function obImportarAgora(){
  if(!podeConfigurarObras()) return;
  try {
    await Repo.obras.pedirImportacao();
    mostrarToast('Importação pedida: o ObrasGov será consultado em até 15 minutos.');
    OB.auto = await Repo.obras.lerAutomatica(); obDesenharAba();
  } catch(e){ mostrarToast(`Não foi possível pedir a importação: ${traduzirErro(e)}`, true); }
}

/* ---------------- Início ---------------- */
// cenários dos módulos que o usuário acessa; o orçamento segue o exercício do topo, as obras não têm exercício
async function renderInicio(){
  const el = document.getElementById('contentInicio');
  if(!el) return;
  const veOrc = podeVerPagina('panorama'), veObras = podeVerPagina('obras');
  if(!el.innerHTML.trim()) el.innerHTML = estadoCarregando('Montando o resumo…');
  const autoTG = async () => { if(!IG.auto){ try { IG.auto = await Repo.automatica.ler(); } catch(e){ console.warn(e); } } };
  const [calc] = await Promise.all([veOrc ? prepararPanorama(null, 'sobre', true) : null, veObras ? carregarObras() : null, veOrc ? autoTG() : null]);
  if(paginaAtual !== 'sobre') return;
  if(veObras && OB.vigente && !OB.finCarregado){ try { await carregarFinanceiroObras(); } catch(e){ console.warn(e); } if(paginaAtual !== 'sobre') return; }
  const ano = EXERCICIO.ano;
  // integrações: uma etiqueta por fonte de dados, agrupadas pela integração; cada uma abre a tela da integração
  const integracoes = [];
  if(veOrc && IG.lotes){
    const hoje = new Date().toDateString();
    const quando = x => x && x.em ? (x.em.toDate ? x.em.toDate() : new Date(x.em)) : null;
    const tags = [['dotacao', 'Dotações'], ['nc', 'Créditos'], ['execucao', 'Execução'], ['eventos', 'Execução – eventos']]
      .filter(([t]) => t !== 'dotacao' || podeVerDotacao())
      .map(([t, rot]) => { const v = loteVigente(t, ano);
        return v ? { rot: `${rot} até ${igData(v.resumo.cobreAte)}`, cls: quando(v) && quando(v).toDateString() === hoje ? 'ok' : 'pan-tag-falta', title: `Importado em ${igDataHora(quando(v))}` }
          : { rot: `${rot}: sem importação`, cls: 'pan-tag-falta', title: `Nenhuma importação em ${ano}` }; });
    const peca = pecaVigente(ano);
    tags.push({ rot: peca ? `Peça: ${peca.nome}` : 'Peça: sem versão publicada', cls: '', onclick: "switchPage('peca')", title: 'Abrir a Peça Orçamentária' });
    integracoes.push({ nome: 'Tesouro Gerencial', onclick: "switchPage('integracoes')", tags, auto: IG.auto ? IG.auto.agenda.ativa : null });
  }
  if(veObras){   // o Leitor de Obras vê a etiqueta, sem o clique (não acessa a tela ObrasGov)
    const v = OB.vigente, recente = v && v.em && (Date.now() - v.em) < 8 * 864e5;
    integracoes.push({ nome: 'ObrasGov', onclick: podeVerPagina('obrasgov') ? "switchPage('obrasgov')" : null, auto: OB.auto ? OB.auto.agenda.ativa : null,
      tags: [v ? { rot: `Obras até ${igData(v.fonteAtualizadaEm)}`, cls: recente ? 'ok' : 'pan-tag-falta', title: `Importado em ${igDataHora(v.em)}` } : { rot: 'Obras: sem importação', cls: 'pan-tag-falta' }] });
  }
  const temOrc = calc && ['dotacao', 'nc', 'execucao'].some(t => loteVigente(t, ano));
  el.innerHTML = htmlInicio({
    orcamento: veOrc ? (temOrc ? { origem: calc.vm.origens.todos } : { vazio: true, ano }) : null,
    obras: veObras && OB.vigente ? calcularObras().cenario : null,
    integracoes,
  });
}

aoMudarDadosRegistrar(['pecas'], () => { if(typeof paginaAtual !== 'undefined' && paginaAtual === 'sobre') renderInicio(); });
