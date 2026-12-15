/* ================= Assistência Estudantil — regras puras =================
 * Base: os pagamentos (ordens bancárias, modelo/pagamentos.js) das ações configuradas em Administração →
 * Configurações (hoje 21IH, 21IV e 2994), só a pessoas físicas (CPF): são os benefícios pagos a estudantes.
 * Cada OB é associada pelo gestor da assistência a um benefício (código do MEC) e a um mês de referência — que pode
 * não ser o mês do pagamento. A observação da OB é o que o gestor usa para reconhecer o benefício: OBs com a mesma
 * observação (na mesma ação) costumam ser do mesmo benefício, então a associação é feita por grupo.
 * assoc: Map(OB → { beneficio, mesRef: 'AAAA-MM', associadoPor, associadoEm })
 */
const ASSIST_ACOES_PADRAO = ['21IH', '21IV', '2994'];

// Programas e benefícios diretos do PNAES (manual de tipos de benefícios do MEC): a carga inicial de Configurações.
// Cada benefício pertence a um programa; o código do benefício começa pelo código do programa (PAE_01 → PAE).
const PNAES_PROGRAMAS = [
  ['PAE', 'Programa de Assistência Estudantil', [
    ['01', 'Moradia estudantil'], ['02', 'Alimentação'], ['03', 'Transporte'], ['04', 'Atenção à saúde'], ['05', 'Inclusão digital'],
    ['06', 'Cultura'], ['07', 'Esporte'], ['08', 'Creche'], ['09', 'Apoio pedagógico'],
    ['10', 'Acesso e acompanhamento pedagógico - pessoas com deficiência'],
    ['11', 'Acesso e acompanhamento pedagógico - transtornos globais do desenvolvimento ou com altas habilidades e superdotação'],
    ['12', 'Acesso e acompanhamento pedagógico - ações afirmativas'], ['13', 'PAE - valores agregados (em adaptação)']]],
  ['PASES', 'Programa de Alimentação Saudável na Educação Superior', [['01', 'Estudantes de graduação'], ['02', 'Estudantes de pós-graduação']]],
  ['PEM', 'Programa Estudantil de Moradia', [['03', 'Concessão de moradia estudantil']]],
  ['PATE', 'Programa de Apoio ao Transporte do Estudante', [['01', 'Benefício direto (bolsas)']]],
  ['INCLUIR', 'Programa Incluir - Acessibilidade', [
    ['01', 'Custeio - prestação de apoio pedagógico'], ['02', 'Custeio - manutenção de espaços de apoio pedagógico'],
    ['03', 'Investimento - espaços de apoio pedagógico'], ['04', 'Investimento - aquisição de recursos para prestação de apoio pedagógico']]],
  ['PROPEPE', 'Programa de Permanência Parental na Educação', [['01', 'Auxílio-creche']]],
  ['PAS', 'Programa de Atenção à Saúde Mental dos Estudantes', [['01', 'Auxílio']]],
  ['PROMISAES', 'Programa Milton Santos de Acesso ao Ensino Superior', [['01', 'Apoio financeiro']]],
  ['BPES', 'Benefício Permanência na Educação Superior', [['01', 'Concessão de auxílio financeiro']]],
];
// pagamentos que não são benefício estudantil (ex.: pagamento direto a empregado de contratada na 2994): ficam
// associados a este código reservado, saem de "A associar", dos indicadores de benefícios e da exportação
// v6.29: "benefício indireto" (antes "não é benefício"): pagamento da assistência que não é benefício direto ao estudante.
// O código gravado continua NAO_BENEFICIO, para não mexer nas associações já feitas.
const NAO_BENEFICIO = 'NAO_BENEFICIO';
const ROTULO_INDIRETO = 'Benefício indireto';
const ehNaoBeneficio = a => !!a && a.beneficio === NAO_BENEFICIO;
// o programa de um benefício: o cadastrado no benefício ou o prefixo do código
const programaDoBeneficio = b => b ? (b.programa || String(b.codigo || '').split('_')[0]) : '';
// carga inicial: inclui os programas e benefícios do PNAES que ainda não estão cadastrados (não altera os que já estão)
function cargaPNAES(cfg){
  const programas = (cfg.programas || []).slice(), beneficios = (cfg.beneficios || []).slice();
  let nProg = 0, nBen = 0;
  PNAES_PROGRAMAS.forEach(([codigo, nome, bens]) => {
    if(!programas.some(p => p.codigo === codigo)){ programas.push({ codigo, nome, ativo: true }); nProg++; }
    bens.forEach(([n, nomeB]) => {
      const c = codigo + '_' + n;
      if(!beneficios.some(b => b.codigo === c)){ beneficios.push({ codigo: c, nome: nomeB, programa: codigo, acoes: [], ativo: true }); nBen++; }
    });
  });
  beneficios.forEach(b => { if(!b.programa) b.programa = programaDoBeneficio(b); });
  const ordemProg = c => { const i = PNAES_PROGRAMAS.findIndex(p => p[0] === c); return i < 0 ? 99 : i; };
  programas.sort((a, b) => ordemProg(a.codigo) - ordemProg(b.codigo) || a.codigo.localeCompare(b.codigo));
  beneficios.sort((a, b) => ordemProg(a.programa) - ordemProg(b.programa) || a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }));
  return { programas, beneficios, nProg, nBen };
}
const MESES_ABREV = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

// só os benefícios: ações da assistência, pagos a pessoas (CPF)
const pagamentosDeBeneficio = (linhas, acoes) => {
  const a = new Set(acoes && acoes.length ? acoes : ASSIST_ACOES_PADRAO);
  return linhas.filter(l => a.has(l.acao) && l.tipoDoc === 'CPF');
};
const chaveEstudante = l => l.doc + '|' + l.favorecido;
const mesRefTexto = m => m ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : '';
const mesRefNome = m => m ? `${(MESES_NOMES[Number(m.slice(5, 7)) - 1] || '').toLowerCase()} de ${m.slice(0, 4)}` : '';

// mês de referência sugerido pela observação ("REF. SET/2026", "REFERENTE A 09/2026", "MES DE SETEMBRO 2026"); vazio se não achar
function mesReferenciaSugerido(obs, anoPadrao){
  const t = normalizarTexto(obs || '').toUpperCase();
  let m = t.match(/\b(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-Z]*\.?\s*(?:\/|-|DE)?\s*(20\d{2}|\d{2})\b/);
  if(m){ const a = m[2].length === 2 ? '20' + m[2] : m[2]; return `${a}-${String(MESES_ABREV.indexOf(m[1]) + 1).padStart(2, '0')}`; }
  m = t.match(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/);
  if(m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  m = t.match(/\b(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)[A-Z]*\b/);
  if(m && anoPadrao) return `${anoPadrao}-${String(MESES_ABREV.indexOf(m[1]) + 1).padStart(2, '0')}`;
  return '';
}

// OBs ainda sem benefício, agrupadas pela observação (normalizada) e pela ação
function gruposAAssociar(linhas, assoc, ano){
  const g = new Map();
  linhas.forEach(l => {
    if(assoc.has(l.ob)) return;
    const chave = l.acao + '|' + normalizarTexto(l.obs || '').replace(/\s+/g, ' ').trim();
    if(!g.has(chave)) g.set(chave, { chave, acao: l.acao, obs: l.obs || '(sem observação)', linhas: [], obsSet: new Set(), est: new Set(), total: 0, de: l.dia, ate: l.dia });
    const x = g.get(chave);
    x.linhas.push(l); x.obsSet.add(l.ob); x.est.add(chaveEstudante(l)); x.total += l.valor;
    if(l.dia < x.de) x.de = l.dia; if(l.dia > x.ate) x.ate = l.dia;
  });
  return [...g.values()].map(x => ({ chave: x.chave, acao: x.acao, obs: x.obs, linhas: x.linhas, obs_n: x.obsSet.size, estudantes: x.est.size, total: x.total, de: x.de, ate: x.ate,
    mesSugerido: mesReferenciaSugerido(x.obs, ano) })).sort((a, b) => b.total - a.total);
}

// pagamentos já associados, com o benefício e o mês de referência
function pagamentosAssociados(linhas, assoc){
  return linhas.filter(l => assoc.has(l.ob)).map(l => ({ ...l, ...assoc.get(l.ob) }))
    .sort((a, b) => (b.mesRef || '').localeCompare(a.mesRef || '') || a.favorecido.localeCompare(b.favorecido));
}

// linhas do arquivo do MEC: uma por estudante × benefício × ação × mês de referência, somando as OBs
// (aqui com o CPF mascarado; o serviço de exportação monta o mesmo agrupamento com o CPF completo)
function linhasMEC(associados){
  const m = new Map();
  associados.forEach(l => {
    const k = [l.doc, l.favorecido, l.beneficio, l.acao, l.mesRef].join('|');
    if(!m.has(k)) m.set(k, { doc: l.doc, nome: l.favorecido, beneficio: l.beneficio, acao: l.acao, mesRef: l.mesRef, valor: 0 });
    m.get(k).valor += l.valor;
  });
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome) || a.mesRef.localeCompare(b.mesRef));
}

// panorama: totais, andamento da associação e as quebras por unidade, mês de pagamento e benefício
function panoramaAssistencia(todas, assoc, unidadeDe, beneficios){
  const linhas = todas.filter(l => !ehNaoBeneficio(assoc.get(l.ob)));   // o que não é benefício fica de fora
  const est = new Set(), porUni = new Map(), porMes = new Map(), porBen = new Map();
  let total = 0, assocValor = 0, assocN = 0;
  const obs = new Set();
  linhas.forEach(l => {
    total += l.valor; est.add(chaveEstudante(l)); obs.add(l.ob);
    const a = assoc.get(l.ob);
    if(a){ assocValor += l.valor; assocN++; }
    const u = unidadeDe(l) || '';
    if(!porUni.has(u)) porUni.set(u, { unidade: u, est: new Set(), valor: 0, assoc: 0 });
    const x = porUni.get(u); x.est.add(chaveEstudante(l)); x.valor += l.valor; if(a) x.assoc += l.valor;
    const mm = Number(l.dia.slice(5, 7));
    if(!porMes.has(mm)) porMes.set(mm, { mes: mm, est: new Set(), valor: 0 });
    const y = porMes.get(mm); y.est.add(chaveEstudante(l)); y.valor += l.valor;
    const b = a ? a.beneficio : '';
    if(!porBen.has(b)) porBen.set(b, { beneficio: b, est: new Set(), valor: 0 });
    const z = porBen.get(b); z.est.add(chaveEstudante(l)); z.valor += l.valor;
  });
  const nomeBen = c => { const b = (beneficios || []).find(x => x.codigo === c); return b ? b.nome : c; };
  // direto (associado a um benefício), indireto (NAO_BENEFICIO) e ainda a associar, sobre todos os pagamentos
  const tipo = () => ({ valor: 0, pagamentos: 0, pessoas: new Set() });
  const tipos = { direto: tipo(), indireto: tipo(), aAssociar: tipo() };
  todas.forEach(l => { const a = assoc.get(l.ob), t = !a ? tipos.aAssociar : ehNaoBeneficio(a) ? tipos.indireto : tipos.direto;
    t.valor += l.valor; t.pagamentos++; t.pessoas.add(chaveEstudante(l)); });
  const totalTipos = tipos.direto.valor + tipos.indireto.valor + tipos.aAssociar.valor;
  return {
    tipos: Object.fromEntries(Object.entries(tipos).map(([k, t]) => [k, { valor: t.valor, pagamentos: t.pagamentos, pessoas: t.pessoas.size, pct: totalTipos ? t.valor / totalTipos * 100 : 0 }])), totalTipos,
    total, estudantes: est.size, pagamentos: obs.size, assocValor, assocPct: total ? assocValor / total * 100 : 0, pendentes: linhas.length - assocN,
    porUnidade: [...porUni.values()].map(x => ({ unidade: x.unidade, estudantes: x.est.size, valor: x.valor, assocPct: x.valor ? x.assoc / x.valor * 100 : 0 })).sort((a, b) => b.valor - a.valor),
    porMes: [...porMes.values()].sort((a, b) => a.mes - b.mes).map(x => ({ mes: x.mes, estudantes: x.est.size, valor: x.valor, media: x.est.size ? x.valor / x.est.size : 0 })),
    porBeneficio: [...porBen.values()].map(x => ({ beneficio: x.beneficio, nome: x.beneficio ? nomeBen(x.beneficio) : 'Ainda sem benefício', estudantes: x.est.size, valor: x.valor }))
      .sort((a, b) => (a.beneficio ? 0 : 1) - (b.beneficio ? 0 : 1) || b.valor - a.valor),
  };
}

/* ---------- Panorama · seção Execução orçamentária ----------
 * Objetivo: mostrar quanto do crédito da assistência estudantil (ações configuradas) já foi empenhado, liquidado e
 * pago — no IFPB, mês a mês e por unidade —, para antecipar sobra ou falta de recurso.
 * Crédito: no IFPB, a dotação atualizada das ações; por unidade, o crédito recebido (provisões das NCs, líquidas
 * do que a unidade repassou), e na Reitoria (setorial) a dotação menos o que ela descentralizou.
 * Por unidade, a execução fica com quem tem o crédito: a unidade da UG que empenha. Unidades sem UG própria (ex.:
 * campus avançado executado pela Reitoria) aparecem dentro dela, com o seu empenhado e pago (sub).
 * Execução: empenhado, liquidado e pago do exercício (NEs do ano), pelo relatório de Execuções.
 * l = { dot, nc, ex } (linhas do Tesouro Gerencial); unidadeDe(ug, ugr) → código da unidade */
function execucaoAssistencia(l, acoes, ano, unidadeDe){
  const A = new Set(acoes), mes = d => Number(String(d || '').slice(5, 7)) || 0;
  const dot = (l.dot || []).filter(x => A.has(x.acao)), nc = (l.nc || []).filter(x => A.has(x.acao) && !TG.ehOutroOrgao(x));
  const ex = (l.ex || []).filter(x => A.has(x.acao) && String(x.ne || '').slice(11, 15) === String(ano));
  const r2 = v => Math.round(v * 100) / 100;
  // crédito do IFPB e acumulado no ano
  const credMes = Array(13).fill(0); let credito = 0;
  dot.forEach(x => { const v = TG.atualizada(x); credito += v; credMes[mes(x.dia)] += v; });
  // setorial: a UG que guarda a dotação
  const contUG = {}; dot.forEach(x => { contUG[x.ug] = (contUG[x.ug] || 0) + 1; });
  const ugSet = (Object.entries(contUG).sort((a, b) => b[1] - a[1])[0] || [''])[0];
  const uni = new Map(), U = c => { if(!uni.has(c)) uni.set(c, { unidade: c, credito: 0, empenhado: 0, liquidado: 0, pago: 0, sub: new Map() }); return uni.get(c); };
  if(ugSet) U(unidadeDe(ugSet, '') || '').credito += credito;
  nc.forEach(x => { U(unidadeDe(x.ug, '') || '').credito += TG.ehRecebido(x.conta) ? x.valor : -x.valor; });
  // execução: total, por mês, por unidade, por ação e por natureza
  const T = { empenhado: 0, liquidado: 0, pago: 0 }, porMes = Array.from({ length: 13 }, () => ({ empenhado: 0, liquidado: 0, pago: 0 }));
  const acao = new Map(), nat = new Map();
  dot.forEach(x => { if(!acao.has(x.acao)) acao.set(x.acao, { acao: x.acao, nome: x.acaoNome || '', credito: 0, empenhado: 0, liquidado: 0, pago: 0 }); acao.get(x.acao).credito += TG.atualizada(x); });
  ex.forEach(x => {
    const u = U(unidadeDe(x.ug, '') || ''), m = porMes[mes(x.dia)];
    const quem = unidadeDe(x.ug, x.ugr) || u.unidade;   // a unidade que executou (pela UGR), dentro da dona do crédito
    if(!u.sub.has(quem)) u.sub.set(quem, { unidade: quem, empenhado: 0, liquidado: 0, pago: 0 });
    const su = u.sub.get(quem);
    if(!acao.has(x.acao)) acao.set(x.acao, { acao: x.acao, nome: x.acaoNome || '', credito: 0, empenhado: 0, liquidado: 0, pago: 0 });
    const a = acao.get(x.acao);
    if(!a.nome && x.acaoNome) a.nome = x.acaoNome;
    if(!nat.has(x.natureza)) nat.set(x.natureza, { natureza: x.natureza, nome: x.naturezaNome || '', empenhado: 0, liquidado: 0, pago: 0 });
    const n = nat.get(x.natureza);
    ['empenhado', 'liquidado', 'pago'].forEach(k => { const v = x[k] || 0; T[k] += v; m[k] += v; u[k] += v; su[k] += v; a[k] += v; n[k] += v; });
  });
  // acumulados (até o último mês com movimento)
  const ultimo = Math.max(0, ...porMes.map((m, i) => (m.empenhado || m.liquidado || m.pago) ? i : 0), ...credMes.map((v, i) => v ? i : 0));
  const meses = []; let ac = { credito: 0, empenhado: 0, liquidado: 0, pago: 0 };
  for(let i = 1; i <= ultimo; i++){
    ac = { credito: ac.credito + credMes[i], empenhado: ac.empenhado + porMes[i].empenhado, liquidado: ac.liquidado + porMes[i].liquidado, pago: ac.pago + porMes[i].pago };
    meses.push({ mes: i, ...Object.fromEntries(Object.entries(ac).map(([k, v]) => [k, r2(v)])), noMes: { empenhado: r2(porMes[i].empenhado), liquidado: r2(porMes[i].liquidado), pago: r2(porMes[i].pago) } });
  }
  const pct = (a, b) => b ? a / b * 100 : 0;
  return {
    credito: r2(credito), empenhado: r2(T.empenhado), liquidado: r2(T.liquidado), pago: r2(T.pago),
    pctEmpenhado: pct(T.empenhado, credito), pctLiquidado: pct(T.liquidado, T.empenhado), pctPago: pct(T.pago, T.liquidado),
    saldo: r2(credito - T.empenhado), meses,
    unidades: [...uni.values()].filter(u => Math.abs(u.credito) >= 0.005 || u.empenhado >= 0.005)
      .map(u => ({ ...u, pctEmpenhado: pct(u.empenhado, u.credito), pctLiquidado: pct(u.liquidado, u.credito), pctPago: pct(u.pago, u.credito),
        // as unidades executadas por esta (só quando há outra além dela mesma)
        sub: [...u.sub.values()].length > 1 || ([...u.sub.keys()][0] || u.unidade) !== u.unidade ? [...u.sub.values()].sort((a, b) => (a.unidade === u.unidade ? -1 : b.unidade === u.unidade ? 1 : b.empenhado - a.empenhado)) : [] }))
      .sort((a, b) => b.credito - a.credito),
    acoes: [...acao.values()].sort((a, b) => b.credito - a.credito || b.empenhado - a.empenhado),
    naturezas: [...nat.values()].filter(n => n.empenhado >= 0.005).sort((a, b) => b.empenhado - a.empenhado),
  };
}

/* ---------- armazenamento das associações em blocos (v6.28) ----------
 * Para gastar o mínimo da cota do Firebase, as associações de um exercício ficam em blocos
 * (assist_assoc/{ano}/blocos/{bloco}), cada um com um mapa OB → associação, e um índice (assist_assoc/{ano}) com a
 * versão de cada bloco. O bloco de uma OB é fixo: a UG e a gestão emitente mais a faixa de 500 do número sequencial
 * (OBs pagas juntas têm números seguidos, então caem no mesmo bloco e uma associação grava poucos documentos).
 * O mesmo cálculo está no Codigo.js e no script de conversão.
 * Num banco relacional, isto vira a tabela assist_associacoes (ob, ano, beneficio, mes_ref, associado_por, associado_em). */
const ASSOC_FAIXA = 500;
function blocoDaOB(ob){
  const m = String(ob).match(/^(\d{11})\d{4}OB(\d{6})$/);
  if(m) return `${m[1]}_${String(Math.floor(Number(m[2]) / ASSOC_FAIXA)).padStart(4, '0')}`;
  let h = 5381; const s = String(ob);                     // OB fora do padrão: um bloco por resto de divisão
  for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  return `00000000000_${String(9000 + h % 100).padStart(4, '0')}`;
}
