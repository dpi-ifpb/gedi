/* ================= Modelo · Integrações (Tesouro Gerencial) =================
 * Regras e cálculos sobre as importações e as linhas já lidas (tg-leitor.js):
 * importação vigente, atribuição às unidades, vínculo NE → demanda e os números de cada aba.
 * Sem tela e sem eventos: recebe dados e devolve dados.
 */
const IG_MANTER_LINHAS = 10;   // importações por relatório e exercício que guardam as linhas
// execuções são grandes e chegam todo dia: guardam-se as linhas das 5 mais recentes; ordens bancárias (com CPF à
// parte), só a vigente e a anterior
const igManter = tipo => ['pagamentos', 'documentos', 'compromissos'].includes(tipo) ? 2 : ['execucao', 'eventos'].includes(tipo) ? 5 : ['contratos', 'contratosId'].includes(tipo) ? 3 : IG_MANTER_LINHAS;

/* ---------------- situação de uma fonte importada (a mesma regra em todas as telas) ----------------
 * A fonte está em dia quando foi conferida hoje: importação nova ou arquivo recebido idêntico ao vigente (sem
 * mudanças, grava conferidoEm na importação vigente). cobreAte: até quando vão os dados do arquivo (AAAA-MM-DD);
 * um arquivo idêntico recebido depois mostra que nada mudou até o dia em que chegou, e a data avança para esse dia.
 * Devolve { situacao: 'hoje' | 'antiga' | 'falta', importadaEm, conferidaEm (só se depois da importação), ultima, ate }. */
function situacaoDaFonte(lote, cobreAte, agora){
  const d = x => !x ? null : x.toDate ? x.toDate() : x instanceof Date ? x : new Date(x);
  if(!lote) return { situacao: 'falta', importadaEm: null, conferidaEm: null, ultima: null, ate: null };
  const imp = d(lote.em), conf0 = d(lote.conferidoEm);
  const conf = conf0 && (!imp || conf0 > imp) ? conf0 : null;
  const ultima = conf || imp;
  const dia = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  const ate = conf && (!cobreAte || dia(conf) > cobreAte) ? dia(conf) : (cobreAte || null);
  return { situacao: ultima && ultima.toDateString() === (agora || new Date()).toDateString() ? 'hoje' : 'antiga', importadaEm: imp, conferidaEm: conf, ultima, ate };
}

/* ---------------- importações ---------------- */
const anosDosLotes = lotes => [...new Set((lotes || []).map(l => l.ano))].sort((a, b) => b - a);
// importação em vigor: a mais recente ativa, com as linhas guardadas
const loteVigenteEm = (lotes, tipo, ano) => (lotes || []).find(l => l.tipo === tipo && l.ano === ano && l.status === 'ativo' && !l.partesDescartadas) || null;
// a que voltaria a valer se esta fosse removida
const loteAnteriorEm = (lotes, l) => (lotes || []).find(x => x.tipo === l.tipo && x.ano === l.ano && x.status === 'ativo' && !x.partesDescartadas && x.id !== l.id) || null;
// importações que deixam de guardar as linhas (fica só o resumo)
const lotesParaDescartar = (lotes, tipo, ano) => (lotes || []).filter(l => l.tipo === tipo && l.ano === ano && !l.partesDescartadas).slice(igManter(tipo));
function diasUteisDesde(iso){
  if(!iso) return null;
  const d = new Date(iso + 'T12:00:00'), hoje = new Date(); hoje.setHours(12, 0, 0, 0);
  let n = 0;
  for(const x = new Date(d); x < hoje; x.setDate(x.getDate() + 1)){ const w = x.getDay(); if(x > d && w !== 0 && w !== 6) n++; }
  return n;
}
// situação de uma importação no histórico: vigente, substituída ou removida
function situacaoDoLote(lotes, l){
  if(l.status === 'removido') return 'removido';
  if(l.status === 'revisao') return 'revisao';
  const v = loteVigenteEm(lotes, l.tipo, l.ano);
  return v && v.id === l.id ? 'vigente' : 'substituida';
}
// execuções e eventos andam juntos: qual dos dois falta ou está em outra data
function situacaoParExecucao(ex, ev){
  if(!ex && !ev) return null;
  if(ex && !ev) return 'falta_eventos';
  if(!ex && ev) return 'falta_execucao';
  return ex.resumo.cobreAte !== ev.resumo.cobreAte ? 'datas' : null;
}
/* ---------------- importação automática ----------------
 * As submissões do Tesouro Gerencial chegam por e-mail (zip com os CSVs) e são lidas pelo mesmo processamento
 * do envio manual. Diferenças fortes em relação à importação vigente não entram direto: ficam aguardando revisão.
 * Agenda: dias da semana (0 = domingo) e horários (HH:MM, horário de Brasília) em que a caixa é verificada. */
const AUTOMATICA_PADRAO = { ativa: false, dias: [1, 2, 3, 4, 5], horarios: ['07:00'] };
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const IG_AUTOMATICA_POR = 'Importação automática';
const LIMITES_REVISAO = { sairamPct: 2, quedaPct: 5 };
// por que uma importação (automática) precisa de revisão antes de valer; [] = pode valer direto
function motivosDeRevisao(tipo, resumo, vigente){
  const m = [];
  if(!vigente) return m;
  const r = resumo || {}, v = vigente.resumo || {};
  const base = v.linhas || 0;
  // compromissos a pagar: a fotografia do dia; os pagos saem todo dia (não é motivo de revisão)
  if(base && r.sairam && tipo !== 'compromissos' && r.sairam / base * 100 > LIMITES_REVISAO.sairamPct)
    m.push(`${r.sairam} linha(s) da importação vigente não vieram (${(r.sairam / base * 100).toFixed(1).replace('.', ',')}%)`);
  const campo = tipo === 'dotacao' ? 'atualizada' : tipo === 'execucao' || tipo === 'eventos' ? 'empenhado' : tipo === 'pagamentos' || tipo === 'documentos' ? 'pago' : null;
  if(campo && v[campo] > 0 && r[campo] != null && (v[campo] - r[campo]) / v[campo] * 100 > LIMITES_REVISAO.quedaPct)
    m.push(`o total ${campo === 'atualizada' ? 'da dotação atualizada' : campo === 'pago' ? 'pago' : 'empenhado'} caiu ${((v[campo] - r[campo]) / v[campo] * 100).toFixed(1).replace('.', ',')}%`);
  if(r.cobreAte && v.cobreAte && r.cobreAte < v.cobreAte) m.push(`os dados vão até ${r.cobreAte.split('-').reverse().join('/')}, antes da vigente (${v.cobreAte.split('-').reverse().join('/')})`);
  return m;
}
// próxima verificação pela agenda (null = desativada ou sem horário)
function proximaVerificacao(agenda, agora){
  const a = agenda || AUTOMATICA_PADRAO;
  if(!a.ativa || !(a.dias || []).length || !(a.horarios || []).length) return null;
  const base = agora ? new Date(agora) : new Date();
  for(let d = 0; d < 8; d++){
    const dia = new Date(base); dia.setDate(base.getDate() + d);
    if(!a.dias.includes(dia.getDay())) continue;
    for(const h of [...a.horarios].sort()){
      const [hh, mm] = h.split(':').map(Number);
      const t = new Date(dia); t.setHours(hh, mm, 0, 0);
      if(t > base) return t;
    }
  }
  return null;
}
// a verificação agendada que vale agora, se houver: local = { data: 'AAAA-MM-DD', diaSemana: 0–6, hhmm: 'HH:MM' } no horário de Brasília.
// A conta do GEDI acorda a cada 15 minutos; cada horário vale por 30 minutos e só roda uma vez (a chave volta e fica gravada).
const TOLERANCIA_AGENDA_MIN = 30;
function janelaDaAgenda(agenda, local){
  const a = agenda || {};
  if(!a.ativa || !(a.dias || []).includes(local.diaSemana)) return null;
  const min = h => { const [x, y] = h.split(':').map(Number); return x * 60 + y; };
  const agora = min(local.hhmm);
  const h = [...(a.horarios || [])].sort().find(x => agora >= min(x) && agora < min(x) + TOLERANCIA_AGENDA_MIN);
  return h ? `${local.data} ${h}` : null;
}
// quem fez a importação (a automática tem identificação própria)
const autorDoLote = l => l.origem === 'automatica' ? IG_AUTOMATICA_POR : (l.criadoPor || '—');

// arquivo lido (prévia) → resumo gravado com a importação
function resumoDaImportacao(p){
  const c = p.conferencia;
  const resumo = { linhas: p.linhas.length, ignoradas: p.ignoradas, cobreAte: p.cobreAte, novas: c.novas.length, alteradas: c.alteradas.length,
    sairam: p.anoNovo ? 0 : c.sairam.length, primeira: !!p.anoNovo, avisos: p.avisos.slice(0, 20) };
  const somaC = k => Math.round(p.linhas.reduce((s, l) => s + (l[k] || 0), 0) * 100) / 100;
  if(p.tipo === 'nc') resumo.documentos = new Set(p.linhas.map(l => l.documento)).size;
  else if(p.tipo === 'execucao'){ resumo.empenhos = p.empenhos; resumo.empenhado = somaC('empenhado'); resumo.liquidado = somaC('liquidado'); resumo.pago = somaC('pago'); resumo.rpPago = Math.round((somaC('rppPago') + somaC('rpnpPago')) * 100) / 100; }
  else if(p.tipo === 'eventos'){ resumo.empenhado = somaC('empenhado'); }
  else if(p.tipo === 'pagamentos'){ resumo.pago = somaC('valor'); resumo.obs = p.obs; resumo.pessoasFisicas = Object.keys(p.privado || {}).length; }
  else if(p.tipo === 'documentos'){ resumo.pago = somaC('valor'); resumo.empenhos = p.empenhos; resumo.documentos = p.nDocs; resumo.porTipo = p.porTipo || {}; resumo.porMes = p.porMes || {}; resumo.comTipoOB = !!p.comTipoOB; }
  else if(p.tipo === 'contratos'){ const x = totaisDaPrevia(p); resumo.contratos = x.contratos; resumo.aExecutar = x.aExecutar; resumo.executado = x.executado; resumo.ultimoMes = p.ultimoMes || 0; }
  else if(p.tipo === 'compromissos'){ Object.assign(resumo, totaisDaPrevia(p)); }
  else if(p.tipo === 'contratosId'){ resumo.contratos = p.contratos; resumo.anos = p.anos || []; resumo.pessoasFisicas = p.pessoasFisicas || 0; }
  else resumo.atualizada = Math.round(p.linhas.reduce((s, l) => s + TG.atualizada(l), 0) * 100) / 100;
  if(p.cruzamento) resumo.divergenciasPar = p.cruzamento.divergencias.length;
  return resumo;
}
// números da prévia de um arquivo, por tipo de relatório
function totaisDaPrevia(p){
  const soma = k => p.linhas.reduce((s, l) => s + (l[k] || 0), 0);
  const contaMov = t => p.linhas.filter(l => l.tipoMov === t && l.empenhado).length;
  if(p.tipo === 'nc') return { documentos: new Set(p.linhas.map(l => l.documento)).size };
  if(p.tipo === 'execucao') return { empenhos: p.empenhos, empenhado: soma('empenhado'), liquidado: soma('liquidado'), pago: soma('pago'), rpPago: soma('rppPago') + soma('rpnpPago') };
  if(p.tipo === 'pagamentos') return { obs: p.obs, pago: soma('valor'), pessoasFisicas: Object.keys(p.privado || {}).length };
  if(p.tipo === 'documentos') return { documentos: p.nDocs, empenhos: p.empenhos, pago: soma('valor'), porTipo: p.porTipo || {} };
  // contratos: saldo no último mês de cada contrato, nas contas "em execução" (…01) e "executados" (…02)
  if(p.tipo === 'contratos'){
    const ult = new Map();
    p.linhas.forEach(l => { const k = `${l.ug}|${l.cc}|${l.conta}`, u = ult.get(k); if(!u || l.mes > u.mes) ult.set(k, l); });
    let aExecutar = 0, executado = 0;
    ult.forEach(l => { if(String(l.conta).endsWith('01')) aExecutar += l.saldo; else if(String(l.conta).endsWith('02')) executado += l.saldo; });
    return { contratos: p.contratos, aExecutar: Math.round(aExecutar * 100) / 100, executado: Math.round(executado * 100) / 100 };
  }
  // v6.51 · compromissos a pagar: total por tipo (líquido, dedução, encargo) e o total do arquivo com as repetições por nota
  if(p.tipo === 'compromissos'){
    const porComp = { L: 0, D: 0, E: 0 };
    p.linhas.forEach(l => { porComp[l.comp] = Math.round(((porComp[l.comp] || 0) + l.valor) * 100) / 100; });
    return { aPagar: Math.round(soma('valor') * 100) / 100, porComp, documentosHabeis: p.documentosHabeis || 0, brutoArquivo: p.brutoArquivo || 0, pessoasFisicas: p.pessoasFisicas || 0 };
  }
  if(p.tipo === 'contratosId') return { contratos: p.contratos, anos: p.anos || [], pessoasFisicas: p.pessoasFisicas || 0 };
  if(p.tipo === 'eventos') return { emissoes: contaMov('emissao'), reforcos: contaMov('reforco'), anulacoes: contaMov('anulacao'), cancelamentosRP: p.linhas.filter(l => l.rppCancelado || l.rpnpCancelado).length };
  return { atualizada: p.linhas.reduce((s, l) => s + TG.atualizada(l), 0) };
}

/* ---------------- pendências de cadastro (UG e UGR) ----------------
 * Cada linha é atribuída a uma unidade pela UG executora (vigente no exercício) ou pela UGR.
 * O que não tem correspondência vira pendência. */
function pendenciasCadastroTG(linhas, ano){
  const ugs = new Map(), ugrs = new Map();
  linhas.forEach(l => {
    if(l.ug && !ugs.has(l.ug)) ugs.set(l.ug, l.ugNome);
    if(l.ugr && !ugrs.has(l.ugr)) ugrs.set(l.ugr, { nome: l.ugrNome, ug: l.ug });
  });
  const r = { semUnidade: [], foraDoAno: [], ugrs: [] };
  ugs.forEach((nome, ug) => {
    const cad = TABELAS.unidades.find(u => u.ug === ug);
    if(!cad) r.semUnidade.push({ ug, nome });
    else if(!vigenteNoAno(cad, ano)) r.foraDoAno.push({ ug, nome, unidade: cad });
  });
  ugrs.forEach((x, ugr) => { if(!TABELAS.ugrs.some(c => c.codigo === ugr) && !TABELAS.unidades.some(u => u.ug === ugr)) r.ugrs.push({ ugr, nome: x.nome, ug: x.ug }); });
  r.total = r.semUnidade.length + r.foraDoAno.length + r.ugrs.length;
  return r;
}
// nome da UG do SIAFI sem o prefixo do IFPB (para sugerir o cadastro)
const nomeLimpoUG = n => toTitleCasePt(String(n || '').replace(/^IFPB\s*-\s*(CAMPUS\s+(AVANCADO\s+)?)?/i, '').trim());

/* ---------------- execuções: atribuição às unidades e vínculo com as demandas ---------------- */
// a que unidade (ou setor) vai cada linha: pela UG executora e pela UGR, no exercício
function atribuicaoTG(ano){
  const cache = new Map();
  return (ug, ugr) => {
    const k = `${ug}|${ugr || ''}`;
    if(!cache.has(k)){
      const x = unidadeDaExecucao(ug, ugr, ano);
      cache.set(k, x.setor ? { chave: `s:${x.setor.codigo}`, nome: `Setor · ${x.setor.nome}`, unidade: x.unidade, setor: x.setor }
        : x.unidade ? { chave: `u:${x.unidade}`, nome: nomeUnidade(x.unidade), unidade: x.unidade }
        : { chave: `g:${ug}`, nome: `UG ${ug} (sem unidade em ${ano})`, unidade: '' });
    }
    return cache.get(k);
  };
}
// NE → demanda: pelo ID do GEDI escrito na descrição da NE ou, sem ele, pelo número do processo
// Demanda ↔ NE. Associação confirmada (d.nes, revista pelo sistêmico) vale primeiro; depois, a automática:
// o ID do GEDI na descrição da NE ou o mesmo processo (de uma só demanda). Associações rejeitadas (d.nesRejeitadas)
// não voltam. Cada ligação diz se está confirmada ou se aguarda revisão.
function vinculosDemandasTG(empenhos){
  const demandas = TABELAS.despesas.filter(d => d.ativo !== false && (d.id || d.idBase));
  const porId = new Map();
  demandas.forEach(d => [d.id, d.idBase].filter(Boolean).forEach(i => porId.set(String(i).toUpperCase(), d)));
  const porProc = new Map();
  demandas.forEach(d => { const k = TG.digitos(d.processo); if(k.length >= 10){ if(!porProc.has(k)) porProc.set(k, []); porProc.get(k).push(d); } });
  const confirmadas = new Map();
  demandas.forEach(d => (d.nes || []).forEach(n => confirmadas.set(n.ne, { demanda: d, n })));
  const rejeitada = (d, ne) => (d.nesRejeitadas || []).includes(ne);
  const neParaDemanda = new Map(), demandaParaNEs = new Map();
  empenhos.forEach(e => {
    let d = null, via = '', confirmada = false;
    const c = confirmadas.get(e.ne);
    if(c){ d = c.demanda; via = 'associação confirmada'; confirmada = true; }
    if(!d) for(const id of TG.idsGediDe(e.descricao)){
      const x = porId.get(id) || porId.get(id.split('.').slice(0, 4).join('.'));
      if(x && !rejeitada(x, e.ne)){ d = x; via = 'ID na descrição da NE'; break; }
    }
    if(!d){
      const lista = (porProc.get(TG.digitos(e.processo)) || []).filter(x => !rejeitada(x, e.ne));
      if(lista.length === 1){ d = lista[0]; via = 'mesmo processo'; }
      else if(lista.length > 1){ neParaDemanda.set(e.ne, { ambiguas: lista }); return; }
    }
    if(d){
      neParaDemanda.set(e.ne, { demanda: d, via, confirmada });
      if(!demandaParaNEs.has(d.docId)) demandaParaNEs.set(d.docId, []);
      demandaParaNEs.get(d.docId).push(e);
    }
  });
  return { neParaDemanda, demandaParaNEs };
}

/* ---------------- revisão das associações demanda ↔ empenho ---------------- */
// associações encontradas automaticamente que ainda não foram revistas: [{ e, d, via }] (só demandas priorizadas)
function associacoesParaRevisar(empenhos){
  const { neParaDemanda } = vinculosDemandasTG(empenhos);
  const porNE = new Map(empenhos.map(e => [e.ne, e]));
  const lista = [];
  neParaDemanda.forEach((v, ne) => { if(v.demanda && !v.confirmada && v.demanda.status === 'deferida') lista.push({ e: porNE.get(ne), d: v.demanda, via: v.via }); });
  return lista.sort((a, b) => String(a.d.id).localeCompare(String(b.d.id)) || a.e.ne.localeCompare(b.e.ne));
}
// o que precisa de ajuste no fluxo demanda ↔ execução de uma demanda priorizada: [{ tipo, texto }]
// porNE = Map(ne → empenho do exercício, com o empenhado atual)
function ajustesDaDemanda(d, porNE){
  const out = [];
  const nes = d.nes || [];
  let associado = 0;
  nes.forEach(n => {
    const e = porNE.get(n.ne);
    if(!e){ out.push({ tipo: 'ne', texto: `${TG.numeroCurtoNE(n.ne)} não está na execução importada` }); return; }
    associado += e.empenhado;
    if(Math.abs(e.empenhado - n.valor) >= 0.005) out.push({ tipo: 'ne', ne: n.ne, texto: `${TG.numeroCurtoNE(n.ne)} era ${fmtBRL(n.valor)} na associação, agora ${fmtBRL(e.empenhado)}` });
  });
  if(nes.length && associado - d.valor >= 0.005) out.push({ tipo: 'valor', texto: `empenhado associado (${fmtBRL(associado)}) acima do valor da demanda (${fmtBRL(d.valor)})` });
  if(precisaDistribuir(d)){
    const soma = somaDistribuicao(d);
    if(!soma) out.push({ tipo: 'distribuicao', texto: 'distribuição por unidade beneficiada pendente' });
    else if(nes.length && Math.abs(soma - associado) >= 0.005) out.push({ tipo: 'distribuicao', texto: `distribuição (${fmtBRL(soma)}) diferente do empenhado associado (${fmtBRL(associado)})` });
  }
  return out;
}
// valores de execução por linha (exercício e restos a pagar)
const EXEC_SOMAS = ['empenhado', 'liquidado', 'pago', 'rpInscrito', 'rpCancelado', 'rpPago'];
function somarExecucao(t, l){
  t.empenhado += l.empenhado || 0; t.liquidado += l.liquidado || 0; t.pago += l.pago || 0;
  t.rpInscrito += (l.rppInscrito || 0) + (l.rppReinscrito || 0) + (l.rpnpInscrito || 0) + (l.rpnpReinscrito || 0);
  t.rpCancelado += (l.rppCancelado || 0) + (l.rpnpCancelado || 0);
  t.rpPago += (l.rppPago || 0) + (l.rpnpPago || 0);
  // restos a pagar não pagos (de anos anteriores): a pagar (processados e não processados já liquidados) e a liquidar
  t.rpAPagar += (l.rppInscrito || 0) + (l.rppReinscrito || 0) - (l.rppCancelado || 0) - (l.rppPago || 0) + (l.rpnpLiquidado || 0) - (l.rpnpPago || 0);
  t.rpALiquidar += (l.rpnpInscrito || 0) + (l.rpnpReinscrito || 0) - (l.rpnpCancelado || 0) - (l.rpnpLiquidado || 0);
  return t;
}
const execucaoVazia = () => ({ empenhado: 0, liquidado: 0, pago: 0, rpInscrito: 0, rpCancelado: 0, rpPago: 0, rpAPagar: 0, rpALiquidar: 0 });

/* ---------------- tela Dotações ---------------- */
// f = { todas, acao, tipoTempo }; nc = linhas de créditos (ou null)
function modeloDotacao(linhas, nc, f){
  const acomp = l => f.todas || TG.RP_ACOMPANHADOS.includes(l.rp);
  const visiveis = linhas.filter(l => acomp(l) && (!f.acao || l.acao === f.acao));
  // setorial = UG que guarda a dotação (a Reitoria)
  const ugSet = Object.entries(linhas.reduce((m, l) => (m[l.ug] = (m[l.ug] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1])[0];
  const desc = nc ? TG.descentralizadoPelaSetorial(nc, ugSet ? ugSet[0] : '') : null;
  const tot = { inicial: 0, suplementar: 0, outros: 0, cancelada: 0, atualizada: 0, indisponivel: 0, descentralizado: 0, saldo: 0 };
  const grupos = TG.resumoDotacao(visiveis).map(g => {
    const outros = (g.especial || 0) + (g.extraordinaria || 0);
    const d = desc ? (desc.get(`${g.acao}|${g.po}|${g.rp}`) || 0) : null;
    const saldo = d === null ? null : g.atualizada - g.indisponivel - d;
    tot.inicial += g.inicial; tot.suplementar += g.suplementar; tot.outros += outros; tot.cancelada += g.cancelada;
    tot.atualizada += g.atualizada; tot.indisponivel += g.indisponivel; if(d !== null){ tot.descentralizado += d; tot.saldo += saldo; }
    // o indisponível por tipo (bloqueio e cancelamento juntos: bloqueio para remanejamento)
    const t = g.indisponivelPorTipo, partes = [];
    Object.entries(t).forEach(([k, val]) => { if(Math.abs(val) >= 0.005 && k !== 'cancelamento' && k !== 'bloqueio') partes.push({ rotulo: TG.TIPOS_EVENTO[k].toLowerCase(), valor: val }); });
    const bloq = (t.bloqueio || 0) + (t.cancelamento || 0);
    if(Math.abs(bloq) >= 0.005) partes.push({ rotulo: 'bloqueio para remanejamento', valor: bloq });
    return { ...g, outros, descentralizado: d, saldo, indisponivelPartes: partes };
  });
  const linhaTempo = linhas.filter(l => acomp(l) && (!f.acao || l.acao === f.acao)
      && !['detalhamento', 'pre_empenho'].includes(l.tipoEvento) && (!f.tipoTempo || l.tipoEvento === f.tipoTempo))
    .sort((a, b) => b.dia.localeCompare(a.dia) || a.acao.localeCompare(b.acao));
  const acoes = [...new Set(linhas.filter(acomp).map(l => l.acao))].sort();
  return { grupos, tot, comDescentralizado: !!desc, linhaTempo, acoes };
}

/* ---------------- tela Créditos ---------------- */
// f = { acao, ug, externos }; vis = unidades visíveis (null = todas)
// f = { acao, rp, mes ('01'…'12'), ug, externos }. Além do crédito por UG no ano, o crédito líquido de cada UG mês a mês
// (pelo dia de emissão da NC) — com o filtro de RP, mostra o que cada unidade recebeu de RP 2, de emendas etc. e quando.
function modeloNC(linhas, f, ano, vis){
  const doMes = l => String(l.dia || '').slice(5, 7);
  const filtroSemMes = l => (!f.acao || l.acao === f.acao) && (!f.rp || String(l.rp) === f.rp) && (f.externos || !TG.ehOutroOrgao(l)) && (vis === null || vis.includes(unidadeDaExecucao(l.ug, l.ugr, ano).unidade));
  const filtro = l => filtroSemMes(l) && (!f.mes || doMes(l) === f.mes);
  const rotulo = u => {
    const x = unidadeDaExecucao(u.ug, u.ugr, ano);
    if(u.ugr){
      if(x.ugr && x.ugr.tipo === 'unidade') return `UGR ${u.ugr} → ${nomeUnidade(x.unidade)}`;
      if(x.setor) return `UGR ${u.ugr} · setor ${x.setor.nome}`;
      return `UGR ${u.ugr}${x.ugr ? '' : ' (sem cadastro)'}`;
    }
    const cad = TABELAS.unidades.find(c => c.ug === u.ug);
    return x.unidade ? `${u.ug} · ${nomeUnidade(x.unidade)}` : cad ? `${u.ug} · ${cad.nome} (fora do IFPB em ${ano})` : `${u.ug} · sem unidade cadastrada`;
  };
  // listas em ordem alfabética do nome da unidade
  const nomeOrd = u => { const x = unidadeDaExecucao(u.ug, u.ugr, ano); return String((x.unidade && nomeUnidade(x.unidade)) || u.rotulo.split(' · ')[1] || u.rotulo); };
  const alfabetica = (a, b) => nomeOrd(a).localeCompare(nomeOrd(b), 'pt-BR') || a.rotulo.localeCompare(b.rotulo, 'pt-BR');
  const porUG = TG.creditoPorUG(linhas, { filtro }).map(u => ({ ...u, rotulo: rotulo(u) })).sort(alfabetica);
  const tot = porUG.reduce((t, u) => { ['provisaoRecebida', 'destaqueRecebido', 'provisaoConcedida', 'destaqueConcedido', 'liquido'].forEach(k => t[k] += u[k]); return t; },
    { provisaoRecebida: 0, destaqueRecebido: 0, provisaoConcedida: 0, destaqueConcedido: 0, liquido: 0 });
  const docs = f.ug ? linhas.filter(l => `${l.ug}|${l.ugr || ''}` === f.ug && filtro(l)).sort((a, b) => b.dia.localeCompare(a.dia) || a.documento.localeCompare(b.documento)) : [];
  // crédito líquido por UG e mês (recebido − concedido), sem o filtro de mês: a tabela mostra o ano todo
  const meses = [...new Set(linhas.filter(filtroSemMes).map(doMes).filter(Boolean))].sort();
  const porMes = new Map();
  linhas.filter(filtroSemMes).forEach(l => {
    const k = `${l.ug}|${l.ugr || ''}`, m = doMes(l);
    if(!porMes.has(k)) porMes.set(k, {});
    const x = porMes.get(k);
    x[m] = (x[m] || 0) + (TG.ehRecebido(l.conta) ? l.valor : -l.valor);
  });
  const totMes = {};
  porMes.forEach(x => Object.keys(x).forEach(m => { totMes[m] = (totMes[m] || 0) + x[m]; }));
  return { porUG, tot, docs, ugSel: porUG.find(u => u.chave === f.ug) || null, acoes: [...new Set(linhas.map(l => l.acao))].sort(),
    rps: [...new Set(linhas.map(l => String(l.rp)).filter(r => r && r !== 'undefined'))].sort(), meses, porMes, totMes,
    // UGs que aparecem na tabela por mês (com algum valor no ano, mesmo fora do mês escolhido)
    porUGAno: TG.creditoPorUG(linhas, { filtro: filtroSemMes }).map(u => ({ ...u, rotulo: rotulo(u) })).sort(alfabetica) };
}

/* ---------------- telas Execuções e Empenhos ---------------- */
/* v6.43 · filtros por pergunta, combináveis (antes, um seletor só, "Empenhos", e "Incluir RP 0 e RP 1"):
 *   anos: anos dos empenhos (lista; 'rp' = todos os restos a pagar; vazia = todos) — padrão: o exercício
 *   saldo: '' | 'liquidar' (saldo do empenho > 0) | 'pagar' (liquidado − pago > 0) | 'algum' (um dos dois) | 'sem' (nenhum)
 *   mov: '' | 'ultimo' | '7dias' (o painel de movimentos por dia)
 *   demanda: '' | 'sim' | 'nao' (ligados a demandas do GEDI)
 *   origem: lista — 'ifpb' (orçamento do IFPB, sem emendas), 'emendas' (RP 6 a 9), 'outros' (outros órgãos: TED e destaques,
 *     pela UO do crédito, campo padronizado) ou 'uo:26xxx' (um órgão); vazia = todas
 *   rps: resultados primários (lista; padrão TG.RP_ACOMPANHADOS). Vale para o orçamento do IFPB; créditos de outros órgãos
 *     entram com qualquer RP, como no Panorama.
 * Linha (totais das Execuções): rps e origem. Empenho (lista dos Empenhos e movimentos): também anos, saldo e demanda. */
const IG_ORIGENS = { ifpb: 'Orçamento do IFPB (sem emendas)', emendas: 'Emendas parlamentares (RP 6 a 9)', outros: 'Outros órgãos (TED e destaques)' };
const IG_ORIGENS_CHIP = { ifpb: 'IFPB', emendas: 'Emendas', outros: 'Outros órgãos' };
const IG_RP_NOMES = { '0': 'Financeira', '1': 'Primária obrigatória', '2': 'Primária discricionária', '3': 'PAC / Novo PAC', '6': 'Emendas individuais', '7': 'Emendas de bancada', '8': 'Emendas de comissão', '9': 'Emendas de relator' };
const igUoDe = uo => uo || '26417';
const igOrigemDe = (uo, rp) => igUoDe(uo) !== '26417' ? 'outros' : ['6', '7', '8', '9'].includes(String(rp)) ? 'emendas' : 'ifpb';
const igRpsDe = f => Array.isArray(f.rps) ? f.rps : f.todas ? null : TG.RP_ACOMPANHADOS;   // f.todas: compatibilidade
// v6.48 · Unidade ou setor: uma lista (mais de uma unidade); aceita o valor antigo, um texto só
const igUnidadesDe = f => Array.isArray(f.unidade) ? f.unidade : f.unidade ? [f.unidade] : [];
const igUnidadeEm = (f, chave) => { const u = igUnidadesDe(f); return !u.length || u.includes(chave); };
function igLinhaPassa(f, uo, rp){
  const o = igOrigemDe(uo, rp), rps = igRpsDe(f);
  if(o !== 'outros' && rps && rps.length && !rps.includes(String(rp))) return false;
  const og = f.origem || [];
  return !og.length || og.includes(o) || og.includes('uo:' + igUoDe(uo));
}
// v6.46 · a unidade do empenho, pela UG executora e pela UGR (como nas Execuções), em nome curto: "Reitoria",
// "João Pessoa", "Projetos de Extensão" (setor) ou "UG 158xxx" (sem unidade no exercício). Na tela, a coluna mostra o
// código da UGR (sem UGR, o da UG) e o nome vai na dica; no PDF, "código - nome". Coluna "Unidade", porque o código
// ora é de UGR, ora de UG. Nome da UGR: o do cadastro de dados básicos ou, sem cadastro, o do relatório do TG.
function igUnidadeEmp(e, atrib){
  const a = atrib(e.ug, e.ugr), uni = igUnidadeCurta(a);
  if(e.ugr && e.ugr !== e.ug){
    const cad = (TABELAS.ugrs || []).find(c => c.codigo === e.ugr);
    const nome = String((cad && cad.nome) || e.ugrNome || uni).replace(/^UGR\s*[-–]\s*/i, '').trim() || uni;   // sem o prefixo "UGR - " do SIAFI
    return { uniCod: e.ugr, uniNome: nome, uniDica: `UGR ${e.ugr} · ${nome}${nome !== uni ? ` · unidade: ${uni}` : ''}` };
  }
  return { uniCod: e.ug, uniNome: uni, uniDica: `UG ${e.ug} · ${uni} · o empenho não tem UGR` };
}
const igUnidadeCurta = a => a.setor ? a.setor.nome : a.unidade ? nomeUnidadeCurto(a.nome) : a.nome.replace(/\s*\(.*$/, '');
// v6.44 · os valores das colunas da lista de Empenhos (e do PDF): no exercício, empenhado/liquidado/pago do ano; em restos
// a pagar, o inscrito, o liquidado e o pago dos restos a pagar no ano
const igValoresEmp = e => e.exercicio
  ? { empenhado: e.empenhado, liquidado: e.liquidado, pago: e.pago, saldo: e.saldoNE, aPagar: e.aPagarNE }
  : { empenhado: e.rpInscrito, liquidado: e.rpnpLiquidado, pago: e.rpPago, saldo: e.saldoNE, aPagar: e.aPagarNE };
function igEmpenhoPassa(f, e, vinc, ano){
  const anos = f.anos || [];
  if(anos.length && !(anos.includes(String(e.anoNE)) || (anos.includes('rp') && e.anoNE !== ano))) return false;
  const liq = Math.abs(e.saldoNE || 0) >= 0.005, pag = Math.abs(e.aPagarNE || 0) >= 0.005;
  if(f.saldo === 'liquidar' && !liq) return false;
  if(f.saldo === 'pagar' && !pag) return false;
  if(f.saldo === 'algum' && !(liq || pag)) return false;
  if(f.saldo === 'sem' && (liq || pag)) return false;
  if(f.demanda){ const tem = !!(vinc.neParaDemanda.get(e.ne) || {}).demanda; if(f.demanda === 'sim' ? !tem : tem) return false; }
  return true;
}
// f = { anos, saldo, mov, demanda, origem, rps, unidade, acao, busca, ne }; vis = unidades visíveis (null = todas)
// f.acao: lista de ações (cumulativa, v6.39.3); vazia = todas. Um código solto (texto) também vale.
const igAcaoEm = (f, a) => { const v = f.acao; return !v || !v.length || (Array.isArray(v) ? v.includes(a) : v === a); };
function modeloExecucao(linhas, f, ano, vis){
  const atrib = atribuicaoTG(ano);
  const base = linhas.filter(l => igLinhaPassa(f, l.uo, l.rp) && (vis === null || vis.includes(atrib(l.ug, l.ugr).unidade)));
  // por unidade (antes do filtro de unidade, para a tabela de unidades)
  const porGrupo = new Map();
  base.filter(l => igAcaoEm(f, l.acao)).forEach(l => {
    const a = atrib(l.ug, l.ugr);
    if(!porGrupo.has(a.chave)) porGrupo.set(a.chave, { ...a, ...execucaoVazia() });
    somarExecucao(porGrupo.get(a.chave), l);
  });
  const ordem = g => g.chave === 'u:RE' ? 0 : g.chave.startsWith('u:') ? 1 : g.chave.startsWith('s:') ? 2 : 3;
  const grupos = [...porGrupo.values()].sort((a, b) => ordem(a) - ordem(b) || a.nome.localeCompare(b.nome));
  // filtros de linha → empenhos
  const filtradas = base.filter(l => igAcaoEm(f, l.acao) && igUnidadeEm(f, atrib(l.ug, l.ugr).chave));
  const tot = filtradas.reduce(somarExecucao, execucaoVazia());
  const todosEmp = TG.resumoEmpenhos(linhas, ano);
  const vinc = vinculosDemandasTG([...todosEmp.values()]);
  const termo = TG.norm(f.busca || '');
  let empenhos = [...TG.resumoEmpenhos(filtradas, ano).values()].filter(e => {
    if(!igEmpenhoPassa(f, e, vinc, ano)) return false;
    if(termo && !TG.norm(`${e.ne} ${TG.numeroCurtoNE(e.ne)} ${e.processo} ${e.favorecido} ${e.favorecidoNome} ${e.descricao} ${[...e.naturezas].join(' ')}`).includes(termo)) return false;
    return true;
  });
  const nEmp = empenhos.length;
  // com um filtro de saldo, os maiores saldos primeiro
  const porSaldo = f.saldo === 'liquidar' ? e => e.saldoNE : f.saldo === 'pagar' ? e => e.aPagarNE : f.saldo === 'algum' ? e => (e.saldoNE || 0) + (e.aPagarNE || 0) : null;
  empenhos.sort(porSaldo ? (a, b) => porSaldo(b) - porSaldo(a) : (a, b) => (b.exercicio - a.exercicio) || (b.exercicio ? b.empenhado - a.empenhado : b.rpSaldo - a.rpSaldo));
  // v6.44: a lista inteira (para o PDF) e o total dos filtros; a tela mostra os 200 maiores
  const lista = empenhos.map(e => ({ ...e, saldo: e.saldoNE,   /* v6.41: saldo do empenho (valor − cancelado − liquidado), como no SIAFI */ vinculo: vinc.neParaDemanda.get(e.ne) || null, v: igValoresEmp(e), uni: igUnidadeCurta(atrib(e.ug, e.ugr)), ...igUnidadeEmp(e, atrib) }));
  const totalEmp = lista.reduce((t, e) => { Object.keys(t).forEach(k => { t[k] += e.v[k] || 0; }); return t; }, { empenhado: 0, liquidado: 0, pago: 0, saldo: 0, aPagar: 0 });
  empenhos = lista.slice(0, 200);
  // opções dos filtros: anos dos empenhos, órgãos de origem e resultados primários presentes na importação
  const anosNE = [...new Set([...todosEmp.values()].map(e => e.anoNE).filter(Boolean))].sort((a, b) => b - a);
  const rpsDados = [...new Set(linhas.map(l => String(l.rp || '')).filter(Boolean))].sort();
  return { grupos, tot, empenhos, lista, totalEmp, nEmp, acoes: [...new Set(base.map(l => l.acao))].sort(), todosEmp, vinc, atrib, anosNE, rpsDados };
}
/* ---------------- movimentos dos empenhos por dia (v6.30) ----------------
 * O que mudou no empenhado em um dia ou numa janela de até 7 dias: emissões, reforços e anulações (e cancelamentos de
 * restos a pagar, que não mexem no saldo a empenhar do exercício). Usa as mesmas importações da tela Empenhos (execuções
 * e eventos), já lidas: nenhuma leitura a mais no banco. Sem o relatório de eventos, o movimento sai pelo sinal do empenhado.
 * f = IG.ex: mov 'ultimo'|'7dias', dia (um dia da janela) e os demais filtros (igLinhaPassa, igEmpenhoPassa); m = modeloExecucao(...) */
const MOV_MAX_DIAS = 7;
const movDia = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// janela: o último dia com movimento (para os filtros) ou os 7 dias até ele
function janelaMovimentos(periodo, ultimo){
  if(!ultimo) return { de: '', ate: '' };
  return { de: periodo === '7dias' ? movDia(ultimo, -(MOV_MAX_DIAS - 1)) : ultimo, ate: ultimo };
}
function modeloMovimentos(linhas, ev, f, ano, vis, m){
  const fonte = ev || linhas;   // sem eventos: o empenhado das execuções, pelo sinal
  const termo = TG.norm(f.busca || '');
  const textoNE = new Map();    // busca: o texto de cada empenho, montado uma vez
  // 1ª passada: só as linhas com movimento que passam nos filtros (unidade, ação, busca); o "último dia" é o delas
  let ultimo = '';
  const passam = [];
  fonte.forEach(l => {
    if(!(l.empenhado || l.rppCancelado || l.rpnpCancelado)) return;
    const e = m.todosEmp.get(l.ne);
    if(e && (!igLinhaPassa(f, e.uo, e.rp) || !igEmpenhoPassa(f, e, m.vinc, ano))) return;
    if(!igAcaoEm(f, e ? e.acao : '')) return;
    const a = m.atrib(e ? e.ug : l.ne.slice(0, 6), e ? e.ugr : '');
    if(vis !== null && !vis.includes(a.unidade)) return;
    if(!igUnidadeEm(f, a.chave)) return;
    if(termo){
      if(!e) return;
      if(!textoNE.has(l.ne)) textoNE.set(l.ne, TG.norm(`${e.ne} ${TG.numeroCurtoNE(e.ne)} ${e.processo} ${e.favorecido} ${e.favorecidoNome} ${e.descricao} ${[...e.naturezas].join(' ')}`));
      if(!textoNE.get(l.ne).includes(termo)) return;
    }
    passam.push([l, e, a]);
    if(l.dia > ultimo) ultimo = l.dia;
  });
  const jan = janelaMovimentos(f.mov, ultimo);
  const movs = [];
  if(jan.de) passam.forEach(([l, e, a]) => {
    if(l.dia < jan.de || l.dia > jan.ate) return;
    const base = { dia: l.dia, ne: l.ne, e, unidade: a.nome };
    if(l.empenhado){
      const tipo = ev ? l.tipoMov : (l.empenhado > 0 ? 'outro' : 'anulacao');
      const nome = !ev ? (l.empenhado > 0 ? 'Empenho (sem o relatório de eventos)' : 'Anulação (sem o relatório de eventos)') : tipo === 'outro' ? (l.eventoNome || 'Evento ainda não classificado') : TG.TIPOS_MOV_EMPENHO[tipo];
      movs.push({ ...base, tipo, nome, evento: l.evento || '', valor: l.empenhado, campo: 'empenhado' });
    }
    const canc = (l.rppCancelado || 0) + (l.rpnpCancelado || 0);
    if(canc) movs.push({ ...base, tipo: 'cancelamento_rp', nome: TG.TIPOS_MOV_EMPENHO.cancelamento_rp, evento: l.evento || '', valor: -canc, campo: 'rp' });
  });
  // dias da janela (mesmo os sem movimento), do mais recente ao mais antigo
  const dias = [];
  if(jan.de) for(let d = jan.ate; d >= jan.de; d = movDia(d, -1)) dias.push({ dia: d, empenhado: 0, n: 0 });
  const porDia = new Map(dias.map(x => [x.dia, x]));
  movs.forEach(x => { const d = porDia.get(x.dia); d.n++; if(x.campo === 'empenhado') d.empenhado += x.valor; });
  // um dia escolhido dentro da janela
  const dia = f.dia && porDia.has(f.dia) ? f.dia : '';
  const lista = dia ? movs.filter(x => x.dia === dia) : movs;
  const resumo = { variacao: 0, emissao: { n: 0, v: 0 }, reforco: { n: 0, v: 0 }, anulacao: { n: 0, v: 0 }, outros: { n: 0, v: 0 }, cancRP: { n: 0, v: 0 }, empenhos: new Set(lista.map(x => x.ne)).size };
  lista.forEach(x => {
    if(x.campo === 'rp'){ resumo.cancRP.n++; resumo.cancRP.v += x.valor; return; }
    resumo.variacao += x.valor;
    const k = ['emissao', 'reforco', 'anulacao'].includes(x.tipo) ? x.tipo : 'outros';
    resumo[k].n++; resumo[k].v += x.valor;
  });
  // do mais recente; no dia, os maiores valores primeiro
  lista.sort((a, b) => b.dia.localeCompare(a.dia) || Math.abs(b.valor) - Math.abs(a.valor));
  return { ultimo, ...jan, dias, dia, movs: lista, resumo, semEventos: !ev };
}
// um empenho: linha do tempo, unidade e demanda ligada
function detalheNE(ne, linhas, ev, ano, m){
  const e = m.todosEmp.get(ne);
  if(!e) return null;
  return { ne, e, ano, tl: TG.linhaDoTempoNE(ne, linhas, ev, ano), unidade: m.atrib(e.ug, e.ugr), vinculo: m.vinc.neParaDemanda.get(ne) || null };
}

/* ================= Restos a pagar parados com empenho novo (v6.47) =================
 * Um resto a pagar (empenho de ano anterior) está "parado com empenho novo" quando:
 *   1. tem saldo a liquidar (inscrito − cancelado − liquidado) e nenhuma liquidação no exercício;
 *   2. há empenho do exercício, já com liquidação, com as mesmas características: o mesmo favorecido (CNPJ/CPF), a mesma
 *      UG executora, a mesma natureza da despesa, a mesma ação e o MESMO PROCESSO (o critério mais rigoroso: evita juntar,
 *      por exemplo, obras diferentes do mesmo fornecedor).
 * Só campos padronizados do relatório Execuções (correlações diretas). É um indício a verificar, não uma conclusão.
 * Resultados primários e origens como o padrão dos Empenhos (acompanhados; outros órgãos com qualquer RP).
 * rpParados(empenhos (TG.resumoEmpenhos), ano, atrib) → { grupos: [...], n, saldo, fornecedores, novos, liquidadoNovos } */
const rpProcesso = e => TG.digitos(e.processo || '');
const rpChave = e => [e.favorecido, e.ug, e.natureza, e.acao, rpProcesso(e)].join('|');
function rpParados(empenhos, ano, atrib){
  const f = { rps: TG.RP_ACOMPANHADOS, origem: [] };
  const ok = e => e.favorecido && rpProcesso(e).length >= 10 && igLinhaPassa(f, e.uo, e.rp);
  const novos = new Map();
  empenhos.forEach(e => { if(e.exercicio && ok(e) && (e.liquidado || 0) >= 0.005){ const k = rpChave(e); if(!novos.has(k)) novos.set(k, []); novos.get(k).push(e); } });
  const grupos = new Map();
  empenhos.forEach(e => {
    if(e.exercicio || !ok(e) || (e.saldoNE || 0) < 0.005 || Math.abs(e.rpnpLiquidado || 0) >= 0.005) return;
    const k = rpChave(e), nv = novos.get(k); if(!nv) return;
    if(!grupos.has(k)){
      const u = igUnidadeEmp(e, atrib);
      grupos.set(k, { chave: k, favorecido: e.favorecido, favorecidoNome: e.favorecidoNome || '', ug: e.ug, natureza: e.natureza, naturezaNome: e.naturezaNome || '', acao: e.acao, processo: e.processo,
        unidade: atrib(e.ug, e.ugr).unidade || '', uniCod: u.uniCod, uniDica: u.uniDica, parados: [], novos: nv.slice().sort((a, b) => b.liquidado - a.liquidado) });
    }
    grupos.get(k).parados.push(e);
  });
  const lista = [...grupos.values()].map(g => ({ ...g,
    parados: g.parados.sort((a, b) => b.saldoNE - a.saldoNE),
    saldo: g.parados.reduce((s, e) => s + e.saldoNE, 0),
    liquidadoNovos: g.novos.reduce((s, e) => s + (e.liquidado || 0), 0) })).sort((a, b) => b.saldo - a.saldo);
  return { grupos: lista, n: lista.reduce((s, g) => s + g.parados.length, 0), saldo: lista.reduce((s, g) => s + g.saldo, 0),
    fornecedores: new Set(lista.map(g => g.favorecido)).size, novos: lista.reduce((s, g) => s + g.novos.length, 0),
    liquidadoNovos: lista.reduce((s, g) => s + g.liquidadoNovos, 0) };
}

/* v6.51.1 · virada do ano: relatórios do Tesouro Gerencial filtrados pelo ano (Ano Lançamento, exercício…) que ainda
 * trazem o ano anterior. Pendente = o tipo tem importação ativa do ano anterior e nenhuma do ano novo. As identificações
 * de contratos (vários anos por arquivo) ficam pendentes enquanto o ano novo não estiver entre os anos do arquivo.
 * Compromissos a pagar não têm filtro de ano. */
const TG_FILTRO_ANO = {
  dotacao: 'o ano do lançamento', nc: 'o ano de emissão', execucao: 'o ano do lançamento', eventos: 'o ano do lançamento',
  pagamentos: 'o ano do lançamento', documentos: 'o ano do lançamento', contratos: 'o exercício', contratosId: 'acrescentar o ano à lista de anos',
};
function tgRelatoriosDoAnoNovo(lotes, ano){
  const ativos = (lotes || []).filter(l => l.status === 'ativo' && !l.partesDescartadas);
  const anosDe = l => l.tipo === 'contratosId' && ((l.resumo || {}).anos || []).length ? l.resumo.anos.map(Number) : [Number(l.ano)];
  return Object.keys(TG_FILTRO_ANO).filter(t => {
    const ls = ativos.filter(l => l.tipo === t);
    return ls.some(l => anosDe(l).includes(ano - 1)) && !ls.some(l => anosDe(l).some(a => a >= ano));
  }).map(t => ({ tipo: t, nome: (TG.RELATORIOS_TG[t] || {}).nome || t, filtro: TG_FILTRO_ANO[t] }));
}
