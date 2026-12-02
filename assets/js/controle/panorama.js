/* ================= Controle · Panorama do Orçamento =================
 * Escolhe o exercício, carrega as importações vigentes (pelo controle de Integrações),
 * pede os números ao modelo (montarPanorama) e entrega à visão (htmlPanorama).
 */
const PAN = { ano: null, carregando: false };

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
  const ano = PAN.ano;
  const v = { dot: loteVigente('dotacao', ano), nc: loteVigente('nc', ano), ex: loteVigente('execucao', ano) };
  const l = { dot: [], nc: [], ex: [] };
  try {
    el.innerHTML = estadoCarregando('Calculando o panorama…');
    for(const k of ['dot', 'nc', 'ex']) l[k] = v[k] ? await linhasDoLote(v[k]) : [];
  } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
  if(paginaAtual !== 'panorama' || ano !== PAN.ano) return;
  const vm = montarPanorama(l, v, ano, unidadesPanorama(), pecaVigente(ano));
  el.innerHTML = htmlPanorama(vm, anosPanorama());
  desenharGraficoPanorama(vm.P, vm.sistemico);
}
function panMudarAno(v){ PAN.ano = parseInt(v, 10); renderPanorama(); }

aoMudarDadosRegistrar(['despesas', 'unidades', 'ugrs', 'pecas'], () => { if(typeof paginaAtual !== 'undefined' && paginaAtual === 'panorama' && IG.lotes) renderPanorama(); });
