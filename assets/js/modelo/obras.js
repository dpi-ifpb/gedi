/* ================= Modelo · Obras (ObrasGov) =================
 * Regras puras, sem tela e sem banco: leitura dos registros da API pública do ObrasGov, cruzamento com
 * os empenhos importados do Tesouro Gerencial e os números que as telas mostram.
 * Fonte: https://api-publica.obrasgov.gestao.gov.br/obras (sem autenticação). A importação (automática
 * ou pedida na aplicação) grava as obras já no formato de normalizarObra; a tela só lê.
 */
const OBRAS = {
  CNPJ_IFPB: '10783898000175',
  UG_PADRAO: '158138', GESTAO: '26417',     // chave completa do empenho = UG + gestão + nº (2024NE000392)
  DIAS_DESATUALIZADA: 45,                    // execução física sem atualização há mais que isso
  SITUACOES: ['Em execução', 'Paralisada', 'Cadastrada', 'Concluída', 'Cancelada', 'Inativada'],
  // faixas de execução física: cor dos marcadores no mapa e das barras na tabela
  FAIXAS: [
    { ate: 25,  rotulo: 'até 25%',     cls: 'of1' },
    { ate: 50,  rotulo: '25% a 50%',   cls: 'of2' },
    { ate: 75,  rotulo: '50% a 75%',   cls: 'of3' },
    { ate: 100, rotulo: '75% a 99%',   cls: 'of4' },
    { ate: 101, rotulo: 'concluída (100%)', cls: 'of5' },
  ],
};

/* ---------------- leitura dos registros da API ---------------- */
// "POINT (-34.86 -7.11)" → { lon, lat }. A API traz longitude malformada em algumas obras; o pin é confiável.
function pontoDoPin(pin){
  const m = String(pin || '').match(/POINT\s*\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\)/i);
  return m ? { lon: Number(m[1]), lat: Number(m[2]) } : null;
}
const chaveEmpenho = (nr, ug) => (ug || OBRAS.UG_PADRAO) + OBRAS.GESTAO + String(nr || '').trim().toUpperCase();
const nuloSeVazio = v => (v === undefined || v === '' ? null : v);
// junta o que as cinco consultas trazem de uma obra; campo vazio fica null (nada é estimado)
function normalizarObra(p, exec, contratos, empenhos, geo){
  const pt = pontoDoPin(((p.pins || [])[0] || {}).pin);
  const inv = (p.investimentos_previstos || []).map(i => ({ fonte: nuloSeVazio(i.desc_nome_fonte_recurso), valor: Number(i.vl_investimento_previsto) || 0 }));
  const e = (exec || [])[0] || {};
  const g = (geo || [])[0] || {};
  return {
    id: String(p.id_projeto_investimento), nome: nuloSeVazio(p.desc_nome), descricao: nuloSeVazio(p.desc_projeto),
    endereco: nuloSeVazio(p.desc_endereco), cep: nuloSeVazio(p.nr_cep),
    municipio: nuloSeVazio(g.no_municipio), codIbge: nuloSeVazio(g.cod_ibge),
    lat: pt ? pt.lat : null, lon: pt ? pt.lon : null,
    natureza: nuloSeVazio(p.natureza_intervencao), especie: nuloSeVazio(p.especie_intervencao), situacao: nuloSeVazio(p.situacao),
    inicioPrevisto: nuloSeVazio(p.dt_inicial_prevista), fimPrevisto: nuloSeVazio(p.dt_final_prevista),
    fontes: inv, investimentoPrevisto: inv.length ? inv.reduce((s, i) => s + i.valor, 0) : null,
    execucaoFisica: e.percentual_execucao_fisica == null ? null : Number(e.percentual_execucao_fisica),
    inicioExecucao: nuloSeVazio(e.dt_inicial_execucao), fimExecucao: nuloSeVazio(e.dt_final_execucao),
    execucaoAtualizadaEm: nuloSeVazio(e.dt_atualizacao_execucao),
    contratos: (contratos || []).map(c => ({ numero: nuloSeVazio(c.numero_contrato), processo: nuloSeVazio(c.processo), licitacao: nuloSeVazio(c.licitacao_numero),
      fornecedor: nuloSeVazio(c.fornecedor_contrato), cnpjFornecedor: nuloSeVazio(c.cnpj_fornecedor_contrato),
      vigenciaInicio: nuloSeVazio(c.vigencia_inicio_contrato), vigenciaFim: nuloSeVazio(c.vigencia_fim_contrato), link: nuloSeVazio(c.link_transparencia) })),
    empenhos: (empenhos || []).map(x => ({ nr: nuloSeVazio(x.nr_empenho), chave: x.nr_empenho ? chaveEmpenho(x.nr_empenho) : null })),
  };
}

/* ---------------- cruzamento com os empenhos do Tesouro Gerencial ----------------
 * linhasPorAno: { ano: linhas do relatório de execuções daquele ano }. Para cada empenho, soma:
 *  empenhado: o empenhado no ano de emissão (o ano do número: 2024NE… → relatório de 2024);
 *  pago: o pago no ano de emissão mais os restos a pagar pagos nos anos seguintes.
 * Só entra o que foi importado: faltando um ano, o empenho fica marcado como incompleto. */
function financeiroPorEmpenho(linhasPorAno){
  const m = new Map();
  Object.keys(linhasPorAno).forEach(ano => (linhasPorAno[ano] || []).forEach(x => {
    if(!x.ne) return;
    const r = m.get(x.ne) || { empenhado: 0, liquidado: 0, pago: 0, anos: new Set() };
    const emissao = (x.ne.match(/(\d{4})NE/) || [])[1];
    if(emissao === String(ano)){ r.empenhado += x.empenhado || 0; r.liquidado += x.liquidado || 0; r.pago += x.pago || 0; }
    else { r.liquidado += x.rpnpLiquidado || 0; r.pago += (x.rppPago || 0) + (x.rpnpPago || 0); }
    r.anos.add(String(ano));
    m.set(x.ne, r);
  }));
  return m;
}
// valores de uma obra; um empenho em mais de uma obra é contado em cada uma, mas avisado (e uma vez só nos totais)
function financeiroDaObra(o, porNE, anosImportados){
  if(o.exemplo) return { ...o.exemplo, faltam: [], compartilhados: [] };   // PROTÓTIPO: dados de exemplo
  let empenhado = 0, liquidado = 0, pago = 0; const faltam = [];
  (o.empenhos || []).forEach(e => {
    const f = porNE.get(e.chave);
    const ano = (e.nr || '').slice(0, 4);
    if(!f || !anosImportados.includes(ano)){ faltam.push(e.nr); }
    if(f){ empenhado += f.empenhado; liquidado += f.liquidado; pago += f.pago; }
  });
  return { empenhado, liquidado, pago, faltam };
}

/* ---------------- números das telas ---------------- */
const diasDesde = (iso, hoje) => iso ? Math.floor((hoje - new Date(iso + 'T12:00:00')) / 864e5) : null;
const faixaDaObra = pct => pct == null ? null : OBRAS.FAIXAS.find(f => pct < f.ate || (f.ate === 101 && pct >= 100));
// vm da tela de Obras e dos cards do Início
function montarObras(obras, porNE, anosImportados, hoje){
  hoje = hoje || new Date();
  const lista = obras.map(o => {
    const fin = financeiroDaObra(o, porNE, anosImportados);
    const dias = diasDesde(o.execucaoAtualizadaEm, hoje);
    return { ...o, fin, dias, faixa: faixaDaObra(o.execucaoFisica),
      pctPago: fin.empenhado > 0 ? fin.pago / fin.empenhado : null,
      desatualizada: o.situacao === 'Em execução' && (dias == null || dias > OBRAS.DIAS_DESATUALIZADA) };
  });
  const emExec = lista.filter(o => o.situacao === 'Em execução');
  const investido = emExec.reduce((s, o) => s + (o.investimentoPrevisto || 0), 0);
  const comPct = emExec.filter(o => o.execucaoFisica != null && o.investimentoPrevisto);
  const basePct = comPct.reduce((s, o) => s + o.investimentoPrevisto, 0);
  const execPonderada = basePct ? comPct.reduce((s, o) => s + o.investimentoPrevisto * o.execucaoFisica / 100, 0) / basePct : null;
  const porSituacao = OBRAS.SITUACOES.map(s => [s, lista.filter(o => o.situacao === s).length]).filter(([, n]) => n);
  return {
    lista, porSituacao,
    cenario: {
      emExecucao: emExec.length, investido, execPonderada, executadoValor: basePct * (execPonderada || 0),
      desatualizadas: emExec.filter(o => o.desatualizada),
      paralisadas: lista.filter(o => o.situacao === 'Paralisada'),
      empenhado: emExec.reduce((s, o) => s + o.fin.empenhado, 0), pago: emExec.reduce((s, o) => s + o.fin.pago, 0),
    },
  };
}
