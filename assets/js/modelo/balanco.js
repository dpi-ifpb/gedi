/* ================= Modelo · Balanço por unidade =================
 * O que cada unidade acadêmica/administrativa (Reitoria, campi, campi avançados, em implantação) recebeu e
 * entregou de crédito no exercício, comparado com o previsto na LOA, e quanto foi executado em benefício dela.
 *
 * Previsto: a distribuição da LOA na Peça Orçamentária (a versão "Aprovada (LOA)" mais recente; sem ela, a vigente).
 * Recebido: notas de crédito recebidas (pela UG executora e, quando há, pela UGR do tipo "unidade") e o que
 *   OUTRA unidade executou em benefício dela (ex.: a Reitoria empenhando para Pedras de Fogo ou para um campus).
 *   Na Reitoria, o que chega ao IFPB: a dotação atualizada (LOA, suplementações e demais créditos adicionais).
 * Saiu: notas de crédito concedidas (devoluções, repasses, destaques a outros órgãos) e o que a unidade
 *   executou em benefício de outra.
 * Executado em benefício: empenhado no exercício, NE a NE. Quem se beneficia:
 *   - NE ligada a uma demanda (ID do GEDI na descrição ou o mesmo processo) com uma beneficiada: ela;
 *   - com várias beneficiadas: pela distribuição por unidade beneficiada (valores, em proporção); sem ela,
 *     fica com quem executou e a demanda aparece como pendente de distribuição;
 *   - sem demanda: a unidade da UGR (do tipo "unidade") ou, sem ela, quem executou.
 * Tipo de receita: orçamento do IFPB (RP 2 e 3), emendas parlamentares (RP 6 a 9) e créditos de outros órgãos
 * (destaques e TED). Ficam fora pessoal, benefícios e dívida, como no Panorama.
 */
const TIPOS_RECEITA = { '': 'Todas', ifpb: 'Orçamento do IFPB (LOA e créditos adicionais)', emendas: 'Emendas parlamentares (RP 6 a 9)', outros: 'Créditos de outros órgãos (destaques e TED)' };

// tipo de receita de uma linha de dotação, crédito ou execução
function tipoDeReceita(l){
  if(TG.ehOutroOrgao(l)) return 'outros';
  return RP_EMENDAS.includes(String(l.rp)) ? 'emendas' : 'ifpb';
}
// a peça que serve de previsão: a LOA aprovada mais recente (substituída ou vigente); sem ela, a vigente
function pecaDaPrevisao(ano){
  const loa = TABELAS.pecas.filter(p => p.ano === ano && p.tipo === 'LOA' && ['vigente', 'substituida'].includes(p.situacao)).sort((a, b) => b.numero - a.numero)[0];
  return loa || pecaVigente(ano);
}

// Distribuição por unidade beneficiada (d.distribuicao = { unidade: R$ }): quanto da demanda é de cada beneficiada.
// Uma beneficiada: tudo dela, sem distribuir. Várias: a proporção da distribuição; sem ela, null (fica com quem executou).
const precisaDistribuir = d => (d.beneficiarias || []).length > 1;
const somaDistribuicao = d => (d.beneficiarias || []).reduce((s, u) => s + (Number((d.distribuicao || {})[u]) || 0), 0);
const distribuicaoFeita = d => precisaDistribuir(d) && somaDistribuicao(d) > 0;
function partesDaDistribuicao(d){
  const bens = (d.beneficiarias && d.beneficiarias.length ? d.beneficiarias : [d.unidade]).filter(Boolean);
  if(bens.length <= 1) return bens.length ? [{ unidade: bens[0], fracao: 1 }] : null;
  const tot = somaDistribuicao(d);
  if(tot <= 0) return null;
  return bens.map(u => ({ unidade: u, fracao: (Number(d.distribuicao[u]) || 0) / tot })).filter(x => x.fracao > 0);
}

// l = { dot, nc, ex } (linhas do exercício); f = { tipo, acoes: [] (vazio = todas) }; vis = unidades visíveis (null = todas)
function modeloBalanco(l, f, ano, vis){
  const lp = linhasDoPanorama(l);   // sem pessoal e dívida (GND 1, 2 e 6)
  const acoesF = new Set(f.acoes || []), naAcao = a => !acoesF.size || acoesF.has(a);
  const noFiltro = x => (!f.tipo || tipoDeReceita(x) === f.tipo) && naAcao(x.acao)
    && (TG.ehOutroOrgao(x) || TG.RP_ACOMPANHADOS.includes(String(x.rp)));
  const atrib = atribuicaoTG(ano);
  const unidades = unidadesDoAno(ano).filter(u => u.tipo !== 'institucional');
  const linha = u => ({ u, previsto: 0, recebido: 0, saiu: 0, executado: 0, semVinculo: 0,
    partes: { dotacao: 0, provisoes: 0, destaques: 0, execPorOutras: 0, execParaOutras: 0, concedido: 0 } });
  const porUn = new Map(unidades.map(u => [u.codigo, linha(u)]));

  // previsto: peça (só as colunas no filtro: o RP diz o tipo; a peça não tem créditos de outros órgãos)
  const peca = pecaDaPrevisao(ano);
  if(peca && f.tipo !== 'outros') pecaLinhas(peca).forEach(x => {
    if(!naAcao(x.acao)) return;
    if(f.tipo === 'emendas' && !RP_EMENDAS.includes(String(x.rp))) return;
    if(f.tipo === 'ifpb' && RP_EMENDAS.includes(String(x.rp))) return;
    const r = porUn.get(x.un); if(r) r.previsto += x.valor;
  });

  // notas de crédito: recebido e saiu pela unidade da UG (ou da UGR do tipo "unidade")
  lp.nc.filter(noFiltro).forEach(x => {
    const r = porUn.get(atrib(x.ug, x.ugr).unidade); if(!r) return;
    if(TG.ehRecebido(x.conta)){ r.recebido += x.valor; r.partes[TG.ehDestaque(x.conta) ? 'destaques' : 'provisoes'] += x.valor; }
    else { r.saiu += x.valor; r.partes.concedido += x.valor; }
  });

  // Reitoria: a dotação atualizada do IFPB entra como recebida por ela
  const temDotacao = (l.dot || []).length > 0;
  const re = porUn.get('RE');
  if(re && temDotacao) lp.dot.filter(noFiltro).forEach(x => { const v = TG.atualizada(x); re.recebido += v; re.partes.dotacao += v; });

  // execução: NE a NE, quem se beneficia; o que uma unidade executa para outra sai de uma e entra na outra
  const emp = TG.resumoEmpenhos(lp.ex.filter(noFiltro), ano);
  const vinc = vinculosDemandasTG([...emp.values()]);
  let semUnidade = 0;
  const pendentes = new Map();   // demandas com várias beneficiadas, sem distribuição, com empenho no exercício
  emp.forEach(e => {
    if(!e.exercicio || Math.abs(e.empenhado) < 0.005) return;
    const executora = unidadeDaExecucao(e.ug, '', ano).unidade;
    const pelaUgr = atrib(e.ug, e.ugr).unidade || executora;
    const v = vinc.neParaDemanda.get(e.ne), d = v && v.demanda;
    let partes;
    if(d){
      partes = partesDaDistribuicao(d);
      if(!partes){ if(precisaDistribuir(d)) pendentes.set(d.docId, d); partes = [{ unidade: pelaUgr, fracao: 1 }]; }
    } else partes = [{ unidade: pelaUgr, fracao: 1, semDemanda: true }];
    partes.forEach(pt => {
      const val = e.empenhado * pt.fracao, b = porUn.get(pt.unidade);
      if(!b){ semUnidade += val; return; }
      b.executado += val;
      if(pt.semDemanda) b.semVinculo += val;
      const x = porUn.get(executora);
      if(x && x !== b){ b.recebido += val; b.partes.execPorOutras += val; x.saiu += val; x.partes.execParaOutras += val; }
    });
  });

  const linhas = [...porUn.values()]
    .filter(r => vis === null || vis.includes(r.u.codigo))
    .map(r => ({ ...r, liquido: r.recebido - r.saiu, diferenca: r.recebido - r.saiu - r.previsto }))
    .filter(r => [r.previsto, r.recebido, r.saiu, r.executado].some(v => Math.abs(v) >= 0.005))
    .sort((a, b) => a.u.nome.localeCompare(b.u.nome, 'pt-BR'));
  const soma = k => linhas.reduce((s, r) => s + r[k], 0);
  return {
    linhas, peca, temDotacao, semUnidade, pendentes: [...pendentes.values()],
    tot: { previsto: soma('previsto'), recebido: soma('recebido'), saiu: soma('saiu'), liquido: soma('liquido'), diferenca: soma('diferenca'), executado: soma('executado'), semVinculo: soma('semVinculo') },
    acoes: [...new Set([...lp.nc, ...lp.dot].map(x => x.acao).filter(Boolean))].sort(),
  };
}
