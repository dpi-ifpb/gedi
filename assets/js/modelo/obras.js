/* ================= Modelo · Obras (ObrasGov) =================
 * Regras puras, sem tela e sem banco, usadas pelo navegador e pela importação automática (Apps Script):
 * leitura dos registros da API pública do ObrasGov, plano de gravação de uma importação, cruzamento com
 * os empenhos importados do Tesouro Gerencial e os números que as telas mostram.
 * Fonte: https://api-publica.obrasgov.gestao.gov.br/obras (sem autenticação; paginação pagina/tamanho_da_pagina).
 */
const OBRAS = {
  API: 'https://api-publica.obrasgov.gestao.gov.br/obras',
  CNPJ_IFPB: '10783898000175',           // padrão; o CNPJ consultado fica na configuração da importação (obras_automatica/agenda.cnpj)
  UG_PADRAO: '158138', GESTAO: '26417',     // chave completa do empenho = UG + gestão + nº (2024NE000392)
  DIAS_DESATUALIZADA: 45,                    // execução física sem atualização há mais que isso
  EM_EXECUCAO: 'Em execução',
  SITUACOES: ['Em execução', 'Paralisada', 'Cadastrada', 'Concluída', 'Cancelada', 'Inativada'],
  POR_PARTE: 40,                             // obras por documento de partes
  // faixas de execução física: cor dos marcadores no mapa e das barras na tabela
  FAIXAS: [
    { ate: 25,  rotulo: 'até 25%',     cls: 'of1' },
    { ate: 50,  rotulo: '25% a 50%',   cls: 'of2' },
    { ate: 75,  rotulo: '50% a 75%',   cls: 'of3' },
    { ate: 100, rotulo: '75% a 99%',   cls: 'of4' },
    { ate: 101, rotulo: 'concluída (100%)', cls: 'of5' },
  ],
};

/* ---------------- CNPJ do órgão responsável (configuração da importação) ---------------- */
const soDigitos = v => String(v || '').replace(/\D/g, '');
// confere os dígitos verificadores
function cnpjValido(v){
  const c = soDigitos(v);
  if(!/^\d{14}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  const dv = n => { const pesos = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const r = pesos.reduce((s, p, i) => s + p * Number(c[i]), 0) % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
}
// v6.42 · natureza da despesa no padrão de todo o GEDI: c.g.mm.ee.dd (8 dígitos) ou c.g.mm.ee (6 dígitos); outros, como vieram
const formatarNatureza = v => { const d = soDigitos(v); return d.length === 8 ? `${d[0]}.${d[1]}.${d.slice(2, 4)}.${d.slice(4, 6)}.${d.slice(6)}` : d.length === 6 ? `${d[0]}.${d[1]}.${d.slice(2, 4)}.${d.slice(4)}` : String(v || ''); };
const formatarCNPJ = v => { const c = soDigitos(v); return c.length === 14 ? `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}` : String(v || ''); };
// o CNPJ que a importação consulta: o da agenda, se válido; senão o do IFPB
const cnpjDaAgenda = agenda => agenda && cnpjValido(agenda.cnpj) ? soDigitos(agenda.cnpj) : OBRAS.CNPJ_IFPB;

/* ---------------- leitura dos registros da API ---------------- */
// "POINT (-34.86 -7.11)" → { lon, lat }. A API traz longitude malformada em algumas obras; o pin é confiável.
function pontoDoPin(pin){
  const m = String(pin || '').match(/POINT\s*\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\)/i);
  return m ? { lon: Number(m[1]), lat: Number(m[2]) } : null;
}
// chave do empenho como no Tesouro Gerencial; sem a UG emitente, fica só "gestão + nº" e o cruzamento procura a UG
function chaveEmpenho(nr, ug){
  const n = String(nr || '').trim().toUpperCase();
  if(!/^\d{4}NE\d{6}$/.test(n)) return null;
  return (ug && /^\d{6}$/.test(String(ug)) ? String(ug) : '') + OBRAS.GESTAO + n;
}
const nuloSeVazio = v => (v === undefined || v === '' || (typeof v === 'string' && !v.trim()) ? null : v);
const numeroOuNulo = v => (v === null || v === undefined || v === '' || isNaN(Number(v)) ? null : Number(v));
// a UG emitente, se o registro de empenho trouxer (o nome do campo não é garantido pela especificação)
const ugDoEmpenho = x => { const v = x.codigo_ug_emitente || x.cod_ug_emitente || x.ug_emitente || x.codigo_ug || x.cod_ug || ''; return /^\d{6}$/.test(String(v)) ? String(v) : null; };
// junta o que as quatro consultas de detalhe trazem de uma obra; campo vazio fica null (nada é estimado)
function normalizarObra(p, exec, contratos, empenhos, geo){
  const pt = pontoDoPin(((p.pins || [])[0] || {}).pin);
  const inv = (p.investimentos_previstos || []).map(i => ({ fonte: nuloSeVazio(i.desc_nome_fonte_recurso), valor: numeroOuNulo(i.vl_investimento_previsto) }));
  const e = (exec || [])[0] || {};
  const g = (geo || [])[0] || {};
  const valores = inv.filter(i => i.valor != null);
  return {
    id: String(p.id_projeto_investimento), nome: nuloSeVazio(p.desc_nome), descricao: nuloSeVazio(p.desc_projeto),
    endereco: nuloSeVazio(p.desc_endereco), cep: nuloSeVazio(p.nr_cep),
    municipio: nuloSeVazio(g.no_municipio), codIbge: g.cod_ibge == null ? null : String(g.cod_ibge),
    lat: pt ? pt.lat : null, lon: pt ? pt.lon : null,
    natureza: nuloSeVazio(p.natureza_intervencao), especie: nuloSeVazio(p.especie_intervencao), situacao: nuloSeVazio(p.situacao),
    inicioPrevisto: nuloSeVazio(p.dt_inicial_prevista), fimPrevisto: nuloSeVazio(p.dt_final_prevista),
    fontes: inv, investimentoPrevisto: valores.length ? valores.reduce((s, i) => s + i.valor, 0) : null,
    execucaoFisica: numeroOuNulo(e.percentual_execucao_fisica),
    inicioExecucao: nuloSeVazio(e.dt_inicial_execucao), fimExecucao: nuloSeVazio(e.dt_final_execucao),
    execucaoAtualizadaEm: nuloSeVazio(e.dt_atualizacao_execucao),
    contratos: (contratos || []).map(c => ({ numero: nuloSeVazio(c.numero_contrato), processo: nuloSeVazio(c.processo), licitacao: nuloSeVazio(c.licitacao_numero),
      fornecedor: nuloSeVazio(c.fornecedor_contrato), cnpjFornecedor: nuloSeVazio(c.cnpj_fornecedor_contrato),
      vigenciaInicio: nuloSeVazio(c.vigencia_inicio_contrato), vigenciaFim: nuloSeVazio(c.vigencia_fim_contrato), link: nuloSeVazio(c.link_transparencia) })),
    empenhos: (empenhos || []).map(x => ({ nr: nuloSeVazio(x.nr_empenho), ug: ugDoEmpenho(x), chave: chaveEmpenho(x.nr_empenho, ugDoEmpenho(x)) })).filter(x => x.nr),
  };
}
// datas da API: "2026-11-28", "2026-11-28T10:00:00" ou "28/11/2026" → "2026-11-28"
function dataISO(v){
  const s = String(v || '');
  let m = s.match(/(\d{4})-(\d{2})-(\d{2})/); if(m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
// a resposta de /data-atualizacao: a primeira data que aparecer nela
const dataDaAtualizacao = resposta => dataISO(typeof resposta === 'string' ? resposta : JSON.stringify(resposta || ''));

/* ---------------- plano de gravação de uma importação ----------------
 * obras: normalizadas; vigentes: as obras da importação vigente (ou []). Compara obra a obra (todos os campos,
 * inclusive a data de atualização da execução) e diz se nada mudou: aí não se cria nova versão. */
function digitalTexto(t){   // cyrb53: digital curta e estável do conteúdo (não é segurança, só comparação)
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for(let i = 0; i < t.length; i++){ const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}
const ordenarObras = obras => obras.slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
function planoObras(obras, vigentes, info){
  const lista = ordenarObras(obras);
  const texto = o => JSON.stringify(o);
  const antes = new Map((vigentes || []).map(o => [o.id, texto(o)]));
  const agora = new Map(lista.map(o => [o.id, texto(o)]));
  const novas = lista.filter(o => !antes.has(o.id)).length;
  const alteradas = lista.filter(o => antes.has(o.id) && antes.get(o.id) !== agora.get(o.id)).length;
  const sairam = [...antes.keys()].filter(id => !agora.has(id)).length;
  const digital = digitalTexto(lista.map(texto).join('\n'));
  const partes = [];
  for(let i = 0; i < lista.length; i += OBRAS.POR_PARTE) partes.push(lista.slice(i, i + OBRAS.POR_PARTE));
  // outro CNPJ que a vigente: é outra base, sempre nova versão
  const mesmoOrgao = !info.cnpjVigente || !info.cnpj || info.cnpjVigente === info.cnpj;
  return {
    identica: mesmoOrgao && !!(vigentes && vigentes.length) && !novas && !alteradas && !sairam,
    partes,
    lote: {
      origem: 'automatica', motivo: info.motivo, pedidoPor: info.pedidoPor || null, criadoPor: info.criadoPor, conta: info.conta, cnpj: info.cnpj || null,
      status: 'ativo', digital, partes: partes.length, fonteAtualizadaEm: info.fonteAtualizadaEm || null,
      resumo: { obras: lista.length, contratos: lista.reduce((s, o) => s + o.contratos.length, 0), empenhos: lista.reduce((s, o) => s + o.empenhos.length, 0),
        novas, alteradas, sairam, primeira: !(vigentes && vigentes.length) },
    },
  };
}
// a importação vigente é a mais recente que vale; as anteriores guardam só o resumo (menos as 2 últimas)
const loteObrasVigente = lotes => (lotes || []).filter(l => l.status === 'ativo').sort((a, b) => (b.em || 0) - (a.em || 0))[0] || null;

/* ---------------- cruzamento com os empenhos do Tesouro Gerencial ----------------
 * linhasPorAno: { ano: linhas do relatório de execuções daquele ano }. Para cada empenho, soma:
 *  empenhado: o empenhado no ano de emissão (o ano do número: 2024NE… → relatório de 2024);
 *  pago: o pago no ano de emissão mais os restos a pagar pagos nos anos seguintes.
 * Só entra o que foi importado; os anos que faltam (da emissão até o ano atual) ficam indicados na obra. */
function financeiroPorEmpenho(linhasPorAno){
  const m = new Map();
  Object.keys(linhasPorAno).forEach(ano => (linhasPorAno[ano] || []).forEach(x => {
    if(!x.ne) return;
    const r = m.get(x.ne) || { empenhado: 0, liquidado: 0, pago: 0 };
    const emissao = (x.ne.match(/(\d{4})NE/) || [])[1];
    if(emissao === String(ano)){ r.empenhado += x.empenhado || 0; r.liquidado += x.liquidado || 0; r.pago += x.pago || 0; }
    else { r.liquidado += x.rpnpLiquidado || 0; r.pago += (x.rppPago || 0) + (x.rpnpPago || 0); }
    m.set(x.ne, r);
  }));
  // sem a UG: "gestão + nº" → chaves completas que terminam assim
  const sufixo = new Map();
  m.forEach((v, k) => { const s = k.slice(6); sufixo.set(s, [...(sufixo.get(s) || []), k]); });
  return { porNE: m, sufixo };
}
// a chave completa de um empenho da obra: a do ObrasGov (com UG) ou a única do Tesouro Gerencial com aquele número
// (havendo mais de uma UG com o mesmo número, a da Reitoria)
function chaveNoTG(e, fin){
  if(!e.chave) return null;
  if(e.chave.length > 17) return e.chave;
  const achadas = fin.sufixo.get(e.chave) || [];
  return achadas.length === 1 ? achadas[0] : achadas.find(k => k.startsWith(OBRAS.UG_PADRAO)) || (achadas.length ? null : OBRAS.UG_PADRAO + e.chave);
}
const anosDosEmpenhos = obras => [...new Set(obras.flatMap(o => (o.empenhos || []).map(e => String(e.nr).slice(0, 4))).filter(a => /^\d{4}$/.test(a)))].sort();
// os relatórios de execuções de que as obras precisam: do ano de emissão do empenho mais antigo até o ano atual
// (o pago de um empenho antigo aparece como restos a pagar nos relatórios dos anos seguintes)
function anosNecessarios(obras, anoAtual){
  const emissao = anosDosEmpenhos(obras).map(Number);
  if(!emissao.length) return [];
  const r = []; for(let a = emissao[0]; a <= anoAtual; a++) r.push(String(a));
  return r;
}
// valores de uma obra e os anos (da emissão de cada empenho até o ano atual) cujos relatórios de execuções faltam no GEDI
function financeiroDaObra(o, fin, anosImportados, anoAtual){
  let empenhado = 0, liquidado = 0, pago = 0; const chaves = [], faltam = new Set(), porEmpenho = [];
  (o.empenhos || []).forEach(e => {
    const ano = Number(String(e.nr).slice(0, 4));
    for(let a = ano; a <= anoAtual; a++) if(!anosImportados.includes(String(a))) faltam.add(String(a));
    const k = chaveNoTG(e, fin), f = k && fin.porNE.get(k);
    porEmpenho.push({ nr: e.nr, chave: f ? k : null, empenhado: f ? f.empenhado : null, pago: f ? f.pago : null });
    if(f){ chaves.push(k); empenhado += f.empenhado; liquidado += f.liquidado; pago += f.pago; }
  });
  return { empenhado, liquidado, pago, chaves, porEmpenho, faltam: [...faltam].sort() };
}
// obra em atraso: a previsão de término já passou e ela não foi concluída (nem cancelada ou inativada)
const OBRAS_ENCERRADAS = ['Concluída', 'Cancelada', 'Inativada'];
const diasDeAtraso = (o, hoje) => { const fim = dataISO(o.fimPrevisto);
  if(!fim || OBRAS_ENCERRADAS.includes(o.situacao)) return null;
  const d = Math.floor((hoje - new Date(fim + 'T23:59:59')) / 864e5); return d >= 0 ? d + 1 : null; };

/* ---------------- resumo financeiro das obras ----------------
 * Calculado pela conta do GEDI (Apps Script) depois das importações e gravado em obras_financeiro/atual:
 * só os empenhos das obras, com empenhado, liquidado e pago. Assim quem lê as obras (Leitor de Obras)
 * vê esses valores sem ter acesso aos relatórios do Tesouro Gerencial. */
function resumoFinanceiroObras(obras, fin){
  const empenhos = {};
  obras.forEach(o => (o.empenhos || []).forEach(e => {
    const k = chaveNoTG(e, fin), f = k && fin.porNE.get(k);
    if(f) empenhos[k] = { empenhado: f.empenhado, liquidado: f.liquidado, pago: f.pago };
  }));
  return empenhos;
}
// o resumo gravado → a mesma estrutura de financeiroPorEmpenho (para montarObras)
function finDoResumo(empenhos){
  const m = new Map(Object.keys(empenhos || {}).map(k => [k, empenhos[k]]));
  const sufixo = new Map();
  m.forEach((v, k) => { const s = k.slice(6); sufixo.set(s, [...(sufixo.get(s) || []), k]); });
  return { porNE: m, sufixo };
}
// chave do cálculo: muda quando muda a importação das obras ou alguma importação de execuções usada
const chaveFinanceiroObras = (loteObras, lotesExecucao) => [loteObras, ...lotesExecucao.map(([a, l]) => `${a}:${l.id}`)].join('|');

/* ---------------- números das telas ---------------- */
const diasDesde = (iso, hoje) => iso ? Math.floor((hoje - new Date(dataISO(iso) + 'T12:00:00')) / 864e5) : null;
const faixaDaObra = pct => pct == null ? null : OBRAS.FAIXAS.find(f => pct < f.ate || (f.ate === 101 && pct >= 100));
// vm da tela de Obras e dos cards do Início. fin = financeiroPorEmpenho(...) (ou vazio, sem o Tesouro Gerencial)
function montarObras(obras, fin, anosImportados, hoje){
  hoje = hoje || new Date();
  fin = fin || { porNE: new Map(), sufixo: new Map() };
  const lista = obras.map(o => {
    const f = financeiroDaObra(o, fin, anosImportados || [], hoje.getFullYear());
    const dias = diasDesde(o.execucaoAtualizadaEm, hoje);
    return { ...o, fin: f, dias, faixa: faixaDaObra(o.execucaoFisica),
      pctPago: f.empenhado > 0 ? f.pago / f.empenhado : null,
      desatualizada: o.situacao === OBRAS.EM_EXECUCAO && (dias == null || dias > OBRAS.DIAS_DESATUALIZADA),
      atraso: diasDeAtraso(o, hoje) };
  });
  // entregas previstas para o ano corrente (sem as canceladas e inativadas) e as já concluídas entre elas
  const ano = String(hoje.getFullYear());
  const noAno = lista.filter(o => (dataISO(o.fimPrevisto) || '').startsWith(ano) && !['Cancelada', 'Inativada'].includes(o.situacao));
  const emExec = lista.filter(o => o.situacao === OBRAS.EM_EXECUCAO);
  const investido = emExec.reduce((s, o) => s + (o.investimentoPrevisto || 0), 0);
  const comPct = emExec.filter(o => o.execucaoFisica != null && o.investimentoPrevisto);
  const basePct = comPct.reduce((s, o) => s + o.investimentoPrevisto, 0);
  const execPonderada = basePct ? comPct.reduce((s, o) => s + o.investimentoPrevisto * Math.min(100, o.execucaoFisica) / 100, 0) / basePct : null;
  // nos totais, um empenho ligado a mais de uma obra conta uma vez só
  const unicos = new Map();
  emExec.forEach(o => o.fin.chaves.forEach(k => unicos.set(k, fin.porNE.get(k))));
  const compartilhados = new Set();
  const vistos = new Map();
  lista.forEach(o => o.fin.chaves.forEach(k => { if(vistos.has(k) && vistos.get(k) !== o.id) compartilhados.add(k); vistos.set(k, o.id); }));
  return {
    lista, compartilhados,
    faltamAnos: [...new Set(emExec.flatMap(o => o.fin.faltam))].sort(),
    cenario: {
      emExecucao: emExec.length, investido, execPonderada, executadoValor: basePct * (execPonderada || 0),
      desatualizadas: emExec.filter(o => o.desatualizada),
      paralisadas: lista.filter(o => o.situacao === 'Paralisada'),
      atrasadas: lista.filter(o => o.atraso != null),
      entregaNoAno: { ano, total: noAno.length, concluidas: noAno.filter(o => o.situacao === 'Concluída').length },
      empenhado: [...unicos.values()].reduce((s, f) => s + f.empenhado, 0), pago: [...unicos.values()].reduce((s, f) => s + f.pago, 0),
    },
  };
}
