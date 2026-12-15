/* =====================================================================
 * Leituras do banco (v6.31) — controle (estado e eventos). Só o administrador.
 * ===================================================================== */
const LEIT = { periodo: 'hoje', por: 'col', docs: null, de: '', erro: null };
// ao entrar na tela, o período volta sempre para hoje (app.js chama com nova = true)
async function renderLeituras(nova){
  if(nova){ LEIT.periodo = 'hoje'; LEIT.docs = null; }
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
  el.innerHTML = htmlLeituras({ r: resumoLeituras(LEIT.docs, LEIT.periodo, hoje), periodo: LEIT.periodo, por: LEIT.por,
    sessao: LEITURAS.sessao.total, pendente: LEITURAS.pendente.total });
}
function leitPeriodo(v){ LEIT.periodo = v; renderLeituras(); }
function leitPor(v){ LEIT.por = v; renderLeituras(); }
function leitAtualizar(){ LEIT.docs = null; renderLeituras(); }
