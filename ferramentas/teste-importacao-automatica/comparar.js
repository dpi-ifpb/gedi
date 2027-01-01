/* =====================================================================================
 * Teste: a importação automática grava EXATAMENTE o mesmo que o envio manual.
 *
 *   node ferramentas/teste-importacao-automatica/comparar.js <pasta com os zips das submissões>
 *
 * 1. Automática: roda o Apps Script (automacao/importacao-automatica/Codigo.js) no simulador,
 *    com um e-mail por zip, e guarda o que foi gravado no banco simulado.
 * 2. Manual: abre o GEDI num navegador (Playwright, Firebase em memória), envia os mesmos zips
 *    pela aba "Enviar arquivo" e confirma cada relatório.
 * 3. Compara, relatório a relatório: o documento da importação, todas as partes (linhas) e o
 *    registro no histórico. Só podem diferir: identificador, data/hora, origem e autoria.
 * Os zips têm dados reais: não os coloque no repositório.
 * ===================================================================================== */
const fs = require('fs'), path = require('path'), http = require('http');
const { chromium } = require('playwright');
const { criarSimulador, deValor } = require('./simulador.js');

const RAIZ = path.resolve(__dirname, '../..');
const PASTA = process.argv[2];
if(!PASTA){ console.log('Uso: node comparar.js <pasta com os zips>'); process.exit(2); }
const ZIPS = fs.readdirSync(PASTA).filter(f => /\.zip$/i.test(f)).sort().map(f => path.join(PASTA, f));
const SO_AUTOR = new Set(['docId', 'criadoEm', 'origem', 'criadoPor', 'conta', 'email', 'em', 'por', '__ts']);
let falhas = 0; const ok = (c, m) => { console.log((c ? 'OK    ' : 'FALHA ') + m); if(!c) falhas++; };

// tira o que é próprio de cada caminho (id, hora, origem, autoria) e ordena as chaves
function limpar(o){
  if(Array.isArray(o)) return o.map(limpar);
  if(o && typeof o === 'object'){ const n = {}; Object.keys(o).sort().forEach(k => { if(!SO_AUTOR.has(k)) n[k] = limpar(o[k]); }); return n; }
  return o;
}
// banco → { tipo: { lote, partes: [[...]], historico } }
function porTipo(banco){
  const r = {};
  Object.keys(banco).filter(k => /^tg_lotes\/[^/]+$/.test(k)).forEach(k => {
    const id = k.split('/')[1], lote = banco[k];
    const partes = Object.keys(banco).filter(p => p.startsWith(k + '/partes/')).sort().map(p => banco[p].linhas);
    const h = banco[`historico/tg_lotes_${id}_1`];
    r[lote.tipo] = { id, lote, partes, historico: h };
  });
  return r;
}

(async () => {
  console.log(`Zips: ${ZIPS.map(z => path.basename(z)).join(', ')}`);
  /* 1. automática (simulador do Apps Script) */
  const sim = criarSimulador({ raiz: RAIZ, zips: ZIPS, remetente: 'submissoes@exemplo.gov.br',
    agenda: { ativa: true, dias: [0, 1, 2, 3, 4, 5, 6], horarios: ['07:00'], pedido: { por: 'teste' } } });
  sim.rodar('verificar');
  console.log('Automática:', sim.log.join(' | '));
  const bancoAuto = {};
  Object.keys(sim.banco).forEach(k => bancoAuto[k] = deValor({ mapValue: { fields: sim.banco[k].fields } }));
  const auto = porTipo(bancoAuto);

  /* 2. manual (navegador) */
  const servidor = http.createServer((q, s) => {
    const arq = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]));
    if(!arq.startsWith(RAIZ) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()){ s.writeHead(404); return s.end(); }
    const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
    s.writeHead(200, { 'Content-Type': (tipos[path.extname(arq)] || 'application/octet-stream') + '; charset=utf-8' }); fs.createReadStream(arq).pipe(s);
  }).listen(0);
  const BASE = `http://127.0.0.1:${servidor.address().port}`;
  const MOCK = fs.readFileSync(path.join(__dirname, 'mock-firebase.js'), 'utf8');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
  const erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.route('**/*', r => {
    const u = r.request().url();
    if(u.includes('firebase-app-compat')) return r.fulfill({ contentType: 'text/javascript', body: MOCK });
    if(u.includes('gstatic.com/firebasejs')) return r.fulfill({ contentType: 'text/javascript', body: '' });
    if(u.startsWith(BASE)) return r.continue();
    if(u.includes('chart')) return r.fulfill({ contentType: 'text/javascript', body: 'window.Chart=function(){return {destroy(){}}};Chart.register=()=>{};' });
    return r.abort();
  });
  await p.addInitScript(() => { window.__LOGIN_AS = 'admin@ifpb.edu.br'; window.__SEED = { 'usuarios/admin@ifpb.edu.br': { perfis: ['administrador'] } }; });
  await p.goto(BASE + '/index.html');
  await p.waitForTimeout(1500);
  await p.evaluate(() => { if(typeof cgFecharAviso === 'function' && document.getElementById('cgAviso')) cgFecharAviso(); });   // aviso do ContratosGov (v6.40)
  await p.waitForTimeout(1500); await p.evaluate(() => { if(typeof tgFecharAvisoAno === 'function' && document.getElementById('tgAvisoAno')) tgFecharAvisoAno(false); });   // lembrete do ano (v6.51.1)
  await p.waitForFunction(() => document.getElementById('authGate').style.display === 'none' && document.querySelector('#railNav .nav-item'), null, { timeout: 15000 });
  await p.evaluate(() => { switchPage('integracoes'); irAbaTG('enviar'); });
  await p.setInputFiles('#igArquivo', ZIPS);
  for(let i = 0; i < 10; i++){
    const tem = await p.waitForSelector('#igConfirmar:not([disabled])', { timeout: 60000 }).then(() => true).catch(() => false);
    if(!tem) break;
    const antes = await p.evaluate(() => Object.keys(window.__STORE).filter(k => /^tg_lotes\/[^/]+$/.test(k)).length);
    await p.click('#igConfirmar');
    await p.waitForFunction(n => Object.keys(window.__STORE).filter(k => /^tg_lotes\/[^/]+$/.test(k)).length > n, antes, { timeout: 240000 });
    await p.waitForTimeout(800);
    const fila = await p.evaluate(() => IG.fila.length + (IG.previa ? 1 : 0));
    if(!fila && !(await p.$('#igConfirmar'))) break;
  }
  const bancoManual = await p.evaluate(() => JSON.parse(JSON.stringify(window.__STORE, (k, v) => v && typeof v === 'object' && typeof v.toDate === 'function' ? { __ts: true } : v)));
  await b.close(); servidor.close();
  const manual = porTipo(bancoManual);
  ok(!erros.length, 'navegador sem erros de script' + (erros.length ? ': ' + erros.join(' | ') : ''));

  /* 3. comparação */
  const tipos = [...new Set([...Object.keys(auto), ...Object.keys(manual)])].sort();
  ok(tipos.length === ZIPS.length, `${tipos.length} relatório(s) importado(s) nos dois caminhos (${tipos.join(', ')})`);
  tipos.forEach(t => {
    const a = auto[t], m = manual[t];
    if(!a || !m){ ok(false, `${t}: importado só ${a ? 'na automática' : 'no envio manual'}`); return; }
    ok(a.lote.origem === 'automatica' && a.lote.criadoPor === 'Importação automática' && a.lote.conta === 'gedi@ifpb.edu.br', `${t}: automática gravada com origem e autoria próprias`);
    ok(m.lote.origem === 'manual' && m.lote.criadoPor === 'admin@ifpb.edu.br', `${t}: manual gravada com o e-mail de quem enviou`);
    ok(JSON.stringify(limpar(a.lote)) === JSON.stringify(limpar(m.lote)), `${t}: documento da importação igual (resumo, digital, nomes, partes, situação)`);
    ok(a.partes.length === m.partes.length && JSON.stringify(a.partes) === JSON.stringify(m.partes), `${t}: ${a.partes.length} parte(s), ${a.partes.reduce((s, x) => s + x.length, 0)} linha(s) idênticas`);
    ok(JSON.stringify(limpar(a.historico)) === JSON.stringify(limpar(m.historico)), `${t}: registro no histórico igual`);
  });
  console.log(falhas ? `\n${falhas} falha(s)` : '\nManual e automática gravaram o mesmo resultado.');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
