/* =====================================================================================
 * Simulador do Google Apps Script para testar a importação automática fora do Google.
 * Roda automacao/importacao-automatica/Codigo.js num contexto isolado (vm) com imitações de
 * UrlFetchApp, ScriptApp, Utilities, PropertiesService e LockService:
 *  - o "site" é a pasta do repositório (os mesmos arquivos que o GitHub Pages publica);
 *  - o "Gmail" entrega um e-mail por zip informado;
 *  - o "Firestore" é um banco em memória que segue a API REST (get, list, commit).
 * Uso: const sim = criarSimulador({ raiz, zips, remetente, agenda }); sim.rodar('verificar'); sim.banco
 * ===================================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');

function criarSimulador(op){
  const raiz = op.raiz;
  const banco = {};          // caminho do documento → { fields } (valores no formato REST)
  const chamadas = [];       // URLs chamadas (para conferir o que o script faz)
  const log = [];
  const RAIZ_DOC = 'projects/gedi-351e0/databases/(default)/documents/';
  const resposta = (codigo, corpo) => ({ getResponseCode: () => codigo, getContentText: () => typeof corpo === 'string' ? corpo : JSON.stringify(corpo) });
  const valor = v => {        // JS → REST (para semear a agenda)
    if(v === null) return { nullValue: null };
    if(Array.isArray(v)) return { arrayValue: { values: v.map(valor) } };
    if(typeof v === 'boolean') return { booleanValue: v };
    if(typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if(typeof v === 'string') return { stringValue: v };
    const f = {}; Object.keys(v).forEach(k => f[k] = valor(v[k])); return { mapValue: { fields: f } };
  };
  if(op.agenda) banco['tg_automatica/agenda'] = { fields: valor(op.agenda).mapValue.fields };
  if(op.agendaObras) banco['obras_automatica/agenda'] = { fields: valor(op.agendaObras).mapValue.fields };

  // e-mails: um por zip
  const emails = (op.zips || []).map((z, i) => ({ id: 'msg' + (i + 1), internalDate: String(Date.parse('2026-12-03T10:0' + i + ':00Z')), arquivo: path.basename(z), bytes: fs.readFileSync(z) }));

  function firestore(url, o){
    const metodo = (o.method || 'get').toLowerCase();
    const [base, qs] = url.split('?');
    const rel = decodeURIComponent(base.split('/documents')[1] || '');
    if(metodo === 'post' && rel === ':commit'){
      const { writes } = JSON.parse(o.payload);
      // confere tudo antes de aplicar (atômico)
      writes.forEach(w => { if(w.update && w.currentDocument && w.currentDocument.exists === false && banco[w.update.name.replace(RAIZ_DOC, '')]) throw new Error('documento já existe: ' + w.update.name); });
      writes.forEach(w => { if(w.update && w.currentDocument && w.currentDocument.exists === true && !banco[w.update.name.replace(RAIZ_DOC, '')]) throw new Error('documento não existe: ' + w.update.name); });
      // transformação: como no Firestore, cria o documento se não existir, salvo com a condição "exists" (carimbo de conferido)
      writes.forEach(w => { if(w.transform && w.currentDocument && w.currentDocument.exists === true && !banco[w.transform.document.replace(RAIZ_DOC, '')]) throw new Error('documento não existe: ' + w.transform.document); });
      const agora = new Date().toISOString();
      writes.forEach(w => {
        if(w.delete){ delete banco[w.delete.replace(RAIZ_DOC, '')]; return; }
        // escrita só de transformação (carimbo de hora): muda só os campos transformados
        if(w.transform){
          const k = w.transform.document.replace(RAIZ_DOC, ''), d = banco[k] || (banco[k] = { fields: {} });
          w.transform.fieldTransforms.forEach(t => { d.fields[t.fieldPath] = t.increment ? { integerValue: String(Number((d.fields[t.fieldPath] || {}).integerValue || 0) + Number(t.increment.integerValue)) } : { timestampValue: agora }; });
          return;
        }
        const p = w.update.name.replace(RAIZ_DOC, '');
        let doc = w.updateMask ? { fields: { ...((banco[p] || {}).fields || {}) } } : { fields: {} };
        if(w.updateMask) w.updateMask.fieldPaths.forEach(fp => { const k = fp.replace(/`/g, ''); if(w.update.fields[k] !== undefined) doc.fields[k] = w.update.fields[k]; else delete doc.fields[k]; });
        else doc.fields = JSON.parse(JSON.stringify(w.update.fields));
        (w.updateTransforms || []).forEach(t => { doc.fields[t.fieldPath] = { timestampValue: agora }; });
        banco[p] = doc;
      });
      return resposta(200, { writeResults: writes.map(() => ({})) });
    }
    const p = rel.replace(/^\//, '');
    const segs = p.split('/');
    if(segs.length % 2 === 0){     // documento
      return banco[p] ? resposta(200, { name: RAIZ_DOC + p, fields: banco[p].fields }) : resposta(404, {});
    }
    // coleção: filhos imediatos
    const params = new URLSearchParams(qs || '');
    const filhos = Object.keys(banco).filter(k => k.startsWith(p + '/') && k.slice(p.length + 1).split('/').length === 1).sort();
    const tam = Number(params.get('pageSize') || 100), ini = Number(params.get('pageToken') || 0);
    const pagina = filhos.slice(ini, ini + tam);
    return resposta(200, { documents: pagina.map(k => ({ name: RAIZ_DOC + k, fields: banco[k].fields })), ...(ini + tam < filhos.length ? { nextPageToken: String(ini + tam) } : {}) });
  }

  function gmail(url){
    const rel = url.split('/users/me/')[1];
    if(rel.startsWith('messages?')){
      const q = decodeURIComponent(new URLSearchParams(rel.split('?')[1]).get('q'));
      if(!q.includes(op.remetente)) return resposta(200, {});
      return resposta(200, { messages: [...emails].reverse().map(e => ({ id: e.id })) });
    }
    const m = rel.match(/^messages\/([^/?]+)(\/attachments\/(.+))?/);
    const e = emails.find(x => x.id === m[1]);
    if(!e) return resposta(404, {});
    if(m[3]) return resposta(200, { data: e.bytes.toString('base64').replace(/\+/g, '-').replace(/\//g, '_') });
    return resposta(200, { id: e.id, internalDate: e.internalDate, payload: { parts: [{ filename: '' , body: {} }, { filename: e.arquivo, body: { attachmentId: 'a-' + e.id, size: e.bytes.length } }] } });
  }

  const UrlFetchApp = { fetch(url, o){
    chamadas.push(url.replace(/key=[^&]+/, 'key=…'));
    o = o || {};
    if(url.startsWith('https://dpi-ifpb.github.io/gedi/')){
      const arq = path.join(raiz, url.replace('https://dpi-ifpb.github.io/gedi/', '').split('?')[0]);
      if(!fs.existsSync(arq)) return resposta(404, '');
      const texto = fs.readFileSync(arq, 'utf8');
      return { getResponseCode: () => 200, getContentText: () => texto };
    }
    if(url.includes('identitytoolkit.googleapis.com')) return resposta(200, { idToken: 'token-do-gedi', email: 'gedi@ifpb.edu.br' });
    if(url.startsWith('https://gmail.googleapis.com/')) return gmail(url);
    if(url.startsWith('https://firestore.googleapis.com/')) return firestore(url, o);
    if(url.startsWith('https://api-publica.obrasgov.gestao.gov.br/obras')) return obrasgov(url);
    return resposta(404, '');
  }, fetchAll(pedidos){ return pedidos.map(p => UrlFetchApp.fetch(p.url, p)); } };
  // API do ObrasGov simulada: op.obrasgov = { projetos, detalhes: { id: { execucao, contrato, empenho, geometria } }, atualizacao, falhar }
  const chamadasObras = [];
  function obrasgov(url){
    const og = op.obrasgov || { projetos: [], detalhes: {} };
    const [caminho, qs] = url.replace('https://api-publica.obrasgov.gestao.gov.br/obras', '').split('?');
    const q = new URLSearchParams(qs || '');
    chamadasObras.push(caminho);
    if(og.falhar && og.falhar(caminho, chamadasObras.length)) return resposta(503, 'indisponível');
    const pag = (lista) => { const t = Number(q.get('tamanho_da_pagina') || 10), p = Number(q.get('pagina') || 1);
      return resposta(200, { data: lista.slice((p - 1) * t, p * t), total_pages: Math.max(1, Math.ceil(lista.length / t)), total_items: lista.length }); };
    if(caminho === '/projeto-investimento') return q.get('cnpj_organizacao_resp') === (og.cnpj || '10783898000175') ? pag(og.projetos) : pag([]);
    if(caminho === '/data-atualizacao') return resposta(200, og.atualizacao || { data_atualizacao: '2026-11-28T03:00:00' });
    const d = og.detalhes[q.get('id_projeto_investimento')] || {};
    const k = { '/execucao-fisica': 'execucao', '/contrato': 'contrato', '/empenho': 'empenho', '/geometria': 'geometria' }[caminho];
    if(!k) return resposta(404, '');
    return pag(d[k] || []);
  }
  const tz = (d, fmt) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    const dia = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
    return fmt.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second).replace(/^u$/, String(dia));
  };
  const Utilities = {
    DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
    formatDate: (d, fuso, fmt) => fuso === 'UTC' ? fmt.replace('yyyy', d.getUTCFullYear()).replace('MM', String(d.getUTCMonth() + 1).padStart(2, '0')).replace('dd', String(d.getUTCDate()).padStart(2, '0')).replace('HH', String(d.getUTCHours()).padStart(2, '0')).replace('mm', String(d.getUTCMinutes()).padStart(2, '0')).replace('ss', String(d.getUTCSeconds()).padStart(2, '0')) : tz(d, fmt),
    getUuid: () => crypto.randomUUID(),
    computeDigest: (alg, texto) => [...crypto.createHash(alg).update(texto, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
    base64DecodeWebSafe: s => [...Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')].map(b => b > 127 ? b - 256 : b),
    sleep(){},
    newBlob: bytes => ({ getDataAsString: () => Buffer.from(bytes.map(b => b & 0xFF)).toString('utf8') }),
  };
  // serviço avançado Gmail API do Apps Script (mesmas respostas do REST)
  const viaRest = url => { const r = gmail('https://gmail.googleapis.com/gmail/v1/users/me/' + url); if(r.getResponseCode() !== 200) throw new Error('API call to gmail failed with error: Not Found'); return JSON.parse(r.getContentText()); };
  const Gmail = { Users: { Messages: {
    list: (me, o) => viaRest('messages?maxResults=' + (o.maxResults || 50) + '&q=' + encodeURIComponent(o.q)),
    get: (me, id) => viaRest('messages/' + id + '?format=full'),
    Attachments: { get: (me, id, a) => viaRest('messages/' + id + '/attachments/' + a) },
  } } };
  const contexto = vm.createContext({
    UrlFetchApp, Utilities, console, Gmail,
    ScriptApp: { getIdentityToken: () => 'cab.' + Buffer.from(JSON.stringify({ aud: 'cliente-teste.apps.googleusercontent.com', email: 'gedi@ifpb.edu.br' })).toString('base64url') + '.ass',
      getOAuthToken: () => 'token-gmail', getProjectTriggers: () => [], deleteTrigger(){}, newTrigger: () => ({ timeBased: () => ({ everyMinutes: () => ({ create(){} }) }) }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => ({ REMETENTES: op.remetente, ASSUNTO: '' })[k] || null }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock(){} }) },
    Logger: { log: m => log.push(String(m)) },
  });
  vm.runInContext(fs.readFileSync(path.join(raiz, 'automacao/importacao-automatica/Codigo.js'), 'utf8'), contexto, { filename: 'Codigo.js' });
  return { banco, chamadas, chamadasObras, log, rodar: nome => vm.runInContext(nome + '()', contexto), contexto, valor };
}
// REST → JS (para comparar)
function deValor(x){
  if(!x) return null;
  if('nullValue' in x) return null;
  if('booleanValue' in x) return x.booleanValue;
  if('integerValue' in x) return Number(x.integerValue);
  if('doubleValue' in x) return x.doubleValue;
  if('stringValue' in x) return x.stringValue;
  if('timestampValue' in x) return { __ts: x.timestampValue };
  if('arrayValue' in x) return (x.arrayValue.values || []).map(deValor);
  if('mapValue' in x){ const o = {}, f = x.mapValue.fields || {}; Object.keys(f).forEach(k => o[k] = deValor(f[k])); return o; }
  return null;
}
module.exports = { criarSimulador, deValor };
