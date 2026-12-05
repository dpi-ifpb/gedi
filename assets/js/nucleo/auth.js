/* ================= Autenticação (Firebase Auth + Google, restrita a @ifpb.edu.br) =================
 * Agora a checagem de identidade é feita pelo Firebase, não só decodificando o
 * token no navegador — e os perfis de acesso (acumuláveis) vêm do Firestore
 * (coleção "usuarios", campo "perfis"), protegidos pelas regras em
 * firebase/firestore.rules. A restrição é aplicada no servidor: quem não tem o
 * perfil necessário não consegue baixar os dados, mesmo burlando a interface.
 */
const ALLOWED_DOMAIN = 'ifpb.edu.br';
// Quem vê cada tela agora é definido por perfil em PAGINAS_PERFIS (config.js).
// Tempo de inatividade até pedir login de novo (ms). 30 minutos por padrão.
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;
let inactivityTimer = null;

firebase.initializeApp(FIREBASE_CONFIG);
const auth = firebase.auth();

function showAuthError(msg){
  const el = document.getElementById('authError');
  el.textContent = msg;
  el.style.display = 'block';
}
function esconderAuthError(){
  const el = document.getElementById('authError');
  if(el) el.style.display = 'none';
}

function showAuthLoading(msg){
  const el = document.getElementById('authLoading');
  if(el){ el.textContent = msg || 'Carregando…'; el.style.display = 'block'; }
}
function esconderAuthLoading(){
  const el = document.getElementById('authLoading');
  if(el) el.style.display = 'none';
}

function entrarComGoogle(){
  esconderAuthError();
  const provider = new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({ hd: ALLOWED_DOMAIN }); // sugere já filtrar contas @ifpb.edu.br na tela do Google
  auth.signInWithPopup(provider).catch(err => {
    if(err.code === 'auth/popup-closed-by-user') return; // usuário só fechou a janela, não é erro de verdade
    showAuthError('Não foi possível fazer login. Tente novamente.');
    console.error(err);
  });
}

// { perfis, unidades } do usuário (null = e-mail não cadastrado). Ver Repo.usuarios.
function buscarAcessoDoUsuario(email){
  return Repo.usuarios.acessoDoUsuario(email);
}

// e-mail da sessão aberta nesta página (null antes do primeiro login). Os dados e as telas de uma sessão
// ficam na memória da página: ao sair, ou se outra conta entrar, a página é recarregada do zero, para que
// nada do usuário anterior (tabelas, relatórios, telas já desenhadas) fique visível ao próximo.
let SESSAO_EMAIL = null;
function recomecarPagina(){
  SESSAO_EMAIL = null;
  document.getElementById('appRoot').style.display = 'none';   // esconde já, antes do recarregamento
  location.replace(location.pathname + location.search);
}

// Dispara sempre que o estado de login muda (login, logout, retomada de sessão)
auth.onAuthStateChanged(async (user) => {
  if(!user){
    if(SESSAO_EMAIL){ recomecarPagina(); return; }
    if(typeof pararAssinaturas === 'function') pararAssinaturas();
    PERFIS_ATUAIS = [];
    ESCOPOS_ATUAIS = {};
    esconderAuthLoading();
    document.getElementById('authGate').style.display = 'flex';
    document.getElementById('appRoot').style.display = 'none';
    if(inactivityTimer) clearInterval(inactivityTimer);
    return;
  }

  const email = (user.email || '').toLowerCase();
  if(SESSAO_EMAIL && SESSAO_EMAIL !== email){ recomecarPagina(); return; }   // outra conta entrou (por exemplo, em outra aba)
  const domainOk = email.endsWith('@' + ALLOWED_DOMAIN);
  if(!domainOk){
    showAuthError(`A conta ${user.email} não é do domínio @${ALLOWED_DOMAIN}.`);
    await auth.signOut();
    return;
  }

  showAuthLoading('Verificando acesso…');
  let acesso;
  try{
    acesso = await buscarAcessoDoUsuario(email);
  } catch(err){
    console.error(err);
    showAuthError('Não foi possível verificar seu acesso. Tente novamente em instantes.');
    await auth.signOut();
    return;
  }

  const perfis = acesso ? acesso.perfis : [];
  if(!perfis.length){
    showAuthError(`A conta ${user.email} não tem acesso a este painel. Fale com a DPI para ser incluído na lista de usuários autorizados.`);
    await auth.signOut();
    return;
  }

  PERFIS_ATUAIS = perfis;
  ESCOPOS_ATUAIS = acesso.escopos || {};
  showAuthLoading('Carregando dados do painel…');
  try{
    await carregarDadosEstaticos();
  } catch(err){
    console.error(err);
    showAuthError('Login feito, mas houve um problema ao carregar os dados do painel. Recarregue a página.');
    esconderAuthLoading();
    return;
  }

  esconderAuthLoading();
  touchActivity();
  SESSAO_EMAIL = email;
  showApp(user.displayName || user.email);
});

// Esconde do menu as telas que os perfis do usuário não podem ver e, em seguida,
// os títulos de seção que ficaram sem nenhum item visível. Itens já ocultos de
// propósito no HTML (style="display:none") continuam ocultos.
// o menu é montado só com os módulos liberados pelos perfis (ver MODULOS em config.js)
function aplicarRestricaoDePerfil(){
  if(typeof montarMenu === 'function') montarMenu();
}

function initials(name){
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if(parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length-1][0] : '')).toUpperCase();
}

function showApp(label){
  document.getElementById('authGate').style.display = 'none';
  document.getElementById('appRoot').style.display = '';
  const el = document.getElementById('authUserLabel');
  if(el) el.textContent = label || '';
  // na faixa do topo, só as iniciais; o nome, os perfis e o botão Sair ficam no cartão que abre no clique
  const av = document.getElementById('authUserAvatar');
  if(av){ av.textContent = initials(label); av.setAttribute('aria-label', `${label || 'Usuário'}: ver perfis e sair`); av.title = label || ''; }
  const pf = document.getElementById('authUserPerfil');
  if(pf) pf.innerHTML = PERFIS_ATUAIS.map(p => `<li>${escapeHtml(PERFIS[p] || p)}</li>`).join('') || '<li>Sem perfil</li>';
  const ver = document.getElementById('authUserVersao');
  if(ver) ver.textContent = window.GEDI_VERSAO ? 'GEDI v' + window.GEDI_VERSAO : '';
  aplicarRestricaoDePerfil();
  if(typeof atualizarFaixa === 'function') atualizarFaixa();
  const esc = document.getElementById('faixaEscopo');
  if(esc && typeof textoEscopoUsuario === 'function') esc.textContent = textoEscopoUsuario();
  iniciarAssinaturas();
  if(typeof iniciarPainelComDados === 'function') iniciarPainelComDados();
  // toda sessão começa no Início (switchPage confere o perfil); o #auditoria do endereço, se permitido, vem depois
  if(typeof switchPage === 'function') switchPage('sobre');
  if(typeof abrirPaginaPelaUrl === 'function') abrirPaginaPelaUrl();
  startInactivityWatch();
}

/* cartão do usuário (iniciais na faixa do topo) */
function alternarCartaoUsuario(abrir){
  const pop = document.getElementById('authUserPop'), bt = document.getElementById('authUserAvatar');
  if(!pop || !bt) return;
  const vai = abrir === undefined ? pop.hidden : abrir;
  pop.hidden = !vai; bt.setAttribute('aria-expanded', String(vai));
  if(vai){ document.addEventListener('click', fecharCartaoUsuarioFora, true); document.addEventListener('keydown', teclaCartaoUsuario); }
  else { document.removeEventListener('click', fecharCartaoUsuarioFora, true); document.removeEventListener('keydown', teclaCartaoUsuario); }
}
function fecharCartaoUsuarioFora(e){ const box = document.getElementById('authUser'); if(box && !box.contains(e.target)) alternarCartaoUsuario(false); }
function teclaCartaoUsuario(e){ if(e.key === 'Escape'){ alternarCartaoUsuario(false); const bt = document.getElementById('authUserAvatar'); if(bt) bt.focus(); } }

function signOut(){
  alternarCartaoUsuario(false);
  if(inactivityTimer) clearInterval(inactivityTimer);
  if(typeof pararAssinaturas === 'function') pararAssinaturas();
  auth.signOut();
}

function touchActivity(){
  sessionStorage.setItem('gedi_auth_last_active', String(Date.now()));
}

function startInactivityWatch(){
  // qualquer interação do usuário renova o prazo
  ['click','keydown','mousemove','scroll'].forEach(evt =>
    document.addEventListener(evt, touchActivity, { passive: true })
  );
  touchActivity();
  if(inactivityTimer) clearInterval(inactivityTimer);
  inactivityTimer = setInterval(() => {
    const last = parseInt(sessionStorage.getItem('gedi_auth_last_active') || '0', 10);
    if(Date.now() - last > INACTIVITY_LIMIT_MS){
      signOut();
    }
  }, 30 * 1000); // confere a cada 30s
}
