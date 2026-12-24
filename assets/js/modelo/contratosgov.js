/* ================= ContratosGov (Contratos.gov.br; v6.40) — modelo =================
 * Fonte da SITUAÇÃO CONTRATUAL (ativo, encerrado, vigência, aditivos). Os valores e a execução continuam vindo do
 * SIAFI/Tesouro Gerencial: o SIAFI tem a informação tão ou mais atualizada que o Contratos.gov.br; o "concluído" é
 * registro do setor de contratos e só existe lá. O GEDI nunca deduz "concluído" da execução financeira: a divergência
 * vira alerta.
 *
 * Entrada: a exportação CSV da lista de contratos do Contratos.gov.br (separada por vírgula, campos entre aspas), de uma
 * ou mais UGs. Lidas só as colunas abaixo; as demais (inclusive "Nome Responável Encerramento", nome de pessoa) são
 * descartadas na leitura. Fornecedor pessoa física: o CPF é mascarado já na leitura.
 *
 * Gravação (data/repo.js · contratosGov): contratosgov/{ug} { ug, linhas: [texto], total, arquivo, mes, enviadoPor,
 * enviadoEm, chave } — um documento por UG (a Reitoria cabe em um); contratosgov_meta/situacao { porUg: { ug: { mes,
 * em, por, total } }, ugs: [acompanhadas] } — lido no login de quem importa, para o aviso mensal.
 * Vínculo com o Tesouro Gerencial, sem palavras: UG atual + CNPJ do fornecedor e, quando houver mais de um contrato
 * do mesmo fornecedor na UG, o número do contrato (o código do TG traz o número: ICRE02823 = 028/23).
 */
const CG_COLUNAS = {   // cabeçalho da exportação → campo
  'ID do Contrato': 'id', 'Número do instrumento': 'num', 'Unidade Gestora Atual': 'ug', 'Unidade Gestora Origem do Contrato': 'ugOrigem',
  'Unidades Requisitantes': 'req', 'Tipo': 'tipo', 'Categoria': 'cat', 'Fornecedor': 'forn', 'Processo': 'proc', 'Objeto': 'obj',
  'Vig. Início': 'vi', 'Vig. Fim': 'vf', 'Valor Global': 'vg', 'Valor Acumulado': 'va', 'Situação': 'sit', 'Data Encerramento': 'enc',
  'Receita / Despesa': 'rd', 'Prorrogável': 'prorr', 'Atualizado em': 'atu', 'Código da Emenda': 'emenda',
};
const CG_OBRIGATORIAS = ['ID do Contrato', 'Número do instrumento', 'Unidade Gestora Atual', 'Fornecedor', 'Vig. Fim', 'Situação', 'Data Encerramento'];
const CG_CAMPOS = ['id', 'num', 'ug', 'ugOrigem', 'req', 'tipo', 'cat', 'doc', 'tipoDoc', 'nome', 'proc', 'obj', 'vi', 'vf', 'vg', 'va', 'sit', 'enc', 'rd', 'prorr', 'atu', 'emenda'];
const CG_OBJ_MAX = 400;   // o objeto é só para a tela: cortado para caber vários contratos num documento

// CSV com vírgula e aspas (inclusive vírgulas e quebras de linha dentro das aspas)
function cgLerCsv(texto){
  const t = String(texto || '').replace(/^\uFEFF/, '');
  const sep = (t.split('\n')[0].match(/";"/g) || []).length > (t.split('\n')[0].match(/","/g) || []).length ? ';' : ',';
  const linhas = [];
  let campo = '', linha = [], aspas = false;
  for(let i = 0; i < t.length; i++){
    const c = t[i];
    if(aspas){
      if(c === '"'){ if(t[i + 1] === '"'){ campo += '"'; i++; } else aspas = false; }
      else campo += c;
    } else if(c === '"') aspas = true;
    else if(c === sep){ linha.push(campo); campo = ''; }
    else if(c === '\n' || c === '\r'){
      if(c === '\r' && t[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      if(linha.length > 1 || linha[0] !== '') linhas.push(linha);
      linha = [];
    } else campo += c;
  }
  if(campo !== '' || linha.length){ linha.push(campo); linhas.push(linha); }
  return { cab: (linhas.shift() || []).map(x => x.trim()), linhas };
}
const cgDig = s => String(s || '').replace(/\D/g, '');
const cgCodigo = s => (String(s || '').match(/^\s*(\d{6})/) || [])[1] || '';                    // "158138 - IF DA PARAIBA" → 158138
const cgValor = s => { const t = String(s || '').replace(/[^\d,.-]/g, ''); if(!t) return 0; const n = Number(t.replace(/\./g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const cgData = s => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : ''; };  // dd/mm/aaaa[ hh:mm] → aaaa-mm-dd
const cgDataHora = s => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})/); return m ? `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}` : cgData(s); };
// "02.168.943/0001-53 - FUNDACAO…" → documento, tipo e nome (CPF mascarado; o nome de pessoa física não é guardado)
function cgFornecedor(s){
  const t = String(s || '').trim(), m = t.match(/^([\d./-]+)\s*-\s*(.*)$/);
  const d = cgDig(m ? m[1] : t);
  if(d.length === 14) return { doc: d, tipoDoc: 'CNPJ', nome: (m ? m[2] : '').replace(/\.\.\.$/, '').trim() };
  if(d.length === 11) return { doc: mascararCPF(d), tipoDoc: 'CPF', nome: '' };   // como nos pagamentos: só o CPF mascarado; o nome não
  return { doc: '', tipoDoc: d ? 'outro' : '', nome: (m ? m[2] : t).replace(/\.\.\.$/, '').trim() };
}
// lê a exportação: { contratos, ugs, erros, ignoradas }
function cgLerExportacao(texto){
  const { cab, linhas } = cgLerCsv(texto);
  const faltam = CG_OBRIGATORIAS.filter(c => !cab.includes(c));
  if(faltam.length) return { contratos: [], ugs: [], erros: [`Não parece a exportação de contratos do ContratosGov: faltam as colunas ${faltam.join(', ')}.`], ignoradas: [] };
  const idx = {}; cab.forEach((c, i) => { if(CG_COLUNAS[c]) idx[CG_COLUNAS[c]] = i; });
  const ignoradas = cab.filter(c => !CG_COLUNAS[c]);
  const erros = [], contratos = [];
  linhas.forEach((l, n) => {
    const v = k => idx[k] == null ? '' : String(l[idx[k]] == null ? '' : l[idx[k]]).trim();
    const id = cgDig(v('id')), ug = cgCodigo(v('ug'));
    if(!id || !ug){ erros.push(`Linha ${n + 2}: sem ID do contrato ou UG atual.`); return; }
    const f = cgFornecedor(v('forn'));
    contratos.push({ id, num: v('num'), ug, ugOrigem: cgCodigo(v('ugOrigem')) || ug, req: v('req'), tipo: v('tipo'), cat: v('cat'),
      doc: f.doc, tipoDoc: f.tipoDoc, nome: f.nome, proc: v('proc'), obj: v('obj').replace(/\s+/g, ' ').slice(0, CG_OBJ_MAX),
      vi: cgData(v('vi')), vf: cgData(v('vf')), vg: cgValor(v('vg')), va: cgValor(v('va')), sit: v('sit'), enc: cgData(v('enc')),
      rd: v('rd'), prorr: v('prorr'), atu: cgDataHora(v('atu')), emenda: v('emenda') });
  });
  const ugs = [...new Set(contratos.map(c => c.ug))].sort();
  return { contratos, ugs, erros, ignoradas };
}
const cgCompactar = c => CG_CAMPOS.map(k => String(c[k] == null ? '' : c[k]).replace(/[\t\n]/g, ' ')).join('\t');
const cgExpandir = l => { const p = String(l).split('\t'), c = {}; CG_CAMPOS.forEach((k, i) => { c[k] = p[i] || ''; }); c.vg = Number(c.vg) || 0; c.va = Number(c.va) || 0; return c; };
// chave do conteúdo (para não gravar o que não mudou)
function cgChave(linhas){ let h = 5381; const s = linhas.join('\n'); for(let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + linhas.length; }

/* ---------------- situação contratual ----------------
 * Só com o que o Contratos.gov.br registra (nada de inferência pela execução):
 *   encerrado  — tem data de encerramento (ou situação Inativo);
 *   vencido    — "Ativo", sem encerramento, com a vigência já terminada: procedimento pendente no Contratos.gov.br;
 *   a vencer   — vigente, terminando em até 90 dias;
 *   vigente    — o resto dos ativos. */
const CG_SITUACOES = {
  vigente: { rotulo: 'Vigente', classe: 'tag-ok' },
  avencer: { rotulo: 'Vigente · a vencer', classe: 'tag-alerta' },
  vencido: { rotulo: 'Vencido sem encerramento', classe: 'tag-erro' },
  encerrado: { rotulo: 'Encerrado', classe: 'tag-neutra' },
  receita: { rotulo: 'Receita', classe: 'tag-neutra' },
};
function cgSituacao(c, hojeIso){
  if(/receita/i.test(c.rd)) return 'receita';
  if(c.enc || /inativ/i.test(c.sit)) return 'encerrado';
  if(c.vf && c.vf < hojeIso) return 'vencido';
  if(c.vf){ const dias = (new Date(c.vf) - new Date(hojeIso)) / 864e5; if(dias <= 90) return 'avencer'; }
  return 'vigente';
}

/* ---------------- vínculo com o Tesouro Gerencial ----------------
 * ct: contrato da base do TG (modelo/contratos.js: ug, cc = código no SIAFI, fav = CNPJ, num). Correlação direta:
 * mesma UG e mesmo CNPJ; com mais de um contrato do fornecedor na UG, o número (00028/2023 ↔ ICRE02823 ou num 28/2023).
 * Sem par único: "a confirmar" (nunca liga por palavras). */
const cgNumero = s => { const m = String(s || '').match(/(\d+)\s*\/\s*(\d{2,4})/); return m ? `${Number(m[1])}/${m[2].slice(-2)}` : ''; };
const cgNumeroDoCodigo = cc => { const m = String(cc || '').match(/(\d{3})(\d{2})$/); return m ? `${Number(m[1])}/${m[2]}` : ''; };
function cgVincular(cg, baseTG){
  const porChave = new Map();
  (baseTG || []).forEach(ct => { const k = ct.ug + '|' + cgDig(ct.fav); if(!porChave.has(k)) porChave.set(k, []); porChave.get(k).push(ct); });
  return cg.map(c => {
    const cand = c.tipoDoc === 'CNPJ' ? (porChave.get(c.ug + '|' + c.doc) || []) : [];
    const n = cgNumero(c.num);
    const pelo = cand.filter(ct => n && (cgNumero(ct.num) === n || cgNumeroDoCodigo(ct.cc) === n));
    // só pelo fornecedor quando ele tem um contrato só na UG e o TG não traz número que o contradiga
    const semNumero = cand.length === 1 && !cgNumero(cand[0].num) && !cgNumeroDoCodigo(cand[0].cc);
    const tg = pelo.length ? pelo : semNumero ? cand : [];
    return { ...c, tg, vinculo: tg.length ? (pelo.length ? 'numero' : 'fornecedor') : cand.length ? 'confirmar' : 'semTG' };
  });
}

/* ---------------- aviso mensal ----------------
 * A cada mês, as UGs acompanhadas precisam de uma importação feita no próprio mês. Pendentes: as que não têm. */
const CG_UGS_PADRAO = ['158138'];   // começa pela Reitoria (o roteiro: validar com o setor de contratos e depois os campi)
function cgPendentes(meta, mesAtual){
  const ugs = (meta && meta.ugs && meta.ugs.length) ? meta.ugs : CG_UGS_PADRAO;
  const por = (meta && meta.porUg) || {};
  return ugs.filter(u => !por[u] || por[u].mes !== mesAtual);
}

/* ---------------- cruzamento com a lista de contratos (Financeiro → Contratos) ----------------
 * Calculado na tela, a cada desenho (nada gravado): a ordem das importações não importa. Sem a base do TG, a tela de
 * contratos mostra o aviso de sempre; sem ContratosGov de uma UG, os contratos dela ficam "UG sem importação".
 * tg: contratos da base do TG (com ct.n já calculado); docs: importações do ContratosGov (uma por UG).
 * Devolve, por contrato do TG (chave ug|cc), { estado, c } e a lista dos que só existem no ContratosGov. */
const CG_ALERTAS = {   // rótulo depois do número: "3 vencidos sem encerramento"
  vencido: 'vencidos sem encerramento',
  avencer: 'a vencer em até 90 dias',
  encerradoComSaldo: 'encerrados no ContratosGov com saldo a executar no SIAFI',
  semSaldoAtivo: 'sem saldo no SIAFI e ativos no ContratosGov',
  naoEncontrado: 'não encontrados no ContratosGov',
  soGov: 'só no ContratosGov (sem registro no TG)',
};
const CG_FILTRO_GOV = { vigente: 'Vigentes', avencer: 'A vencer em até 90 dias', vencido: 'Vencidos sem encerramento', encerrado: 'Encerrados',
  naoEncontrado: 'Não encontrados no ContratosGov', semImportacao: 'UG sem importação do ContratosGov',
  encerradoComSaldo: 'Encerrados com saldo a executar no SIAFI', semSaldoAtivo: 'Sem saldo no SIAFI e ativos no ContratosGov', soGov: 'Só no ContratosGov' };
function cgCruzar(tg, docs, hojeIso){
  const ugsGov = new Set((docs || []).map(d => d.ug));
  const todosGov = (docs || []).flatMap(d => d.contratos);
  const lig = cgVincular(todosGov, tg || []);
  const porTG = new Map(), usados = new Set();
  lig.forEach(c => { if(c.vinculo === 'numero' || c.vinculo === 'fornecedor') c.tg.forEach(t => { const k = t.ug + '|' + t.cc; if(!porTG.has(k)){ porTG.set(k, { ...c, s: cgSituacao(c, hojeIso) }); usados.add(c.id); } }); });
  const estado = ct => {
    const g = porTG.get(ct.ug + '|' + ct.cc);
    if(g) return { estado: g.s, c: g };
    return { estado: ugsGov.has(ct.ug) ? 'naoEncontrado' : 'semImportacao', c: null };
  };
  const soGov = lig.filter(c => !usados.has(c.id) && !/receita/i.test(c.rd)).map(c => ({ ...c, s: cgSituacao(c, hojeIso) })).filter(c => c.s !== 'encerrado');
  return { ugsGov, porTG, estado, soGov, temGov: ugsGov.size > 0 };
}
// alertas de um contrato do TG cruzado (pode ter mais de um)
function cgAlertasDe(ct, est){
  const a = [];
  if(est.estado === 'vencido') a.push('vencido');
  if(est.estado === 'avencer') a.push('avencer');
  if(est.estado === 'naoEncontrado') a.push('naoEncontrado');
  if(est.estado === 'encerrado' && ct.n && ct.n.aExecutar > 0.005) a.push('encerradoComSaldo');
  if(['vigente', 'avencer', 'vencido'].includes(est.estado) && ct.n && ct.n.situacao === 'executado') a.push('semSaldoAtivo');
  return a;
}
