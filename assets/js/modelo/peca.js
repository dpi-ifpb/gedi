/* ================= Modelo · Peça Orçamentária =================
 * Distribuição interna do crédito do exercício entre as unidades: unidade × ação × GND × RP.
 * Versões: PLOA (proposta), LOA (aprovada) e Ajuste (redistribuições ao longo do ano, como a revisão
 * do impacto de um contingenciamento ou bloqueio). Uma versão vale por vez; as anteriores ficam
 * guardadas. Edita: administrador e gestor de orçamento com todas as unidades (podeImportarTG).
 * A conferência compara cada ação · GND · RP com o crédito do exercício (dotação atualizada, do
 * Tesouro Gerencial). Cada linha gravada: "unidade\tação\tgnd\trp\tvalor".
 */
const PECA_TIPOS = { PLOA: 'Proposta (PLOA)', LOA: 'Aprovada (LOA)', Ajuste: 'Ajuste' };
const PECA_SITUACAO = { rascunho: 'Rascunho', vigente: 'Vigente', substituida: 'Substituída', descartada: 'Descartada' };
const PECA_GND = { '3': 'custeio', '4': 'investimento' };
const PECA_RPS = ['2', '3', '6', '7', '8', '9'];
const podeEditarPeca = () => podeImportarTG();

const pecaChave = c => `${c.acao}|${c.gnd}|${c.rp}`;
const pecaColDeChave = k => { const [acao, gnd, rp] = k.split('|'); return { acao, gnd, rp }; };
const ordemColunasPeca = (a, b) => a.acao.localeCompare(b.acao) || a.gnd.localeCompare(b.gnd) || a.rp.localeCompare(b.rp);
function pecaLinhas(p){
  return (p.linhas || []).map(t => { const [un, acao, gnd, rp, v] = String(t).split('\t'); return { un, acao, gnd, rp, valor: Number(v) || 0 }; });
}
function pecaVersoes(ano){
  return TABELAS.pecas.filter(p => p.ano === ano && p.situacao !== 'descartada').sort((a, b) => b.numero - a.numero);
}
function pecaVigente(ano){ return TABELAS.pecas.find(p => p.ano === ano && p.situacao === 'vigente') || null; }
const pecaAnos = ano => [...new Set([ano, new Date().getFullYear(), new Date().getFullYear() + 1, ...TABELAS.pecas.map(x => x.ano)])].sort((a, b) => b - a);
const pecaAnoPadrao = () => { const anos = TABELAS.pecas.map(p => p.ano); return anos.length ? Math.max(...anos) : new Date().getFullYear(); };
const proximoNumeroPeca = ano => Math.max(0, ...TABELAS.pecas.filter(p => p.ano === ano).map(p => p.numero || 0)) + 1;
// exercícios (que não este) com peça vigente, para copiar
const pecaOutrosAnos = ano => [...new Set(TABELAS.pecas.filter(p => p.ano !== ano && p.situacao === 'vigente').map(p => p.ano))].sort((a, b) => b - a);

// totais a partir de um mapa "unidade|ação|gnd|rp" → valor
function totaisDeValoresPeca(valores){
  const porUn = new Map(), porCol = new Map(); let total = 0;
  valores.forEach((v, k) => { const i = k.indexOf('|'); const un = k.slice(0, i), col = k.slice(i + 1); porUn.set(un, (porUn.get(un) || 0) + v); porCol.set(col, (porCol.get(col) || 0) + v); total += v; });
  return { porUn, porCol, total };
}
// totais da peça por unidade, por coluna (ação · GND · RP) e por célula
function pecaTotais(p){
  const cel = new Map();
  pecaLinhas(p).forEach(l => { const k = `${l.un}|${l.acao}|${l.gnd}|${l.rp}`; cel.set(k, (cel.get(k) || 0) + l.valor); });
  return { ...totaisDeValoresPeca(cel), cel };
}
// mapa de valores → linhas gravadas
function linhasDeValoresPeca(valores){
  const out = [];
  valores.forEach((v, k) => { if(Math.abs(v) < 0.005) return; const [un, acao, gnd, rp] = k.split('|'); out.push([un, acao, gnd, rp, v.toFixed(2)].join('\t')); });
  return out.sort();
}
// crédito do exercício por ação · GND · RP (dotação atualizada; restrição = contingenciado + bloqueado)
function creditoPorColuna(dot){
  const m = new Map();
  (dot || []).forEach(l => {
    if(!TG.RP_ACOMPANHADOS.includes(l.rp)) return;
    const k = `${l.acao}|${l.gnd}|${l.rp}`;
    if(!m.has(k)) m.set(k, { credito: 0, restricao: 0, contingenciado: 0, bloqueado: 0 });
    const x = m.get(k);
    x.credito += TG.atualizada(l);
    if(l.indisponivel && l.tipoEvento !== 'pre_empenho'){
      x.restricao += l.indisponivel;
      if(l.tipoEvento === 'contingenciamento') x.contingenciado += l.indisponivel; else x.bloqueado += l.indisponivel;
    }
  });
  m.forEach(x => x.disponivel = x.credito - x.restricao);
  return m;
}
// conferência de uma versão com o crédito: por coluna, ok | revisar | acima | abaixo | semref
function conferirPeca(p, dot){
  const cred = creditoPorColuna(dot), t = pecaTotais(p);
  const chaves = new Set([...cred.keys(), ...t.porCol.keys()]);
  const out = [];
  chaves.forEach(k => {
    const c = cred.get(k) || { credito: 0, restricao: 0, contingenciado: 0, bloqueado: 0, disponivel: 0 };
    const dist = t.porCol.get(k) || 0;
    if(Math.abs(c.credito) < 0.5 && Math.abs(dist) < 0.5) return;
    let situacao, dif = 0;
    if(!dot || !dot.length){ situacao = 'semref'; }
    else if(Math.abs(dist - c.disponivel) < 0.5) situacao = 'ok';
    else if(c.restricao >= 0.5 && Math.abs(dist - c.credito) < 0.5) { situacao = 'revisar'; dif = c.restricao; }
    else { situacao = dist > c.disponivel ? 'acima' : 'abaixo'; dif = dist - c.disponivel; }
    out.push({ chave: k, ...pecaColDeChave(k), ...c, distribuido: dist, situacao, dif });
  });
  return out.sort(ordemColunasPeca);
}
// colunas da grade: as da versão e as que têm crédito no exercício
function colunasDaPeca(p, dot){
  const t = pecaTotais(p), conf = conferirPeca(p, dot);
  return [...new Set([...t.porCol.keys(), ...conf.filter(c => c.credito >= 0.5).map(c => c.chave)])].map(pecaColDeChave).sort(ordemColunasPeca);
}
// ações oferecidas para uma nova coluna
const pecaAcoesParaColuna = dot => [...new Set([...creditoPorColuna(dot).keys()].map(k => k.split('|')[0]).concat(TABELAS.acoes.filter(a => a.ativo !== false).map(a => a.codigo)))].sort();
const pecaAcoesDaFormacao = dot => [...new Set([...creditoPorColuna(dot).keys()].map(k => k.split('|')[0]).concat(['20RL']))].sort();
// unidades da grade (só as que o usuário enxerga), Reitoria primeiro
const pecaUnidades = ano => unidadesDoAno(ano).filter(u => u.tipo !== 'institucional' && (unidadesVisiveisOrc() === null || unidadesVisiveisOrc().includes(u.codigo)))
  .sort((a, b) => (a.codigo === 'RE' ? -1 : b.codigo === 'RE' ? 1 : 0) || a.nome.localeCompare(b.nome));
// número digitado em reais ("1.234,56" ou "R$ 1.234,56"); NaN se não for número
const pecaNumero = s => { const n = TG.numeroBR(String(s || '').replace(/^R\$\s*/, '')); return Number.isFinite(n) ? n : NaN; };
// planilha da Formação do Orçamento (total por unidade) → linhas numa só coluna
function linhasDaFormacaoPeca(dados, unidades, col){
  const semPar = [], soma = new Map();
  const casa = nome => { const n = normalizarTexto(nome).replace(/^campus (avancado )?/, ''); return unidades.find(u => normalizarTexto(u.nome) === n || normalizarTexto(u.nome).replace(/^campus (avancado )?/, '') === n || normalizarTexto(u.codigo) === n) || null; };
  dados.forEach(d => { const u = casa(d.unidade); if(!u){ semPar.push(d.unidade); return; } soma.set(u.codigo, (soma.get(u.codigo) || 0) + (Number(d.total) || 0)); });
  const linhas = [];
  soma.forEach((v, un) => { if(Math.abs(v) >= 0.005) linhas.push([un, ...col, v.toFixed(2)].join('\t')); });
  return { linhas, unidades: soma.size, semPar };
}
// o que a tela de uma versão mostra: conferência, colunas, totais e comparação com a vigente
function modeloVersaoPeca(p, vig, ano, dot, edicao){
  const emEdicao = !!(edicao && edicao.id === p.id);
  const t = pecaTotais(p), conf = conferirPeca(p, dot);
  return {
    p, conf, emEdicao, t,
    colunas: emEdicao ? edicao.colunas : colunasDaPeca(p, dot),
    valores: emEdicao ? edicao.valores : t.cel,
    unidades: pecaUnidades(ano),
    tv: vig && vig.id !== p.id ? pecaTotais(vig) : null,
    revisar: conf.filter(c => c.situacao === 'revisar'),
    temDotacao: !!(dot && dot.length),
    acoesParaColuna: emEdicao ? pecaAcoesParaColuna(dot) : [],
  };
}
