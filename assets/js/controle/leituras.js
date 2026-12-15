/* =====================================================================
 * Leituras do banco (v6.31) — controle (estado e eventos). Só o administrador.
 * ===================================================================== */
const LEIT = { periodo: 'hoje', docs: null, de: '', erro: null };
async function renderLeituras(){
  const el = document.getElementById('contentLeituras');
  if(!el || !podeVerPagina('leituras')) return;
  const hoje = diaLeituras();
  const de = inicioPeriodoLeituras('7dias', hoje);
  if(!LEIT.docs || LEIT.de !== de){
    el.innerHTML = estadoCarregando('Somando as leituras…');
    try { await enviarLeituras(); LEIT.docs = await Repo.usoLeituras.desde(de); LEIT.de = de; LEIT.erro = null; }
    catch(e){ LEIT.erro = e; }
  }
  if(LEIT.erro){ el.innerHTML = estadoErro(LEIT.erro); return; }
  el.innerHTML = htmlLeituras({ r: resumoLeituras(LEIT.docs, LEIT.periodo, hoje), periodo: LEIT.periodo,
    sessao: LEITURAS.sessao.total, pendente: LEITURAS.pendente.total });
}
function leitPeriodo(v){ LEIT.periodo = v; renderLeituras(); }
function leitAtualizar(){ LEIT.docs = null; renderLeituras(); }
