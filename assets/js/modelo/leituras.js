/* =====================================================================
 * Leituras do banco (v6.31) — modelo (regras puras)
 * Soma os documentos uso_leituras/{dia}_{e-mail} (contagens por coleção e por tela, de cada pessoa por dia).
 * ===================================================================== */
const LIMITE_LEITURAS_DIA = 50000;   // plano gratuito do Firestore (Spark)
// nomes das coleções para quem lê a tela (o resto aparece com o caminho)
const NOMES_COLECOES = {
  tg_lotes: 'Importações do Tesouro Gerencial (lista)',
  tg_lotes__partes: 'Importações do Tesouro Gerencial (linhas)',
  tg_meta: 'Versão da lista de importações',
  assist_assoc: 'Associações de benefícios (índice)', assist_assoc__blocos: 'Associações de benefícios (blocos)',
  assist_associacoes: 'Associações de benefícios (formato antigo)',
  obras_lotes: 'Obras (lista de consultas)', obras_lotes__partes: 'Obras (linhas)', obras_financeiro: 'Obras (resumo financeiro)',
  usuarios: 'Usuários', despesas: 'Despesas', historico: 'Histórico de alterações', unidades: 'Unidades', ugrs: 'UGRs',
  pecas: 'Peças orçamentárias', origens: 'Origens', acoes: 'Ações', ptres: 'PTRES', posicoes: 'Posições no ID',
  financiadores: 'Financiadores', transferencias: 'Transferências', config: 'Configurações',
  tg_automatica: 'Importação automática (agenda e estado)', tg_automatica__verificacoes: 'Importação automática (verificações)',
  tg_automatica__emails: 'Importação automática (e-mails processados)',
  obras_automatica: 'Obras automáticas (agenda e estado)', obras_automatica__verificacoes: 'Obras automáticas (verificações)',
  uso_leituras: 'Leituras do banco (esta tela)', dados_estaticos: 'Dados das planilhas (telas antigas)',
};
const nomeColecao = k => NOMES_COLECOES[k] || String(k).replace(/__/g, ' › ');
// período → primeiro dia (AAAA-MM-DD, fuso de Fortaleza)
function inicioPeriodoLeituras(periodo, hoje){
  const d = new Date(hoje + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (periodo === '7dias' ? 6 : periodo === 'ontem' ? 1 : 0));
  return d.toISOString().slice(0, 10);
}
// docs = [{ dia, email, total, col, tela }] → somas por coleção, tela, pessoa e dia
function resumoLeituras(docs, periodo, hoje){
  const de = inicioPeriodoLeituras(periodo, hoje), ate = periodo === 'ontem' ? de : hoje;
  const dentro = docs.filter(d => d.dia >= de && d.dia <= ate);
  const somar = (alvo, k, n) => { alvo[k] = (alvo[k] || 0) + (Number(n) || 0); };
  const col = {}, tela = {}, pessoa = {}, dia = {};
  let total = 0;
  dentro.forEach(d => {
    total += Number(d.total) || 0;
    Object.entries(d.col || {}).forEach(([k, n]) => somar(col, k, n));
    Object.entries(d.tela || {}).forEach(([k, n]) => somar(tela, k, n));
    somar(pessoa, d.email || '?', d.total);
    somar(dia, d.dia, d.total);
  });
  const lista = o => Object.entries(o).map(([k, n]) => ({ k, n, pct: total ? n / total : 0 })).sort((a, b) => b.n - a.n);
  return { de, ate, total, col: lista(col), tela: lista(tela), pessoa: lista(pessoa), dia: lista(dia).sort((a, b) => b.k.localeCompare(a.k)),
    hoje: dia[hoje] || 0, pctHoje: (dia[hoje] || 0) / LIMITE_LEITURAS_DIA };
}
