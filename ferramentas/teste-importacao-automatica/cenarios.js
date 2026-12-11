/* =====================================================================================
 * Cenários da importação automática (simulador do Apps Script, sem navegador).
 *   node ferramentas/teste-importacao-automatica/cenarios.js <pasta com os zips das submissões>
 * Agenda (desativada, fora do horário, dentro do horário uma vez só), pedido "verificar agora",
 * e-mail já processado, arquivo idêntico, diferença forte → revisão, zip com arquivo estranho.
 * ===================================================================================== */
const fs = require('fs'), path = require('path');
const { criarSimulador, deValor } = require('./simulador.js');
const fflate = require('../../assets/js/lib/fflate.min.js');
const RAIZ = path.resolve(__dirname, '../..');
const PASTA = process.argv[2];
if(!PASTA){ console.log('Uso: node cenarios.js <pasta com os zips>'); process.exit(2); }
const ZIPS = fs.readdirSync(PASTA).filter(f => /\.zip$/i.test(f)).sort().map(f => path.join(PASTA, f));
const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'gedi-cenarios-'));
let falhas = 0; const ok = (c, m) => { console.log((c ? 'OK    ' : 'FALHA ') + m); if(!c) falhas++; };
const ultimo = sim => sim.log[sim.log.length - 1] || '';
const lotes = sim => Object.keys(sim.banco).filter(k => /^tg_lotes\/[^/]+$/.test(k)).map(k => ({ id: k.split('/')[1], ...deValor({ mapValue: { fields: sim.banco[k].fields } }) }));
const agenda = (sim, a) => { sim.banco['tg_automatica/agenda'] = { fields: sim.valor(a).mapValue.fields }; };
const agoraSP = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { dia: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday], hh: p.hour, mm: Number(p.minute) }; };

// zip com o CSV de execuções sem 10% das linhas (simula um relatório exportado com filtro errado)
const zipEx = ZIPS.find(z => fs.readFileSync(z).length > 1e6);
const entrada = fflate.unzipSync(new Uint8Array(fs.readFileSync(zipEx)));
const nomeCsv = Object.keys(entrada)[0], bytes = entrada[nomeCsv];
const texto = Buffer.from(bytes.subarray(2)).toString('utf16le').split('\n');
const cortado = texto.filter((l, i) => i < 5 || i % 10 !== 0).join('\n');
const zipCortado = path.join(TMP, 'execucoes-cortado.zip');
fs.writeFileSync(zipCortado, fflate.zipSync({ [nomeCsv]: new Uint8Array(Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(cortado, 'utf16le')])) }));
const zipEstranho = path.join(TMP, 'estranho.zip');
fs.writeFileSync(zipEstranho, fflate.zipSync({ 'leia.exe': new Uint8Array([1, 2, 3]) }));

// 1. agenda desativada e fora do horário: não faz nada
let sim = criarSimulador({ raiz: RAIZ, zips: ZIPS, remetente: 'sub@exemplo.gov.br', agenda: { ativa: false, dias: [0, 1, 2, 3, 4, 5, 6], horarios: ['07:00'] } });
sim.rodar('verificar');
ok(!sim.log.length && !lotes(sim).length, 'agenda desativada: não lê a caixa nem importa');
const a = agoraSP(), fora = `${String((Number(a.hh) + 3) % 24).padStart(2, '0')}:00`, dentro = `${a.hh}:${String(Math.floor(a.mm / 15) * 15).padStart(2, '0')}`;
agenda(sim, { ativa: true, dias: [a.dia], horarios: [fora] }); sim.rodar('verificar');
ok(!sim.log.length, 'ativa, mas fora do horário: não faz nada');
// 2. dentro do horário: importa uma vez; a segunda chamada no mesmo horário não repete
agenda(sim, { ativa: true, dias: [a.dia], horarios: [dentro] }); sim.rodar('verificar');
ok(/agenda\): 4 e-mail\(s\), 4 arquivo\(s\), 4 importado/.test(ultimo(sim)), 'no horário da agenda: importa as 4 submissões');
ok(lotes(sim).length === 4 && lotes(sim).every(l => l.status === 'ativo' && l.origem === 'automatica'), 'as 4 importações valem (sem diferença forte: primeira importação)');
const n = sim.log.length; sim.rodar('verificar');
ok(sim.log.length === n, 'mesmo horário de novo: não repete a verificação');
const est = deValor({ mapValue: { fields: sim.banco['tg_automatica/estado'].fields } });
ok(est.ultimaJanela && est.ultimaJanela.endsWith(dentro) && est.resultado === 'ok', 'estado registra o horário atendido e o resultado');
ok(Object.keys(sim.banco).filter(k => k.startsWith('tg_automatica/estado/verificacoes/')).length === 1, 'a verificação fica registrada');

// 3. pedido "verificar agora" com os mesmos e-mails: já processados, nada novo; o pedido é atendido
agenda(sim, { ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } }); sim.rodar('verificar');
ok(/pedido\): 0 e-mail/.test(ultimo(sim)), 'verificar agora: e-mails já processados não são lidos de novo');
ok(deValor(sim.banco['tg_automatica/agenda'].fields.pedido) === null, 'o pedido é atendido e limpo');

// 4. novas submissões: o mesmo arquivo (idêntico), um com diferença forte e um zip estranho
sim = criarSimulador({ raiz: RAIZ, zips: [...ZIPS, zipCortado, zipEstranho], remetente: 'sub@exemplo.gov.br', agenda: { ativa: true, dias: [], horarios: [], pedido: { por: 'x' } } });
sim.rodar('verificar');
const ls = lotes(sim);
const exs = ls.filter(l => l.tipo === 'execucao');
ok(ls.filter(l => l.status === 'ativo').length === 4, 'as 4 submissões completas valem');
ok(exs.length === 2 && exs.some(l => l.status === 'revisao'), 'execuções com 10% a menos ficam aguardando revisão');
const rev = exs.find(l => l.status === 'revisao');
ok(rev && rev.motivosRevisao.some(m => /não vieram/.test(m)), 'o motivo da revisão fica gravado: ' + (rev ? rev.motivosRevisao.join('; ') : ''));
ok(/1 erro/.test(ultimo(sim)) && /estranho\.zip/.test(JSON.stringify(sim.banco)), 'zip com arquivo que não é CSV: recusado e registrado como erro');
sim.banco['tg_automatica/agenda'].fields.pedido = sim.valor({ por: 'x' });
// um e-mail novo com o mesmo zip de créditos: idêntico, ignorado
const sim2 = criarSimulador({ raiz: RAIZ, zips: [ZIPS[0]], remetente: 'sub@exemplo.gov.br', agenda: { ativa: true, dias: [], horarios: [], pedido: { por: 'x' } } });
Object.assign(sim2.banco, Object.fromEntries(Object.entries(sim.banco).filter(([k]) => !k.startsWith('tg_automatica/'))));
sim2.rodar('verificar');
ok(/1 idêntico/.test(ultimo(sim2)) && lotes(sim2).length === ls.length, 'arquivo idêntico a uma importação já feita: ignorado');
{ const conf = lotes(sim2).filter(l => l.conferidoEm);
  ok(conf.length === 1 && conf[0].status === 'ativo', 'arquivo idêntico ao vigente: a importação vigente fica conferida agora (conferidoEm), sem nova versão'); }
ok(!sim.log.join(' ').match(/\d{2}\.\d{3}\.\d{3}|R\$/), 'o registro de execução só tem contagens (nenhum dado dos relatórios)');

// 5. ordens bancárias (relatório fictício): CPF completo só em pag_privado; ao chegar a 3ª, a 1ª perde as linhas e o privado
{
  const zipOB = i => { const csv = path.join(TMP, `ob${i}.csv`); require('child_process').execFileSync('node', [path.join(__dirname, 'gerar-ob-ficticio.js'), csv, String(i)]);
    const z = path.join(TMP, `ob${i}.zip`); fs.writeFileSync(z, fflate.zipSync({ 'Ordens_bancarias.csv': new Uint8Array(fs.readFileSync(csv)) })); return z; };
  const sim3 = criarSimulador({ raiz: RAIZ, zips: [zipOB(1)], remetente: 'sub@exemplo.gov.br', agenda: { ativa: true, dias: [], horarios: [], pedido: { por: 'x' } } });
  sim3.rodar('verificar');
  const l1 = lotes(sim3).find(l => l.tipo === 'pagamentos');
  const priv = Object.keys(sim3.banco).filter(k => k.startsWith('pag_privado/'));
  ok(l1 && l1.status === 'ativo' && l1.privado === 1 && priv.length === 1, 'ordens bancárias importadas, com o CPF completo à parte (pag_privado)');
  const partes = JSON.stringify(Object.entries(sim3.banco).filter(([k]) => k.startsWith('tg_lotes/')));
  const pares = deValor(sim3.banco[priv[0]].fields.texto).split('\n');
  ok(pares.length === 440 && !pares.some(p => partes.includes(p.split('\t')[1])), 'nenhum CPF completo nas linhas que os navegadores leem');
  for(const i of [2, 3]){
    const s = criarSimulador({ raiz: RAIZ, zips: [zipOB(i)], remetente: 'sub@exemplo.gov.br', agenda: { ativa: true, dias: [], horarios: [], pedido: { por: 'x' } } });
    Object.assign(s.banco, Object.fromEntries(Object.entries(sim3.banco).filter(([k]) => !k.startsWith('tg_automatica/'))));
    s.rodar('verificar'); Object.keys(sim3.banco).forEach(k => { if(!(k in s.banco)) delete sim3.banco[k]; }); Object.assign(sim3.banco, s.banco);
  }
  const restam = Object.keys(sim3.banco).filter(k => k.startsWith('pag_privado/')).map(k => k.split('/')[1]);
  ok(restam.length === 2 && !restam.includes(l1.id), 'só a vigente e a anterior guardam o CPF; a mais antiga perde linhas e privado');
}

fs.rmSync(TMP, { recursive: true, force: true });
console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os cenários passaram.');
process.exit(falhas ? 1 : 0);
