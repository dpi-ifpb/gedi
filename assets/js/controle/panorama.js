/* ================= Controle · Panorama do Orçamento =================
 * Escolhe o exercício e a tela (resumo ou um detalhe), carrega as importações vigentes (pelo
 * controle de Integrações), pede os números ao modelo (montarPanorama, caminhoDoCredito) e entrega
 * à visão. Os números ficam guardados enquanto nada muda, para ir e voltar entre as telas sem recalcular.
 */
const PAN = { ano: null, carregando: false, tela: 'resumo', ug: null, versao: 0, calc: null, focoAntes: null, outrosVer: 'ug', outrosBusca: '', semdirAcao: '' };
const PAN_TELAS = ['resumo', 'semdir', 'semdirug', 'execucao', 'outros', 'caminho'];


async function renderPanorama(){
  const el = document.getElementById('contentPanorama');
  if(!el || !podeVerPagina('panorama')) return;
  if(!IG.lotes){
    el.innerHTML = estadoCarregando('Carregando os dados integrados…');
    if(!PAN.carregando){ PAN.carregando = true; await carregarLotesTG(); PAN.carregando = false; }
    if(!IG.lotes) return;
  }
  PAN.ano = EXERCICIO.ano;   // o exercício vem da faixa do topo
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
  if(PAN.tela === 'semdirug' && !PAN.ug) PAN.tela = 'semdir';
  if(PAN.semdirAcao && !acoesComSaldoPorUG(vm.P).includes(PAN.semdirAcao)) PAN.semdirAcao = '';
  const html = PAN.tela === 'semdir' ? htmlPanSemDir(vm, PAN.semdirAcao)
    : PAN.tela === 'semdirug' ? htmlPanSemDirUG(vm, PAN.ug)
    : PAN.tela === 'execucao' ? htmlPanExecucao(vm)
    : PAN.tela === 'outros' ? htmlPanOutros(vm, PAN.outrosVer, PAN.outrosBusca)
    : PAN.tela === 'caminho' ? htmlPanCaminho(vm, caminhoDoCredito(PAN.ug, l.nc, l.ex))
    : htmlPanorama(vm);
  el.innerHTML = `${html}<div id="panPopup"></div>`;
  desenharTrilhaPanorama(vm);
  if(PAN.tela === 'outros' && PAN.outrosBusca) panOutrosBuscar(PAN.outrosBusca);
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
// trilha acima do título: Orçamento › Panorama do Orçamento › tela de detalhe (› UG)
function desenharTrilhaPanorama(vm){
  const nav = document.getElementById('trilhaPanorama');
  if(!nav) return;
  const nomes = { semdir: 'Onde está o crédito sem direcionamento', execucao: 'Execução por unidade', outros: 'Créditos de outros órgãos' };
  let itens = null;
  if(PAN.tela === 'semdirug'){
    const u = vm.P.ugs.find(x => x.ug === PAN.ug);
    itens = [['resumo', 'Panorama do Orçamento'], ['semdir', nomes.semdir], [null, u ? panNomeUG(u) : `UG ${PAN.ug}`]];
  } else if(PAN.tela === 'caminho'){
    const u = vm.P.ugs.find(x => x.ug === PAN.ug);
    itens = [['resumo', 'Panorama do Orçamento'], ['outros', nomes.outros], [null, `Caminho do crédito · ${u ? panNomeUG(u) : `UG ${PAN.ug}`}`]];
  } else if(nomes[PAN.tela]) itens = [['resumo', 'Panorama do Orçamento'], [null, nomes[PAN.tela]]];
  nav.hidden = !itens;
  nav.innerHTML = itens ? htmlTrilha([{ rotulo: 'Orçamento' }, ...itens.map(([t, r]) => ({ rotulo: r, onclick: t ? `panIr('${t}')` : null }))]) : '';
}

// sem direcionamento: uma ação em todas as UGs
function panSemDirAcao(v){ PAN.semdirAcao = v || ''; renderPanorama(); }
// créditos de outros órgãos: detalhar por UG ou por órgão de origem, com busca na tabela
function panOutrosVer(v){ PAN.outrosVer = v === 'uo' ? 'uo' : 'ug'; renderPanorama(); }
function panOutrosBuscar(termo){
  PAN.outrosBusca = termo;
  const t = normalizarTexto(termo || '');
  let n = 0;
  document.querySelectorAll('#panOutrosTabela tbody tr[data-busca]').forEach(tr => { const ok = !t || tr.dataset.busca.includes(t); tr.hidden = !ok; if(ok) n++; });
  const c = document.getElementById('panOutrosConta'); if(c) c.textContent = `${n} linha(s)`;
}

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
