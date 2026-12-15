/* GEDI v6.28 · converte as associações da assistência (um documento por OB) para blocos
 *
 * Antes: assist_associacoes/{OB}  →  agora: assist_assoc/{ano} (índice) + assist_assoc/{ano}/blocos/{bloco}
 * Uma leitura por associação, uma única vez, e uma gravação por bloco (cerca de 100 por exercício).
 *
 * Uso, no Cloud Shell do projeto gedi-351e0 (com este arquivo na pasta):
 *   npm install firebase-admin
 *   node converter-associacoes-blocos.js seu.email@ifpb.edu.br              → converte (pode rodar de novo: não duplica)
 *   node converter-associacoes-blocos.js seu.email@ifpb.edu.br --conferir   → só confere, sem gravar
 *   node converter-associacoes-blocos.js seu.email@ifpb.edu.br --apagar-antigo
 *        → depois de conferir no GEDI: apaga os documentos antigos (uma gravação por documento; rode em outro dia)
 * Roda com as credenciais da sua conta Google (as do Cloud Shell). As regras do Firebase não se aplicam aqui:
 * o script não altera associações que já estão nos blocos (as feitas no GEDI depois da mudança valem mais).
 */
// API modular do firebase-admin (v10 em diante; a v14 não tem mais admin.firestore())
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const [email, opcao] = process.argv.slice(2);
if(!/@(academico\.)?ifpb\.edu\.br$/.test(email || '')){ console.error('Uso: node converter-associacoes-blocos.js <seu e-mail @ifpb.edu.br> [--conferir | --apagar-antigo]'); process.exit(1); }
initializeApp({ projectId: 'gedi-351e0' });
const db = getFirestore();
const FV = FieldValue;

// o mesmo cálculo de modelo/assistencia.js (blocoDaOB) e do Codigo.js
const ASSOC_FAIXA = 500;
function blocoDaOB(ob){
  const m = String(ob).match(/^(\d{11})\d{4}OB(\d{6})$/);
  if(m) return `${m[1]}_${String(Math.floor(Number(m[2]) / ASSOC_FAIXA)).padStart(4, '0')}`;
  let h = 5381; const s = String(ob);
  for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `00000000000_${String(9000 + h % 100).padStart(4, '0')}`;
}

(async () => {
  const antigos = await db.collection('assist_associacoes').get();
  console.log(`Formato antigo: ${antigos.size} associação(ões).`);
  if(opcao === '--apagar-antigo'){
    // só apaga o que já está nos blocos
    const porAno = {};
    antigos.docs.forEach(d => { const a = d.data(); (porAno[a.ano] = porAno[a.ano] || []).push(d); });
    let apagar = [];
    for(const ano of Object.keys(porAno)){
      const bl = await db.collection('assist_assoc').doc(String(ano)).collection('blocos').get();
      const nos = new Set(); bl.docs.forEach(d => Object.keys(d.data().m || {}).forEach(ob => nos.add(ob)));
      const fora = porAno[ano].filter(d => !nos.has(d.id));
      if(fora.length){ console.error(`${ano}: ${fora.length} associação(ões) antigas ainda não estão nos blocos. Rode a conversão antes.`); process.exit(1); }
      apagar = apagar.concat(porAno[ano]);
    }
    for(let i = 0; i < apagar.length; i += 400){ const b = db.batch(); apagar.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); console.log(`… ${Math.min(i + 400, apagar.length)} de ${apagar.length} apagadas`); }
    console.log('Pronto: formato antigo apagado.'); return;
  }
  // agrupa por exercício e bloco
  const anos = {};
  antigos.docs.forEach(d => {
    const a = d.data(), ano = Number(a.ano);
    if(!ano || !a.beneficio || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(a.mesRef || '')) return;
    const b = blocoDaOB(d.id);
    ((anos[ano] = anos[ano] || {})[b] = anos[ano][b] || {})[d.id] = { beneficio: a.beneficio, mesRef: a.mesRef, associadoPor: a.associadoPor || email, associadoEm: a.associadoEm || FV.serverTimestamp() };
  });
  for(const [ano, blocos] of Object.entries(anos)){
    const raiz = db.collection('assist_assoc').doc(String(ano));
    const idx = await raiz.get(), versoes = (idx.exists && idx.data().versoes) || {};
    const existentes = {}; (await raiz.collection('blocos').get()).docs.forEach(d => { existentes[d.id] = d.data(); });
    let novos = 0, mantidos = 0, gravados = 0;
    const ops = [];
    Object.entries(blocos).forEach(([b, m]) => {
      const ja = (existentes[b] && existentes[b].m) || {};
      const acrescentar = {};
      Object.entries(m).forEach(([ob, a]) => { if(ja[ob]) mantidos++; else { acrescentar[ob] = a; novos++; } });
      if(!Object.keys(acrescentar).length) return;
      const versao = ((existentes[b] && existentes[b].versao) || 0) + 1;
      ops.push([raiz.collection('blocos').doc(b), { ano: Number(ano), versao, m: acrescentar, atualizadoPor: email.toLowerCase(), atualizadoEm: FV.serverTimestamp() }]);
      versoes[b] = versao;
    });
    console.log(`${ano}: ${Object.keys(blocos).length} bloco(s); ${novos} associação(ões) a levar; ${mantidos} já nos blocos.`);
    if(opcao === '--conferir' || !ops.length) continue;
    // um bloco por vez: cada associação gera várias entradas de índice, e um lote com todos os blocos passa do limite do Firestore
    for(const [ref, dados] of ops){
      await ref.set(dados, { merge: true }); gravados++;
      if(gravados % 10 === 0 || gravados === ops.length) console.log(`… ${gravados} de ${ops.length} bloco(s) gravado(s)`);
    }
    await raiz.set({ ano: Number(ano), versoes, atualizadoPor: email.toLowerCase(), atualizadoEm: FV.serverTimestamp() }, { merge: true });
    // confere
    let total = 0; (await raiz.collection('blocos').get()).docs.forEach(d => { total += Object.keys(d.data().m || {}).length; });
    console.log(`${ano}: ${gravados} bloco(s) gravado(s); agora há ${total} associação(ões) nos blocos.`);
  }
  console.log(opcao === '--conferir' ? 'Conferência feita (nada gravado).' : 'Pronto. Abra o GEDI → Assistência Estudantil → Benefícios e confira os totais.');
})().catch(e => { console.error('Falhou:', e.message || e); process.exit(1); });
