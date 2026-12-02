/* ================= Controle · Panorama do Orçamento =================
 * Escolhe o exercício e a tela (resumo ou um detalhe), carrega as importações vigentes (pelo
 * controle de Integrações), pede os números ao modelo (montarPanorama, caminhoDoCredito) e entrega
 * à visão. Os números ficam guardados enquanto nada muda, para ir e voltar entre as telas sem recalcular.
 */
const PAN = { ano: null, carregando: false, tela: 'resumo', ug: null, versao: 0, calc: null, focoAntes: null };
const PAN_TELAS = ['resumo', 'semdir', 'execucao', 'outros', 'caminho'];

const anosPanorama = () => {
  const anos = new Set([new Date().getFullYear()]);
  (IG.lotes || []).forEach(l => anos.add(l.ano));
  TABELAS.despesas.forEach(d => { if(d.ano) anos.add(Number(d.ano)); });
  return [...anos].sort((a, b) => b - a);
};

async function renderPanorama(){
  const el = document.getElementById('contentPanorama');
  if(!el || !podeVerPagina('panorama')) return;
  if(!IG.lotes){
    el.innerHTML = estadoCarregando('Carregando os dados integrados…');
    if(!PAN.carregando){ PAN.carregando = true; await carregarLotesTG(); PAN.carregando = false; }
    if(!IG.lotes) return;
  }
  if(PAN.ano === null){
    const comDados = (IG.lotes || []).filter(l => l.status === 'ativo').map(l => l.ano);
    PAN.ano = comDados.length ? Math.max(...comDados) : new Date().getFullYear();
  }
  const ano = PAN.ano, escopo = unidadesPanorama();
  const v = { dot: loteVigente('dotacao', ano), nc: loteVigente('nc', ano), ex: loteVigente('execucao', ano) };
  const chave = [ano, PAN.versao, JSON.stringify(escopo), ...['dot', 'nc', 'ex'].map(k => v[k] ? v[k].id : '')].join('|');
  if(!PAN.calc || PAN.calc.chave !== chave){
    const l = { dot: [], nc: [], ex: [] };
    try {
      el.innerHTML = estadoCarregando('Calculando o panorama…');
      for(const k of ['dot', 'nc', 'ex']) l[k] = v[k] ? await linhasDoLote(v[k]) : [];
    } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
    if(paginaAtual !== 'panorama' || ano !== PAN.ano) return;
    PAN.calc = { chave, l, vm: montarPanorama(l, v, ano, escopo, pecaVigente(ano)) };
  }
  const { vm, l } = PAN.calc;
  if(PAN.tela === 'caminho' && !PAN.ug) PAN.tela = 'outros';
  const html = PAN.tela === 'semdir' ? htmlPanSemDir(vm)
    : PAN.tela === 'execucao' ? htmlPanExecucao(vm)
    : PAN.tela === 'outros' ? htmlPanOutros(vm)
    : PAN.tela === 'caminho' ? htmlPanCaminho(vm, caminhoDoCredito(PAN.ug, l.nc, l.ex))
    : htmlPanorama(vm, anosPanorama());
  el.innerHTML = `${html}<div id="panPopup"></div>`;
  if(PAN.tela === 'resumo') desenharGraficoPanorama(vm.P, vm.sistemico);
}
// vai para uma tela do Panorama (e para o topo dela)
function panIr(tela, ug){
  PAN.tela = PAN_TELAS.includes(tela) ? tela : 'resumo';
  if(ug !== undefined) PAN.ug = ug;
  renderPanorama();
  const pag = document.getElementById('page-panorama');
  if(pag && pag.scrollIntoView) pag.scrollIntoView({ block: 'start' });
}
function panMudarAno(v){ PAN.ano = parseInt(v, 10); PAN.tela = 'resumo'; renderPanorama(); }

/* ---------------- popup da ação ---------------- */
function panAbrirAcao(cod){
  const caixa = document.getElementById('panPopup');
  const g = PAN.calc && PAN.calc.vm.P.porAcao.find(x => x.acao === cod);
  if(!caixa || !g) return;
  PAN.focoAntes = document.activeElement;
  caixa.innerHTML = htmlPopupAcao(g, PAN.calc.vm.priorPorAcao.get(cod));
  const b = caixa.querySelector('.pan-pop-fechar'); if(b) b.focus();
  document.addEventListener('keydown', panTeclaPopup);
}
function panFecharAcao(){
  const caixa = document.getElementById('panPopup');
  if(caixa) caixa.innerHTML = '';
  document.removeEventListener('keydown', panTeclaPopup);
  if(PAN.focoAntes && PAN.focoAntes.focus) PAN.focoAntes.focus();
  PAN.focoAntes = null;
}
function panTeclaPopup(e){ if(e.key === 'Escape') panFecharAcao(); }

aoMudarDadosRegistrar(['despesas', 'unidades', 'ugrs', 'pecas', 'acoes'], () => {
  PAN.versao++;
  if(typeof paginaAtual !== 'undefined' && paginaAtual === 'panorama' && IG.lotes) renderPanorama();
});
