/* Firebase compat em memória, permissivo, só para testes de tela (substitui o SDK no navegador de teste). Suporta subcoleções, batch e transações. */
(function(){
  const STORE = window.__STORE = {};            // caminho do doc -> dados
  Object.entries(window.__SEED || {}).forEach(([k, v]) => STORE[k] = JSON.parse(JSON.stringify(v)));
  const TS = { __ts: true };
  class Timestamp { constructor(d){ this._d = d; } toDate(){ return this._d; } }
  const listeners = [];
  const resolve = (o, antes) => { const n = {}; const now = new Date(); for(const [k, v] of Object.entries(o)) n[k] = v === TS ? new Timestamp(now) : v && v.__inc != null ? ((antes || {})[k] || 0) + v.__inc : v; return n; };
  const parentOf = path => path.split('/').slice(0, -1).join('/');
  function snapDoc(path){ const d = STORE[path]; return { id: path.split('/').pop(), exists: !!d, data: () => d ? { ...d } : undefined, ref: docRef(path) }; }
  function docsIn(col){ return Object.keys(STORE).filter(k => parentOf(k) === col).map(snapDoc); }
  function notify(){ setTimeout(() => listeners.slice().forEach(l => l()), 0); }
  function write(path, data, modo){
    if(modo === 'del'){ delete STORE[path]; }
    else if(modo === 'upd'){ if(!STORE[path]) throw Object.assign(new Error('not-found'), { code: 'not-found' }); STORE[path] = { ...STORE[path], ...resolve(data, STORE[path]) }; }
    else STORE[path] = (modo === 'merge') ? { ...(STORE[path] || {}), ...resolve(data, STORE[path]) } : resolve(data);
    window.__escritas = (window.__escritas || 0) + 1;
  }
  function query(col, filtros){
    const q = {
      where(c, op, v){ return query(col, [...filtros, [c, op, v]]); },
      orderBy(){ return q; }, limit(){ return q; },
      _docs(){ return docsIn(col).filter(s => filtros.every(([c, op, v]) => { const x = s.data()[c]; return op === '==' ? x === v : op === 'in' ? v.includes(x) : op === 'array-contains' ? (x || []).includes(v) : true; })); },
      async get(){ const docs = q._docs(); return { docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }; },
      onSnapshot(ok){ const run = () => { const docs = q._docs(); ok({ docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) }); }; listeners.push(run); setTimeout(run, 0); return () => { const i = listeners.indexOf(run); if(i >= 0) listeners.splice(i, 1); }; },
    };
    return q;
  }
  function colRef(path){ const q = query(path, []); return Object.assign(q, { id: path.split('/').pop(), path,
    doc(id){ return docRef(path + '/' + (id || Math.random().toString(36).slice(2, 12))); },
    async add(d){ const r = this.doc(); write(r.path, d); notify(); return r; } }); }
  function docRef(path){ return { id: path.split('/').pop(), path, parent: { id: path.split('/').slice(-2, -1)[0] },
    collection(c){ return colRef(path + '/' + c); },
    async get(){ return snapDoc(path); },
    async set(d, o){ write(path, d, o && o.merge ? 'merge' : 'set'); notify(); },
    async update(d){ write(path, d, 'upd'); notify(); },
    async delete(){ write(path, null, 'del'); notify(); },
    onSnapshot(ok){ const run = () => ok(snapDoc(path)); listeners.push(run); setTimeout(run, 0); return () => {}; } }; }
  const fs = {
    collection: colRef,
    batch(){ const ops = []; return { set(r, d, o){ ops.push(() => write(r.path, d, o && o.merge ? 'merge' : 'set')); }, update(r, d){ ops.push(() => write(r.path, d, 'upd')); }, delete(r){ ops.push(() => write(r.path, null, 'del')); },
      async commit(){ if(window.__falharBatch) throw Object.assign(new Error('permission-denied'), { code: 'permission-denied' }); ops.forEach(f => f()); notify(); } }; },
    async runTransaction(fn){ const ops = []; const tx = { get: r => r.get(), set(r, d, o){ ops.push(() => write(r.path, d, o && o.merge ? 'merge' : 'set')); }, update(r, d){ ops.push(() => write(r.path, d, 'upd')); }, delete(r){ ops.push(() => write(r.path, null, 'del')); } };
      const res = await fn(tx); ops.forEach(f => f()); notify(); return res; },
  };
  const firestoreFn = () => fs;
  firestoreFn.FieldValue = { serverTimestamp: () => TS, arrayUnion: (...v) => v, delete: () => undefined, increment: n => ({ __inc: n }) };   // increment: v6.31 (tg_meta/lotes)
  firestoreFn.Timestamp = { fromDate: d => new Timestamp(d) };
  const authListeners = [];
  const AUTH = { currentUser: null,
    onAuthStateChanged(f){ authListeners.push(f); const go = () => setTimeout(() => f(AUTH.currentUser), 50); if(document.readyState === 'complete') go(); else window.addEventListener('load', go); return () => {}; },
    async signInWithPopup(){ return {}; }, async signOut(){ AUTH.currentUser = null; authListeners.forEach(f => f(null)); } };
  const email = window.__LOGIN_AS;
  if(email) AUTH.currentUser = { email, displayName: 'Pessoa de Teste', emailVerified: true };
  const authFn = () => AUTH; authFn.GoogleAuthProvider = function(){ this.setCustomParameters = () => {}; };
  window.firebase = { initializeApp(){ return {}; }, apps: [], firestore: firestoreFn, auth: authFn };
})();
