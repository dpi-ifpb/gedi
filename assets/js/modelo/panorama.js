/* ================= Modelo · Panorama Orçamentário e Financeiro =================
 * Junta os relatórios do Tesouro Gerencial (Integrações), as demandas priorizadas e a peça vigente:
 *   Crédito      = dotação atualizada do exercício (o que o IFPB tem para receber no ano),
 *                  dividida em indisponível (restrições externas: contingenciado e bloqueado) e disponível.
 *   Direcionado  = pré-empenhado + empenhado (o pré-empenho é decisão do IFPB: crédito reservado
 *                  para um destino conhecido). Sem direcionamento = disponível − direcionado, em cada UG:
 *                  na Reitoria (dotação disponível − provisões líquidas aos campi − empenhos) e
 *                  em cada campus (provisões recebidas − empenhos).
 *   Apropriado   = liquidado (sentido do SIAFI). A apropriar = empenhado − liquidado.
 *   Pago; a pagar = liquidado − pago. Restos a pagar à parte.
 * Só ações acompanhadas (sem RP 0 e 1) do orçamento do IFPB (UO 26417); créditos de outros órgãos (TED e destaques), com qualquer RP,
 * ficam fora do crédito do exercício e são acompanhados à parte pela fonte. Perfis sistêmicos veem o IFPB inteiro; os demais, as suas unidades.
 * Sem tela: recebe as linhas e devolve os números que a visão mostra.
 */
const UO_IFPB = '26417';

// unidades do escopo de orçamento (null = todas)
function unidadesPanorama(){
  if(temPerfil(['administrador'])) return null;
  const listas = ['gestor_orcamento', 'gestor_planejamento', 'leitor_orcamentario_financeiro'].filter(p => temPerfil([p])).map(unidadesDoEscopo);
  if(listas.some(l => l === null)) return null;
  return [...new Set([].concat(...listas))];
}

function calcularPanorama(dot, nc, ex, ano, escopo, dataRef){
  const acomp = l => TG.RP_ACOMPANHADOS.includes(l.rp);
  // créditos de outros órgãos entram com qualquer resultado primário (o filtro de RP é da peça do IFPB)
  const D = dot.filter(acomp), N = nc.filter(l => acomp(l) || TG.ehOutroOrgao(l)), E = ex.filter(l => acomp(l) || !((l.uo || UO_IFPB) === UO_IFPB));
  const proprio = l => (l.uo || UO_IFPB) === UO_IFPB;
  const noEscopo = cod => escopo === null || escopo.includes(cod);
  const unidadeDaUG = ug => TABELAS.unidades.find(u => u.ug === ug && vigenteNoAno(u, ano)) || null;

  /* crédito do IFPB */
  const r = { dataRef };
  r.credito = D.reduce((s, l) => s + TG.atualizada(l), 0);
  r.indisp = TG.indisponivelPorNatureza(D);
  const ehPE = l => l.tipoEvento === 'pre_empenho';
  // indisponível = restrições externas; o pré-empenho é direcionamento (crédito reservado pelo IFPB)
  r.indisponivel = D.reduce((s, l) => s + (ehPE(l) ? 0 : l.indisponivel || 0), 0);
  r.disponivel = r.credito - r.indisponivel;

  /* por UG: crédito disponível na mão da UG, empenhos e idade do saldo */
  const ugs = new Map();
  const pegaUG = (cod, nome) => {
    if(!ugs.has(cod)) ugs.set(cod, { ug: cod, nome: nome || '', movs: [], credito: 0, dotacao: 0, repasses: 0, preEmpenhado: 0, ...execucaoVazia(), destaqueRecebido: 0, destaqueEmpenhado: 0, destaqueLiquidado: 0, destaquePago: 0, outroDoOrgao: 0, outroInterno: 0, outroRepassado: 0, dx: execucaoVazia(), movsD: [], acoes: new Map() });
    const u = ugs.get(cod); if(!u.nome && nome) u.nome = nome; return u;
  };
  // o mesmo, por ação dentro da UG (para o sem direcionamento por unidade e ação)
  const pegaUA = (u, acao) => { if(!u.acoes.has(acao)) u.acoes.set(acao, { acao, credito: 0, preEmpenhado: 0, empenhado: 0, liquidado: 0, pago: 0 }); return u.acoes.get(acao); };
  D.forEach(l => {
    const u = pegaUG(l.ug, l.ugNome);
    if(ehPE(l)){ if(l.indisponivel){ u.preEmpenhado += l.indisponivel; pegaUA(u, l.acao).preEmpenhado += l.indisponivel; u.movs.push({ dia: l.dia, valor: -l.indisponivel, tipo: 'preempenho' }); } }
    const v = TG.atualizada(l) - (ehPE(l) ? 0 : l.indisponivel || 0);
    if(!v) return;
    pegaUA(u, l.acao).credito += v;
    u.credito += v; u.dotacao += v; u.movs.push({ dia: l.dia, valor: v, tipo: 'credito' });
  });
  // créditos de outros órgãos por UO de origem (recebido do órgão e empenhado)
  const porUO = new Map();
  const somaUO = (uo, campo, v, concedente) => {
    const k = uo || '?';
    if(!porUO.has(k)) porUO.set(k, { uo: k, recebido: 0, empenhado: 0, liquidado: 0, pago: 0, concedentes: new Set() });
    const x = porUO.get(k); x[campo] += v;
    if(concedente && campo === 'recebido' && v > 0 && !/^IFPB/i.test(concedente)) x.concedentes.add(concedente);
  };
  // créditos descentralizados por ação (recebido e execução), nas UGs do escopo
  const acoesD = new Map();
  const pegaAcaoD = (ug, a) => { const k = `${ug}|${a}`; if(!acoesD.has(k)) acoesD.set(k, { ug, acao: a, credito: 0, empenhado: 0, liquidado: 0, pago: 0 }); return acoesD.get(k); };
  N.forEach(l => {
    const v = TG.ehRecebido(l.conta) ? l.valor : -l.valor;
    const u = pegaUG(l.ug, l.ugNome);
    // crédito de outro órgão (pela UO): fora do crédito do IFPB, inclusive quando a Reitoria o repassa
    // aos campi como provisão
    if(TG.ehOutroOrgao(l)){
      u.destaqueRecebido += v; pegaAcaoD(l.ug, l.acao).credito += v;
      u.movsD.push({ dia: l.dia, valor: v, tipo: TG.ehDestaque(l.conta) ? 'credito' : 'repasse' });
      if(TG.ehDestaque(l.conta)){ u.outroDoOrgao += v; somaUO(l.uo, 'recebido', v, l.ugEmitenteNome || l.ugEmitente); }
      else if(TG.ehRecebido(l.conta)) u.outroInterno += l.valor;
      else u.outroRepassado += l.valor;
      return;
    }
    u.credito += v; u.repasses += v; pegaUA(u, l.acao).credito += v; u.movs.push({ dia: l.dia, valor: v, tipo: 'repasse' });
  });
  E.forEach(l => {
    const u = pegaUG(l.ug, l.ugNome);
    if(!proprio(l)){
      somarExecucao(u.dx, l);
      const ad = pegaAcaoD(l.ug, l.acao); ad.empenhado += l.empenhado || 0; ad.liquidado += l.liquidado || 0; ad.pago += l.pago || 0;
      if(l.empenhado) u.movsD.push({ dia: l.dia, valor: -l.empenhado, tipo: 'empenho' });
      u.destaqueEmpenhado += l.empenhado || 0; u.destaqueLiquidado += l.liquidado || 0; u.destaquePago += l.pago || 0; somaUO(l.uo, 'empenhado', l.empenhado || 0); somaUO(l.uo, 'liquidado', l.liquidado || 0); somaUO(l.uo, 'pago', l.pago || 0); return; }
    somarExecucao(u, l);
    const ua = pegaUA(u, l.acao); ua.empenhado += l.empenhado || 0; ua.liquidado += l.liquidado || 0; ua.pago += l.pago || 0;
    if(l.empenhado) u.movs.push({ dia: l.dia, valor: -l.empenhado, tipo: 'empenho' });
  });
  r.ugs = [...ugs.values()].map(u => {
    const idade = TG.idadeDoSaldo(u.movs, dataRef);
    const unidade = unidadeDaUG(u.ug);
    const porAcao = [...u.acoes.values()].map(a => ({ ...a, direcionado: a.empenhado + a.preEmpenhado, semDirecionamento: a.credito - a.empenhado - a.preEmpenhado }))
      .filter(a => [a.credito, a.empenhado, a.preEmpenhado].some(x => Math.abs(x) >= 0.005)).sort((a, b) => a.acao.localeCompare(b.acao));
    return { ...u, acoes: undefined, porAcao, unidade, idade, direcionado: u.empenhado + u.preEmpenhado, semDirecionamento: u.credito - u.empenhado - u.preEmpenhado, destaqueSaldo: u.destaqueRecebido - u.destaqueEmpenhado };
  }).filter(u => escopo === null || (u.unidade && noEscopo(u.unidade.codigo)))
    .sort((a, b) => (b.repasses < 0) - (a.repasses < 0) || (a.unidade ? a.unidade.nome : a.ug).localeCompare(b.unidade ? b.unidade.nome : b.ug));
  r.setorial = r.ugs.find(u => u.dotacao > 0 && u.repasses < 0) || null;

  /* totais (nas UGs do escopo) */
  const soma = campo => r.ugs.reduce((s, u) => s + (u[campo] || 0), 0);
  r.tot = { credito: soma('credito'), empenhado: soma('empenhado'), preEmpenhado: soma('preEmpenhado'), direcionado: soma('direcionado'), liquidado: soma('liquidado'), pago: soma('pago'),
    rpInscrito: soma('rpInscrito'), rpCancelado: soma('rpCancelado'), rpPago: soma('rpPago'), rpAPagar: soma('rpAPagar'), rpALiquidar: soma('rpALiquidar'),
    semDirecionamento: soma('semDirecionamento'), destaqueRecebido: soma('destaqueRecebido'), destaqueEmpenhado: soma('destaqueEmpenhado'), destaqueLiquidado: soma('destaqueLiquidado'), destaquePago: soma('destaquePago'),
    outroDoOrgao: soma('outroDoOrgao'), outroInterno: soma('outroInterno'), outroRepassado: soma('outroRepassado'),
    // restos a pagar dos créditos descentralizados
    dxRpInscrito: r.ugs.reduce((s, u) => s + u.dx.rpInscrito, 0), dxRpCancelado: r.ugs.reduce((s, u) => s + u.dx.rpCancelado, 0), dxRpPago: r.ugs.reduce((s, u) => s + u.dx.rpPago, 0),
    dxRpAPagar: r.ugs.reduce((s, u) => s + u.dx.rpAPagar, 0), dxRpALiquidar: r.ugs.reduce((s, u) => s + u.dx.rpALiquidar, 0) };
  // por órgão de origem (só no IFPB inteiro: o recebido do órgão fica quase todo na Reitoria)
  r.outrosPorUO = [...porUO.values()].map(x => ({ ...x, concedentes: [...x.concedentes], saldo: x.recebido - x.empenhado }))
    .filter(x => Math.abs(x.recebido) >= 0.005 || Math.abs(x.empenhado) >= 0.005).sort((a, b) => b.recebido - a.recebido);
  // no IFPB inteiro, os repasses entre UGs se anulam e não são destino
  const todosMovs = r.ugs.flatMap(u => u.movs).filter(m => !(escopo === null && m.tipo === 'repasse'));
  r.idade = TG.idadeDoSaldo(todosMovs, dataRef);
  r.semDirSetorial = r.setorial ? r.setorial.semDirecionamento : 0;

  /* por ação (crédito e execução do IFPB) */
  const acoes = new Map();
  const pegaAcao = a => { if(!acoes.has(a)) acoes.set(a, { acao: a, credito: 0, indisponivel: 0, preEmpenhado: 0, empenhado: 0, liquidado: 0, pago: 0 }); return acoes.get(a); };
  D.forEach(l => { const x = pegaAcao(l.acao); x.credito += TG.atualizada(l); if(ehPE(l)) x.preEmpenhado += l.indisponivel || 0; else x.indisponivel += l.indisponivel || 0; });
  const ugsEscopo = new Set(r.ugs.map(u => u.ug));
  E.filter(proprio).filter(l => ugsEscopo.has(l.ug)).forEach(l => { const x = pegaAcao(l.acao); x.empenhado += l.empenhado || 0; x.liquidado += l.liquidado || 0; x.pago += l.pago || 0; });
  r.porAcao = [...acoes.values()].map(x => ({ ...x, disponivel: x.credito - x.indisponivel, direcionado: x.empenhado + x.preEmpenhado, semDirecionamento: x.credito - x.indisponivel - x.empenhado - x.preEmpenhado }))
    .filter(x => Math.abs(x.credito) >= 0.005 || Math.abs(x.empenhado) >= 0.005).sort((a, b) => a.acao.localeCompare(b.acao));

  const porAD = new Map();
  [...acoesD.values()].filter(x => ugsEscopo.has(x.ug)).forEach(x => {
    if(!porAD.has(x.acao)) porAD.set(x.acao, { acao: x.acao, credito: 0, indisponivel: 0, preEmpenhado: 0, empenhado: 0, liquidado: 0, pago: 0 });
    const y = porAD.get(x.acao); y.credito += x.credito; y.empenhado += x.empenhado; y.liquidado += x.liquidado; y.pago += x.pago;
  });
  // por UG, para as telas de detalhe com a origem "créditos de outros órgãos"
  r.ugs.forEach(u => { u.porAcaoOutros = []; });
  [...acoesD.values()].forEach(x => { const u = r.ugs.find(y => y.ug === x.ug); if(u && (Math.abs(x.credito) >= 0.005 || Math.abs(x.empenhado) >= 0.005))
    u.porAcaoOutros.push({ acao: x.acao, credito: x.credito, preEmpenhado: 0, empenhado: x.empenhado, liquidado: x.liquidado, pago: x.pago, direcionado: x.empenhado, semDirecionamento: x.credito - x.empenhado }); });
  r.ugs.forEach(u => u.porAcaoOutros.sort((a, b) => a.acao.localeCompare(b.acao)));
  r.porAcaoOutros = [...porAD.values()].map(x => ({ ...x, disponivel: x.credito, direcionado: x.empenhado, semDirecionamento: x.credito - x.empenhado }))
    .filter(x => Math.abs(x.credito) >= 0.005 || Math.abs(x.empenhado) >= 0.005).sort((a, b) => a.acao.localeCompare(b.acao));

  /* ao longo do ano (fim de cada mês): crédito disponível acumulado × direcionado acumulado */
  const ultimoMes = dataRef && dataRef.startsWith(String(ano)) ? Number(dataRef.slice(5, 7)) : 12;
  r.meses = [];
  for(let m = 1; m <= ultimoMes; m++){
    const fim = `${ano}-${String(m).padStart(2, '0')}-31`;
    let cred = 0, emp = 0;
    r.ugs.forEach(u => u.movs.forEach(x => {
      if(x.dia > fim) return;
      if(x.tipo === 'empenho' || x.tipo === 'preempenho') emp -= x.valor;
      else if(!(escopo === null && x.tipo === 'repasse')) cred += x.valor;
    }));
    let credD = 0, empD = 0;
    r.ugs.forEach(u => u.movsD.forEach(x => {
      if(x.dia > fim) return;
      if(x.tipo === 'empenho') empD -= x.valor;
      else if(!(escopo === null && x.tipo === 'repasse')) credD += x.valor;
    }));
    r.meses.push({ mes: m, credito: cred, empenhado: emp, creditoD: credD, empenhadoD: empD });
  }
  return r;
}

/* ---------------- tudo o que a tela do Panorama mostra ----------------
 * l = { dot, nc, ex } linhas; v = { dot, nc, ex } importações vigentes (ou null); vigPeca = peça vigente (ou null) */
function montarPanorama(l, v, ano, escopo, vigPeca){
  const sistemico = escopo === null;
  const datas = [v.dot, v.nc, v.ex].filter(Boolean).map(x => x.resumo.cobreAte).filter(Boolean).sort();
  const dataRef = datas.length ? datas[datas.length - 1] : `${ano}-12-31`;
  const P = calcularPanorama(l.dot, l.nc, l.ex, ano, escopo, dataRef);
  const T = P.tot;

  /* demandas e execução por unidade (pela UGR: para quem foi executado) */
  const noEscopo = u => escopo === null || escopo.includes(u);
  const demandas = TABELAS.despesas.filter(d => d.ativo !== false && Number(d.ano) === ano && d.status === 'deferida' && noEscopo(d.unidade));
  const somaD = (lista, f) => lista.reduce((s, d) => s + f(d), 0);
  const atrib = atribuicaoTG(ano);
  const exProprio = l.ex.filter(x => TG.RP_ACOMPANHADOS.includes(x.rp) && (x.uo || UO_IFPB) === UO_IFPB);
  const exPorChave = new Map();
  exProprio.forEach(x => { const a = atrib(x.ug, x.ugr); if(!exPorChave.has(a.chave)) exPorChave.set(a.chave, { ...a, ...execucaoVazia() }); somarExecucao(exPorChave.get(a.chave), x); });
  const vincEx = v.ex ? vinculosDemandasTG([...TG.resumoEmpenhos(l.ex, ano).values()]) : null;
  // execução só do Tesouro Gerencial: sem execução importada, nada empenhado
  const empenhadoDe = d => vincEx ? (vincEx.demandaParaNEs.get(d.docId) || []).filter(e => e.exercicio).reduce((s, e) => s + e.empenhado, 0) : 0;
  const priorPorAcao = new Map();
  demandas.forEach(d => { const a = d.acao || '(sem ação)'; priorPorAcao.set(a, (priorPorAcao.get(a) || 0) + d.valor); });
  const unidades = unidadesDoAno(ano).filter(u => u.tipo !== 'institucional' && noEscopo(u.codigo));
  // execução com créditos de outros órgãos (TED e destaques), pela mesma atribuição
  const outPorChave = new Map();
  l.ex.filter(x => (x.uo || UO_IFPB) !== UO_IFPB).forEach(x => { const a = atrib(x.ug, x.ugr); if(!outPorChave.has(a.chave)) outPorChave.set(a.chave, { ...a, ...execucaoVazia() }); somarExecucao(outPorChave.get(a.chave), x); });
  const linhasUni = unidades.map(u => {
    const ds = demandas.filter(d => d.unidade === u.codigo);
    return { u, ex: exPorChave.get(`u:${u.codigo}`) || execucaoVazia(), outros: outPorChave.get(`u:${u.codigo}`) || execucaoVazia(), priorizado: somaD(ds, d => d.valor), empenhadoDem: somaD(ds, empenhadoDe), n: ds.length };
  }).sort((a, b) => (a.u.codigo === 'RE' ? -1 : b.u.codigo === 'RE' ? 1 : 0) || a.u.nome.localeCompare(b.u.nome));
  const outrosEx = [...new Set([...exPorChave.keys(), ...outPorChave.keys()])].filter(k => !k.startsWith('u:'))
    .map(k => ({ ...(exPorChave.get(k) || outPorChave.get(k)), ...(exPorChave.get(k) ? {} : execucaoVazia()), outros: outPorChave.get(k) || execucaoVazia() }))
    .filter(g => escopo === null || escopo.includes(g.unidade));

  /* peça vigente: previsto × recebido × a receber (só nas ações · GND · RP distribuídas na peça) */
  let previstoUni = [], confPeca = [];
  if(vigPeca){
    const tp = pecaTotais(vigPeca), combos = new Set(tp.porCol.keys());
    const chaveNat = (x, nat) => `${x.acao}|${String(nat || '').charAt(0)}|${x.rp}`;
    const recPorUG = new Map();
    l.nc.forEach(x => { if(TG.ehOutroOrgao(x) || !combos.has(chaveNat(x, x.natureza))) return; recPorUG.set(x.ug, (recPorUG.get(x.ug) || 0) + (TG.ehRecebido(x.conta) ? x.valor : -x.valor)); });
    const empPorUni = new Map();
    exProprio.forEach(x => { if(!x.empenhado || !combos.has(chaveNat(x, x.natureza))) return; const a = atrib(x.ug, x.ugr); if(a.chave.startsWith('u:')) empPorUni.set(a.unidade, (empPorUni.get(a.unidade) || 0) + x.empenhado); });
    previstoUni = unidades.map(u => {
      const previsto = tp.porUn.get(u.codigo) || 0;
      const comUG = !!u.ug && u.codigo !== 'RE';
      const recebido = comUG ? (recPorUG.get(u.ug) || 0) : null;
      return { u, previsto, recebido, aReceber: comUG ? previsto - recebido : null, empenhado: empPorUni.get(u.codigo) || 0 };
    }).filter(x => Math.abs(x.previsto) >= 0.005 || Math.abs(x.recebido || 0) >= 0.005 || Math.abs(x.empenhado) >= 0.005);
    confPeca = conferirPeca(vigPeca, l.dot).filter(c => c.situacao === 'revisar');
  }

  /* composição do crédito (barra) */
  const aApropriar = T.empenhado - T.liquidado, aPagar = T.liquidado - T.pago, semDir = T.semDirecionamento;
  const segs = [
    ...(sistemico ? [['indisp', 'Indisponível', P.indisponivel]] : []),
    ['pago', 'Pago', T.pago],
    ['apagar', 'Apropriado, a pagar', aPagar],
    ['aapropriar', 'Empenhado, a apropriar', aApropriar],
    ['preemp', 'Pré-empenhado (reservado)', T.preEmpenhado],
    ['semdir', 'Disponível sem direcionamento', semDir],
  ].map(([chave, rotulo, valor]) => ({ chave, rotulo, valor }));

  return {
    ano, escopo, sistemico, P, T, v, vigPeca, dataRef,
    faltam: [!v.dot && sistemico ? 'Dotações' : '', !v.nc ? 'Créditos' : '', !v.ex ? 'Execuções' : ''].filter(Boolean),
    descasadas: datas.length > 1 && TG.diasEntre(datas[0], datas[datas.length - 1]) > 1,
    demandas, priorPorAcao, priorTotal: somaD(demandas, d => d.valor), empDemandas: somaD(demandas, empenhadoDe),
    priorNasAcoes: somaD(demandas.filter(d => P.porAcao.some(g => g.acao === d.acao)), d => d.valor),
    linhasUni, outrosEx, previstoUni, confPeca,
    aApropriar, aPagar, semDir, temPE: Math.abs(T.preEmpenhado) >= 0.005,
    baseCredito: sistemico ? P.credito : T.credito, disponivelBase: sistemico ? P.disponivel : T.credito,
    segs, totSegs: segs.reduce((s, x) => s + Math.max(0, x.valor), 0) || 1,
    // créditos de outros órgãos (TED e destaques): mesma obrigação de executar, outra fonte
    outros: {
      recebido: T.destaqueRecebido, doOrgao: T.outroDoOrgao, repassado: P.setorial ? P.setorial.outroRepassado : 0,
      empenhado: T.destaqueEmpenhado, liquidado: T.destaqueLiquidado, pago: T.destaquePago, semDir: T.destaqueRecebido - T.destaqueEmpenhado,
      ugs: P.ugs.filter(u => [u.destaqueRecebido, u.destaqueEmpenhado, u.outroInterno, u.outroRepassado].some(x => Math.abs(x) >= 0.005)),
      porUO: P.outrosPorUO,
    },
    // as duas fontes juntas
    duasFontes: {
      disponivel: (sistemico ? P.disponivel : T.credito) + T.destaqueRecebido,
      direcionado: T.direcionado + T.destaqueEmpenhado,
      semDir: semDir + T.destaqueRecebido - T.destaqueEmpenhado,
    },
    origens: montarOrigens(P, T, sistemico),
  };
}

/* ---------------- emendas parlamentares ----------------
 * Uma camada de análise que combina com a origem do crédito: as emendas são identificadas pelo resultado
 * primário (RP 6 a 9), no orçamento do IFPB ou nos créditos de outros órgãos. O filtro vale para todos os
 * números do Panorama e das telas de detalhe; só aparecem as modalidades que o IFPB teve no exercício. */
const EMENDAS = { '6': 'Individuais (RP 6)', '7': 'De bancada (RP 7)', '8': 'De comissão (RP 8)', '9': 'De relator (RP 9)' };
const RP_EMENDAS = Object.keys(EMENDAS);
// modalidades de emenda com algum valor nos relatórios do exercício
function emendasDoExercicio(l){
  const tem = new Set();
  const valor = x => Math.abs(x.valor || 0) + Math.abs(x.atualizada || 0) + Math.abs(x.empenhado || 0) + Math.abs(x.inicial || 0) + Math.abs(x.liquidado || 0) + Math.abs(x.pago || 0);
  ['dot', 'nc', 'ex'].forEach(k => (l[k] || []).forEach(x => { if(RP_EMENDAS.includes(String(x.rp)) && valor(x) >= 0.005) tem.add(String(x.rp)); }));
  return RP_EMENDAS.filter(r => tem.has(r));
}
/* ---------------- o que o Panorama analisa ----------------
 * Só despesas que o IFPB decide como executar: ficam fora Pessoal e Encargos Sociais (GND 1) e a dívida
 * (GND 2 juros, GND 6 amortização), em qualquer origem. O grupo vem da coluna do relatório (dotações) ou do
 * primeiro dígito da natureza da despesa (créditos e execução). Os RP 0 e 1 do orçamento próprio já ficam
 * fora no cálculo (TG.RP_ACOMPANHADOS). */
const GND_FORA_DO_PANORAMA = ['1', '2', '6'];
const gndDaLinha = x => String(x.gnd || '').trim() || String(x.natureza || '').trim().charAt(0);
const linhaNoPanorama = x => !GND_FORA_DO_PANORAMA.includes(gndDaLinha(x));
const linhasDoPanorama = l => ({ dot: (l.dot || []).filter(linhaNoPanorama), nc: (l.nc || []).filter(linhaNoPanorama), ex: (l.ex || []).filter(linhaNoPanorama) });

// linhas só das emendas escolhidas: '' = tudo; 'emendas' = todas as emendas; '6'…'9' = uma modalidade
function filtrarEmendas(l, emenda){
  if(!emenda) return l;
  const ok = emenda === 'emendas' ? x => RP_EMENDAS.includes(String(x.rp)) : x => String(x.rp) === emenda;
  return { dot: (l.dot || []).filter(ok), nc: (l.nc || []).filter(ok), ex: (l.ex || []).filter(ok) };
}

/* ---------------- origem do crédito ----------------
 * O mesmo conjunto de números para cada origem: orçamento próprio (UO do IFPB), créditos descentralizados
 * (TED e destaques de outros órgãos, executados como o crédito do IFPB e acompanhados à parte pela fonte) e as duas juntas.
 * Crédito previsto: no IFPB inteiro, a dotação atualizada (próprio) e o recebido dos outros órgãos (descentralizados);
 * numa unidade, o crédito recebido. Direcionado = disponível − sem direcionamento. */
const ORIGENS = { todos: 'Todos', proprio: 'Orçamento próprio', descentralizado: 'Créditos de outros órgãos' };
function montarOrigens(P, T, sistemico){
  const proprio = {
    credito: sistemico ? P.credito : T.credito, indisponivel: sistemico ? P.indisponivel : 0, indisp: P.indisp,
    disponivel: sistemico ? P.disponivel : T.credito, semDir: T.semDirecionamento, preEmpenhado: T.preEmpenhado,
    empenhado: T.empenhado, liquidado: T.liquidado, pago: T.pago,
    rpPago: T.rpPago, rpAPagar: T.rpAPagar, rpALiquidar: T.rpALiquidar,
    porAcao: P.porAcao, meses: P.meses.map(m => ({ mes: m.mes, credito: m.credito, empenhado: m.empenhado })),
  };
  const descentralizado = {
    credito: T.destaqueRecebido, indisponivel: 0, indisp: { contingenciado: 0, bloqueado: 0, outro: 0 },
    disponivel: T.destaqueRecebido, semDir: T.destaqueRecebido - T.destaqueEmpenhado, preEmpenhado: 0,
    empenhado: T.destaqueEmpenhado, liquidado: T.destaqueLiquidado, pago: T.destaquePago,
    rpPago: T.dxRpPago, rpAPagar: T.dxRpAPagar, rpALiquidar: T.dxRpALiquidar,
    porAcao: P.porAcaoOutros, meses: P.meses.map(m => ({ mes: m.mes, credito: m.creditoD, empenhado: m.empenhadoD })),
  };
  const somaCampos = ['credito', 'indisponivel', 'disponivel', 'semDir', 'preEmpenhado', 'empenhado', 'liquidado', 'pago', 'rpPago', 'rpAPagar', 'rpALiquidar'];
  const todos = Object.fromEntries(somaCampos.map(k => [k, proprio[k] + descentralizado[k]]));
  todos.indisp = proprio.indisp;
  const porAcao = new Map();
  [...proprio.porAcao, ...descentralizado.porAcao].forEach(g => {
    if(!porAcao.has(g.acao)) porAcao.set(g.acao, { acao: g.acao, credito: 0, indisponivel: 0, disponivel: 0, preEmpenhado: 0, empenhado: 0, liquidado: 0, pago: 0, direcionado: 0, semDirecionamento: 0 });
    const x = porAcao.get(g.acao);
    ['credito', 'indisponivel', 'disponivel', 'preEmpenhado', 'empenhado', 'liquidado', 'pago', 'direcionado', 'semDirecionamento'].forEach(k => { x[k] += g[k] || 0; });
  });
  todos.porAcao = [...porAcao.values()].sort((a, b) => a.acao.localeCompare(b.acao));
  todos.meses = proprio.meses.map((m, i) => ({ mes: m.mes, credito: m.credito + descentralizado.meses[i].credito, empenhado: m.empenhado + descentralizado.meses[i].empenhado }));
  const fechar = (o, chave) => {
    o.chave = chave; o.rotulo = ORIGENS[chave];
    o.direcionado = o.disponivel - o.semDir;
    o.aApropriar = o.empenhado - o.liquidado; o.aPagar = o.liquidado - o.pago;
    o.segs = [
      ...(sistemico && chave !== 'descentralizado' ? [['indisp', 'Indisponível', o.indisponivel]] : []),
      ['pago', 'Pago', o.pago], ['apagar', 'Apropriado, a pagar', o.aPagar], ['aapropriar', 'Empenhado, a apropriar', o.aApropriar],
      ['preemp', 'Pré-empenhado (reservado)', o.preEmpenhado], ['semdir', 'Disponível sem direcionamento', o.semDir],
    ].filter(([k, , v]) => k !== 'preemp' || Math.abs(v) >= 0.005).map(([k, rotulo, valor]) => ({ chave: k, rotulo, valor }));
    o.totSegs = o.segs.reduce((s, x) => s + Math.max(0, x.valor), 0) || 1;
    return o;
  };
  return { proprio: fechar(proprio, 'proprio'), descentralizado: fechar(descentralizado, 'descentralizado'), todos: fechar(todos, 'todos') };
}

/* ---------------- números de cada UG pela origem do crédito ----------------
 * As telas de detalhe acompanham a origem escolhida no Panorama. Orçamento próprio: o crédito do IFPB
 * (com a idade do saldo); créditos de outros órgãos: o recebido por TED e destaques e o empenhado nele;
 * todos: a soma (a idade do saldo continua sendo a do orçamento próprio, a única que o GEDI acompanha). */
const CAMPOS_UG = ['credito', 'preEmpenhado', 'empenhado', 'liquidado', 'pago', 'direcionado', 'semDirecionamento'];
function numerosDaUG(u, origem){
  const pr = { credito: u.credito, preEmpenhado: u.preEmpenhado, empenhado: u.empenhado, liquidado: u.liquidado, pago: u.pago,
    direcionado: u.direcionado, semDirecionamento: u.semDirecionamento, porAcao: u.porAcao, idade: u.idade, repasses: u.repasses };
  const ou = { credito: u.destaqueRecebido, preEmpenhado: 0, empenhado: u.destaqueEmpenhado, liquidado: u.destaqueLiquidado, pago: u.destaquePago,
    direcionado: u.destaqueEmpenhado, semDirecionamento: u.destaqueRecebido - u.destaqueEmpenhado, porAcao: u.porAcaoOutros || [], idade: null, repasses: 0 };
  if(origem === 'proprio') return pr;
  if(origem === 'descentralizado') return ou;
  const t = { idade: pr.idade, repasses: pr.repasses };
  CAMPOS_UG.forEach(k => { t[k] = pr[k] + ou[k]; });
  const m = new Map();
  [...pr.porAcao, ...ou.porAcao].forEach(a => {
    if(!m.has(a.acao)) m.set(a.acao, { acao: a.acao, ...Object.fromEntries(CAMPOS_UG.map(k => [k, 0])) });
    const x = m.get(a.acao); CAMPOS_UG.forEach(k => { x[k] += a[k] || 0; });
  });
  t.porAcao = [...m.values()].sort((a, b) => a.acao.localeCompare(b.acao));
  return t;
}
// UGs do escopo com os números da origem (só as que têm algum valor)
function ugsDaOrigem(P, origem){
  return P.ugs.map(u => ({ u, ...numerosDaUG(u, origem) }))
    .filter(x => CAMPOS_UG.some(k => Math.abs(x[k]) >= 0.005));
}

/* ---------------- sem direcionamento de uma ação em cada UG ---------------- */
function semDirecionamentoDaAcao(P, acao, origem){
  return ugsDaOrigem(P, origem || 'proprio').map(x => {
    const a = x.porAcao.find(y => y.acao === acao);
    return a ? { u: x.u, ...a } : null;
  }).filter(Boolean);
}
// ações com crédito sem direcionamento (> 0) na origem: somado nas UGs do escopo ou só na UG escolhida
function acoesSemDirecionamento(P, origem, ug){
  const soma = new Map();
  ugsDaOrigem(P, origem || 'proprio').filter(x => !ug || x.u.ug === ug)
    .forEach(x => x.porAcao.forEach(a => soma.set(a.acao, (soma.get(a.acao) || 0) + (a.semDirecionamento || 0))));
  return [...soma].filter(([, v]) => v >= 0.005).map(([a]) => a).sort();
}
// nomes das ações como vêm nos relatórios do Tesouro Gerencial, para as que não estão na tabela de ações.
// Só o relatório de dotações traz o nome da ação, e o Tesouro Gerencial o corta em 60 caracteres: aí ganha "…".
const TG_NOME_ACAO_MAX = 60;
function nomesAcoesTG(l){
  const m = new Map();
  [...(l.dot || []), ...(l.nc || []), ...(l.ex || [])].forEach(x => {
    const nome = String(x.acaoNome || '').trim();
    if(x.acao && nome && nome.length > (m.get(x.acao) || '').length) m.set(x.acao, nome);
  });
  m.forEach((nome, acao) => { if(nome.length >= TG_NOME_ACAO_MAX) m.set(acao, nome.replace(/[\s,;-]+\S*$/, '') + '…'); });
  return m;
}

/* ---------------- caminho do crédito de outros órgãos numa UG ----------------
 * Em ordem de data: de onde veio (o destaque recebido pela UG que repassou, só como referência),
 * o que a UG recebeu e repassou e o que empenhou. Saldo = recebido − repassado − empenhado. */
function caminhoDoCredito(ug, nc, ex){
  const ncs = nc.filter(x => TG.ehOutroOrgao(x));
  const porDoc = (lista, tipoDe) => {
    const m = new Map();
    lista.forEach(x => {
      const k = `${x.documento}|${x.ug}|${String(x.conta).charAt(0)}`;
      if(!m.has(k)) m.set(k, { dia: x.dia, documento: x.documento, de: x.ugEmitenteNome || x.ugEmitente, deUG: x.ugEmitente, para: x.ugFavorecidaNome || x.ugFavorecida, uo: x.uo, acao: x.acao, natureza: x.natureza, valor: 0, ...tipoDe(x) });
      m.get(k).valor += x.valor;
    });
    return [...m.values()];
  };
  const tipoNC = x => TG.ehRecebido(x.conta)
    ? { tipo: TG.ehDestaque(x.conta) ? 'destaque_recebido' : 'provisao_recebida', sinal: 1 }
    : { tipo: TG.ehDestaque(x.conta) ? 'destaque_concedido' : 'provisao_concedida', sinal: -1 };
  const proprios = porDoc(ncs.filter(x => x.ug === ug), tipoNC);
  // origem: destaques recebidos por quem repassou à UG, na mesma UO e ação
  const chavesOrigem = new Set(proprios.filter(m => m.tipo === 'provisao_recebida').map(m => `${m.deUG}|${m.uo}|${m.acao}`));
  const origem = porDoc(ncs.filter(x => x.ug !== ug && TG.ehRecebido(x.conta) && TG.ehDestaque(x.conta) && chavesOrigem.has(`${x.ug}|${x.uo}|${x.acao}`)), () => ({ tipo: 'origem', sinal: 0 }));
  const emp = new Map();
  ex.filter(x => x.ug === ug && (x.uo || UO_IFPB) !== UO_IFPB && x.empenhado).forEach(x => {
    const k = `${x.dia}|${x.ne}`;
    if(!emp.has(k)) emp.set(k, { dia: x.dia, ne: x.ne, favorecidoNome: x.favorecidoNome, descricao: x.descricao, natureza: x.natureza, uo: x.uo, acao: x.acao, valor: 0, sinal: -1 });
    emp.get(k).valor += x.empenhado;
  });
  const empenhos = [...emp.values()].map(m => ({ ...m, tipo: m.valor >= 0 ? 'empenho' : 'anulacao' }));
  const ordemTipo = { origem: 0, destaque_recebido: 1, provisao_recebida: 1, destaque_concedido: 2, provisao_concedida: 2, empenho: 3, anulacao: 3 };
  const movs = [...origem, ...proprios, ...empenhos].sort((a, b) => a.dia.localeCompare(b.dia) || ordemTipo[a.tipo] - ordemTipo[b.tipo]);
  let saldo = 0;
  movs.forEach(m => { if(m.sinal){ saldo += m.sinal * m.valor; m.saldo = saldo; } });
  const soma = f => movs.filter(f).reduce((s, m) => s + m.valor, 0);
  const pago = ex.filter(x => x.ug === ug && (x.uo || UO_IFPB) !== UO_IFPB).reduce((s, x) => s + (x.pago || 0), 0);
  return { ug, movs, recebido: soma(m => m.sinal === 1), repassado: soma(m => m.sinal === -1 && m.tipo !== 'empenho' && m.tipo !== 'anulacao'),
    empenhado: soma(m => m.tipo === 'empenho' || m.tipo === 'anulacao'), pago, saldo };
}

/* ================= Empenhos do exercício (v6.39) =================
 * Só os empenhos emitidos no exercício: empenhado, liquidado e pago das NEs do ano (os itens "controle empenho" do
 * relatório de execuções). Restos a pagar de anos anteriores, liquidados ou pagos no ano, ficam fora.
 * Mesmo recorte do panorama: sem pessoal e dívida (GND 1, 2 e 6), resultados primários acompanhados e créditos de
 * outros órgãos. A unidade vem da UG executora e da UGR (unidadeDaExecucao). */
const EMP_GRUPOS = { '3': 'Custeio', '4': 'Investimento', '5': 'Inversões financeiras' };
// origem do recurso: orçamento do IFPB (sem emendas), emendas por modalidade ou créditos de outros órgãos
const empOrigem = l => (l.uo || UO_IFPB) !== UO_IFPB ? 'outros' : EMENDAS[l.rp] ? 'rp' + l.rp : 'ifpb';
const EMP_ORIGENS = { ifpb: 'Orçamento do IFPB (sem emendas)', rp6: 'Emendas individuais (RP 6)', rp7: 'Emendas de bancada (RP 7)', rp8: 'Emendas de comissão (RP 8)', rp9: 'Emendas de relator (RP 9)', outros: 'Créditos de outros órgãos (TED e destaques)' };
// as linhas de execução que entram: do ano, com algum valor do próprio empenho, no escopo
// acoesAssist: ações da assistência estudantil (Configurações › Assistência Estudantil); definem a categoria antes da natureza
function empLinhas(ex, ano, escopo, acoesAssist){
  const acomp = l => TG.RP_ACOMPANHADOS.includes(l.rp) || (l.uo || UO_IFPB) !== UO_IFPB;
  return ex.filter(l => acomp(l) && (Math.abs(l.empenhado || 0) + Math.abs(l.liquidado || 0) + Math.abs(l.pago || 0)) >= 0.005)
    .map(l => ({ l, u: (unidadeDaExecucao(l.ug, l.ugr, ano) || {}).unidade || '', origem: empOrigem(l), grupo: gndDaLinha(l), cat: empCategoria(l, acoesAssist) }))
    .filter(x => escopo === null || escopo.includes(x.u));
}
// f = { unidade: [], acao: [], origem: [], grupo: [], cat: [] }
// cada filtro é uma lista (cumulativa); lista vazia = todos
const empEm = (lista, v) => !lista || !lista.length || lista.includes(v);
const empFiltrar = (xs, f) => xs.filter(x => empEm(f.unidade, x.u) && empEm(f.acao, x.l.acao) && empEm(f.origem, x.origem) && empEm(f.grupo, x.grupo) && empEm(f.cat, x.cat));
const empSoma = xs => xs.reduce((s, x) => { s.empenhado += x.l.empenhado || 0; s.liquidado += x.l.liquidado || 0; s.pago += x.l.pago || 0; return s; }, { empenhado: 0, liquidado: 0, pago: 0 });
function empPorUnidade(xs){
  const m = new Map();
  xs.forEach(x => { if(!m.has(x.u)) m.set(x.u, []); m.get(x.u).push(x); });
  return [...m.entries()].map(([u, l]) => ({ u, ...empSoma(l) })).sort((a, b) => b.empenhado - a.empenhado);
}
// acumulado até o fim de cada mês (1..ate)
function empPorMes(xs, ate){
  const m = Array.from({ length: 12 }, () => ({ empenhado: 0, liquidado: 0, pago: 0 }));
  xs.forEach(x => { const k = Number(String(x.l.dia || '').slice(5, 7)) - 1; if(k >= 0 && k < 12){ m[k].empenhado += x.l.empenhado || 0; m[k].liquidado += x.l.liquidado || 0; m[k].pago += x.l.pago || 0; } });
  const r = []; let e = 0, li = 0, p = 0;
  for(let k = 0; k < ate; k++){ e += m[k].empenhado; li += m[k].liquidado; p += m[k].pago; r.push({ mes: k + 1, empenhado: e, liquidado: li, pago: p }); }
  return r;
}
// uma linha por NE: os totais que explicam os números da unidade
function empPorNE(xs){
  const m = new Map();
  xs.forEach(x => {
    const l = x.l;
    if(!m.has(l.ne)) m.set(l.ne, { ne: l.ne, favorecido: l.favorecidoNome || l.favorecido || '', descricao: l.descricao || '', acao: l.acao, natureza: l.natureza, origem: x.origem, primeiro: l.dia, empenhado: 0, liquidado: 0, pago: 0 });
    const y = m.get(l.ne); y.empenhado += l.empenhado || 0; y.liquidado += l.liquidado || 0; y.pago += l.pago || 0;
    if(l.dia && l.dia < y.primeiro) y.primeiro = l.dia;
    if(!y.descricao && l.descricao) y.descricao = l.descricao;
  });
  return [...m.values()].sort((a, b) => b.empenhado - a.empenhado);
}
// ordens bancárias de empenhos do exercício: item "exercício" do relatório (as de restos a pagar ficam fora; quando o
// relatório traz a NE, vale o ano da NE). Mesmos filtros da tela; a origem vem do resultado primário (o relatório de
// ordens bancárias não traz a UO: créditos de outros órgãos entram como orçamento do IFPB).
const empNEdoAno = (ne, ano) => String(ne || '').includes(`${ano}NE`);
function empOBs(linhasPag, ano, f, escopo){
  return (linhasPag || []).filter(o => {
    if(o.ne ? !empNEdoAno(o.ne, ano) : o.item !== 'exercicio') return false;
    const u = (unidadeDaExecucao(o.ug, o.ugr, ano) || {}).unidade || '';
    if(escopo !== null && !escopo.includes(u)) return false;
    if(!empEm(f.unidade, u) || !empEm(f.acao, o.acao) || !empEm(f.grupo, String(o.natureza || '').charAt(0))) return false;
    if(!empEm(f.origem, EMENDAS[o.rp] ? 'rp' + o.rp : 'ifpb')) return false;
    if(f.cat && f.cat.length && !f.cat.includes(empCategoria({ natureza: o.natureza, descricao: o.obs, favorecidoNome: o.favorecido, acao: o.acao }, f.acoesAssist))) return false;   // a OB traz ação e natureza: a mesma regra dos empenhos
    return !['1', '2', '6'].includes(String(o.natureza || '').charAt(0));
  }).sort((a, b) => String(b.dia).localeCompare(String(a.dia)) || b.valor - a.valor);
}

/* Categorias dos empenhos (v6.39): as mesmas dos contratos (CT_CATEGORIAS), mais Assistência estudantil, Diárias e
 * "Demais despesas". Só por critérios padronizados do SIAFI, sem palavras-chave:
 *   1. ação da assistência estudantil (Configurações › Assistência Estudantil) → Assistência estudantil, qualquer natureza;
 *   2. natureza da despesa: vale o código mais detalhado da tabela abaixo que seja início da natureza do empenho
 *      (3.3.90.39.43 vence 3.3.90.39); nenhum → Demais despesas.
 * A tabela é a única fonte: classifica e aparece em Configurações › Categorias de despesa. */
const EMP_NATUREZAS = {
  obras:       ['449051'],
  energia:     ['33903943'],
  agua:        ['33903944'],
  limpeza:     ['33903702', '33903022'],
  vigilancia:  ['33903703'],
  fundacao:    ['33903965'],
  apoio:       ['339037'],
  manutencao:  ['33903916', '33903917', '33903919', '33903920', '33903024'],
  alimentacao: ['33903941', '33903007'],
  tic:         ['339040', '33903958', '44905235', '44905237', '44905241'],
  transporte:  ['33903303', '33903001', '33903039'],
  bens:        ['339030', '449052'],
  seguros:     ['33903969'],
  alugueis:    ['33903910', '33903615'],
  diarias:     ['339014', '339015', '339114', '335014'],
  servicos:    ['339039', '339036', '339034', '339139'],
};
// modelo/contratos.js é carregado depois deste arquivo: a lista se monta na primeira chamada
const empCats = () => [...CT_CATEGORIAS.map(c => ({ id: c.id, nome: c.nome })), { id: 'assistencia', nome: 'Assistência estudantil' }, { id: 'diarias', nome: 'Diárias' }, { id: 'demais', nome: 'Demais despesas' }];
const empNomeCat = id => { const l = empCats(); return (l.find(c => c.id === id) || l[l.length - 1]).nome; };
const EMP_PREFIXOS = Object.entries(EMP_NATUREZAS).flatMap(([cat, ps]) => ps.map(p => [p, cat])).sort((a, b) => b[0].length - a[0].length);
function empCategoria(l, acoesAssist){
  if(acoesAssist && acoesAssist.includes(l.acao)) return 'assistencia';   // a ação manda: tudo o que é empenhado nela
  const nat = String(l.natureza || '').replace(/\D/g, '');
  const m = EMP_PREFIXOS.find(([p]) => nat.startsWith(p));
  return m ? m[1] : 'demais';
}
// matriz unidade × categoria (empenhado, liquidado e pago), com as categorias em ordem de valor
function empPorCategoria(xs){
  const cats = new Map(), m = new Map();
  xs.forEach(x => {
    const k = x.u + '|' + x.cat;
    if(!m.has(k)) m.set(k, { empenhado: 0, liquidado: 0, pago: 0 });
    const v = m.get(k); v.empenhado += x.l.empenhado || 0; v.liquidado += x.l.liquidado || 0; v.pago += x.l.pago || 0;
    cats.set(x.cat, (cats.get(x.cat) || 0) + (x.l.empenhado || 0));
  });
  const ordem = [...cats.entries()].filter(([, v]) => Math.abs(v) >= 0.005).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  return { cats: ordem, valor: (u, c) => m.get(u + '|' + c) || { empenhado: 0, liquidado: 0, pago: 0 } };
}
// uma unidade: empenhado acumulado por mês, uma série por categoria
function empCatPorMes(xs, ate, cats){
  const s = Object.fromEntries(cats.map(c => [c, Array(12).fill(0)]));
  xs.forEach(x => { const k = Number(String(x.l.dia || '').slice(5, 7)) - 1; if(k >= 0 && k < 12 && s[x.cat]) s[x.cat][k] += x.l.empenhado || 0; });
  return Object.fromEntries(cats.map(c => { let a = 0; return [c, s[c].slice(0, ate).map(v => (a += v))]; }));
}

/* Relação categoria × critérios, para consulta (Configurações › Categorias de despesa), em ordem alfabética.
 * Sai das mesmas listas que classificam: o que está aqui é exatamente o que vale. */
const empFmtNat = n => { const d = String(n); const p = [d[0], d[1], d.slice(2, 4), d.slice(4, 6), d.slice(6, 8)].filter(Boolean); return p.join('.') + (d.length < 8 ? '…' : ''); };
function empRegrasCategorias(acoesAssist){
  const nomeAcao = a => `${a} · ${typeof descricaoAcao === 'function' ? (descricaoAcao(a) || '') : ''}`.replace(/ · $/, '');
  return empCats().filter(c => c.id !== 'fundacao' || EMP_NATUREZAS.fundacao).map(c => ({ id: c.id, nome: c.nome,
    regras: c.id === 'assistencia' ? [{ tipo: 'Ação do orçamento', itens: (acoesAssist || []).map(nomeAcao) }]
      : c.id === 'demais' ? [{ tipo: 'Natureza', itens: ['qualquer natureza fora desta tabela (auxílios e bolsas a estudantes, contribuições, indenizações…)'] }]
      : EMP_NATUREZAS[c.id] ? [{ tipo: 'Natureza', itens: EMP_NATUREZAS[c.id].map(empFmtNat) }] : [] }))
    .filter(c => c.regras.length)
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
