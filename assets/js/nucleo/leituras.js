/* =====================================================================
 * Contador de leituras do Firestore (v6.31)
 * ---------------------------------------------------------------------
 * Para descobrir o que gasta a cota diária de leituras (50 mil no plano gratuito): conta, neste navegador, cada
 * documento lido — por coleção e pela tela aberta no momento — e envia o total, de tempos em tempos, para
 * uso_leituras/{AAAA-MM-DD}_{e-mail} (um documento por pessoa por dia, com incrementos). A tela Administração →
 * Leituras do banco soma os documentos de todos (só o administrador lê). A importação automática (Apps Script)
 * grava o dela do mesmo jeito.
 *
 * Como conta (o mesmo critério da cobrança do Firestore, aproximado):
 *   consulta (get): o número de documentos devolvidos, no mínimo 1;  documento (get): 1;
 *   escuta (onSnapshot): na primeira resposta, os documentos devolvidos (mín. 1); depois, os que mudaram;
 *   respostas só do cache local não contam.
 * Instala-se nos protótipos das referências do SDK (consulta, coleção e documento) e na transação; nada muda no
 * resultado das leituras. Não guarda conteúdo nenhum: só contagens, coleção e tela.
 * ===================================================================== */
const LEITURAS = {
  instalado: false,
  pendente: { total: 0, col: {}, tela: {} },      // ainda não enviado
  sessao: { total: 0, col: {}, tela: {} },        // desde que a página abriu (para a tela, ao vivo)
  enviando: false,
};
const LEITURAS_ENVIO_MS = 5 * 60 * 1000;          // envia a cada 5 minutos (se houver o que enviar)

// "tg_lotes/abc/partes" → "tg_lotes__partes" (sem os ids; só letras, números e _ — serve de nome de campo)
function chaveColecao(caminho){
  const p = String(caminho || '?').split('/').filter(Boolean);
  const nomes = p.filter((_, i) => i % 2 === 0);
  return nomes.join('__').replace(/[^A-Za-z0-9_]/g, '_') || 'desconhecida';
}
function contarLeituras(caminhoColecao, n){
  n = Math.max(0, Math.round(n || 0));
  if(!n) return;
  const col = chaveColecao(caminhoColecao);
  const tela = String((typeof paginaAtual !== 'undefined' && paginaAtual) || 'inicio').replace(/[^A-Za-z0-9_]/g, '_');
  [LEITURAS.pendente, LEITURAS.sessao].forEach(c => {
    c.total += n; c.col[col] = (c.col[col] || 0) + n; c.tela[tela] = (c.tela[tela] || 0) + n;
  });
}
// coleção de uma referência de documento: o caminho sem o último trecho
const colecaoDoDoc = ref => String((ref && ref.path) || '').split('/').slice(0, -1).join('/');

// envolve o "próximo" de uma escuta: conta a 1ª resposta inteira e, depois, só as mudanças
function contarEscuta(args, col, ehDoc){
  let primeira = true;
  const conta = snap => {
    try {
      const md = snap && snap.metadata;
      if(md && md.fromCache) return;
      if(ehDoc){ contarLeituras(col(snap), 1); return; }
      if(primeira){ contarLeituras(col(snap), Math.max(1, snap.size || 0)); primeira = false; return; }
      const mud = typeof snap.docChanges === 'function' ? snap.docChanges().length : (snap.size || 0);
      contarLeituras(col(snap), mud);
    } catch(e){ /* contar nunca atrapalha a leitura */ }
  };
  return args.map((a, i) => {
    if(typeof a === 'function' && !args.slice(0, i).some(x => typeof x === 'function')) return function(snap){ conta(snap); return a.apply(this, arguments); };
    if(a && typeof a === 'object' && typeof a.next === 'function') return { ...a, next: snap => { conta(snap); return a.next(snap); } };
    return a;
  });
}

// instala nos protótipos (uma vez). fs = firebase.firestore()
function instalarContadorLeituras(fs){
  if(LEITURAS.instalado || !fs) return;
  LEITURAS.instalado = true;
  try {
    const remendados = new Set();
    // percorre a cadeia de protótipos de um objeto do SDK e remenda quem tem o método como próprio
    const cadeia = obj => { const r = []; let p = Object.getPrototypeOf(obj); while(p && p !== Object.prototype){ r.push(p); p = Object.getPrototypeOf(p); } return r; };
    const remendar = (proto, nome, fazer) => {
      if(!proto || !Object.prototype.hasOwnProperty.call(proto, nome) || remendados.has(proto[nome])) return;
      const orig = proto[nome]; const novo = fazer(orig); remendados.add(novo); proto[nome] = novo;
    };
    const ref = fs.collection('__contador'), doc = ref.doc('x');
    // consultas e coleções: a coleção viaja nas consultas derivadas (where, orderBy, limit…)
    cadeia(ref).forEach(proto => {
      ['where', 'orderBy', 'limit', 'limitToLast', 'startAt', 'startAfter', 'endAt', 'endBefore'].forEach(m => remendar(proto, m, orig => function(){
        const q = orig.apply(this, arguments);
        try { if(q && typeof q === 'object') q.__col = this.__col || this.path; } catch(e){}
        return q;
      }));
      remendar(proto, 'get', orig => async function(){
        const s = await orig.apply(this, arguments);
        if(!(s && s.metadata && s.metadata.fromCache)) contarLeituras(this.__col || this.path, Math.max(1, (s && s.size) || 0));
        return s;
      });
      remendar(proto, 'onSnapshot', orig => function(...args){
        const col = this.__col || this.path;
        return orig.apply(this, contarEscuta(args, () => col, false));
      });
    });
    cadeia(doc).forEach(proto => {
      remendar(proto, 'get', orig => async function(){
        const s = await orig.apply(this, arguments);
        if(!(s && s.metadata && s.metadata.fromCache)) contarLeituras(colecaoDoDoc(this), 1);
        return s;
      });
      remendar(proto, 'onSnapshot', orig => function(...args){
        const self = this;
        return orig.apply(this, contarEscuta(args, () => colecaoDoDoc(self), true));
      });
    });
    // transações: cada tx.get lê um documento
    cadeia(fs).forEach(proto => remendar(proto, 'runTransaction', orig => function(fn, ...resto){
      return orig.call(this, tx => {
        const get = tx.get;
        try { tx.get = function(r){ contarLeituras(colecaoDoDoc(r), 1); return get.apply(tx, arguments); }; } catch(e){}
        return fn(tx);
      }, ...resto);
    }));
  } catch(e){ console.warn('Contador de leituras não instalado:', e); }
  setInterval(enviarLeituras, LEITURAS_ENVIO_MS);
  document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'hidden') enviarLeituras(); });
}

// dia no fuso de Fortaleza (o mesmo do GEDI): AAAA-MM-DD
function diaLeituras(d){ return new Date((d || new Date()).getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10); }
// envia o que está pendente: um documento por pessoa por dia, só com incrementos
async function enviarLeituras(){
  const p = LEITURAS.pendente;
  if(LEITURAS.enviando || !p.total || typeof firebase === 'undefined') return;
  const email = ((firebase.auth().currentUser || {}).email || '').toLowerCase();
  if(!email) return;
  LEITURAS.pendente = { total: 0, col: {}, tela: {} };
  LEITURAS.enviando = true;
  const inc = n => firebase.firestore.FieldValue.increment(n);
  const mapa = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, inc(v)]));
  const dia = diaLeituras();
  try {
    await firebase.firestore().collection('uso_leituras').doc(`${dia}_${email}`).set({
      dia, email, total: inc(p.total), col: mapa(p.col), tela: mapa(p.tela),
      atualizadoEm: firebase.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
  } catch(e){
    // não deu (sem rede, cota de gravação…): volta para o pendente e tenta no próximo envio
    const q = LEITURAS.pendente; q.total += p.total;
    ['col', 'tela'].forEach(k => Object.entries(p[k]).forEach(([c, n]) => { q[k][c] = (q[k][c] || 0) + n; }));
  } finally { LEITURAS.enviando = false; }
}
