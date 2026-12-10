/* ================= Assistência Estudantil — regras puras =================
 * Base: os pagamentos (ordens bancárias, modelo/pagamentos.js) das ações configuradas em Administração →
 * Configurações (hoje 21IH, 21IV e 2994), só a pessoas físicas (CPF): são os benefícios pagos a estudantes.
 * Cada OB é associada pelo gestor da assistência a um benefício (código do MEC) e a um mês de referência — que pode
 * não ser o mês do pagamento. A observação da OB é o que o gestor usa para reconhecer o benefício: OBs com a mesma
 * observação (na mesma ação) costumam ser do mesmo benefício, então a associação é feita por grupo.
 * assoc: Map(OB → { beneficio, mesRef: 'AAAA-MM', associadoPor, associadoEm })
 */
const ASSIST_ACOES_PADRAO = ['21IH', '21IV', '2994'];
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
function panoramaAssistencia(linhas, assoc, unidadeDe, beneficios){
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
  return {
    total, estudantes: est.size, pagamentos: obs.size, assocValor, assocPct: total ? assocValor / total * 100 : 0, pendentes: linhas.length - assocN,
    porUnidade: [...porUni.values()].map(x => ({ unidade: x.unidade, estudantes: x.est.size, valor: x.valor, assocPct: x.valor ? x.assoc / x.valor * 100 : 0 })).sort((a, b) => b.valor - a.valor),
    porMes: [...porMes.values()].sort((a, b) => a.mes - b.mes).map(x => ({ mes: x.mes, estudantes: x.est.size, valor: x.valor, media: x.est.size ? x.valor / x.est.size : 0 })),
    porBeneficio: [...porBen.values()].map(x => ({ beneficio: x.beneficio, nome: x.beneficio ? nomeBen(x.beneficio) : 'Ainda sem benefício', estudantes: x.est.size, valor: x.valor }))
      .sort((a, b) => (a.beneficio ? 0 : 1) - (b.beneficio ? 0 : 1) || b.valor - a.valor),
  };
}
