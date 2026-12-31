/* ================= Modelo · Pagamentos por documento (v6.49) =================
 * Do relatório "Pagamentos por documento" do Tesouro Gerencial (lote tipo documentos, tg-leitor.js): cada pagamento
 * das NEs pelo documento que o fez. A OB ao favorecido do empenho é o que ele recebeu (líquido); as guias (DF/DARF,
 * DR/DAR, GR/GRU, GP/GPS) recolhem as retenções; OB a outro favorecido (ISS ao município, conta vinculada, cessão de
 * crédito…) fica à parte. A glosa não aparece: o valor glosado não chega a ser liquidado nem pago.
 * Só campos padronizados: NE, tipo de documento (posições 16–17 do número) e documento do favorecido (CNPJ/UG).
 */
const PD_GUIAS = { DF: 'DARF', DR: 'DAR', GR: 'GRU', GP: 'GPS' };
const pdArred = v => Math.round(v * 100) / 100;

// linhas somadas do lote → Map(NE → { pago, ob: { favorecido: valor } (OB e NS), guias: { DF: valor… }, n })
function pdPorNE(linhas){
  const m = new Map();
  linhas.forEach(l => {
    let x = m.get(l.ne);
    if(!x){ x = { pago: 0, ob: {}, guias: {}, n: 0 }; m.set(l.ne, x); }
    x.pago = pdArred(x.pago + l.valor); x.n += l.n || 0;
    // guias (DARF, DAR, GRU, GPS): retenções; OB e NS (nota de sistema, inclusive estornos): pelo favorecido
    if(PD_GUIAS[l.tipo]) x.guias[l.tipo] = pdArred((x.guias[l.tipo] || 0) + l.valor);
    else x.ob[l.fav] = pdArred((x.ob[l.fav] || 0) + l.valor);
  });
  return m;
}

/* valores de um conjunto de empenhos, para o favorecido principal (o contratado ou o favorecido da NE)
 * → { pago (bruto), liquido (OB ao favorecido), retencoes (guias), guias: { DF… }, outros (OB a outros favorecidos),
 *     porFav: { favorecido: valor } dos outros, n (documentos), nes (com pagamento) } */
function pdValores(porNE, nes, fav){
  const r = { pago: 0, liquido: 0, retencoes: 0, guias: {}, outros: 0, porFav: {}, n: 0, nes: 0 };
  [...new Set(nes)].forEach(ne => {
    const x = porNE && porNE.get(ne); if(!x) return;
    r.nes++; r.n += x.n; r.pago += x.pago;
    Object.entries(x.ob).forEach(([f, v]) => { if(f === fav) r.liquido += v; else { r.outros += v; r.porFav[f] = (r.porFav[f] || 0) + v; } });
    Object.entries(x.guias).forEach(([t, v]) => { r.retencoes += v; r.guias[t] = (r.guias[t] || 0) + v; });
  });
  ['pago', 'liquido', 'retencoes', 'outros'].forEach(k => { r[k] = pdArred(r[k]); });
  return r;
}
// % das retenções sobre o pago bruto
const pdPctRetido = r => r.pago > 0 ? (r.retencoes + r.outros) / r.pago : null;

/* linha do tempo do empenho com os documentos (v6.49): cada documento entra DENTRO do pagamento da execução que ele
 * compõe, pela ligação exata NE + dia do lançamento (o relatório "Pagamentos por documento" traz o Dia Lançamento,
 * o mesmo dia do pagamento no relatório Execuções). Sem prazo, sem procurar por valor.
 *   - no dia, a soma dos documentos é conferida com o pagamento (pago, restos a pagar pagos, cancelamentos e devoluções);
 *     a diferença, se houver, aparece com o valor exato;
 *   - documento num dia sem pagamento na execução: linha própria (ex.: lançado depois da data da execução importada).
 * Só organiza a apresentação: os valores (pago, líquido, retenções) não dependem da ligação.
 * → linhas do mais novo para o mais antigo: [{ mov, docs: [doc] | null, dif } | { dia, docs }] */
const PD_CAMPOS_PAGO = ['pago', 'rppPago', 'rpnpPago'];
const pdCent = v => Math.round(v * 100);
function pdLinhaDoTempo(movimentos, docs){
  const porDia = new Map();
  docs.forEach(d => { if(!porDia.has(d.dia)) porDia.set(d.dia, []); porDia.get(d.dia).push(d); });
  porDia.forEach(l => l.sort((a, b) => (a.tipo === 'OB' ? 0 : 1) - (b.tipo === 'OB' ? 0 : 1) || b.valor - a.valor || a.doc.localeCompare(b.doc)));
  // os pagamentos de um dia (normalmente um só movimento: o empenho é do exercício ou de restos a pagar)
  const pagosDoDia = new Map();
  movimentos.forEach(m => { if(PD_CAMPOS_PAGO.includes(m.campo)){ if(!pagosDoDia.has(m.dia)) pagosDoDia.set(m.dia, []); pagosDoDia.get(m.dia).push(m); } });
  const linhas = movimentos.map((m, i) => {
    if(!PD_CAMPOS_PAGO.includes(m.campo)) return { mov: m, docs: null, i };
    const doDia = pagosDoDia.get(m.dia), ult = doDia[doDia.length - 1] === m;
    if(!ult) return { mov: m, docs: [], dif: null, i };   // vários movimentos no dia: os documentos vão no último
    const ds = porDia.get(m.dia) || [];
    const dif = (doDia.reduce((s, x) => s + pdCent(x.valor), 0) - ds.reduce((s, d) => s + pdCent(d.valor), 0)) / 100;
    porDia.delete(m.dia);
    return { mov: m, docs: ds, dif: Math.abs(dif) >= 0.005 ? dif : 0, i };
  });
  porDia.forEach((ds, dia) => linhas.push({ dia, docs: ds, i: -1, dif: -ds.reduce((s, d) => s + pdCent(d.valor), 0) / 100 }));
  // diferenças que se anulam entre dois dias (o documento lançado num dia, o pagamento registrado em outro): aponta o
  // outro dia — o total confere. Só valores exatamente opostos.
  const comDif = linhas.filter(x => x.dif);
  comDif.forEach(x => { if(x.compensa) return; const o = comDif.find(y => y !== x && !y.compensa && pdCent(y.dif) === -pdCent(x.dif)); if(o){ x.compensa = o.mov ? o.mov.dia : o.dia; o.compensa = x.mov ? x.mov.dia : x.dia; } });
  const dia = x => x.mov ? x.mov.dia : x.dia || '0000';
  return linhas.sort((a, b) => dia(b).localeCompare(dia(a)) || b.i - a.i);
}
// número curto do documento: 2026OB012345
const pdNumeroCurto = doc => String(doc || '').slice(11);
