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
// comTipoOB: o lote traz a coluna "OB - Tipo" (resumo.comTipoOB); sem ela, o pago ao banco é lido pela natureza
function pdPorNE(linhas, comTipoOB){
  const m = new Map();
  m.comTipoOB = !!comTipoOB;
  linhas.forEach(l => {
    let x = m.get(l.ne);
    if(!x){ x = { pago: 0, ob: {}, guias: {}, n: 0 }; m.set(l.ne, x); }
    x.pago = pdArred(x.pago + l.valor); x.n += l.n || 0;
    // guias (DARF, DAR, GRU, GPS): retenções; OB e NS (nota de sistema, inclusive estornos): pelo favorecido; ao banco,
    // com o tipo da OB (v6.50): "favorecido#F" (fatura) ou "favorecido#J" (OB judicial)
    const f = l.modo ? `${l.fav}#${l.modo}` : l.fav;
    if(PD_GUIAS[l.tipo]) x.guias[l.tipo] = pdArred((x.guias[l.tipo] || 0) + l.valor);
    else x.ob[f] = pdArred((x.ob[f] || 0) + l.valor);
  });
  return m;
}

/* v6.50 · pago via banco: OB/NS cujo favorecido é o Banco do Brasil ou a Caixa — faturas e boletos pagos pelo código de
 * barras (energia, água…) e depósitos em conta vinculada (mão de obra). O relatório não traz o tipo da OB, então os dois
 * ficam juntos, à parte do líquido e dos outros favorecidos. Só o CNPJ do favorecido do documento (campo padronizado). */
const PD_BANCOS_CNPJS = ['00000000000191', '00360305000104'];
const pdEhBanco = fav => PD_BANCOS_CNPJS.includes(fav);
/* o que é o pago ao banco (BB/Caixa):
 *  - pelo tipo da OB (v6.50, coluna "OB - Tipo" do relatório): OB Fatura = fatura paga pelo código de barras (energia,
 *    água, telefone…): pagamento ao fornecedor, entra no líquido; OB Judicial = depósito em conta vinculada ou judicial;
 *    as demais (OBC, Pix…) ficam "via banco";
 *  - sem o tipo da OB (lotes anteriores), pela natureza detalhada do empenho: energia (3.3.90.39.43), água (…44) e
 *    telecomunicações (…58) = fatura; locação de mão de obra (3.3.90.37) = conta vinculada; as demais, "via banco". */
const PD_NAT_FATURA = ['33903943', '33903944', '33903958'];
function pdTipoBanco(natureza, modo, comTipoOB){
  if(modo === 'F') return 'fatura';
  if(modo === 'J') return 'vinculada';
  if(comTipoOB) return 'banco';
  const n = String(natureza || '').replace(/\D/g, '');
  return PD_NAT_FATURA.some(p => n.startsWith(p)) ? 'fatura' : n.startsWith('339037') ? 'vinculada' : 'banco';
}
// nomes dos elementos de despesa mais comuns (categoria + grupo + modalidade + elemento)
const PD_ELEMENTOS = { '339008': 'Outros benefícios assistenciais', '339014': 'Diárias', '339018': 'Auxílio financeiro a estudantes', '339020': 'Auxílio a pesquisadores',
  '339030': 'Material de consumo', '339032': 'Material para distribuição gratuita', '339033': 'Passagens e locomoção', '339035': 'Consultoria',
  '339036': 'Serviços de terceiros – PF', '339037': 'Locação de mão de obra', '339039': 'Serviços de terceiros – PJ', '339040': 'Serviços de TIC – PJ',
  '339046': 'Auxílio-alimentação', '339047': 'Obrigações tributárias', '339048': 'Auxílio financeiro a PF', '339049': 'Auxílio-transporte',
  '339092': 'Exercícios anteriores', '339093': 'Indenizações e restituições', '339139': 'Serviços de terceiros – PJ (intra)', '339147': 'Obrigações tributárias (intra)',
  '449040': 'Serviços de TIC – PJ', '449051': 'Obras e instalações', '449052': 'Equipamentos e material permanente' };

/* valores de um conjunto de empenhos, para o favorecido principal (o contratado ou o favorecido da NE)
 * → { pago (bruto), liquido (OB/NS ao favorecido), retencoes (guias), guias: { DF… }, vinculada (conta vinculada),
 *     outros (a outros favorecidos), porFav: { favorecido: valor } dos outros, n (documentos), nes (com pagamento) }
 * banco: via banco (fatura, boleto ou conta vinculada) */
// natDe(ne): a natureza detalhada do empenho, para dizer o que é o pago via banco (fatura, conta vinculada)
function pdValores(porNE, nes, fav, natDe){
  const r = { pago: 0, liquido: 0, fatura: 0, retencoes: 0, guias: {}, vinculada: 0, banco: 0, outros: 0, porFav: {}, n: 0, nes: 0 };
  [...new Set(nes)].forEach(ne => {
    const x = porNE && porNE.get(ne); if(!x) return;
    const nat = natDe ? natDe(ne) : '';
    r.nes++; r.n += x.n; r.pago += x.pago;
    Object.entries(x.ob).forEach(([fm, v]) => {
      const [f, modo] = fm.split('#'), tb = pdEhBanco(f) ? pdTipoBanco(nat, modo, porNE.comTipoOB) : '';
      if(f === fav) r.liquido += v;
      else if(tb){ if(tb === 'fatura'){ r.liquido += v; r.fatura += v; } else r[tb] += v; }   // a fatura é pagamento ao fornecedor
      else { r.outros += v; r.porFav[f] = (r.porFav[f] || 0) + v; } });
    Object.entries(x.guias).forEach(([t, v]) => { r.retencoes += v; r.guias[t] = (r.guias[t] || 0) + v; });
  });
  ['pago', 'liquido', 'fatura', 'retencoes', 'vinculada', 'banco', 'outros'].forEach(k => { r[k] = pdArred(r[k]); });
  return r;
}
// a chave do favorecido do empenho como está nos documentos: CNPJ, "PF" ou "UG" + código
const pdFavDoEmpenho = f => { f = String(f || ''); return f.length === 11 || /^pf$/i.test(f) ? 'PF' : /^\d{6}$/.test(f) ? 'UG' + f : f; };
const pdGrupoFav = f => { f = String(f || ''); return f.length === 14 ? 'pj' : f.length === 11 || /^pf$/i.test(f) ? 'pf' : /^\d{6}$/.test(f) ? 'ug' : 'outro'; };

/* v6.50 · Panorama Financeiro, aba Pagamentos: do pago, quanto chegou ao favorecido (líquido), quanto foi retido
 * (guias), via banco (fatura, boleto, conta vinculada) e a outros favorecidos — por grupo de favorecido do empenho (empresas, pessoas físicas,
 * UGs), por natureza, por unidade e por mês; e a conferência com a execução (pago de cada empenho = soma dos documentos).
 * porNE: pdPorNE(linhas somadas); emps: TG.resumoEmpenhos da execução; atrib(ug, ugr) → { unidade }; porMes: do lote */
function pdPanorama(porNE, emps, atrib, porMes){
  const novo = () => ({ pago: 0, liquido: 0, fatura: 0, retencoes: 0, vinculada: 0, banco: 0, outros: 0, guias: {}, nes: 0 });
  const soma = (a, r) => { ['pago', 'liquido', 'fatura', 'retencoes', 'vinculada', 'banco', 'outros'].forEach(k => { a[k] += r[k]; }); Object.entries(r.guias).forEach(([t, v]) => { a.guias[t] = (a.guias[t] || 0) + v; }); a.nes++; };
  const grupos = { pj: novo(), pf: novo(), ug: novo(), outro: novo() }, nat = new Map(), uni = new Map();
  const conf = { nes: 0, iguais: 0, dif: [], foraDoRelatorio: 0 };
  emps.forEach(e => {
    const pagoEx = e.exercicio ? (e.pago || 0) : (e.rpPago || 0), x = porNE.get(e.ne);
    // conferência: o relatório não traz o Resultado Primário 0 e 1 (folha)
    if(['0', '1'].includes(String(e.rp))){ if(!x) { if(Math.abs(pagoEx) >= 0.005) conf.foraDoRelatorio++; return; } }
    if(Math.abs(pagoEx) >= 0.005 || x){
      conf.nes++;
      const vd = x ? x.pago : 0;
      if(Math.abs(pagoEx - vd) < 0.005) conf.iguais++; else conf.dif.push({ ne: e.ne, execucao: pdArred(pagoEx), documentos: pdArred(vd) });
    }
    if(!x) return;
    const r = pdValores(porNE, [e.ne], pdFavDoEmpenho(e.favorecido), () => e.natureza), g = pdGrupoFav(e.favorecido);
    soma(grupos[g], r);
    if(g !== 'pj') return;   // natureza e unidade: o pago a empresas, onde estão as retenções
    const kn = String(e.natureza || '').replace(/\D/g, '').slice(0, 6);
    if(!nat.has(kn)) nat.set(kn, { natureza: kn, nome: PD_ELEMENTOS[kn] || '', ...novo() }); soma(nat.get(kn), r);
    const u = (atrib ? atrib(e.ug, e.ugr).unidade : '') || '';
    if(!uni.has(u)) uni.set(u, { unidade: u, ...novo() }); soma(uni.get(u), r);
  });
  const arred = o => { ['pago', 'liquido', 'fatura', 'retencoes', 'vinculada', 'banco', 'outros'].forEach(k => { o[k] = pdArred(o[k]); }); return o; };
  Object.values(grupos).forEach(arred);
  const meses = Object.entries(porMes || {}).sort((a, b) => Number(a[0]) - Number(b[0])).map(([mes, t]) => {
    const guias = Object.entries(t).filter(([k]) => PD_GUIAS[k]).reduce((s, [, v]) => s + v, 0);
    const total = Object.values(t).reduce((s, v) => s + v, 0);
    return { mes: Number(mes), pago: pdArred(total), guias: pdArred(guias), documentos: pdArred(total - guias) };
  });
  return { grupos, porNatureza: [...nat.values()].map(arred).sort((a, b) => b.pago - a.pago),
    porUnidade: [...uni.values()].map(arred).sort((a, b) => b.pago - a.pago), porMes: meses, conf };
}
// % das retenções sobre o pago bruto
const pdPctRetido = r => r.pago > 0 ? (r.retencoes + (r.vinculada || 0) + (r.banco || 0) + r.outros) / r.pago : null;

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
