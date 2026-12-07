/* ================= Modelo · Receitas por unidade =================
 * O que cada unidade acadêmica/administrativa (Reitoria, campi, campi avançados, em implantação) recebeu e
 * entregou de crédito no exercício, comparado com o previsto na LOA, e quanto foi executado em benefício dela.
 *
 * Previsto: a distribuição da LOA na Peça Orçamentária (a versão "Aprovada (LOA)" mais recente; sem ela, a
 *   versão vigente).
 * Recebido / Saiu (notas de crédito, pela UG executora e, quando há, pela UGR do tipo "unidade"):
 *   - campus com UG: provisões e destaques recebidos / concedidos (devoluções, repasses, destaques a outros órgãos);
 *   - unidade sem UG (executada por outra, ex.: Pedras de Fogo pela Reitoria): o previsto fica na dotação de
 *     quem a administra; o GEDI considera recebido = previsto (mais as notas com a UGR dela, se houver);
 *   - Reitoria: o que chega ao IFPB (dotação atualizada: LOA, suplementações e demais créditos adicionais) e os
 *     destaques de outros órgãos recebidos por ela; sai o que ela manda às unidades (notas de crédito) e o
 *     previsto das unidades sem UG que ela administra.
 * Executado em benefício: empenhado no exercício. A NE vai para a unidade beneficiada da demanda ligada a ela
 *   (ID do GEDI na descrição ou o mesmo processo; várias beneficiadas = partes iguais); sem demanda, para quem
 *   executou (UG/UGR).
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

// l = { dot, nc, ex } (linhas do exercício); f = { tipo, acao }; vis = unidades visíveis (null = todas)
function modeloReceitasUnidade(l, f, ano, vis){
  const lp = linhasDoPanorama(l);   // sem pessoal e dívida (GND 1, 2 e 6)
  const noFiltro = x => (!f.tipo || tipoDeReceita(x) === f.tipo) && (!f.acao || x.acao === f.acao)
    && (TG.ehOutroOrgao(x) || TG.RP_ACOMPANHADOS.includes(String(x.rp)));
  const atrib = atribuicaoTG(ano);
  const unidades = unidadesDoAno(ano).filter(u => u.tipo !== 'institucional');
  const re = unidades.find(u => u.codigo === 'RE') || null;
  const ugRE = re ? re.ug : '';
  const linha = u => ({ u, previsto: 0, recebido: 0, saiu: 0, executado: 0, semVinculo: 0, viaAdministradora: false,
    partes: { dotacao: 0, destaques: 0, provisoes: 0, reservadoAdministradas: 0 } });
  const porUn = new Map(unidades.map(u => [u.codigo, linha(u)]));

  // previsto: peça (só as colunas no filtro: o RP diz o tipo; a peça não tem créditos de outros órgãos)
  const peca = pecaDaPrevisao(ano);
  if(peca && f.tipo !== 'outros') pecaLinhas(peca).forEach(x => {
    if(f.acao && x.acao !== f.acao) return;
    if(f.tipo === 'emendas' && !RP_EMENDAS.includes(String(x.rp))) return;
    if(f.tipo === 'ifpb' && RP_EMENDAS.includes(String(x.rp))) return;
    const r = porUn.get(x.un); if(r) r.previsto += x.valor;
  });

  // notas de crédito: recebido e saiu pela unidade da UG (ou da UGR do tipo "unidade")
  lp.nc.filter(noFiltro).forEach(x => {
    const r = porUn.get(atrib(x.ug, x.ugr).unidade); if(!r) return;
    if(TG.ehRecebido(x.conta)){ r.recebido += x.valor; r.partes[TG.ehDestaque(x.conta) ? 'destaques' : 'provisoes'] += x.valor; }
    else r.saiu += x.valor;
  });

  // Reitoria: a dotação atualizada do IFPB entra como recebida por ela
  const temDotacao = (l.dot || []).length > 0;
  if(re && temDotacao){
    const r = porUn.get('RE');
    lp.dot.filter(noFiltro).forEach(x => { const v = TG.atualizada(x); r.recebido += v; r.partes.dotacao += v; });
  }

  // unidades sem UG: recebido = previsto, que sai da dotação de quem as administra
  unidades.filter(u => !u.ug && u.codigo !== 'RE').forEach(u => {
    const r = porUn.get(u.codigo);
    r.viaAdministradora = true;
    r.recebido += r.previsto;
    const adm = porUn.get(u.administradaPor || 'RE');
    if(adm){ adm.saiu += r.previsto; adm.partes.reservadoAdministradas += r.previsto; }
  });

  // executado em benefício: empenhado do exercício, NE a NE
  const exF = lp.ex.filter(noFiltro);
  const emp = TG.resumoEmpenhos(exF, ano);
  const vinc = vinculosDemandasTG([...emp.values()]);
  let semUnidade = 0;
  emp.forEach(e => {
    if(!e.exercicio || Math.abs(e.empenhado) < 0.005) return;
    const v = vinc.neParaDemanda.get(e.ne);
    const d = v && v.demanda;
    const benef = d ? (d.unidades && d.unidades.length ? d.unidades : [d.unidade]).filter(c => porUn.has(c)) : [];
    if(benef.length){ benef.forEach(c => { porUn.get(c).executado += e.empenhado / benef.length; }); return; }
    const r = porUn.get(atrib(e.ug, e.ugr).unidade);
    if(r){ r.executado += e.empenhado; r.semVinculo += e.empenhado; } else semUnidade += e.empenhado;
  });

  const linhas = [...porUn.values()]
    .filter(r => vis === null || vis.includes(r.u.codigo))
    .map(r => ({ ...r, liquido: r.recebido - r.saiu, diferenca: r.recebido - r.saiu - r.previsto }))
    .filter(r => [r.previsto, r.recebido, r.saiu, r.executado].some(v => Math.abs(v) >= 0.005))
    .sort((a, b) => a.u.nome.localeCompare(b.u.nome, 'pt-BR'));
  const soma = k => linhas.reduce((s, r) => s + r[k], 0);
  return {
    linhas, peca, temDotacao, semUnidade,
    tot: { previsto: soma('previsto'), recebido: soma('recebido'), saiu: soma('saiu'), liquido: soma('liquido'), diferenca: soma('diferenca'), executado: soma('executado'), semVinculo: soma('semVinculo') },
    acoes: [...new Set([...lp.nc, ...lp.dot].map(x => x.acao).filter(Boolean))].sort(),
  };
}
