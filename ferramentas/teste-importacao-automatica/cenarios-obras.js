/* =====================================================================================
 * Cenários da importação das obras (API do ObrasGov simulada; Apps Script no simulador, sem navegador).
 *   node ferramentas/teste-importacao-automatica/cenarios-obras.js
 * Dados fictícios (nenhum dado real). Confere: agenda desligada, "Importar agora", leitura dos campos
 * (ponto do mapa, campos vazios), consulta sem mudança, mudança → nova versão, falha da API → nada gravado,
 * importações antigas guardam só o resumo, e o cruzamento com os empenhos do Tesouro Gerencial (modelo).
 * ===================================================================================== */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { criarSimulador, deValor } = require('./simulador.js');
const RAIZ = path.resolve(__dirname, '../..');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'OK    ' : 'FALHA ') + m); if(!c) falhas++; };
const ultimo = sim => sim.log[sim.log.length - 1] || '';
const docs = (sim, prefixo) => Object.keys(sim.banco).filter(k => k.startsWith(prefixo) && k.slice(prefixo.length).split('/').length === 1).sort();
const doc = (sim, k) => deValor({ mapValue: { fields: sim.banco[k].fields } });
const lotes = sim => docs(sim, 'obras_lotes/').map(k => ({ id: k.split('/')[1], ...doc(sim, k) }));

// obras fictícias no formato da API
const CIDADES = [['João Pessoa', 2507507, -34.86, -7.12], ['Campina Grande', 2504009, -35.88, -7.23], ['Patos', 2510808, -37.27, -7.02], ['Sousa', 2516201, -38.23, -6.75], ['Monteiro', 2509701, -37.12, -7.88]];
function ficticias(n){
  const projetos = [], detalhes = {};
  for(let i = 1; i <= n; i++){
    const [cid, ibge, lon, lat] = CIDADES[i % CIDADES.length], id = String(90000 + i);
    projetos.push({ id_projeto_investimento: id, desc_nome: `Obra fictícia ${i}`, desc_projeto: '', desc_endereco: `Rua ${i}`, nr_cep: '58000-000',
      pins: [{ pin: `POINT (${lon + i / 1000} ${lat})` }], longitude: i === 2 ? '-34,8.6' : lon, natureza_intervencao: 'Construção', especie_intervencao: 'Edificação',
      situacao: i % 7 === 0 ? 'Paralisada' : i % 5 === 0 ? 'Concluída' : 'Em execução', dt_inicial_prevista: '2025-02-01', dt_final_prevista: '2027-06-30',
      investimentos_previstos: [{ vl_investimento_previsto: 1e6 * i, desc_nome_fonte_recurso: 'Fonte fictícia' }] });
    detalhes[id] = {
      execucao: i === 3 ? [] : [{ percentual_execucao_fisica: (i * 13) % 100, dt_inicial_execucao: '2025-03-01', dt_final_execucao: null, dt_atualizacao_execucao: '2026-11-0' + (1 + i % 9) }],
      contrato: [{ numero_contrato: `${i}/2025`, processo: '00000.000000/2025-00', licitacao_numero: '1/2025', fornecedor_contrato: 'Construtora Fictícia', cnpj_fornecedor_contrato: '00000000000000', vigencia_inicio_contrato: '2025-03-01', vigencia_fim_contrato: '2027-06-30', link_transparencia: 'https://exemplo.gov.br/' + i }],
      empenho: [{ nr_empenho: `2025NE${String(100 + i).padStart(6, '0')}` }],
      geometria: [{ no_municipio: cid, cod_ibge: ibge }],
    };
  }
  return { projetos, detalhes, atualizacao: { data_atualizacao: '2026-11-28T03:10:00' } };
}
const novo = (og, agendaObras) => criarSimulador({ raiz: RAIZ, zips: [], remetente: 'x@exemplo.gov.br', agenda: { ativa: false, dias: [], horarios: [] }, agendaObras, obrasgov: og });
const copiarBanco = (de, para) => Object.keys(de.banco).forEach(k => { para.banco[k] = de.banco[k]; });

// 1. agenda das obras desligada, sem pedido: não consulta a API
const og = ficticias(45);
let sim = novo(og, { ativa: false, dias: [], horarios: [] });
sim.rodar('verificar');
ok(!sim.chamadasObras.length && !lotes(sim).length, 'agenda das obras desligada: a API não é consultada');

// 2. "Importar agora": consulta e grava
sim = novo(og, { ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } });
sim.rodar('verificar');
let ls = lotes(sim);
ok(ls.length === 1 && ls[0].status === 'ativo' && ls[0].origem === 'automatica' && ls[0].motivo === 'pedido' && ls[0].pedidoPor === 'admin@ifpb.edu.br', 'importar agora: uma importação vigente, com quem pediu');
ok(ls[0].resumo.obras === 45 && ls[0].resumo.contratos === 45 && ls[0].resumo.empenhos === 45 && ls[0].resumo.primeira, 'resumo: 45 obras, contratos e empenhos; primeira importação');
ok(ls[0].fonteAtualizadaEm === '2026-11-28', 'data de atualização do ObrasGov gravada');
ok(sim.chamadasObras.length === 1 + 45 * 4 + 1, `chamadas à API: lista + 4 por obra + data (${sim.chamadasObras.length})`);
const partes = docs(sim, `obras_lotes/${ls[0].id}/partes/`);
ok(partes.length === 2 && ls[0].partes === 2, 'obras gravadas em 2 partes (até 40 por documento)');
const obras = partes.flatMap(k => doc(sim, k).obras);
const o2 = obras.find(o => o.id === '90002'), o3 = obras.find(o => o.id === '90003');
ok(o2 && Math.abs(o2.lon - (-37.268)) < 1e-9 && o2.lat === -7.02, 'localização pelo ponto do mapa (a longitude avulsa malformada é ignorada)');
ok(o3 && o3.execucaoFisica === null && o3.execucaoAtualizadaEm === null && o3.descricao === null, 'campos vazios ficam null (nada é estimado)');
ok(o2.empenhos[0].chave === '264172025NE000102' && o2.municipio === 'Patos' && o2.codIbge === '2510808', 'empenho com a chave sem UG (o cruzamento procura a UG) e município do IBGE');
ok(Object.keys(sim.banco).some(k => k === `historico/obras_lotes_${ls[0].id}_1`), 'a importação fica no histórico');
ok(deValor(sim.banco['obras_automatica/agenda'].fields.pedido) === null, 'o pedido é atendido e limpo');
let vs = docs(sim, 'obras_automatica/estado/verificacoes/').map(k => doc(sim, k));
ok(vs.length === 1 && vs[0].mudou === true && !vs[0].erro && vs[0].chamadas === 182, 'a consulta fica registrada (com o número de chamadas)');
ok(!/Obra fictícia|Rua /.test(sim.log.join(' ')), 'o registro de execução só tem contagens');

// 3. de novo, sem mudança no ObrasGov: registra a consulta, não cria nova versão
let sim2 = novo(og, { ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } });
copiarBanco(sim, sim2); sim2.banco['obras_automatica/agenda'] = { fields: sim2.valor({ ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } }).mapValue.fields };
sim2.rodar('verificar');
ok(lotes(sim2).length === 1 && /sem mudanças/.test(ultimo(sim2)), 'sem mudança: nenhuma importação nova');
ok(!!lotes(sim2)[0].conferidoEm, 'sem mudança: a importação vigente fica conferida agora (conferidoEm), para a etiqueta ficar verde');

// 4. uma obra muda: nova versão, a anterior fica substituída
const og2 = JSON.parse(JSON.stringify(og)); og2.detalhes['90010'].execucao[0].percentual_execucao_fisica = 77;
let sim3 = novo(og2, { ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } });
copiarBanco(sim2, sim3); sim3.banco['obras_automatica/agenda'] = { fields: sim3.valor({ ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } }).mapValue.fields };
sim3.rodar('verificar');
ls = lotes(sim3);
ok(ls.length === 2 && ls.filter(l => l.status === 'ativo').length === 1 && ls.some(l => l.status === 'substituido'), 'mudança: nova importação vigente; a anterior fica substituída');
ok(ls.find(l => l.status === 'ativo').resumo.alteradas === 1, 'resumo da nova: 1 obra alterada');

// 5. a API falha: nada é gravado, a vigente continua
const ogFalha = { ...og2, falhar: c => c !== '/projeto-investimento' && c.startsWith('/contrato') };
let sim4 = novo(ogFalha, { ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } });
copiarBanco(sim3, sim4); sim4.banco['obras_automatica/agenda'] = { fields: sim4.valor({ ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } }).mapValue.fields };
sim4.rodar('verificar');
vs = docs(sim4, 'obras_automatica/estado/verificacoes/').map(k => doc(sim4, k));
ok(lotes(sim4).length === 2 && vs.some(v => /não respondeu \(HTTP 503\) depois de 3 tentativas/.test(v.erro)), 'API fora do ar: falha registrada (3 tentativas), nada gravado');

// 6. terceira versão: a mais antiga descarta as obras (fica o resumo)
const og3 = JSON.parse(JSON.stringify(og2)); og3.projetos.push({ ...og3.projetos[0], id_projeto_investimento: '99999', desc_nome: 'Obra fictícia nova' }); og3.detalhes['99999'] = og3.detalhes['90001'];
let sim5 = novo(og3, { ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } });
copiarBanco(sim4, sim5); sim5.banco['obras_automatica/agenda'] = { fields: sim5.valor({ ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } }).mapValue.fields };
sim5.rodar('verificar');
ls = lotes(sim5).sort((a, b) => String(a.criadoEm.__ts || a.criadoEm).localeCompare(String(b.criadoEm.__ts || b.criadoEm)) || a.id.localeCompare(b.id));
ok(ls.length === 3 && ls[0].partesDescartadas === true && !docs(sim5, `obras_lotes/${ls[0].id}/partes/`).length && docs(sim5, `obras_lotes/${ls[1].id}/partes/`).length === 2,
  'três versões: só a vigente e a anterior guardam as obras');
ok(ls[2].resumo.novas === 1 && ls[2].resumo.obras === 46, 'resumo: 1 obra nova');

// 7. na agenda (fora do pedido): roda uma vez por horário
const agoraSP = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { dia: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday], hh: p.hour, mm: Number(p.minute) }; };
const a = agoraSP(), dentro = `${a.hh}:${String(Math.floor(a.mm / 15) * 15).padStart(2, '0')}`;
let sim6 = novo(og, { ativa: true, dias: [a.dia], horarios: [dentro] });
sim6.rodar('verificar');
const n1 = sim6.chamadasObras.length; sim6.rodar('verificar');
ok(n1 > 0 && sim6.chamadasObras.length === n1 && lotes(sim6).length === 1, 'na agenda: consulta uma vez por horário');

// 7b. CNPJ da configuração: consulta esse CNPJ; trocar de CNPJ cria nova versão mesmo com as mesmas obras
const ogOutro = { ...og, cnpj: '00000000000191' };
let sim7 = novo(ogOutro, { ativa: false, dias: [], horarios: [], cnpj: '00000000000191', pedido: { por: 'admin@ifpb.edu.br' } });
sim7.rodar('verificar');
ok(lotes(sim7).length === 1 && lotes(sim7)[0].cnpj === '00000000000191', 'CNPJ da configuração: consulta e grava o CNPJ usado');
let sim8 = novo(og, { ativa: false, dias: [], horarios: [], pedido: { por: 'admin@ifpb.edu.br' } });
copiarBanco(sim7, sim8); sim8.banco['obras_automatica/agenda'] = { fields: sim8.valor({ ativa: false, dias: [], horarios: [], cnpj: '10783898000175', pedido: { por: 'admin@ifpb.edu.br' } }).mapValue.fields };
sim8.rodar('verificar');
ok(lotes(sim8).length === 2 && lotes(sim8).find(l => l.status === 'ativo').cnpj === '10783898000175', 'outro CNPJ com as mesmas obras: nova versão (não é "sem mudanças")');
let sim9 = novo(og, { ativa: false, dias: [], horarios: [], cnpj: '00000000000191', pedido: { por: 'admin@ifpb.edu.br' } });
sim9.rodar('verificar');
vs = docs(sim9, 'obras_automatica/estado/verificacoes/').map(k => doc(sim9, k));
ok(!lotes(sim9).length && /nenhuma obra do CNPJ 00000000000191/.test(vs[0].erro) && vs[0].cnpj === '00000000000191', 'CNPJ sem obras no ObrasGov: falha registrada, nada gravado');
let sim10 = novo(og, { ativa: false, dias: [], horarios: [], cnpj: '12345678000100', pedido: { por: 'admin@ifpb.edu.br' } });
sim10.rodar('verificar');
ok(lotes(sim10).length === 1 && lotes(sim10)[0].cnpj === '10783898000175', 'CNPJ inválido na configuração: usa o do IFPB');

// 7c. resumo financeiro das obras: a conta do GEDI cruza com as execuções e grava só os empenhos das obras
const ctxTG = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'assets/js/modelo/tg-leitor.js'), 'utf8') + ';this.TG = TG;', ctxTG);
const loteTG = (sim, id, ano, linhas) => {
  const c = ctxTG.TG.compactar('execucao', linhas);
  sim.banco['tg_lotes/' + id] = { fields: sim.valor({ tipo: 'execucao', ano, status: 'ativo', digital: id, nomes: c.nomes, resumo: { cobreAte: ano + '-12-31' }, criadoEm: '2026-12-01T10:00:00Z' }).mapValue.fields };
  sim.banco['tg_lotes/' + id + '/partes/p000'] = { fields: sim.valor({ linhas: c.linhas }).mapValue.fields };
};
const L = (ne, x) => ({ ne, ug: ne.slice(0, 6), empenhado: 0, liquidado: 0, pago: 0, rppPago: 0, rpnpPago: 0, rpnpLiquidado: 0, ...x });
let sf = novo(og, { ativa: false, dias: [], horarios: [] });
copiarBanco(sim, sf);                                    // obras importadas no passo 2 (empenhos 2025NE000101…)
sf.banco['obras_automatica/agenda'] = { fields: sf.valor({ ativa: false, dias: [], horarios: [] }).mapValue.fields };
loteTG(sf, 'ex2025', 2025, [L('158138264172025NE000101', { empenhado: 1000, pago: 200 }), L('158138264172025NE000102', { empenhado: 500 }), L('158138264172025NE999999', { empenhado: 7 })]);
loteTG(sf, 'ex2026', 2026, [L('158138264172025NE000101', { rpnpPago: 300 })]);
sf.rodar('verificar');
let fd = sf.banco['obras_financeiro/atual'] ? doc(sf, 'obras_financeiro/atual') : null;
ok(fd && fd.empenhos['158138264172025NE000101'].pago === 500 && fd.empenhos['158138264172025NE000102'].empenhado === 500, 'resumo financeiro: empenhado e pago dos empenhos das obras (2025 + restos a pagar de 2026)');
ok(fd && !fd.empenhos['158138264172025NE999999'] && Object.keys(fd.empenhos).length === 2, 'o resumo tem só os empenhos ligados às obras (nada mais da execução)');
ok(fd && fd.anos.join() === '2025,2026' && fd.execucaoAte === '2026-12-31' && /ex2025/.test(fd.chave), 'resumo: anos usados, data da execução e chave das importações');
const n0 = JSON.stringify(sf.banco['obras_financeiro/atual']); sf.rodar('verificar');
ok(JSON.stringify(sf.banco['obras_financeiro/atual']) === n0, 'nada mudou: o resumo não é refeito');
loteTG(sf, 'ex2026b', 2026, [L('158138264172025NE000101', { rpnpPago: 400 })]);
sf.banco['tg_lotes/ex2026'].fields.status = { stringValue: 'substituido' };
sf.rodar('verificar');
fd = doc(sf, 'obras_financeiro/atual');
ok(fd.empenhos['158138264172025NE000101'].pago === 600 && /ex2026b/.test(fd.chave), 'nova importação de execuções (mesmo enviada à mão): o resumo é refeito');

/* 8. modelo: cruzamento com os empenhos do Tesouro Gerencial (o que a tela de Obras usa) */
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(RAIZ, 'assets/js/modelo/obras.js'), 'utf8') + '\nthis.M = { financeiroPorEmpenho, montarObras, chaveNoTG, anosDosEmpenhos, anosNecessarios, cnpjValido, formatarCNPJ, resumoFinanceiroObras, finDoResumo };', ctx);
const M = ctx.M;
const lin = (ne, campos) => ({ ne, empenhado: 0, liquidado: 0, pago: 0, rppPago: 0, rpnpPago: 0, rpnpLiquidado: 0, ...campos });
const fin = M.financeiroPorEmpenho({
  2025: [lin('158138264172025NE000101', { empenhado: 1000, pago: 200 }), lin('155895264172025NE000101', { empenhado: 50 }), lin('158138264172025NE000300', { empenhado: 400, pago: 100 })],
  2026: [lin('158138264172025NE000101', { rpnpPago: 300 }), lin('158138264172025NE000300', { rpnpPago: 100 })],
});
const obrasM = [
  { id: 'A', situacao: 'Em execução', investimentoPrevisto: 2000, execucaoFisica: 50, execucaoAtualizadaEm: '2026-11-20', empenhos: [{ nr: '2025NE000101', chave: '264172025NE000101' }, { nr: '2024NE000009', chave: '264172024NE000009' }] },
  { id: 'B', situacao: 'Em execução', investimentoPrevisto: 1000, execucaoFisica: 20, execucaoAtualizadaEm: '2026-08-01', empenhos: [{ nr: '2025NE000300', chave: '264172025NE000300' }] },
  { id: 'C', situacao: 'Em execução', investimentoPrevisto: 1000, execucaoFisica: 10, execucaoAtualizadaEm: '2026-11-20', empenhos: [{ nr: '2025NE000300', chave: '158138264172025NE000300' }] },
  { id: 'D', situacao: 'Paralisada', investimentoPrevisto: 9000, execucaoFisica: 40, execucaoAtualizadaEm: '2026-01-01', empenhos: [] },
];
const v = M.montarObras(obrasM, fin, ['2025', '2026'], new Date('2026-12-03T12:00:00'));
const A = v.lista.find(o => o.id === 'A');
ok(A.fin.empenhado === 1000 && A.fin.pago === 500, 'empenho: empenhado no ano de emissão; pago no ano + restos a pagar pagos depois (mesmo número em outra UG: fica a Reitoria)');
ok(A.fin.faltam.join() === '2024', 'ano de emissão sem relatório importado fica indicado na obra');
ok(v.cenario.emExecucao === 3 && v.cenario.investido === 4000, 'em execução: só a situação "Em execução" (paralisada fora)');
ok(Math.abs(v.cenario.execPonderada - (2000 * .5 + 1000 * .2 + 1000 * .1) / 4000) < 1e-9, 'execução física em valores: média ponderada pelo investimento previsto');
ok(v.cenario.desatualizadas.map(o => o.id).join() === 'B', 'sem atualização há mais de 45 dias: só a B');
ok(v.cenario.empenhado === 1400 && v.cenario.pago === 700 && v.compartilhados.size === 1, 'empenho em duas obras conta uma vez nos totais');
ok(v.faltamAnos.join() === '2024', 'anos que faltam para as obras em execução');

// empenho antigo: o pago dos anos seguintes (restos a pagar) entra quando esses anos estão importados; os que faltam são avisados
const fin2 = M.financeiroPorEmpenho({
  2023: [lin('158138264172023NE000050', { empenhado: 900, pago: 100 })],
  2024: [lin('158138264172023NE000050', { rpnpPago: 300 })],
  2026: [lin('158138264172023NE000050', { rpnpPago: 50 })],
});
const v2 = M.montarObras([{ id: 'E', situacao: 'Em execução', investimentoPrevisto: 1000, execucaoFisica: 50, execucaoAtualizadaEm: '2026-11-20', empenhos: [{ nr: '2023NE000050', chave: '264172023NE000050' }] }],
  fin2, ['2023', '2024', '2026'], new Date('2026-12-03T12:00:00'));
ok(v2.lista[0].fin.empenhado === 900 && v2.lista[0].fin.pago === 450 && v2.lista[0].fin.faltam.join() === '2025', 'empenho de 2023: pago de 2023, 2024 e 2026 somados; falta 2025 avisado');
ok(M.anosNecessarios([{ empenhos: [{ nr: '2024NE000001' }] }, { empenhos: [{ nr: '2026NE000002' }] }], 2026).join() === '2024,2025,2026', 'relatórios necessários: do empenho mais antigo até o ano atual');
// o resumo gravado reproduz, na tela, os mesmos números do cruzamento direto
const vR = M.montarObras(obrasM, M.finDoResumo(M.resumoFinanceiroObras(obrasM, fin)), ['2025', '2026'], new Date('2026-12-03T12:00:00'));
ok(JSON.stringify(vR.cenario) === JSON.stringify(v.cenario) && vR.lista.every((o, i) => JSON.stringify(o.fin) === JSON.stringify(v.lista[i].fin)), 'resumo financeiro × cruzamento direto: mesmos números (obras e totais)');
// atraso e entregas previstas para o ano
const v3 = M.montarObras([
  { id: 'a', situacao: 'Em execução', fimPrevisto: '2026-07-06', empenhos: [] },
  { id: 'b', situacao: 'Paralisada', fimPrevisto: '2025-03-01T00:00:00', empenhos: [] },
  { id: 'c', situacao: 'Concluída', fimPrevisto: '2026-02-01', empenhos: [] },
  { id: 'd', situacao: 'Em execução', fimPrevisto: '2026-12-20', empenhos: [] },
  { id: 'e', situacao: 'Cancelada', fimPrevisto: '2026-01-10', empenhos: [] },
  { id: 'f', situacao: 'Cadastrada', fimPrevisto: null, empenhos: [] },
], null, [], new Date('2026-12-07T12:00:00'));
ok(v3.cenario.atrasadas.map(o => o.id).join() === 'a,b' && v3.lista.find(o => o.id === 'a').atraso === 154, 'atraso: término previsto vencido e não concluída (154 dias na obra a; concluída, cancelada e sem data ficam fora)');
ok(v3.cenario.entregaNoAno.total === 3 && v3.cenario.entregaNoAno.concluidas === 1, 'entregas previstas para 2026: 3 (sem a cancelada), 1 concluída');
ok(M.cnpjValido('10.783.898/0001-75') && M.cnpjValido('00000000000191') && !M.cnpjValido('10783898000176') && !M.cnpjValido('11111111111111') && M.formatarCNPJ('10783898000175') === '10.783.898/0001-75', 'validação e formato do CNPJ');
console.log(falhas ? `\n${falhas} falha(s)` : '\nTodos os cenários das obras passaram.');
process.exit(falhas ? 1 : 0);
