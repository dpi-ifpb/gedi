/* ================= Panorama Financeiro (v6.47) =================
 * Restos a pagar do exercício a partir do relatório Execuções (o mesmo do Panorama Orçamentário, sem pessoal e dívida):
 * inscrito, pago, cancelado, a pagar e a liquidar; a liquidar por ano do empenho e por unidade; pago de restos a pagar
 * mês a mês; restos a pagar com saldo e sem nenhum movimento no ano; e os RAP Parados (rpParados, modelo/integracoes.js).
 * Resultados primários e origens como o padrão dos Empenhos (acompanhados; outros órgãos com qualquer RP).
 * panoramaRestosAPagar(linhasEx, ano, atrib) → { ...totais, porAno, porUnidade, porMes, semMov, parados } */
function panoramaRestosAPagar(linhas, ano, atrib){
  const f = { rps: TG.RP_ACOMPANHADOS, origem: [] };
  const es = [...TG.resumoEmpenhos(linhas, ano).values()];
  const rp = es.filter(e => !e.exercicio && igLinhaPassa(f, e.uo, e.rp));
  const soma = (l, k) => l.reduce((s, e) => s + (Number(typeof k === 'function' ? k(e) : e[k]) || 0), 0);
  const t = { inscrito: soma(rp, 'rpInscrito'), cancelado: soma(rp, 'rpCancelado'), pago: soma(rp, 'rpPago'),
    aLiquidar: soma(rp, e => Math.max(0, e.saldoNE || 0)), aPagar: soma(rp, e => Math.max(0, e.aPagarNE || 0)), n: rp.length };
  t.nALiquidar = rp.filter(e => (e.saldoNE || 0) >= 0.005).length;
  // a liquidar por ano do empenho (o mais recente primeiro) e por unidade (UG + UGR, como nas Execuções)
  const porAno = new Map(), porUni = new Map();
  rp.filter(e => (e.saldoNE || 0) >= 0.005).forEach(e => {
    const a = porAno.get(e.anoNE) || { ano: e.anoNE, valor: 0, n: 0 }; a.valor += e.saldoNE; a.n++; porAno.set(e.anoNE, a);
    const u = atrib(e.ug, e.ugr).unidade || '', x = porUni.get(u) || { unidade: u, valor: 0, n: 0 }; x.valor += e.saldoNE; x.n++; porUni.set(u, x);
  });
  // pago de restos a pagar no mês (processados + não processados), pelas linhas do dia
  const anoNE = ne => Number(String(ne).slice(11, 15)) || null, chaves = new Set(rp.map(e => e.ne));
  const meses = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, pago: 0, liquidado: 0 }));
  linhas.forEach(l => {
    if(!l.dia || !chaves.has(l.ne)) return;
    const m = Number(String(l.dia).slice(5, 7)); if(!m) return;
    meses[m - 1].pago += (Number(l.rppPago) || 0) + (Number(l.rpnpPago) || 0);
    meses[m - 1].liquidado += Number(l.rpnpLiquidado) || 0;
  });
  const ultimoMes = Math.max(0, ...linhas.filter(l => l.dia).map(l => Number(String(l.dia).slice(5, 7)) || 0));
  // com saldo a liquidar e nenhum movimento no ano (nem liquidação, pagamento ou cancelamento)
  const semMov = rp.filter(e => (e.saldoNE || 0) >= 0.005 && Math.abs(e.rpnpLiquidado || 0) < 0.005 && Math.abs(e.rpPago || 0) < 0.005 && Math.abs(e.rpCancelado || 0) < 0.005);
  return { ...t, porAno: [...porAno.values()].sort((a, b) => b.ano - a.ano), porUnidade: [...porUni.values()].sort((a, b) => b.valor - a.valor),
    porMes: meses.slice(0, Math.max(1, ultimoMes)), semMov: { n: semMov.length, valor: soma(semMov, 'saldoNE') },
    parados: rpParados(es, ano, atrib) };
}
