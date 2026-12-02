/* ================= Modelo · Panorama do Orçamento =================
 * Junta os relatórios do Tesouro Gerencial (Integrações), as demandas priorizadas e a peça vigente:
 *   Crédito      = dotação atualizada do exercício (o que o IFPB tem para receber no ano),
 *                  dividida em indisponível (restrições externas: contingenciado e bloqueado) e disponível.
 *   Direcionado  = pré-empenhado + empenhado (o pré-empenho é decisão do IFPB: crédito reservado
 *                  para um destino conhecido). Sem direcionamento = disponível − direcionado, em cada UG:
 *                  na Reitoria (dotação disponível − provisões líquidas aos campi − empenhos) e
 *                  em cada campus (provisões recebidas − empenhos).
 *   Apropriado   = liquidado (sentido do SIAFI). A apropriar = empenhado − liquidado.
 *   Pago; a pagar = liquidado − pago. Restos a pagar à parte.
 * Só ações acompanhadas (sem RP 0 e 1) e só o orçamento do IFPB (UO 26417); destaques de outros
 * órgãos aparecem separados. Perfis sistêmicos veem o IFPB inteiro; os demais, as suas unidades.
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
  const D = dot.filter(acomp), N = nc.filter(acomp), E = ex.filter(acomp);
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
    if(!ugs.has(cod)) ugs.set(cod, { ug: cod, nome: nome || '', movs: [], credito: 0, dotacao: 0, repasses: 0, preEmpenhado: 0, ...execucaoVazia(), destaqueRecebido: 0, destaqueEmpenhado: 0, destaquePago: 0, outroDoOrgao: 0, outroInterno: 0, outroRepassado: 0 });
    const u = ugs.get(cod); if(!u.nome && nome) u.nome = nome; return u;
  };
  D.forEach(l => {
    const u = pegaUG(l.ug, l.ugNome);
    if(ehPE(l)){ if(l.indisponivel){ u.preEmpenhado += l.indisponivel; u.movs.push({ dia: l.dia, valor: -l.indisponivel, tipo: 'preempenho' }); } }
    const v = TG.atualizada(l) - (ehPE(l) ? 0 : l.indisponivel || 0);
    if(!v) return;
    u.credito += v; u.dotacao += v; u.movs.push({ dia: l.dia, valor: v, tipo: 'credito' });
  });
  // créditos de outros órgãos por UO de origem (recebido do órgão e empenhado)
  const porUO = new Map();
  const somaUO = (uo, campo, v, concedente) => {
    const k = uo || '?';
    if(!porUO.has(k)) porUO.set(k, { uo: k, recebido: 0, empenhado: 0, pago: 0, concedentes: new Set() });
    const x = porUO.get(k); x[campo] += v;
    if(concedente && campo === 'recebido' && v > 0 && !/^IFPB/i.test(concedente)) x.concedentes.add(concedente);
  };
  N.forEach(l => {
    const v = TG.ehRecebido(l.conta) ? l.valor : -l.valor;
    const u = pegaUG(l.ug, l.ugNome);
    // crédito de outro órgão (pela UO): fora do crédito do IFPB, inclusive quando a Reitoria o repassa
    // aos campi como provisão
    if(TG.ehOutroOrgao(l)){
      u.destaqueRecebido += v;
      if(TG.ehDestaque(l.conta)){ u.outroDoOrgao += v; somaUO(l.uo, 'recebido', v, l.ugEmitenteNome || l.ugEmitente); }
      else if(TG.ehRecebido(l.conta)) u.outroInterno += l.valor;
      else u.outroRepassado += l.valor;
      return;
    }
    u.credito += v; u.repasses += v; u.movs.push({ dia: l.dia, valor: v, tipo: 'repasse' });
  });
  E.forEach(l => {
    const u = pegaUG(l.ug, l.ugNome);
    if(!proprio(l)){ u.destaqueEmpenhado += l.empenhado || 0; u.destaquePago += l.pago || 0; somaUO(l.uo, 'empenhado', l.empenhado || 0); somaUO(l.uo, 'pago', l.pago || 0); return; }
    somarExecucao(u, l);
    if(l.empenhado) u.movs.push({ dia: l.dia, valor: -l.empenhado, tipo: 'empenho' });
  });
  r.ugs = [...ugs.values()].map(u => {
    const idade = TG.idadeDoSaldo(u.movs, dataRef);
    const unidade = unidadeDaUG(u.ug);
    return { ...u, unidade, idade, direcionado: u.empenhado + u.preEmpenhado, semDirecionamento: u.credito - u.empenhado - u.preEmpenhado, destaqueSaldo: u.destaqueRecebido - u.destaqueEmpenhado };
  }).filter(u => escopo === null || (u.unidade && noEscopo(u.unidade.codigo)))
    .sort((a, b) => (b.repasses < 0) - (a.repasses < 0) || (a.unidade ? a.unidade.nome : a.ug).localeCompare(b.unidade ? b.unidade.nome : b.ug));
  r.setorial = r.ugs.find(u => u.dotacao > 0 && u.repasses < 0) || null;

  /* totais (nas UGs do escopo) */
  const soma = campo => r.ugs.reduce((s, u) => s + (u[campo] || 0), 0);
  r.tot = { credito: soma('credito'), empenhado: soma('empenhado'), preEmpenhado: soma('preEmpenhado'), direcionado: soma('direcionado'), liquidado: soma('liquidado'), pago: soma('pago'),
    rpInscrito: soma('rpInscrito'), rpCancelado: soma('rpCancelado'), rpPago: soma('rpPago'),
    semDirecionamento: soma('semDirecionamento'), destaqueRecebido: soma('destaqueRecebido'), destaqueEmpenhado: soma('destaqueEmpenhado'), destaquePago: soma('destaquePago'),
    outroDoOrgao: soma('outroDoOrgao'), outroInterno: soma('outroInterno'), outroRepassado: soma('outroRepassado') };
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
    r.meses.push({ mes: m, credito: cred, empenhado: emp });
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
  const empenhadoRegistrado = d => (d.empenhos || []).reduce((s, e) => s + (e.tipo === 'anulacao' ? -1 : 1) * (Number(e.valor) || 0), 0);
  const empenhadoDe = d => vincEx ? (vincEx.demandaParaNEs.get(d.docId) || []).filter(e => e.exercicio).reduce((s, e) => s + e.empenhado, 0) : empenhadoRegistrado(d);
  const priorPorAcao = new Map();
  demandas.forEach(d => { const a = d.acao || '(sem ação)'; priorPorAcao.set(a, (priorPorAcao.get(a) || 0) + d.valor); });
  const unidades = unidadesDoAno(ano).filter(u => u.tipo !== 'institucional' && noEscopo(u.codigo));
  const linhasUni = unidades.map(u => {
    const ds = demandas.filter(d => d.unidade === u.codigo);
    return { u, ex: exPorChave.get(`u:${u.codigo}`) || execucaoVazia(), priorizado: somaD(ds, d => d.valor), empenhadoDem: somaD(ds, empenhadoDe), n: ds.length };
  }).sort((a, b) => (a.u.codigo === 'RE' ? -1 : b.u.codigo === 'RE' ? 1 : 0) || a.u.nome.localeCompare(b.u.nome));
  const outrosEx = [...exPorChave.values()].filter(g => !g.chave.startsWith('u:') && (escopo === null || escopo.includes(g.unidade)));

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
  };
}
