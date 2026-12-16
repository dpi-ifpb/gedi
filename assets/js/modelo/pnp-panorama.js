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
// filtro de tipo de curso: '' = todos; 'semfic' = todos menos FIC; ou a chave de um grupo
const PNP_FILTRO_TIPO = [['', 'Todos os cursos'], ['semfic', 'Todos, menos FIC'], ...PNP_GRUPOS_CURSO.filter(g => g[0] !== 'out').map(([k, n]) => [k, n])];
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

/* docs = {ano: pnp_anos doc (já com pnpDocAtual)}; f = { ano, campus, tipo, modalidade }
 * → { anos, ano, serie: {ano: medidas}, porGrupo: {ano: {grupo: concl}}, campi: [{campus, nome, ...medidas, porVaga, concl: {ano: n}}],
 *     atual, anterior, totalCampi } */
function pnpPanorama(docs, f){
  const anos = Object.keys(docs).filter(a => docs[a] && docs[a].dados && (docs[a].dados.cursos || []).length).sort();
  const ano = anos.includes(f.ano) ? f.ano : anos[anos.length - 1];
  const noTipo = c => !f.tipo || (f.tipo === 'semfic' ? c.grupo !== 'fic' : c.grupo === f.tipo);
  const naModalidade = c => !f.modalidade || c.modalidade === f.modalidade;
  const noCampus = c => !f.campus || c.campus === f.campus;
  const serie = {}, porGrupo = {}, porCampus = {};
  anos.forEach(a => {
    serie[a] = pnpZeros(); porGrupo[a] = Object.fromEntries(PNP_GRUPOS_CURSO.map(([k]) => [k, 0]));
    docs[a].dados.cursos.forEach(t => {
      const c = pnpCurso(t);
      if(!naModalidade(c)) return;
      if(noCampus(c)) porGrupo[a][c.grupo] += c.concl;          // composição: todos os tipos (o filtro de tipo destaca)
      if(!noTipo(c)) return;
      if(noCampus(c)) pnpSomar(serie[a], c);
      const u = porCampus[c.campus] || (porCampus[c.campus] = { campus: c.campus, nome: pnpNomeCampus(c.campus), anos: {} });
      pnpSomar(u.anos[a] || (u.anos[a] = pnpZeros()), c);
    });
  });
  const campi = Object.values(porCampus).map(u => ({ ...u, ...(u.anos[ano] || pnpZeros()), porVaga: pnpPorVaga(u.anos[ano]),
    conclAno: (u.anos[ano] || {}).concl || 0, serieConcl: Object.fromEntries(anos.map(a => [a, (u.anos[a] || {}).concl || 0])) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const i = anos.indexOf(ano);
  return { anos, ano, serie, porGrupo, campi, atual: serie[ano] || pnpZeros(), anterior: i > 0 ? serie[anos[i - 1]] : null, anoAnterior: i > 0 ? anos[i - 1] : null,
    modalidades: [...new Set(anos.flatMap(a => docs[a].dados.cursos.map(t => pnpCurso(t).modalidade)))].filter(Boolean).sort(),
    unidades: [...new Set(anos.flatMap(a => docs[a].dados.cursos.map(t => pnpCurso(t).campus)))].sort((a, b) => pnpNomeCampus(a).localeCompare(pnpNomeCampus(b), 'pt-BR')) };
}
