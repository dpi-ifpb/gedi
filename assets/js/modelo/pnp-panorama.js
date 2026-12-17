/* =====================================================================
 * Panorama PNP (v6.34) — regras (sem acesso ao banco nem à tela)
 *   Matrículas, ingressantes, concluintes, vagas e inscritos do IFPB por ano, unidade e tipo de curso,
 *   a partir dos cursos do Dados Gerais (pnp_anos/{ano}.dados.cursos), já com os nomes de unidade de hoje.
 * ===================================================================== */
// grupos de tipo de curso (tipoCurso da PNP)
const PNP_GRUPOS_CURSO = [
  ['tec', 'Técnico', ['Técnico', 'Especialização Técnica']],
  ['sup', 'Graduação', ['Tecnologia', 'Bacharelado', 'Licenciatura']],
  ['pos', 'Pós-graduação', ['Especialização (Lato Sensu)', 'Mestrado', 'Mestrado Profissional', 'Doutorado', 'Doutorado Profissional']],
  ['fic', 'FIC (qualificação)', ['Qualificação Profissional (FIC)']],
  ['out', 'Outros', []],
];
const pnpGrupoDoTipo = t => (PNP_GRUPOS_CURSO.find(([, , tipos]) => tipos.includes(t)) || PNP_GRUPOS_CURSO[4])[0];
// filtro de tipo de curso: caixas de marcar com os grupos (todas marcadas = todos os cursos)
const PNP_TIPOS_PADRAO = PNP_GRUPOS_CURSO.map(g => g[0]);
const pnpNomeGrupo = k => (PNP_GRUPOS_CURSO.find(g => g[0] === k) || [, k])[1];
const PNP_MEDIDAS = ['matr', 'ingr', 'concl', 'vagas', 'inscr'];

// um curso guardado (texto separado por tabulação) → objeto
function pnpCurso(t){
  const p = String(t).split('\t'), o = {};
  PNP_COLUNAS_CURSO.forEach((c, i) => { o[c] = i >= 5 ? Number(p[i]) || 0 : (p[i] || ''); });
  return { campus: o.campus, curso: o.curso, tipo: o.tipoCurso, grupo: pnpGrupoDoTipo(o.tipoCurso), oferta: o.tipoOferta, modalidade: o.modalidade,
    concl: o.concluintes, ingr: o.ingressantes, inscr: o.inscritos, matr: o.matriculas, vagas: o.vagas };
}
const pnpZeros = () => Object.fromEntries(PNP_MEDIDAS.map(m => [m, 0]));
const pnpSomar = (a, c) => { PNP_MEDIDAS.forEach(m => { a[m] += c[m]; }); return a; };
const pnpPorVaga = x => x && x.vagas > 0 ? x.inscr / x.vagas : null;
const pnpVariacao = (a, b) => b > 0 ? (a - b) / b * 100 : null;

/* docs = {ano: pnp_anos doc (já com pnpDocAtual)}; f = { ano, campus, tipos: [grupo], modalidade }
 * → { anos, ano, serie: {ano: medidas}, porGrupo: {ano: {grupo: concl}}, campi: [{campus, nome, ...medidas, porVaga, concl: {ano: n}}],
 *     atual, anterior, totalCampi } */
function pnpPanorama(docs, f){
  const anos = Object.keys(docs).filter(a => docs[a] && docs[a].dados && (docs[a].dados.cursos || []).length).sort();
  const ano = anos.includes(f.ano) ? f.ano : anos[anos.length - 1];
  const tipos = f.tipos && f.tipos.length ? f.tipos : PNP_TIPOS_PADRAO;
  const noTipo = c => tipos.includes(c.grupo);
  const naModalidade = c => !f.modalidade || c.modalidade === f.modalidade;
  const noCampus = c => !f.campus || c.campus === f.campus;
  const serie = {}, porGrupo = {}, porCampus = {};
  anos.forEach(a => {
    serie[a] = pnpZeros(); porGrupo[a] = Object.fromEntries(PNP_GRUPOS_CURSO.map(([k]) => [k, 0]));
    docs[a].dados.cursos.forEach(t => {
      const c = pnpCurso(t);
      if(!naModalidade(c)) return;
      if(!noTipo(c)) return;
      if(noCampus(c)) porGrupo[a][c.grupo] += c.concl;
      if(noCampus(c)) pnpSomar(serie[a], c);
      const u = porCampus[c.campus] || (porCampus[c.campus] = { campus: c.campus, nome: pnpNomeCampus(c.campus), anos: {}, grupos: {} });
      pnpSomar(u.anos[a] || (u.anos[a] = pnpZeros()), c);
      if(a === (anos.includes(f.ano) ? f.ano : anos[anos.length - 1])) { const g = u.grupos[c.grupo] || (u.grupos[c.grupo] = pnpZeros()); pnpSomar(g, c); }
    });
  });
  const campi = Object.values(porCampus).map(u => ({ ...u, ...(u.anos[ano] || pnpZeros()), porVaga: pnpPorVaga(u.anos[ano]),
    noAno: m => (u.anos[ano] || {})[m] || 0, serieDe: m => Object.fromEntries(anos.map(a => [a, (u.anos[a] || {})[m] || 0])), grupoDe: (k, m) => (u.grupos[k] || {})[m] || 0 }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const i = anos.indexOf(ano);
  // grupos que existem nos dados (para as caixas de marcar)
  const gruposComDados = PNP_GRUPOS_CURSO.map(g => g[0]).filter(k => anos.some(a => docs[a].dados.cursos.some(t => pnpGrupoDoTipo(String(t).split('\t')[2]) === k)));
  const i0 = anos.indexOf(ano);
  return { anos, ano, serie, porGrupo, campi, tipos, gruposComDados, perfil: pnpPerfilDoAno(docs[ano], f.medida || 'matr'),
    pessoal: pnpPessoalDoAno(docs[ano], i0 > 0 ? docs[anos[i0 - 1]] : null), marcos: pnpMarcosLegais(docs[ano]), atual: serie[ano] || pnpZeros(), anterior: i > 0 ? serie[anos[i - 1]] : null, anoAnterior: i > 0 ? anos[i - 1] : null,
    modalidades: [...new Set(anos.flatMap(a => docs[a].dados.cursos.map(t => pnpCurso(t).modalidade)))].filter(Boolean).sort(),
    unidades: [...new Set(anos.flatMap(a => docs[a].dados.cursos.map(t => pnpCurso(t).campus)))].sort((a, b) => pnpNomeCampus(a).localeCompare(pnpNomeCampus(b), 'pt-BR')) };
}

/* perfil dos estudantes do ano (arquivo Classificação Racial, Renda e Sexo; só por instituição)
 * → { dims: {sexo|raca|renda|idade: [{rotulo, ifpb, ifs, pIfpb, pIfs}]}, totalIfpb } ou null */
const PNP_ORDEM_RENDA = ['0<RFP<=0,5', '0,5<RFP<=1', '1<RFP<=1,5', '1,5<RFP<=2,5', '2,5<RFP<=3,5', 'RFP>3,5', 'Não declarada', 'S/I'];
const PNP_ROTULO_RENDA = { '0<RFP<=0,5': 'até ½ SM', '0,5<RFP<=1': '½ a 1 SM', '1<RFP<=1,5': '1 a 1½ SM', '1,5<RFP<=2,5': '1½ a 2½ SM', '2,5<RFP<=3,5': '2½ a 3½ SM', 'RFP>3,5': 'mais de 3½ SM', 'Não declarada': 'Não declarada', 'S/I': 'Sem informação' };
const PNP_ORDEM_IDADE = ['< 14', '15 a 19', '20 a 24', '25 a 29', '30 a 34', '35 a 39', '40 a 44', '45 a 49', '50 a 54', '55 a 59', '> 60', 'S/I'];
const PNP_ORDEM_RACA = ['Parda', 'Branca', 'Preta', 'Amarela', 'Indígena', 'Não Declarada', 'S/I'];
function pnpPerfilDoAno(doc, medida){
  const pf = doc && doc.perfil;
  if(!pf || !pf.ifpb) return null;
  const i = { matr: 0, ingr: 1, concl: 2 }[medida] || 0;
  const dim = (d, ordem, rot) => {
    const a = (pf.ifpb || {})[d] || {}, b = (pf.ifs || {})[d] || {};
    const ks = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    const ord = ordem ? ks.sort((x, y) => (ordem.indexOf(x) + 1 || 99) - (ordem.indexOf(y) + 1 || 99)) : ks.sort((x, y) => ((b[y] || [])[i] || 0) - ((b[x] || [])[i] || 0));
    const tA = ks.reduce((s, k) => s + ((a[k] || [])[i] || 0), 0), tB = ks.reduce((s, k) => s + ((b[k] || [])[i] || 0), 0);
    return ord.map(k => ({ chave: k, rotulo: rot ? (rot[k] || k) : (k === 'S/I' ? 'Sem informação' : k), ifpb: (a[k] || [])[i] || 0, ifs: (b[k] || [])[i] || 0,
      pIfpb: tA ? ((a[k] || [])[i] || 0) / tA * 100 : 0, pIfs: tB ? ((b[k] || [])[i] || 0) / tB * 100 : 0 })).filter(x => x.ifpb || x.ifs);
  };
  const dims = { sexo: dim('sexo', ['Feminino', 'Masculino', 'S/I']), raca: dim('raca', PNP_ORDEM_RACA), renda: dim('renda', PNP_ORDEM_RENDA, PNP_ROTULO_RENDA), idade: dim('idade', PNP_ORDEM_IDADE) };
  return { dims, totalIfpb: dims.sexo.reduce((s, x) => s + x.ifpb, 0), medida };
}

/* pessoal do ano (arquivos Titulação Docente, Técnico-Administrativo por Nível e Professores por Instituição)
 * → { tit: {ifpb, ifs, ant}, docTit: [linhas], tae: [linhas], jornada: [linhas], deIfpb, deIfs } (cada parte pode faltar) */
const PNP_ORDEM_TITULACAO = ['Doutorado', 'Mestrado', 'Especialização', 'Aperfeiçoamento', 'Graduação', 'Técnico', 'Ensino Médio', 'Educação Básica', 'Ensino Fundamental', 'Sem informação'];
function pnpDistribuicao(a, b, ordem){
  a = a || {}; b = b || {};
  const ks = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort((x, y) => (ordem.indexOf(x) + 1 || 99) - (ordem.indexOf(y) + 1 || 99));
  const tA = ks.reduce((s, k) => s + (a[k] || 0), 0), tB = ks.reduce((s, k) => s + (b[k] || 0), 0);
  return ks.map(k => ({ chave: k, rotulo: k, ifpb: a[k] || 0, ifs: b[k] || 0, pIfpb: tA ? (a[k] || 0) / tA * 100 : 0, pIfs: tB ? (b[k] || 0) / tB * 100 : 0 })).filter(x => x.ifpb || x.ifs);
}
function pnpPessoalDoAno(doc, docAnt){
  if(!doc || !(doc.titulacao || doc.tae || doc.docentes)) return null;
  const r = {};
  if(doc.titulacao) r.tit = { ifpb: doc.titulacao.ifpb || {}, ifs: doc.titulacao.ifs || {}, ant: docAnt && docAnt.titulacao ? docAnt.titulacao.ifpb : null };
  if(doc.tae) r.tae = pnpDistribuicao(doc.tae.ifpb, doc.tae.ifs, PNP_ORDEM_TITULACAO);
  if(doc.docentes){
    r.docTit = pnpDistribuicao((doc.docentes.ifpb || {}).tit, (doc.docentes.ifs || {}).tit, PNP_ORDEM_TITULACAO);
    r.jornada = pnpDistribuicao((doc.docentes.ifpb || {}).jornada, (doc.docentes.ifs || {}).jornada, ['DE', '40h', '20h', 'Sem informação']);
    const de = r.jornada.find(x => x.chave === 'DE'); r.deIfpb = de ? de.pIfpb : null; r.deIfs = de ? de.pIfs : null;
  }
  r.taeTotal = r.tae ? r.tae.reduce((s, x) => s + x.ifpb, 0) : null;
  return r;
}

/* atendimento aos marcos legais (Lei 11.892/2008, arts. 7º e 8º; Decreto 5.840/2006), por unidade e IFPB, em % das matrículas equivalentes:
 * técnico (sem o PROEJA, que já está dentro dos técnicos), PROEJA, formação de professores e outros (o restante) */
function pnpMarcosLegais(doc){
  const u = doc && doc.percentuais && doc.percentuais.unidades;
  if(!u) return null;
  const linha = (nome, x) => { const g = x.geral || 0; if(!(g > 0)) return null;
    const tec = x.tec / g * 100, eja = x.eja / g * 100, form = x.form / g * 100;
    return { nome, tec, eja, form, tecSemEja: Math.max(0, tec - eja), outros: Math.max(0, 100 - tec - form) }; };
  const soma = Object.values(u).reduce((a, x) => { ['tec', 'eja', 'form', 'geral'].forEach(k => { a[k] += x[k] || 0; }); return a; }, { tec: 0, eja: 0, form: 0, geral: 0 });
  return { ifpb: linha('IFPB', soma), unidades: Object.entries(u).map(([k, x]) => ({ ...linha(pnpNomeCampus(k), x), campus: k })).filter(x => x.nome).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) };
}
