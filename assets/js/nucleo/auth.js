/* ================= Autenticação (Firebase Auth + Google, restrita a @ifpb.edu.br e @academico.ifpb.edu.br) =================
 * Agora a checagem de identidade é feita pelo Firebase, não só decodificando o
 * token no navegador — e os perfis de acesso (acumuláveis) vêm do Firestore
 * (coleção "usuarios", campo "perfis"), protegidos pelas regras em
 * firebase/firestore.rules. A restrição é aplicada no servidor: quem não tem o
 * perfil necessário não consegue baixar os dados, mesmo burlando a interface.
 */
const ALLOWED_DOMAIN = 'ifpb.edu.br';
// domínios aceitos no login (v6.26): servidores (@ifpb.edu.br) e contas acadêmicas (@academico.ifpb.edu.br).
// Entrar não dá acesso a nada: só quem a DPI cadastrou em Usuários vê as telas do seu perfil.
const DOMINIOS_ACEITOS = ['ifpb.edu.br', 'academico.ifpb.edu.br'];
const dominioAceito = email => DOMINIOS_ACEITOS.some(d => String(email || '').toLowerCase().endsWith('@' + d));
// Quem vê cada tela agora é definido por perfil em PAGINAS_PERFIS (config.js).
/* Sessão (regras de segurança):
 *  - o login vale só enquanto o navegador estiver aberto (persistência SESSION do Firebase): fechou, entra de novo;
 *  - 30 minutos sem uso encerram a sessão; a última atividade é a mesma em todas as abas (localStorage) e é
 *    conferida também ao retomar a sessão, antes de qualquer tela aparecer;
 *  - 8 horas de sessão, mesmo com uso contínuo, pedem login de novo;
 *  - 2 minutos antes de encerrar por inatividade aparece um aviso com "Continuar". */
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;   // v6.28: 30 minutos (análise com a tela parada é comum)
const SESSAO_MAX_MS = 8 * 60 * 60 * 1000;
const AVISO_ANTES_MS = 2 * 60 * 1000;
const CHAVE_ATIVIDADE = 'gedi_ultima_atividade';      // localStorage: compartilhada entre as abas
const CHAVE_INICIO = 'gedi_sessao_inicio';            // sessionStorage: quando o login desta aba foi feito
const CHAVE_MOTIVO = 'gedi_motivo_saida';             // sessionStorage: por que a sessão terminou (mostrado no login)
let inactivityTimer = null;

firebase.initializeApp(FIREBASE_CONFIG);
const auth = firebase.auth();
// o login não sobrevive ao fechamento do navegador
try { if(firebase.auth.Auth && firebase.auth.Auth.Persistence) auth.setPersistence(firebase.auth.Auth.Persistence.SESSION).catch(e => console.warn('persistência da sessão:', e)); } catch(e){ console.warn(e); }
const lerNum = (st, k) => { try { return parseInt(st.getItem(k) || '0', 10) || 0; } catch(e){ return 0; } };
const gravar = (st, k, v) => { try { if(v == null) st.removeItem(k); else st.setItem(k, String(v)); } catch(e){} };
// por que a sessão terminaria agora (null: continua)
function motivoFimDaSessao(agora){
  const ult = lerNum(localStorage, CHAVE_ATIVIDADE), ini = lerNum(sessionStorage, CHAVE_INICIO);
  if(ini && agora - ini > SESSAO_MAX_MS) return 'A sessão chegou ao limite de 8 horas. Entre de novo para continuar.';
  if(ult && agora - ult > INACTIVITY_LIMIT_MS) return 'A sessão terminou depois de 30 minutos sem uso. Entre de novo para continuar.';
  return null;
}
function encerrarSessao(motivo){
  gravar(sessionStorage, CHAVE_MOTIVO, motivo);
  gravar(sessionStorage, CHAVE_INICIO, null);
  signOut();
}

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
  provider.setCustomParameters({ hd: '*' }); // só contas institucionais (Google Workspace) na tela do Google; o domínio é conferido depois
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
// filtros e exercício guardados durante a sessão: ao sair ou trocar de usuário, tudo volta ao padrão
const CHAVES_DA_SESSAO = ['gedi.exercicio', 'gedi.panorama.origem', 'gedi.panorama.emenda'];
function limparFiltrosDaSessao(){
  CHAVES_DA_SESSAO.forEach(k => { try { sessionStorage.removeItem(k); } catch(e){} });
}
// versões anteriores guardavam no navegador (localStorage), além da sessão: apaga uma vez
CHAVES_DA_SESSAO.forEach(k => { try { localStorage.removeItem(k); } catch(e){} });
async function recomecarPagina(){
  SESSAO_EMAIL = null;
  limparFiltrosDaSessao();
  document.getElementById('appRoot').style.display = 'none';   // esconde já, antes do recarregamento
  await limparCacheLocal();                                     // nada da sessão fica guardado no navegador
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
    esconderAvisoSessao();
    const motivo = (() => { try { return sessionStorage.getItem(CHAVE_MOTIVO); } catch(e){ return null; } })();
    if(motivo) showAuthError(motivo);
    limparCacheLocal();                                         // sem sessão: nada guardado de sessões anteriores
    document.getElementById('authGate').style.display = 'flex';
    document.getElementById('appRoot').style.display = 'none';
    if(inactivityTimer) clearInterval(inactivityTimer);
    return;
  }

  const email = (user.email || '').toLowerCase();
  if(SESSAO_EMAIL && SESSAO_EMAIL !== email){ recomecarPagina(); return; }   // outra conta entrou (por exemplo, em outra aba)
  // sessão retomada (recarregar a página): confere inatividade e duração antes de mostrar qualquer tela
  if(!SESSAO_EMAIL && lerNum(sessionStorage, CHAVE_INICIO)){
    const motivo = motivoFimDaSessao(Date.now());
    if(motivo){ gravar(sessionStorage, CHAVE_MOTIVO, motivo); gravar(sessionStorage, CHAVE_INICIO, null); await auth.signOut(); return; }
  }
  const domainOk = dominioAceito(email);
  if(!domainOk){
    showAuthError(`A conta ${user.email} não é do IFPB (@ifpb.edu.br ou @academico.ifpb.edu.br).`);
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
  ESCOPOS_ATUAIS = ALCANCE_SISTEMICO
    ? Object.fromEntries(perfis.map(p => [p, { todas: true, unidades: [] }]))   // todo perfil vale para todas as unidades
    : (acesso.escopos || {});
  showAuthLoading('Carregando dados do painel…');
  await CacheLocal.conferirDono(email, perfis);                // o guardado no navegador só vale para esta pessoa e estes perfis
  try{
    await carregarDadosEstaticos();
  } catch(err){
    console.error(err);
    showAuthError('Login feito, mas houve um problema ao carregar os dados do painel. Recarregue a página.');
    esconderAuthLoading();
    return;
  }

  esconderAuthLoading();
  if(!lerNum(sessionStorage, CHAVE_INICIO)) gravar(sessionStorage, CHAVE_INICIO, Date.now());   // login novo nesta aba
  gravar(sessionStorage, CHAVE_MOTIVO, null);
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
  const ver = document.getElementById('authUserVersao'), verBox = document.getElementById('authUserVersaoBox');
  if(ver) ver.textContent = window.GEDI_VERSAO ? 'GEDI v' + window.GEDI_VERSAO : '';
  if(verBox) verBox.hidden = !window.GEDI_VERSAO;
  const mail = (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser && firebase.auth().currentUser.email) || '';
  const mEl = document.getElementById('authUserEmail'), mBox = document.getElementById('authUserEmailBox');
  if(mEl) mEl.textContent = mail;
  if(mBox) mBox.hidden = !mail;
  aplicarRestricaoDePerfil();
  if(typeof atualizarFaixa === 'function') atualizarFaixa();
  const esc = document.getElementById('faixaEscopo');
  if(esc && typeof textoEscopoUsuario === 'function') esc.textContent = textoEscopoUsuario();
  iniciarAssinaturas();
  if(typeof iniciarPainelComDados === 'function') iniciarPainelComDados();
  // toda sessão começa no Início (switchPage confere o perfil); o #auditoria do endereço, se permitido, vem depois
  if(typeof switchPage === 'function') switchPage('sobre');
  if(typeof abrirPaginaPelaUrl === 'function') abrirPaginaPelaUrl();
  // v6.40: aviso mensal do Contratos.gov.br; v6.51.1: lembrete do ano nos relatórios do TG (só quem importa; um depois do outro)
  Promise.resolve(typeof cgAvisoMensal === 'function' ? cgAvisoMensal() : null).finally(() => { if(typeof tgAvisoAnoNovo === 'function') tgAvisoAnoNovo(); });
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
  gravar(sessionStorage, CHAVE_INICIO, null);
  alternarCartaoUsuario(false);
  if(inactivityTimer) clearInterval(inactivityTimer);
  if(typeof pararAssinaturas === 'function') pararAssinaturas();
  auth.signOut();
}

let ultimaGravacao = 0;
function touchActivity(e){
  const agora = Date.now();
  // clique, tecla ou toque fecham o aviso de inatividade; mexer o mouse renova o prazo sem tirar o aviso de baixo do cursor
  if(!e || ['click', 'keydown', 'touchstart'].includes(e.type)) esconderAvisoSessao(true);
  if(agora - ultimaGravacao < 5000) return;   // o mouse mexe muito: grava no máximo a cada 5 s
  ultimaGravacao = agora;
  gravar(localStorage, CHAVE_ATIVIDADE, agora);
}

function startInactivityWatch(){
  // qualquer interação do usuário renova o prazo (em todas as abas)
  ['click','keydown','mousemove','scroll','touchstart'].forEach(evt =>
    document.addEventListener(evt, touchActivity, { passive: true })
  );
  ultimaGravacao = 0; touchActivity();
  if(inactivityTimer) clearInterval(inactivityTimer);
  const conferir = () => {
    if(!SESSAO_EMAIL) return;
    const agora = Date.now(), motivo = motivoFimDaSessao(agora);
    if(motivo){ encerrarSessao(motivo); return; }
    const ult = lerNum(localStorage, CHAVE_ATIVIDADE), ini = lerNum(sessionStorage, CHAVE_INICIO);
    const restaInatividade = INACTIVITY_LIMIT_MS - (agora - ult), restaMaximo = SESSAO_MAX_MS - (agora - ini);
    if(restaMaximo <= 5 * 60 * 1000) mostrarAvisoSessao('maximo', restaMaximo);
    else if(restaInatividade <= AVISO_ANTES_MS) mostrarAvisoSessao('inatividade', restaInatividade);
    else esconderAvisoSessao();
  };
  inactivityTimer = setInterval(conferir, 5 * 1000);   // confere a cada 5 s (também ao voltar de uma suspensão)
  document.addEventListener('visibilitychange', () => { if(!document.hidden) conferir(); });
}

/* aviso antes de encerrar: 2 min antes por inatividade (com Continuar) e 5 min antes do limite de 8 h */
function mostrarAvisoSessao(tipo, resta){
  let el = document.getElementById('avisoSessao');
  if(!el){
    el = document.createElement('div');
    el.id = 'avisoSessao'; el.className = 'aviso-sessao'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-live', 'assertive');
    el.setAttribute('aria-labelledby', 'avisoSessaoTit');
    document.body.appendChild(el);
  }
  const min = Math.max(0, Math.ceil(resta / 60000)), seg = Math.max(0, Math.round(resta / 1000));
  const quando = seg < 60 ? `${seg} segundos` : `${min} minuto${min > 1 ? 's' : ''}`;
  const novo = tipo + '|' + quando;
  if(el.dataset.estado === novo) return;
  const primeiro = el.hidden !== false || el.dataset.tipo !== tipo;
  el.dataset.estado = novo; el.dataset.tipo = tipo; el.hidden = false;
  el.innerHTML = tipo === 'inatividade'
    ? `<div class="aviso-sessao-texto"><strong id="avisoSessaoTit">Sua sessão vai terminar em ${quando}</strong><span>por falta de uso. O que não foi salvo se perde.</span></div>
       <button type="button" class="acao-btn" onclick="continuarSessao()">Continuar</button>`
    : `<div class="aviso-sessao-texto"><strong id="avisoSessaoTit">Sua sessão chega ao limite de 8 horas em ${quando}</strong><span>Salve o que estiver fazendo; depois, é só entrar de novo.</span></div>`;
  if(primeiro){ const b = el.querySelector('button'); if(b) b.focus(); }
}
function esconderAvisoSessao(soInatividade){
  const el = document.getElementById('avisoSessao');
  if(!el || el.hidden || (soInatividade && el.dataset.tipo !== 'inatividade')) return;
  el.hidden = true; el.dataset.estado = '';
}
function continuarSessao(){ ultimaGravacao = 0; touchActivity(); esconderAvisoSessao(); }
