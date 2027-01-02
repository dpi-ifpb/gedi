/* ================= Compromissos a pagar — regras (v6.51) =================
 * Funções puras sobre as linhas do lote "compromissos" (tg-leitor.js): grupo de cada compromisso, situação do
 * vencimento, resumo para os cartões, a parte de cada empenho (com o rateio das deduções de documentos com vários
 * empenhos) e a conferência com o liquidado a pagar da execução.
 * Compromisso: comp L = líquido (vai ao credor), D = dedução (retenção), E = encargo (patronal).
 */
const CP_COMP = { L: 'Líquido ao credor', D: 'Retenção (dedução)', E: 'Encargo patronal' };
const CP_REAL = { OB: 'Ordem bancária', DF: 'DARF', DR: 'DAR', GR: 'GRU', GP: 'GPS', NS: 'Nota de sistema' };
// grupos da tela, na ordem dos cartões
const CP_GRUPOS = [
  { id: 'fornecedores', nome: 'Fornecedores e despesas', nota: 'Líquido a pagar a empresas, órgãos e demais credores' },
  { id: 'pf', nome: 'Estudantes e pessoas físicas', nota: 'Bolsas, auxílios, diárias e indenizações (sem nome; CPF mascarado)' },
  { id: 'retencoes', nome: 'Retenções e encargos', nota: 'Tributos e consignações retidos e encargos a recolher (fora da folha)' },
  { id: 'folha', nome: 'Folha de pagamento', nota: 'Líquido, retenções e encargos dos documentos de folha (FL)' },
  { id: 'regularizacoes', nome: 'Regularizações', nota: 'OB cancelada, devoluções e limite de saque: sem empenho' },
  { id: 'antigos', nome: 'Pendências de anos anteriores', nota: 'Documentos emitidos há mais de um exercício' },
];
const CP_GRUPO_NOME = Object.fromEntries(CP_GRUPOS.map(g => [g.id, g.nome]));
const cpTipoDH = l => String(l.dh || '').slice(15, 17);
const cpPF = l => /^\*\*\*/.test(l.credor || '');
// situações de regularização (OB cancelada, estorno, aporte/desaporte de limite de saque)
const cpRegularizacao = l => /^(PSO0(02|23|46)|PSO1\d\d|EST|APO|DPO)/.test(l.sit || '');
function cpGrupo(l, ano){
  if(cpRegularizacao(l)) return 'regularizacoes';
  if(l.emissao && Number(l.emissao.slice(0, 4)) < ano - 1) return 'antigos';
  if(cpTipoDH(l) === 'FL') return 'folha';
  if(l.comp !== 'L') return 'retencoes';
  if(cpPF(l)) return 'pf';
  return 'fornecedores';
}
// vencimento: só o líquido tem o vencimento do documento; dedução e encargo vencem em outra data (não vem no relatório)
const cpDias = (de, ate) => Math.round((new Date(ate + 'T12:00:00') - new Date(de + 'T12:00:00')) / 864e5);
function cpSituacao(l, hoje){
  if(l.comp !== 'L') return { id: 'recolher', nome: 'A recolher', dias: null };
  if(!l.venc) return { id: 'semData', nome: 'Sem vencimento', dias: null };
  const d = cpDias(l.venc, hoje);
  if(d > 0) return { id: 'vencido', nome: `Vencido há ${d} dia${d > 1 ? 's' : ''}`, dias: d };
  if(d === 0) return { id: 'hoje', nome: 'Vence hoje', dias: 0 };
  return { id: d >= -7 ? 'semana' : 'aVencer', nome: `Vence em ${-d} dia${d < -1 ? 's' : ''}`, dias: d };
}
const CP_FAIXAS = [{ id: 'f30', nome: 'até 30 dias', ate: 30 }, { id: 'f90', nome: '31 a 90 dias', ate: 90 }, { id: 'f365', nome: '91 dias a 1 ano', ate: 365 }, { id: 'fmais', nome: 'mais de 1 ano', ate: Infinity }];
const cpSoma = (a, b) => Math.round(((a || 0) + (b || 0)) * 100) / 100;

// cartões: vencidos (com faixas de atraso), hoje, próximos 7 dias, a vencer, a recolher; por grupo
function cpResumo(linhas, hoje, ano){
  const r = { total: 0, n: 0, vencido: { n: 0, v: 0 }, hoje: { n: 0, v: 0 }, semana: { n: 0, v: 0 }, aVencer: { n: 0, v: 0 }, recolher: { n: 0, v: 0 }, semData: { n: 0, v: 0 },
    faixas: Object.fromEntries(CP_FAIXAS.map(f => [f.id, { n: 0, v: 0 }])), grupos: {}, mora: { n: 0, v: 0 }, porComp: { L: 0, D: 0, E: 0 } };
  CP_GRUPOS.forEach(g => r.grupos[g.id] = { n: 0, v: 0, vencido: 0 });
  linhas.forEach(l => {
    const s = cpSituacao(l, hoje), g = r.grupos[cpGrupo(l, ano)];
    r.total = cpSoma(r.total, l.valor); r.n++;
    r[s.id].n++; r[s.id].v = cpSoma(r[s.id].v, l.valor);
    g.n++; g.v = cpSoma(g.v, l.valor);
    r.porComp[l.comp] = cpSoma(r.porComp[l.comp], l.valor);
    if(s.id === 'vencido'){
      g.vencido = cpSoma(g.vencido, l.valor);
      const f = CP_FAIXAS.find(x => s.dias <= x.ate); r.faixas[f.id].n++; r.faixas[f.id].v = cpSoma(r.faixas[f.id].v, l.valor);
    }
    if(/^DSP97/.test(l.sit || '')){ r.mora.n++; r.mora.v = cpSoma(r.mora.v, l.valor); }   // juros e encargos de mora
  });
  return r;
}
// a parte de cada empenho no compromisso: o empenho dele, ou o rateio (dedução de documento com vários empenhos)
function cpPartes(l){
  if(l.rateio) return l.rateio.split(' ').map(x => { const [ne, v] = x.split('='); return { ne, valor: Number(v) || 0, rateio: true }; });
  return l.ne ? [{ ne: l.ne, valor: l.valor, rateio: false }] : [];
}
function cpPorNE(linhas){
  const m = new Map();
  linhas.forEach(l => cpPartes(l).forEach(p => {
    const x = m.get(p.ne) || m.set(p.ne, { ne: p.ne, valor: 0, liquido: 0, retencoes: 0, rateio: false, n: 0 }).get(p.ne);
    x.valor = cpSoma(x.valor, p.valor); x.n++;
    if(l.comp === 'L') x.liquido = cpSoma(x.liquido, p.valor); else x.retencoes = cpSoma(x.retencoes, p.valor);
    if(p.rateio) x.rateio = true;
  }));
  return m;
}
/* conferência com a execução: liquidado a pagar (aPagarNE) × compromissos, por empenho.
 * empenhos: [{ ne, aPagarNE }] (TG.resumoEmpenhos). Retenções divididas entre os empenhos de um documento não têm a parte
 * exata de cada um: os empenhos ligados por essas retenções são conferidos juntos (um conjunto, como um documento só).
 * O relatório de compromissos é do dia; o de execuções vai até o dia anterior: o que foi liquidado ou pago no dia
 * aparece como diferença. */
function cpConferir(linhas, empenhos){
  const ex = new Map();
  (empenhos || []).forEach(e => { if(Math.abs(e.aPagarNE || 0) >= 0.005) ex.set(e.ne, e.aPagarNE); });
  // conjuntos: empenhos unidos pelas retenções divididas (union-find)
  const pai = new Map(), raiz = x => { while(pai.get(x) !== x){ pai.set(x, pai.get(pai.get(x))); x = pai.get(x); } return x; };
  const add = x => { if(!pai.has(x)) pai.set(x, x); };
  const unir = (a, b) => { add(a); add(b); const ra = raiz(a), rb = raiz(b); if(ra !== rb) pai.set(rb, ra); };
  const cp = new Map();
  linhas.forEach(l => { const ps = cpPartes(l); ps.forEach(p => { add(p.ne); cp.set(p.ne, cpSoma(cp.get(p.ne), p.valor)); }); if(l.rateio) ps.slice(1).forEach(p => unir(ps[0].ne, p.ne)); });
  ex.forEach((v, ne) => add(ne));
  const conj = new Map();
  pai.forEach((_, ne) => { const r = raiz(ne); const c = conj.get(r) || conj.set(r, { nes: [], execucao: 0, compromissos: 0 }).get(r); c.nes.push(ne); c.execucao = cpSoma(c.execucao, ex.get(ne)); c.compromissos = cpSoma(c.compromissos, cp.get(ne)); });
  const r = { iguais: 0, empenhosIguais: 0, itens: [], totalEx: 0, totalCp: 0, semEmpenho: 0 };
  conj.forEach(c => {
    c.nes.sort(); c.ne = c.nes[0]; c.conjunto = c.nes.length > 1; c.dif = cpSoma(c.execucao, -c.compromissos);
    r.totalEx = cpSoma(r.totalEx, c.execucao); r.totalCp = cpSoma(r.totalCp, c.compromissos);
    if(Math.abs(c.dif) < 0.005){ r.iguais++; r.empenhosIguais += c.nes.length; return; }
    c.tipo = !c.compromissos ? 'soExecucao' : !c.execucao ? 'soCompromissos' : 'diferente';
    r.itens.push(c);
  });
  r.semEmpenho = linhas.filter(l => !l.ne && !l.rateio).reduce((s, l) => cpSoma(s, l.valor), 0);
  r.itens.sort((a, b) => Math.abs(b.dif) - Math.abs(a.dif));
  return r;
}
// busca: nota fiscal, documento hábil, processo, empenho, credor (CNPJ ou nome)
// a nota fiscal casa pelo número inteiro (com ou sem zeros à esquerda e pontuação); o resto, por trecho
const cpSemZeros = d => d.replace(/^0+/, '');
function cpBusca(l, termo){
  const norm = TG.norm, t = norm(termo); if(!t) return true;
  const dig = String(termo).replace(/\D/g, '');
  const nfs = String(l.nfs || '').split(' ').filter(Boolean);
  if(nfs.some(n => norm(n) === t || (dig && cpSemZeros(n.replace(/\D/g, '')) === cpSemZeros(dig) && cpSemZeros(dig)))) return true;
  const soNumero = /^[\d\s./-]+$/.test(String(termo).trim());
  if(!soNumero && t.length >= 3 && [l.dh, l.processo, l.ne, l.credorNome, l.sitNome].map(norm).join(' ').includes(t)) return true;
  // número: inteiro da nota (acima) ou, com 6 dígitos ou mais, trecho do CNPJ, do processo, do documento ou do empenho
  if(dig.length >= 6 && [l.credor, l.processo, l.dh, l.ne].some(x => String(x || '').replace(/\D/g, '').includes(dig))) return true;
  return false;
}
function cpFiltrar(linhas, f, hoje, ano, unidadeDe){
  return linhas.filter(l =>
    (!f.grupo || cpGrupo(l, ano) === f.grupo) &&
    (!f.situacao || cpSituacao(l, hoje).id === f.situacao || (f.situacao === 'proximos' && ['hoje', 'semana'].includes(cpSituacao(l, hoje).id))) &&
    (!f.comp || l.comp === f.comp) &&
    (!f.unidade || unidadeDe(l) === f.unidade) &&
    (!f.mora || /^DSP97/.test(l.sit || '')) &&
    cpBusca(l, f.busca));
}
// ordem da tela: vencidos mais antigos primeiro, depois por vencimento; a recolher no fim
// (regularizações e pendências de anos anteriores no fim)
function cpOrdem(hoje, ano){
  const peso = { vencido: 0, hoje: 1, semana: 2, aVencer: 3, semData: 4, recolher: 5 };
  const fim = l => ['regularizacoes', 'antigos'].includes(cpGrupo(l, ano)) ? 1 : 0;
  return (a, b) => { const sa = cpSituacao(a, hoje), sb = cpSituacao(b, hoje);
    return fim(a) - fim(b) || peso[sa.id] - peso[sb.id] || String(a.venc || '9').localeCompare(String(b.venc || '9')) || b.valor - a.valor; };
}
/* v6.53: ordem escolhida pelo título da coluna (toda a lista filtrada, não só a página). valorDe: (linha, campo) → valor */
const CP_COLUNAS = { 'Vencimento': 'venc', 'Unidade': 'unidade', 'Documento hábil · processo': 'dh', 'Situação': 'sit', 'Credor': 'credor', 'Nota fiscal': 'nfs', 'Empenho': 'ne', 'Valor': 'valor' };
function cpOrdemPorColuna(titulo, dir, valorDe){
  const campo = CP_COLUNAS[titulo];
  if(!campo) return null;
  return (a, b) => {
    const va = valorDe(a, campo), vb = valorDe(b, campo), vaz = v => v === '' || v == null;
    if(vaz(va) || vaz(vb)) return vaz(va) && vaz(vb) ? 0 : vaz(va) ? 1 : -1;   // vazios no fim
    const c = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'pt-BR', { sensitivity: 'base', numeric: true });
    return dir * c || b.valor - a.valor;
  };
}
if(typeof module !== 'undefined') module.exports = { cpGrupo, cpSituacao, cpResumo, cpConferir, cpFiltrar, cpBusca, cpOrdem, cpPartes, CP_GRUPOS };
