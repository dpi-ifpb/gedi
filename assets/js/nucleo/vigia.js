/* ================= Vigia das telas: nenhuma tela fica presa em "Carregando…" =================
 * Se uma tela continua só com o aviso de carregamento depois de 20 s (rede lenta, leitura que não respondeu),
 * ou se um erro interrompe o desenho dela, o aviso dá lugar a uma mensagem com o botão "Tentar de novo"
 * (que reabre a tela). O erro também fica no console, para o diagnóstico.
 */
const VIGIA_ESPERA_MS = 20000;
let vigiaTimer = null;
// os avisos de carregamento ainda na tela aberta (o .state-box com o spinner)
function avisosDeCarregamento(){
  const pg = typeof paginaAtual !== 'undefined' ? document.getElementById('page-' + paginaAtual) : null;
  return pg ? [...pg.querySelectorAll('.state-box')].filter(b => b.querySelector('.spinner') && b.offsetParent !== null) : [];
}
function trocarAvisoPorMensagem(titulo, detalhe){
  const pagina = paginaAtual;
  avisosDeCarregamento().forEach(b => {
    b.classList.add('vigia-aviso');
    b.innerHTML = `<h3>${escapeHtml(titulo)}</h3>${detalhe ? `<p>${escapeHtml(detalhe)}</p>` : ''}
      <button type="button" class="btn btn-primary" onclick="switchPage('${pagina}')">Tentar de novo</button>`;
  });
}
// chamada a cada troca de tela
function vigiarCarregamento(){
  clearTimeout(vigiaTimer);
  const pagina = paginaAtual;
  vigiaTimer = setTimeout(() => {
    if(paginaAtual !== pagina || document.hidden) return;   // aba em segundo plano: o navegador atrasa as leituras
    if(avisosDeCarregamento().length) trocarAvisoPorMensagem('A tela está demorando mais que o normal para carregar', 'Pode ser a conexão. Tente de novo; se continuar, avise a DPI.');
  }, VIGIA_ESPERA_MS);
}
// um erro durante o desenho: a tela não fica parada no "Carregando…"
function erroNaTela(e){
  const msg = e && (e.message || e.code) ? String(e.message || e.code) : String(e || '');
  if(!avisosDeCarregamento().length) return;
  console.error('Erro ao montar a tela', paginaAtual, e);
  trocarAvisoPorMensagem('Não foi possível montar a tela', msg ? `Detalhe: ${msg}` : '');
}
window.addEventListener('unhandledrejection', ev => erroNaTela(ev.reason));
window.addEventListener('error', ev => erroNaTela(ev.error || ev.message));
// ao voltar para a aba do navegador, a vigia recomeça (o tempo em segundo plano não conta)
document.addEventListener('visibilitychange', () => { if(!document.hidden && avisosDeCarregamento().length) vigiarCarregamento(); });
