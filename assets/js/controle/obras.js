/* ================= Controle · Obras, ObrasGov e Início =================
 * Carrega as importações do ObrasGov pelo repositório, pede os números ao modelo (modelo/obras.js),
 * entrega à visão (visao/obras.js) e responde aos cliques. O mapa (assets/js/dados/mapa-pb.js) só é
 * baixado quando uma tela com mapa abre.
 */
const OB = { lotes: null, obras: null, vigente: null, auto: null, carregando: false, erro: '', filtro: 'execucao', aba: 'importacoes', calc: null, focoAntes: null };

async function carregarObras(){
  if(OB.carregando || OB.lotes) return;
  OB.carregando = true;
  try {
    const [lotes, auto] = await Promise.all([Repo.obras.listarLotes(), Repo.obras.lerAutomatica()]);
    OB.lotes = lotes; OB.auto = auto;
    OB.vigente = lotes.find(l => l.status === 'ativo') || null;
    OB.obras = OB.vigente ? await Repo.obras.lerObras(OB.vigente.id) : [];
  } catch(e){ console.error(e); OB.erro = traduzirErro(e); OB.lotes = OB.lotes || []; OB.obras = OB.obras || []; }
  OB.carregando = false;
}
function carregarMapaPB(){
  if(typeof MAPA_PB !== 'undefined' || document.getElementById('scriptMapaPB')) return;
  const s = document.createElement('script');
  s.id = 'scriptMapaPB'; s.src = 'assets/js/dados/mapa-pb.js?v=' + (window.GEDI_VERSAO || '');
  s.onload = () => { if(paginaAtual === 'obras') renderObras(); };
  document.head.appendChild(s);
}
function calcularObras(){
  if(!OB.calc) OB.calc = montarObras(OB.obras || [], new Map(), [String(EXERCICIO.ano)]);   // PROTÓTIPO: cruzamento com os empenhos na implementação
  return OB.calc;
}

/* ---------------- tela de Obras ---------------- */
async function renderObras(){
  const el = document.getElementById('contentObras');
  if(!el || !podeVerPagina('obras')) return;
  if(!OB.lotes){ el.innerHTML = estadoCarregando('Carregando as obras…'); await carregarObras(); if(paginaAtual !== 'obras') return; }
  carregarMapaPB();
  if(!OB.vigente){ el.innerHTML = `<div class="state-box"><h3>Nenhuma obra importada</h3><p>As obras chegam pela integração com o ObrasGov (Integrações → ObrasGov).</p></div>`; return; }
  const vm = { ...calcularObras(), filtro: OB.filtro, fonte: { atualizadaEm: OB.vigente.fonteAtualizadaEm, importadaEm: OB.vigente.em } };
  el.innerHTML = htmlObras(vm) + '<div id="obPopup"></div>';
}
function obFiltro(f){ OB.filtro = f; renderObras(); }
function obAbrirObra(id){
  const caixa = document.getElementById('obPopup');
  const o = calcularObras().lista.find(x => x.id === id);
  if(!caixa || !o) return;
  OB.focoAntes = document.activeElement;
  caixa.innerHTML = htmlPopupObra(o);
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
  el.innerHTML = htmlCabObrasGov(abas, OB.aba);
  const corpo = document.getElementById('ogCorpo');
  const proxima = proximaVerificacao(OB.auto.agenda);
  if(OB.aba === 'automatica') corpo.innerHTML = htmlAgendaObras({ ...OB.auto, edicao: OB.auto.agenda, podeEditar: temPerfil(['administrador']), proxima });
  else if(OB.aba === 'obras') corpo.innerHTML = `<p class="form-nota ig-nota">Na implementação: a lista das obras como vieram do ObrasGov, com todos os campos importados (endereço, CEP, natureza, espécie, fontes, contratos com vigência e link, empenhos com a chave completa), para conferência.</p>`;
  else corpo.innerHTML = htmlImportacoesObras({ lotes: OB.lotes, vigente: OB.vigente, agenda: OB.auto.agenda, proxima });
}
function obAba(a){ OB.aba = a; renderObrasGov(); }
function obAutoAtivar(){} function obAutoDia(){}   // PROTÓTIPO

/* ---------------- Início ---------------- */
async function renderInicio(){
  const el = document.getElementById('contentInicio');
  if(!el) return;
  const veOrc = podeVerPagina('panorama'), veObras = podeVerPagina('obras');
  el.innerHTML = estadoCarregando('Montando o resumo…');
  const [calc] = await Promise.all([veOrc ? prepararPanorama(null, 'sobre') : null, veObras ? carregarObras() : null]);
  if(paginaAtual !== 'sobre') return;
  const fontes = [];
  if(veOrc && IG.lotes){
    const ano = EXERCICIO.ano;
    [['dotacao', 'Dotações'], ['nc', 'Créditos'], ['execucao', 'Execução']].forEach(([t, rot]) => {
      const v = loteVigente(t, ano); if(v) fontes.push([`${rot} até ${igData(v.resumo.cobreAte)}`, (diasUteisDesde(v.resumo.cobreAte) || 0) <= 1]); });
  }
  if(veObras && OB.vigente) fontes.push([`ObrasGov até ${igData(OB.vigente.fonteAtualizadaEm)}`, true]);
  el.innerHTML = htmlInicio({
    orcamento: calc ? { ano: EXERCICIO.ano, origem: calc.vm.origens.todos } : null,
    obras: veObras && OB.vigente ? calcularObras().cenario : null,
    fontes,
  });
}
