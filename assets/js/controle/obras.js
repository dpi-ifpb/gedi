/* ================= Controle · Obras, ObrasGov e Início =================
 * Carrega as importações do ObrasGov pelo repositório, junta os empenhos do Tesouro Gerencial (relatórios de
 * execuções de cada ano em que as obras têm empenho), pede os números ao modelo (modelo/obras.js), entrega à
 * visão (visao/obras.js) e responde aos cliques. As obras não dependem do exercício escolhido no topo.
 * O mapa (assets/js/dados/mapa-pb.js, ~90 KB) só é baixado quando a tela de Obras abre.
 */
const OB = { tela: 'lista', obra: null, ctObras: undefined, finCarregado: false, lotes: null, obras: null, vigente: null, auto: null, autoEdicao: null, autoSalvando: false, carregando: null, erro: '',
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
      OB.obras = OB.vigente ? (await Repo.obras.lerObras(OB.vigente.id)).map(capitalizarObra) : [];   // nomes com inicial maiúscula na tela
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
// a execução usada no empenhado e no pago das obras (o resumo guarda quando ela foi importada e conferida)
function situacaoDaFonteFinanceiro(fin){
  if(!fin || !fin.execucaoAte) return situacaoDaFonte(null);
  return situacaoDaFonte({ em: fin.execucaoEm || fin.calculadoEm, conferidoEm: fin.execucaoConferidoEm }, fin.execucaoAte);
}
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
  // contratos das obras (contas de controle do Tesouro Gerencial × ObrasGov): o avanço financeiro ao lado do físico
  if(OB.ctObras === undefined){ try { OB.ctObras = await Repo.contratos.dasObras(); } catch(e){ console.warn('Obras · contratos:', e); OB.ctObras = null; } if(paginaAtual !== 'obras') return; }
  const calc = calcularObras();
  // com os contratos, a execução vem do Tesouro Gerencial (cor do mapa) e o ObrasGov é conferido quanto à atualização
  if(OB.ctObras) calc.lista.forEach(o => {
    o.cts = OB.ctObras.porObra[o.id] || null; o.ctFin = ctAvancoFinanceiro(o.cts);
    o.faixa = faixaDaObra(o.ctFin && o.ctFin.pct != null ? o.ctFin.pct * 100 : null);
    o.atu = o.situacao === OBRAS.EM_EXECUCAO ? ctAtualizacaoObra(o, o.cts, OB.ctObras.ano, OBRAS.DIAS_DESATUALIZADA) : null;
  });
  const vm = { ...calc, comContratos: !!OB.ctObras, ctObras: OB.ctObras, filtro: OB.filtro, zoom: OB.zoom, comFinanceiro: !!OB.fin,
    fonte: { atualizadaEm: OB.vigente.fonteAtualizadaEm, obras: situacaoDaFonte(OB.vigente), execucao: situacaoDaFonteFinanceiro(OB.fin),
      calculadoEm: OB.fin ? OB.fin.calculadoEm : null } };
  // telas de detalhe (a trilha guarda o caminho): a obra, as obras com atualização devida e os contratos fora do ObrasGov
  const nomes = { devidas: 'Atualização devida no ObrasGov', semcad: 'Contratos de obra fora do ObrasGov' };
  const o = OB.tela === 'obra' ? calc.lista.find(x => x.id === OB.obra) : null;
  if(OB.tela === 'obra' && !o) OB.tela = OB.obraDe || 'lista';
  if(OB.tela === 'obra'){
    const itens = OB.obraDe && nomes[OB.obraDe] ? [{ rotulo: nomes[OB.obraDe], onclick: `obIr('${OB.obraDe}')` }] : [];
    definirTrilha('obras', "obIr('lista')", [...itens, { rotulo: o.nome || o.id }]);
    el.innerHTML = htmlObraDetalhe(o, vm);
    if(o.ctFin) desenharAvancoObra(o, OB.ctObras);
    return;
  }
  if(nomes[OB.tela] && OB.ctObras){
    definirTrilha('obras', "obIr('lista')", [{ rotulo: nomes[OB.tela] }]);
    el.innerHTML = `<h2 class="titulo-n2 pan-n2">${nomes[OB.tela]}</h2>${OB.tela === 'devidas' ? htmlObrasDevidas(vm) : htmlObrasSemCadastro(vm)}`;
    return;
  }
  OB.tela = 'lista';
  definirTrilha('obras', null, []);
  el.innerHTML = htmlObras(vm);
  obMapaLigar();
}
/* ---------------- zoom do mapa ----------------
 * Escala de 1× a 16×, em torno de um ponto (o centro, o duplo clique, o cursor com Ctrl + rolagem ou o meio
 * dos dois dedos). Arrastar move o mapa; um arrasto não abre a obra. O zoom é mantido ao trocar o filtro. */
const OB_ZOOM_MAX = 16;
OB.zoom = { k: 1, x: 0, y: 0 };
function obMapaDim(){ return { W: MAPA_PB.largura + 24, H: MAPA_PB.altura + 24, x0: -12, y0: -12 }; }
// mantém o mapa dentro da área (não deixa sair de vista)
function obMapaLimitar(z){
  const { W, H, x0, y0 } = obMapaDim();
  z.k = Math.max(1, Math.min(OB_ZOOM_MAX, z.k));
  // translate(x) scale(k): o mapa [x0, x0+W] vai para [x + k·x0, x + k·(x0+W)], que deve cobrir a área visível
  const minX = (x0 + W) * (1 - z.k), maxX = x0 * (1 - z.k);
  const minY = (y0 + H) * (1 - z.k), maxY = y0 * (1 - z.k);
  z.x = Math.min(maxX, Math.max(minX, z.x)); z.y = Math.min(maxY, Math.max(minY, z.y));
  if(z.k === 1){ z.x = 0; z.y = 0; }
  return z;
}
// aplica o zoom sem redesenhar a tela: transformação do grupo, raio dos marcadores e tamanho dos textos
// Obras que, na escala atual, se sobrepõem na tela formam um grupo e ficam em roda em volta do centro do grupo,
// lado a lado (afastamento dx, dy em pixels do mapa, independente do zoom). Ao aproximar, os grupos se desfazem
// e cada obra volta ao seu lugar.
function obMapaEspalhar(pts, k){
  const out = pts.map(p => ({ ...p, dx: 0, dy: 0 }));
  const grupo = out.map((_, i) => i);
  const raiz = i => grupo[i] === i ? i : (grupo[i] = raiz(grupo[i]));
  for(let i = 0; i < out.length; i++) for(let j = i + 1; j < out.length; j++){
    const a = out[i], b = out[j];
    if(Math.hypot(a.x - b.x, a.y - b.y) * k < (a.r + b.r) + 2) grupo[raiz(i)] = raiz(j);
  }
  const grupos = new Map();
  out.forEach((p, i) => { const g = raiz(i); if(!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(p); });
  grupos.forEach(g => {
    if(g.length < 2) return;
    const cx = g.reduce((s, p) => s + p.x, 0) / g.length, cy = g.reduce((s, p) => s + p.y, 0) / g.length;
    const rmax = Math.max(...g.map(p => p.r));
    // raio da roda: os vizinhos não se sobrepõem (corda ≥ 2·rmax)
    const roda = g.length === 2 ? rmax * 1.05 : rmax * 1.05 / Math.sin(Math.PI / g.length);
    // ordem pelo ângulo real, para a roda lembrar a posição de cada obra
    g.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
    g.forEach((p, i) => { const ang = -Math.PI / 2 + 2 * Math.PI * i / g.length;
      p.dx = (cx - p.x) * k + Math.cos(ang) * roda; p.dy = (cy - p.y) * k + Math.sin(ang) * roda; });
  });
  return out;
}
function obMapaAplicar(){
  const g = document.getElementById('obMapaZoom'), svg = document.getElementById('obMapa');
  if(!g || !svg) return;
  const z = OB.zoom;
  g.setAttribute('transform', `translate(${z.x.toFixed(2)} ${z.y.toFixed(2)}) scale(${z.k})`);
  const cs = [...g.querySelectorAll('circle[data-r]')];
  obMapaEspalhar(cs.map(c => ({ x: +c.dataset.x, y: +c.dataset.y, r: +c.dataset.r })), z.k).forEach((d, i) => {
    const c = cs[i];
    c.setAttribute('r', (d.r / z.k).toFixed(2));
    c.setAttribute('cx', (d.x + d.dx / z.k).toFixed(2)); c.setAttribute('cy', (d.y + d.dy / z.k).toFixed(2));
  });
  g.querySelectorAll('text.ob-ref').forEach(t => { t.style.fontSize = (15 / z.k).toFixed(2) + 'px'; t.setAttribute('y', (Number(t.dataset.y) + 26 / z.k).toFixed(1)); });
  svg.dataset.k = z.k;
  const box = svg.closest('.ob-mapa-area');
  if(box) box.querySelectorAll('.ob-zoom-b').forEach((b, i) => { if(i > 0) b.disabled = z.k <= 1; });
  svg.classList.toggle('ob-mapa-movel', z.k > 1);
}
// ponto do mapa (unidades do viewBox) sob uma posição da tela
function obMapaPonto(clientX, clientY){
  const svg = document.getElementById('obMapa');
  const p = svg.createSVGPoint(); p.x = clientX; p.y = clientY;
  return p.matrixTransform(svg.getScreenCTM().inverse());
}
function obMapaZoomEm(fator, px, py){
  const z = OB.zoom, k2 = Math.max(1, Math.min(OB_ZOOM_MAX, z.k * fator));
  if(k2 === z.k) return;
  // o ponto (px, py) da tela continua no mesmo lugar
  z.x = px - (px - z.x) * (k2 / z.k); z.y = py - (py - z.y) * (k2 / z.k); z.k = k2;
  obMapaLimitar(z); obMapaAplicar();
}
function obMapaZoomBotao(fator){ const { W, H, x0, y0 } = obMapaDim(); obMapaZoomEm(fator, x0 + W / 2, y0 + H / 2); }
function obMapaZoomRestaurar(){ OB.zoom = { k: 1, x: 0, y: 0 }; obMapaAplicar(); }
let obArrasto = null;   // { id, x, y, zx, zy, moveu } ou, com dois dedos, { pinça }
const obToques = new Map();
function obMapaLigar(){
  const svg = document.getElementById('obMapa');
  if(!svg || svg.dataset.ligado) return;
  svg.dataset.ligado = '1';
  obMapaAplicar();
  svg.addEventListener('wheel', e => {
    if(!(e.ctrlKey || e.metaKey)) return;   // sem Ctrl, a rolagem continua rolando a página
    e.preventDefault();
    const p = obMapaPonto(e.clientX, e.clientY);
    obMapaZoomEm(Math.exp(-e.deltaY * 0.0025), p.x, p.y);
  }, { passive: false });
  svg.addEventListener('dblclick', e => { e.preventDefault(); const p = obMapaPonto(e.clientX, e.clientY); obMapaZoomEm(e.shiftKey ? 1 / 2 : 2, p.x, p.y); });
  svg.addEventListener('pointerdown', e => {
    obToques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(obToques.size === 2){
      const [a, b] = [...obToques.values()];
      obArrasto = { pinca: Math.hypot(a.x - b.x, a.y - b.y), moveu: true };
      return;
    }
    if(OB.zoom.k <= 1 && e.pointerType === 'mouse') { obArrasto = { x: e.clientX, y: e.clientY, moveu: false, parado: true }; return; }
    obArrasto = { x: e.clientX, y: e.clientY, zx: OB.zoom.x, zy: OB.zoom.y, moveu: false };
  });
  svg.addEventListener('pointermove', e => {
    if(!obArrasto) return;
    if(obToques.has(e.pointerId)) obToques.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if(obArrasto.pinca && obToques.size === 2){
      const [a, b] = [...obToques.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      const p = obMapaPonto((a.x + b.x) / 2, (a.y + b.y) / 2);
      obMapaZoomEm(d / obArrasto.pinca, p.x, p.y); obArrasto.pinca = d;
      e.preventDefault(); return;
    }
    if(obArrasto.parado) return;
    const dx = e.clientX - obArrasto.x, dy = e.clientY - obArrasto.y;
    if(!obArrasto.moveu && Math.hypot(dx, dy) < 5) return;
    obArrasto.moveu = true;
    const m = svg.getScreenCTM(), s = 1 / m.a;   // pixels da tela → unidades do viewBox
    OB.zoom.x = obArrasto.zx + dx * s; OB.zoom.y = obArrasto.zy + dy * s;
    obMapaLimitar(OB.zoom); obMapaAplicar();
    if(!svg.hasPointerCapture(e.pointerId)) try { svg.setPointerCapture(e.pointerId); } catch(_){}
  });
  const soltar = e => { obToques.delete(e.pointerId); if(!obToques.size){ const a = obArrasto; obArrasto = null; OB.arrastou = !!(a && a.moveu); setTimeout(() => { OB.arrastou = false; }, 0); } };
  svg.addEventListener('pointerup', soltar); svg.addEventListener('pointercancel', soltar);
}
// clique num marcador: abre a obra, a não ser que tenha sido o fim de um arrasto
function obPinClique(e, id){ if(OB.arrastou) return; obAbrirObra(id); }

function obFiltro(f){ OB.filtro = f; renderObras(); }
// navegação entre as telas do Panorama das Obras (sempre do topo)
function obIr(tela){ OB.tela = tela; renderObras(); const main = document.querySelector('.main'); if(main) main.scrollTop = 0; window.scrollTo(0, 0); }
function obAbrirObra(id){ OB.obraDe = OB.tela === 'obra' ? OB.obraDe : OB.tela; OB.obra = id; obIr('obra'); }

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
// o Início nunca fica em branco: uma falha ao montar o resumo aparece na tela (e no console)
async function renderInicio(){
  const el = document.getElementById('contentInicio');
  try { await montarInicio(); }
  catch(e){ console.error('Início:', e); if(el && paginaAtual === 'sobre') el.innerHTML = estadoErro(`Não foi possível montar o resumo: ${traduzirErro(e)}`); }
}
async function montarInicio(){
  const el = document.getElementById('contentInicio');
  if(!el) return;
  const veOrc = podeVerPagina('panorama'), veObras = podeVerPagina('obras');
  if(!el.innerHTML.trim()) el.innerHTML = estadoCarregando('Montando o resumo…');
  // a mesma carga da aba Importação automática (agenda + cópia de edição), para a aba não abrir pela metade depois
  const autoTG = async () => { if(!IG.auto) await carregarAutomaticaTG(); };
  const [calc] = await Promise.all([veOrc ? prepararPanorama(null, 'sobre', true) : null, veObras ? carregarObras() : null, veOrc ? autoTG() : null]);
  if(paginaAtual !== 'sobre') return;
  if(veObras && OB.vigente && !OB.finCarregado){ try { await carregarFinanceiroObras(); } catch(e){ console.warn(e); } if(paginaAtual !== 'sobre') return; }
  const ano = EXERCICIO.ano;
  // integrações: uma etiqueta por fonte de dados, agrupadas pela integração; cada uma abre a tela da integração
  const integracoes = [];
  if(veOrc && IG.lotes){
    const tags = [['dotacao', 'Dotações'], ['nc', 'Créditos'], ['execucao', 'Execução'], ['eventos', 'Execução – eventos']]
      .filter(([t]) => t !== 'dotacao' || podeVerDotacao())
      .map(([t, rot]) => { const v = loteVigente(t, ano); return tagFonte(situacaoDaFonte(v, v && v.resumo.cobreAte), rot); });
    const peca = pecaVigente(ano);
    tags.push({ rot: peca ? `Peça: ${peca.nome}` : 'Peça: sem versão publicada', cls: '', onclick: "switchPage('peca')", title: 'Abrir a Peça Orçamentária' });
    integracoes.push({ nome: 'Tesouro Gerencial', onclick: "switchPage('integracoes')", tags, auto: IG.auto ? IG.auto.agenda.ativa : null });
  }
  if(veObras){   // o Leitor de Obras vê a etiqueta, sem o clique (não acessa a tela ObrasGov)
    const v = OB.vigente;
    integracoes.push({ nome: 'ObrasGov', onclick: podeVerPagina('obrasgov') ? "switchPage('obrasgov')" : null, auto: OB.auto ? OB.auto.agenda.ativa : null,
      tags: [tagFonte(situacaoDaFonte(v), 'Obras', v ? `Obras até ${igData(v.fonteAtualizadaEm)}` : '')] });
  }
  const temOrc = calc && ['dotacao', 'nc', 'execucao'].some(t => loteVigente(t, ano));
  el.innerHTML = htmlInicio({
    orcamento: veOrc ? (temOrc ? { origem: calc.vm.origens.todos } : { vazio: true, ano }) : null,
    obras: veObras && OB.vigente ? calcularObras().cenario : null,
    integracoes,
  });
}

aoMudarDadosRegistrar(['pecas'], () => { if(typeof paginaAtual !== 'undefined' && paginaAtual === 'sobre') renderInicio(); });
