/* =====================================================================
 * Plataforma Nilo Peçanha (PNP) — modelo (regras puras) · v6.32
 * ---------------------------------------------------------------------
 * Importação manual de arquivos do Extrator da PNP (moduloextratorpnp.mec.gov.br). Os CSVs são lidos no navegador;
 * só agregados vão para o banco:
 *   - os campi do IFPB, tal como a PNP os atribui ao IFPB (a correlação de unidades que vale é a dos arquivos);
 *   - de cada instituição da Rede, só as SOMAS (numeradores e denominadores), para comparar com a Rede inteira,
 *     com os Institutos Federais ou com qualquer instituição, sem guardar os campi das outras;
 *   - os cursos do IFPB (Dados Gerais), para a futura tela de oferta e procura.
 * Um documento por ano (pnp_anos/{ano}). A RAPP (RAP presencial da Matriz) é registrada à mão por ano (pnp_rapp/{ano}).
 *
 * Regras de cálculo (Portaria MEC nº 243/2026 e painel da PNP):
 *   Técnico, Formação, EJA = matrícula equivalente do tipo ÷ matrícula equivalente geral; Rede = só os IFs
 *   IEA = concluídos ÷ (concluídos + evadidos); Rede = todas as instituições (o mesmo do painel: 73,23% em 2024)
 *   RAPP = Σ matrículas equivalentes RAP ÷ Σ professor equivalente (registro manual, valores do painel)
 *   IFPB = sempre pela soma dos campi, nunca pela média dos percentuais
 * ===================================================================== */
const PNP_INSTITUICAO = 'IFPB';
const PNP_ORG_IF = 'Instituto Federal';
const PNP_EXTRATOR = 'https://moduloextratorpnp.mec.gov.br/';
// arquivos usados: reconhecidos pelas colunas (consulta = número da consulta no Extrator)
const PNP_TIPOS = {
  percentuais: { nome: 'Percentuais Legais', consulta: 6, colunas: ['Matrícula Equivalente | Técnicos', 'Matrícula Equivalente | Formação de Professores', 'Matrícula Equivalente | Proeja', 'Matrícula Equivalente | Geral'] },
  iea: { nome: 'Eficiência Acadêmica', consulta: 11, colunas: ['Eficiência Acadêmica | Concluídos', 'Eficiência Acadêmica | Número de Evadidos', 'Eficiência Acadêmica | Retidos'] },
  rap: { nome: 'Relação Aluno-Professor (RAP)', consulta: 12, colunas: ['RAP | RAP', 'RAP | Matrículas RAP', 'RAP | Professor Equivalente'] },
  dados: { nome: 'Curso, Matrícula e Oferta (Dados Gerais)', consulta: 3, colunas: ['nomeIdCurso', 'tipoCurso', 'ModalidadeEnsino', 'Número de concluintes', 'Número de inscritos', 'Matrícula Equivalente | Geral'] },
};
// arquivos do Extrator que ainda não têm uso (reconhecidos para avisar, não para recusar)
const PNP_NAO_USADOS = [
  ['Taxa de Evasão', ['Matrículas | Taxa de Evasão %']], ['Índice de Verticalização', ['Índice de Verticalização | Eixo Tecnológico']],
  ['Taxa de Ocupação', ['Taxa de Ocupação | Taxa de Ocupação']], ['Relação Inscritos/Vagas', ['Relação Inscrito Vaga']],
  ['Titulação Docente', ['Servidores | ITCD']], ['Professores por Instituição', ['Jornada_de_Trabalho', 'Servidores | Número de Docentes']],
  ['Técnico-Administrativo por Nível', ['Servidores | Número de TAE']], ['Classificação Racial, Renda e Sexo', ['CorRaca', 'RendaFamiliar']],
  ['Situação da Matrícula', ['categoriaSituacao']], ['Reserva de Vagas', ['tipoReservaVaga']], ['Vagas Noturnas', ['Oferta de Vagas | Curso Noturno']],
  ['Indicadores de Gastos', ['Gastos Correntes | Gastos Totais']], ['Orçamento', ['Dotação atualizada']],
];

// "23,08" → 23.08 · "1.234,5" → 1234.5 · "5995" → 5995
function pnpNum(s){
  let t = String(s == null ? '' : s).trim().replace(/^"|"$/g, '');
  if(!t) return 0;
  if(t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}
// CSV do Extrator: separado por ";", com aspas opcionais; primeira linha = cabeçalho
function pnpLerCsv(texto){
  const t = String(texto || '').replace(/^﻿/, '');
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for(let i = 0; i < t.length; i++){
    const c = t[i];
    if(aspas){
      if(c === '"'){ if(t[i + 1] === '"'){ campo += '"'; i++; } else aspas = false; }
      else campo += c;
    } else if(c === '"') aspas = true;
    else if(c === ';'){ linha.push(campo); campo = ''; }
    else if(c === '\n' || c === '\r'){
      if(c === '\r' && t[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if(linha.length > 1 || linha[0] !== '') linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if(campo !== '' || linha.length){ linha.push(campo); linhas.push(linha); }
  const cab = (linhas.shift() || []).map(x => x.trim());
  return { cab, linhas };
}
// qual arquivo é, pelas colunas
function pnpReconhecer(cab){
  const tem = cols => cols.every(c => cab.includes(c));
  for(const [tipo, d] of Object.entries(PNP_TIPOS)) if(tem(d.colunas)) return { tipo, nome: d.nome };
  for(const [nome, cols] of PNP_NAO_USADOS) if(tem(cols)) return { tipo: null, nome };
  return { tipo: null, nome: null };
}

/* lê um arquivo e devolve os agregados por ano. Só agregados saem daqui.
 * → { tipo, nome, anos: {ano: secao}, linhas, linhasIfpb }
 *   secao (percentuais | iea | rap) = { unidades: {campus: {...}}, inst: {sigla: {org, ...}} }
 *   secao dados = { cursos: [texto por curso do IFPB], inst: {sigla: {org, somas}} } */
function pnpAgregar(cab, linhas){
  const rec = pnpReconhecer(cab);
  if(!rec.tipo) return { ...rec, anos: {}, linhas: linhas.length, linhasIfpb: 0 };
  const ix = {}; cab.forEach((c, i) => { ix[c] = i; });
  const v = (l, c) => (l[ix[c]] || '').trim();
  const n = (l, c) => pnpNum(l[ix[c]]);
  const anos = {};
  let linhasIfpb = 0;
  const secaoDo = ano => anos[ano] || (anos[ano] = rec.tipo === 'dados' ? { cursos: [], inst: {} } : { unidades: {}, inst: {} });
  const somar = (alvo, k, x) => { alvo[k] = Math.round(((alvo[k] || 0) + x) * 100) / 100; };
  linhas.forEach(l => {
    const ano = v(l, 'Ano');
    if(!/^\d{4}$/.test(ano)) return;
    const sec = secaoDo(ano), sig = v(l, 'Instituicao') || '?', org = v(l, 'Organização Acadêmica PNP');
    const inst = sec.inst[sig] || (sec.inst[sig] = { org });
    const ehIfpb = sig === PNP_INSTITUICAO;
    if(ehIfpb) linhasIfpb++;
    const campus = v(l, 'nomeUnidadeRecente');
    if(rec.tipo === 'percentuais'){
      const x = { tec: n(l, 'Matrícula Equivalente | Técnicos'), form: n(l, 'Matrícula Equivalente | Formação de Professores'), eja: n(l, 'Matrícula Equivalente | Proeja'), geral: n(l, 'Matrícula Equivalente | Geral') };
      Object.entries(x).forEach(([k, q]) => somar(inst, k, q));
      if(ehIfpb) sec.unidades[campus] = x;
    } else if(rec.tipo === 'iea'){
      const x = { conc: n(l, 'Eficiência Acadêmica | Concluídos'), evad: n(l, 'Eficiência Acadêmica | Número de Evadidos'), ret: n(l, 'Eficiência Acadêmica | Retidos') };
      Object.entries(x).forEach(([k, q]) => somar(inst, k, q));
      if(ehIfpb) sec.unidades[campus] = x;
    } else if(rec.tipo === 'rap'){
      const x = { rap: n(l, 'RAP | RAP'), mat: n(l, 'RAP | Matrículas RAP'), prof: n(l, 'RAP | Professor Equivalente') };
      somar(inst, 'mat', x.mat); somar(inst, 'prof', x.prof);
      if(ehIfpb) sec.unidades[campus] = x;
    } else {   // dados gerais: cursos do IFPB; da Rede, somas por instituição
      const x = { concl: n(l, 'Número de concluintes'), ingr: n(l, 'Número de ingressantes'), inscr: n(l, 'Número de inscritos'), matr: n(l, 'Número de Matrículas'), vagas: n(l, 'Número de vagas'), me: n(l, 'Matrícula Equivalente | Geral') };
      Object.entries(x).forEach(([k, q]) => somar(inst, k, q));
      if(ehIfpb) sec.cursos.push([campus, v(l, 'nomeIdCurso'), v(l, 'tipoCurso'), v(l, 'tipoOferta'), v(l, 'ModalidadeEnsino'),
        n(l, 'Número de cursos'), x.concl, x.ingr, x.inscr, x.matr, x.vagas, x.me].join('\t'));
    }
  });
  return { ...rec, anos, linhas: linhas.length, linhasIfpb };
}
// colunas de cada curso guardado (pnp_anos/{ano}.dados.cursos, separadas por tabulação)
const PNP_COLUNAS_CURSO = ['campus', 'curso', 'tipoCurso', 'tipoOferta', 'modalidade', 'cursos', 'concluintes', 'ingressantes', 'inscritos', 'matriculas', 'vagas', 'matEquivalente'];

/* ---------- indicadores de um ano ---------- */
const pnpRazao = (a, b) => b > 0 ? a / b : null;
// soma campos das instituições que passam no filtro
function pnpSomaInst(inst, filtro, campos){
  const s = Object.fromEntries(campos.map(c => [c, 0]));
  Object.values(inst || {}).forEach(i => { if(filtro(i)) campos.forEach(c => { s[c] += Number(i[c]) || 0; }); });
  return s;
}
const pnpPerc = x => x ? { tec: pnpRazao(x.tec, x.geral), form: pnpRazao(x.form, x.geral), eja: pnpRazao(x.eja, x.geral) } : { tec: null, form: null, eja: null };
const pnpIea = x => x ? pnpRazao(x.conc, x.conc + x.evad) : null;
// RAPP registrada de um campus (mat/prof com decimais) → razão
const pnpRappDe = r => r && r.prof > 0 ? r.mat / r.prof : null;

/* doc = pnp_anos/{ano}; rapp = pnp_rapp/{ano} (ou null)
 * → { ano, rapp: {registrada, por, em, editadoPor, editadoEm}, linhas: [{tipo: 'rede'|'ifpb'|'campus', nome, campus, rap, rapOrigem, iea, tec, form, eja}] } */
function pnpLinhasDoAno(doc, rapp){
  const p = (doc && doc.percentuais) || {}, e = (doc && doc.iea) || {}, r = (doc && doc.rap) || {};
  const registrada = !!(rapp && rapp.unidades && Object.keys(rapp.unidades).length);
  const campi = [...new Set([...Object.keys(p.unidades || {}), ...Object.keys(e.unidades || {}), ...Object.keys(r.unidades || {})])]
    .sort((a, b) => pnpNomeCampus(a).localeCompare(pnpNomeCampus(b), 'pt-BR'));
  const linhaCampus = c => {
    const pu = (p.unidades || {})[c], eu = (e.unidades || {})[c], ru = (r.unidades || {})[c];
    const reg = registrada ? pnpRappDe(rapp.unidades[c]) : null;
    return { tipo: 'campus', campus: c, nome: pnpNomeCampus(c),
      rap: registrada ? reg : (ru ? ru.rap : null), rapOrigem: registrada ? 'rapp' : 'extrator',
      iea: pnpIea(eu), ...pnpPerc(pu) };
  };
  const linhas = campi.map(linhaCampus);
  // IFPB: pela soma dos campi
  const soma = (u, campos) => campos.reduce((s, c) => { s[c] = Object.values(u || {}).reduce((t, x) => t + (Number(x[c]) || 0), 0); return s; }, {});
  const pI = soma(p.unidades, ['tec', 'form', 'eja', 'geral']), eI = soma(e.unidades, ['conc', 'evad']);
  let rapIfpb, rapIfpbOrigem;
  if(registrada){ const s = soma(rapp.unidades, ['mat', 'prof']); rapIfpb = pnpRazao(s.mat, s.prof); rapIfpbOrigem = 'rapp'; }
  else { const s = soma(r.unidades, ['mat', 'prof']); rapIfpb = pnpRazao(s.mat, s.prof); rapIfpbOrigem = 'extrator'; }
  const ifpb = { tipo: 'ifpb', nome: 'IFPB', rap: rapIfpb, rapOrigem: rapIfpbOrigem, iea: pnpIea(eI), ...pnpPerc(pI) };
  // Rede: percentuais só dos IFs; IEA de todas; RAPP registrada (ou a RAP geral do Extrator)
  const pR = pnpSomaInst(p.inst, i => i.org === PNP_ORG_IF, ['tec', 'form', 'eja', 'geral']);
  const eR = pnpSomaInst(e.inst, () => true, ['conc', 'evad']);
  const rR = pnpSomaInst(r.inst, () => true, ['mat', 'prof']);
  const rapRede = registrada && rapp.rede > 0 ? rapp.rede : pnpRazao(rR.mat, rR.prof);
  const rede = { tipo: 'rede', nome: 'RFEPCT', rap: rapRede, rapOrigem: registrada && rapp.rede > 0 ? 'rapp' : 'extrator',
    iea: pnpIea(eR), ...pnpPerc(pR) };
  return { ano: doc && doc.ano, rapp: registrada ? { registrada, por: rapp.criadoPor, em: rapp.criadoEm, editadoPor: rapp.editadoPor, editadoEm: rapp.editadoEm } : { registrada: false },
    linhas: [rede, ifpb, ...linhas], ieaRede: rede.iea,
    temPercentuais: !!doc && !!doc.percentuais, temIea: !!doc && !!doc.iea, temRap: !!doc && !!doc.rap };
}
// "Campus Avançado João Pessoa Mangabeira" → "Avançado João Pessoa Mangabeira"; "Campus Areia" → "Areia"
function pnpNomeCampus(c){ return String(c || '').replace(/^Campus\s+/i, '').trim() || c; }

/* ---------- faixas (Portaria MEC nº 243/2026) e cores ----------
 * As cores seguem a planilha da DPI; o peso de cada faixa na Matriz vai na dica da célula.
 * IEA: comparado com o IEA da Rede do mesmo ano. */
const PNP_FAIXAS = {
  rap: [[18, 'red', 0, 'menor que 18'], [20, 'blue', 1, '18 a 20'], [22, 'green', 2, '20 a 22'], [Infinity, 'green', 2.5, '22 ou mais']],
  tec: [[0.5, 'red', 0, 'menor que 50%'], [0.6, 'blue', 1, '50% a 60%'], [Infinity, 'green', 2, '60% ou mais']],
  form: [[0.10, 'red', 0, 'menor que 10%'], [0.15, 'red', 1, '10% a 15%'], [0.20, 'blue', 2, '15% a 20%'], [Infinity, 'green', 2.5, '20% ou mais']],
  eja: [[0.025, 'red', 0, 'menor que 2,5%'], [0.05, 'yellow', 1, '2,5% a 5%'], [0.10, 'blue', 2, '5% a 10%'], [Infinity, 'green', 2.5, '10% ou mais']],
  iea: [[0.9, 'red', 0.5, 'menos de 0,9 × a Rede'], [1.0, 'orange', 1, '0,9 a 1 × a Rede'], [1.1, 'yellow', 1.5, '1 a 1,1 × a Rede'], [1.2, 'blue', 2, '1,1 a 1,2 × a Rede'], [Infinity, 'green', 2.5, '1,2 × a Rede ou mais']],
};
const PNP_META = { rap: 'meta 20 (PNE, estratégia 11.11)', tec: 'mínimo legal 50%', form: 'mínimo legal 20%', eja: 'mínimo legal 10%', iea: 'comparado com a Rede' };
// → { cor, peso, faixa } ou null (sem valor)
function pnpFaixa(ind, v, ieaRede){
  if(v == null || !Number.isFinite(v)) return null;
  const x = ind === 'iea' ? (ieaRede > 0 ? v / ieaRede : null) : v;
  if(x == null) return null;
  const f = PNP_FAIXAS[ind].find(([lim]) => x < lim);
  return { cor: f[1], peso: f[2], faixa: f[3] };
}

/* ---------- registro da RAPP ----------
 * valores = { campus: { mat, prof } } (com decimais) → conferência: RAPP de cada campus e do IFPB */
function pnpConferirRapp(valores){
  const linhas = Object.entries(valores || {}).map(([c, x]) => ({ campus: c, nome: pnpNomeCampus(c), mat: Number(x.mat) || 0, prof: Number(x.prof) || 0, rapp: pnpRappDe(x) }));
  const mat = linhas.reduce((s, x) => s + x.mat, 0), prof = linhas.reduce((s, x) => s + x.prof, 0);
  const faltam = linhas.filter(x => !(x.mat > 0) || !(x.prof > 0)).map(x => x.nome);
  return { linhas, total: { mat, prof, rapp: pnpRazao(mat, prof) }, faltam };
}
