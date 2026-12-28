/* ================= Panorama Financeiro (v6.47) =================
 * Usa o mesmo cálculo do Panorama Orçamentário (prepararPanorama, sem o filtro de emendas) e a base de contratos.
 * Telas: resumo (os blocos), rapParados (título "RAP Parados") e contratos (título "Contratos"). */
// aba: a escolhida na caixa de abas (Principal, Restos a Pagar, Contratos); fica enquanto a página está aberta
const PF = { tela: 'resumo', rapF: { busca: '', uni: '' }, rap: null, aba: 'principal' };
const PF_TELAS = { rapParados: 'RAP Parados', contratos: 'Contratos' };
async function renderPanoramaFin(){
  const el = document.getElementById('contentPanoramaFin');
  if(!el || !podeVerPagina('panoramaFin')) return;
  const calc = await prepararPanorama(el, 'panoramaFin', true);
  if(!calc) return;
  const ano = calc.vm.ano;
  if(!PF.rap || PF.rap.chave !== calc.chave) PF.rap = { chave: calc.chave, r: panoramaRestosAPagar(calc.l.ex, ano, atribuicaoTG(ano)) };
  // contratos: a base do exercício é lida à parte; quando chega, a tela se redesenha
  const ct = contratosDoPanorama(ano);
  if(!ct && (CTS.ano !== ano || CTS.base === undefined)) carregarContratos(ano).then(() => { if(paginaAtual === 'panoramaFin' && contratosDoPanorama(ano)) renderPanoramaFin(); });
  if(PF.tela === 'contratos' && !ct) PF.tela = 'resumo';
  const vm = { ...calc.vm, r: PF.rap.r, ct, ano, aba: PF.aba };
  el.innerHTML = PF.tela === 'rapParados' ? htmlPfRapParados(vm, PF.rap.r.parados, PF.rapF)
    : PF.tela === 'contratos' ? htmlPanContratos(vm, ct)
    : htmlPanoramaFin(vm);
  definirTrilha('panoramaFin', "pfIr('resumo')", PF_TELAS[PF.tela] ? [{ rotulo: PF_TELAS[PF.tela], titulo: PF_TELAS[PF.tela] }] : []);
  if(PF.tela === 'contratos') desenharPanContratos(ct);
}
function pfIr(tela){
  PF.tela = PF_TELAS[tela] ? tela : 'resumo';
  renderPanoramaFin();
  const main = document.querySelector('.main'); if(main) main.scrollTop = 0;
  window.scrollTo(0, 0);
}
function pfRapFiltro(campo, valor){ PF.rapF[campo] = valor; renderPanoramaFin(); }
function pfAba(aba){ PF.aba = aba; pfIr('resumo'); }
