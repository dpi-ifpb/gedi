/* ================= Contratos (contas de controle do Tesouro Gerencial) — regras puras =================
 * A leitura dos arquivos é a do Tesouro Gerencial (tg-leitor.js, tipos "contratos" e "contratosId"); aqui, a base
 * de contratos do exercício (montada pela conta do GEDI a cada importação) e os cálculos das telas.
 * Fontes (dois relatórios do Tesouro Gerencial, filtro Órgão UGE 26417 e Conta Contábil começando com 81231):
 *   "Contratos"                  UG Executora, Conta Contábil, Conta Corrente, Mês Lançamento × Movim. Líquido e
 *                                Saldo (Conta Contábil). Um arquivo por ano. "000/AAAA" é o saldo de abertura.
 *   "Contratos e identificações" UG Executora, Conta Corrente, Favorecido Doc., Doc – Observação × Movim. Líquido.
 *                                Um ou mais anos por arquivo (o registro do contrato fica no ano em que foi firmado).
 * Contas (PCASP 8.1.2.3.1.TT.SS): TT = tipo do contrato (01 seguros, 02 serviços, 03 aluguéis, 04 fornecimento de
 *   bens, 09 serviços com controle por PC/RC); SS = 01 em execução (o que falta executar; o saldo passa de um ano
 *   para o outro) e 02 executados (o que foi executado no ano; começa em zero a cada ano).
 * A conta corrente é o código do contrato que cada UG cria no SIAFI (IC + sigla + sequencial). Quem é o contratado
 *   e qual é o objeto vêm do relatório de identificação: o documento de registro (o de maior valor positivo) traz o
 *   favorecido (CNPJ) e a observação (número do contrato e objeto).
 * A categoria (obras, energia, água, limpeza…) sai da natureza da despesa paga ao mesmo CNPJ pela mesma UG (ordens
 *   bancárias) e, na falta dela, de palavras da observação.
 * Proteção dos dados pessoais: favorecido pessoa física não é guardado (fica "PF", sem nome nem observação).
 */
const CT_MESES = ['000', 'JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const CT_TIPOS = { '01': 'Seguros', '02': 'Serviços', '03': 'Aluguéis', '04': 'Fornecimento de bens', '09': 'Serviços (PC/RC)' };

// categorias, na ordem em que aparecem; nat: prefixos da natureza detalhada; pal: palavras da observação (sem acento)
const CT_CATEGORIAS = [
  { id: 'obras',       nome: 'Obras e instalações',      nat: ['449051'],                                  pal: /\bOBRAS?\b|CONSTRU|REFORMA|AMPLIAC|EDIFICAC|PAVIMENTA|URBANIZA|ENGENHARIA/ },
  { id: 'energia',     nome: 'Energia elétrica',         nat: ['33903943'],                                pal: /ENERGIA ELETRICA|FORNECIMENTO DE ENERGIA|\bENERGISA\b/ },
  { id: 'agua',        nome: 'Água e esgoto',            nat: ['33903944'],                                pal: /\bAGUA\b|ESGOTO|\bCAGEPA\b/ },
  { id: 'limpeza',     nome: 'Limpeza e conservação',    nat: ['33903702', '33903022'],                    pal: /LIMPEZA|CONSERVACAO PREDIAL|HIGIENIZA/ },
  { id: 'vigilancia',  nome: 'Vigilância',               nat: ['33903703'],                                pal: /VIGILANCIA|SEGURANCA PATRIMONIAL/ },
  { id: 'fundacao',    nome: 'Fundações de apoio',       nat: [],                                          pal: /\bFUNDACAO\b|\bFUNETEC\b/ },
  { id: 'apoio',       nome: 'Apoio e outros terceirizados', nat: ['339037'],                              pal: /APOIO ADMINISTRATIVO|MAO DE OBRA|TERCEIRIZ|RECEPCIONIST|PORTARIA|MOTORISTA|COPEIR/ },
  { id: 'manutencao',  nome: 'Manutenção',               nat: ['33903916', '33903917', '33903919', '33903920', '33903024'], pal: /MANUTENCAO/ },
  { id: 'alimentacao', nome: 'Alimentação',              nat: ['33903941', '33903007'],                    pal: /ALIMENTA|REFEIC|RESTAURANTE|GENEROS ALIMENT|PNAE|AGRICULTURA FAMILIAR/ },
  { id: 'tic',         nome: 'TIC e telecomunicações',   nat: ['339040', '33903958', '44905235', '44905237', '44905241'], pal: /INTERNET|TELEFON|SOFTWARE|LICENC|OUTSOURCING|IMPRESS/ },
  { id: 'transporte',  nome: 'Transporte e veículos',    nat: ['33903303', '33903001', '33903039'],        pal: /VEICUL|TRANSPORTE|COMBUSTIV|LOCACAO DE ONIBUS/ },
  { id: 'bens',        nome: 'Materiais e equipamentos', nat: ['339030', '449052'],                        pal: null },
  { id: 'seguros',     nome: 'Seguros',                  nat: [],                                          pal: null },
  { id: 'alugueis',    nome: 'Aluguéis',                 nat: [],                                          pal: null },
  { id: 'servicos',    nome: 'Outros serviços',          nat: ['3390'],                                    pal: null },
];
const ctCategoria = id => CT_CATEGORIAS.find(c => c.id === id) || CT_CATEGORIAS[CT_CATEGORIAS.length - 1];

const ctNorm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const ctR = v => Math.round(v * 100) / 100;

/* ---------------- número e objeto do contrato ---------------- */
// "CONTRATO Nº 014/2025", "CT 14/25", "CONT. 14/2025" → "14/2025"
function ctNumeroContrato(texto){
  const m = /\b(?:CONTRATOS?|CONTR?\.?|CT)\s*(?:N[º°O]?\.?\s*|NUMERO\s*)?(\d{1,5})\s*\/\s*(\d{4}|\d{2})\b/.exec(ctNorm(texto).replace(/º/g, ''));
  if(!m) return '';
  const ano = m[2].length === 2 ? '20' + m[2] : m[2];
  return `${Number(m[1])}/${ano}`;
}
const ctNumeroIgual = (a, b) => { const x = ctNumeroContrato('CONTRATO ' + a), y = ctNumeroContrato('CONTRATO ' + b); return !!x && x === y; };
// texto da observação sem números pessoais
const ctLimparObs = t => String(t || '').replace(/\s+/g, ' ').trim();   // já mascarada na leitura (tg-leitor)

/* ---------------- categoria ---------------- */
// natPorFav: { 'UG|CNPJ': { natureza: valor pago } }; devolve { cat, nat }
function ctClassificar(ct, natPorFav){
  const tipo = ct.tp;
  if(tipo === '01') return { cat: 'seguros', nat: '' };
  if(tipo === '03') return { cat: 'alugueis', nat: '' };
  // palavras: primeiro na observação do registro; depois no nome do contratado (fundação antes de obras: "Fundação de… Engenharia")
  const pelaPal = () => {
    const obs = ctNorm(ct.obj), nome = ctNorm(ct.nome);
    const c = CT_CATEGORIAS.find(x => x.pal && x.pal.test(obs))
      || [...CT_CATEGORIAS].sort((x, y) => (y.id === 'fundacao') - (x.id === 'fundacao')).find(x => x.pal && x.pal.test(nome));
    return c ? c.id : null;
  };
  const pelaNat = nat => { const c = CT_CATEGORIAS.find(x => x.nat.some(p => nat.startsWith(p))); return c ? c.id : null; };
  const pagos = /^\d{14}$/.test(ct.fav) ? (natPorFav[`${ct.ug}|${ct.fav}`] || natPorFav[`*|${ct.fav}`] || null) : null;
  if(pagos){
    const lista = Object.entries(pagos).filter(([n]) => !/^319/.test(n)).sort((a, b) => b[1] - a[1]);   // pessoal (319…) não é contrato
    const total = lista.reduce((s, x) => s + x[1], 0);
    if(lista.length){
      const [nat, v] = lista[0];
      // fornecedor com mais de uma natureza relevante: a observação do contrato desempata
      if(v / total < 0.8){ const p = pelaPal(); if(p) return { cat: p, nat }; }
      const c = pelaNat(nat); if(c) return { cat: c, nat };
    }
  }
  const p = pelaPal(); if(p) return { cat: p, nat: '' };
  return { cat: tipo === '04' ? 'bens' : 'servicos', nat: '' };
}

/* ---------------- montagem da base ---------------- */
// natureza paga a cada CNPJ, por UG, nas ordens bancárias do exercício (linhas do tipo "pagamentos")
function ctNaturezaPorFavorecido(linhasPag){
  const r = {};
  (linhasPag || []).forEach(l => {
    if(l.tipoDoc !== 'CNPJ' || !l.natureza || !l.valor) return;
    const k = `${l.ug}|${l.doc}`; r[k] = r[k] || {};
    r[k][l.natureza] = ctR((r[k][l.natureza] || 0) + l.valor);
  });
  return r;
}
// saldos = { ano, cobreAte, linhas } (lote "contratos" do exercício, expandido); idents = [linhas de cada lote "contratosId"]
// natPorFav = ctNaturezaPorFavorecido(...). Devolve { ano, ate, cobreAte, contratos: [...] }
// contrato: { ug, cc, tp, fav (CNPJ, UG, 'PF' ou ''), tipoFav ('CNPJ' | 'UG' | 'PF' | ''), nome, num, obj, cat, nat,
//             ax: [saldos a executar, mês 0 = abertura], ex: [saldos executados no ano], novo }
function ctMontarBase(saldos, idents, natPorFav){
  const nat = { ...(natPorFav || {}) };
  // natureza paga ao CNPJ por qualquer UG (o contrato pode ser pago por outra UG): chave '*|CNPJ'
  Object.entries(natPorFav || {}).forEach(([k, v]) => { const c = '*|' + k.split('|')[1]; nat[c] = nat[c] || {}; Object.entries(v).forEach(([n, x]) => nat[c][n] = (nat[c][n] || 0) + x); });
  const por = new Map();
  let ate = 0;
  (saldos.linhas || []).forEach(x => {
    const k = x.ug + '|' + x.cc;
    if(!por.has(k)) por.set(k, { ug: x.ug, cc: x.cc, tp: String(x.conta).slice(5, 7), ax: Array(13).fill(null), ex: Array(13).fill(null) });
    const ct = por.get(k), arr = String(x.conta).endsWith('01') ? ct.ax : ct.ex;
    arr[x.mes] = ctR((arr[x.mes] || 0) + (x.saldo || 0));
    if(x.mes > ate && Math.abs(x.movim || 0) >= 0.005) ate = x.mes;
  });
  // identificação: por contrato × favorecido × observação; arquivos de anos que se sobrepõem valem pelo maior valor
  const idPor = new Map();
  (idents || []).forEach(linhas => {
    const doLote = new Map();
    (linhas || []).forEach(x => {
      const k = x.ug + '|' + x.cc;
      if(!por.has(k)) return;
      const kk = k + '\u0001' + x.fav + '\u0001' + x.obs;
      const y = doLote.get(kk) || { k, fav: x.fav, favNome: x.favNome, obs: x.obs, valor: 0 };
      y.valor += x.valor || 0; doLote.set(kk, y);
    });
    doLote.forEach((y, kk) => {
      if(!idPor.has(y.k)) idPor.set(y.k, new Map());
      const m = idPor.get(y.k), ant = m.get(kk);
      if(!ant || y.valor > ant.valor) m.set(kk, y);
    });
  });
  const contratos = [];
  por.forEach((ct, k) => {
    // meses sem lançamento: o saldo do mês anterior
    ['ax', 'ex'].forEach(a => { let ult = ct[a][0] == null ? 0 : ct[a][0]; for(let m = 0; m <= 12; m++){ if(ct[a][m] == null) ct[a][m] = m <= ate ? ult : null; else ult = ct[a][m]; } ct[a] = ct[a].slice(0, ate + 1); });
    ct.novo = !Math.abs(ct.ax[0]) && !Math.abs(ct.ex[0]);
    const linhas = [...(idPor.get(k) || new Map()).values()];
    const comFav = linhas.filter(l => /^\d{6}(\d{8})?$/.test(l.fav) || l.fav === 'PF');
    const reg = (comFav.length ? comFav : linhas).slice().sort((a, b) => b.valor - a.valor)[0];
    const fav = reg && reg.fav ? reg.fav : /^\d{14}$/.test(ct.cc) ? ct.cc : '';
    ct.tipoFav = fav === 'PF' ? 'PF' : /^\d{14}$/.test(fav) ? 'CNPJ' : /^\d{6}$/.test(fav) ? 'UG' : '';
    ct.fav = fav;
    ct.nome = ct.tipoFav === 'PF' ? 'Pessoa física' : reg && reg.fav === fav ? reg.favNome : '';
    // objeto e número: observações do registro e, se faltar, das demais linhas do mesmo favorecido
    const textos = ct.tipoFav === 'PF' ? [] : linhas.filter(l => l.fav === fav || !comFav.length).sort((a, b) => b.valor - a.valor).map(l => l.obs).filter(o => o && !/^(NAO SE APLICA|-[89])$/i.test(o));
    ct.obj = ctLimparObs(textos[0] || '').slice(0, 240);
    ct.num = textos.map(ctNumeroContrato).find(Boolean) || '';
    Object.assign(ct, ctClassificar(ct, nat));
    contratos.push(ct);
  });
  return { ano: saldos.ano, ate, cobreAte: saldos.cobreAte || null, contratos };
}

/* ---------------- armazenamento compacto ----------------
 * Como as linhas do Tesouro Gerencial: um contrato por linha de texto (campos separados por tabulação; as séries
 * mensais, por ";"). Um documento guarda centenas de contratos e conta uma entrada de índice por linha. */
const CT_CAMPOS = ['ug', 'cc', 'tp', 'fav', 'tipoFav', 'nome', 'num', 'obj', 'cat', 'nat', 'novo', 'ax', 'ex', 'exAnt'];
const CT_POR_PARTE = 500;
function ctCompactar(ct){
  return CT_CAMPOS.map(c => {
    const v = ct[c];
    if(c === 'ax' || c === 'ex') return (v || []).map(x => x == null ? '' : String(x)).join(';');
    if(c === 'novo') return v ? '1' : '';
    return v == null ? '' : String(v).replace(/[\t\n\r]/g, ' ');
  }).join('\t');
}
function ctExpandir(t){
  const p = String(t).split('\t'), ct = {};
  CT_CAMPOS.forEach((c, i) => {
    const v = p[i] == null ? '' : p[i];
    if(c === 'ax' || c === 'ex') ct[c] = v === '' ? [] : v.split(';').map(x => x === '' ? 0 : Number(x));
    else if(c === 'novo') ct[c] = v === '1';
    else if(c === 'exAnt') ct[c] = v === '' ? 0 : Number(v);
    else ct[c] = v;
  });
  return ct;
}

/* ---------------- cálculos para a tela ---------------- */
const ctUltimo = a => a.length ? a[a.length - 1] : 0;
// números de um contrato no ano: a executar (agora), executado no ano, registrado/acrescido no ano, por mês
function ctNumeros(ct){
  const aExecutar = ctUltimo(ct.ax), executado = ctUltimo(ct.ex);
  const porMes = ct.ex.map((v, m) => m === 0 ? 0 : ctR(v - ct.ex[m - 1]));
  const ultimoMov = porMes.reduce((u, v, m) => Math.abs(v) >= 0.005 ? m : u, 0);
  const total = aExecutar + executado;
  return { aExecutar, executado, total, pct: total > 0 ? executado / total : null, porMes, ultimoMov,
    situacao: aExecutar >= 0.005 ? 'execucao' : 'executado' };
}
// f = { unidade, cats: [categorias], tipo, situacao, busca }; unidadeDe(ct) → código
function ctFiltrar(lista, f, unidadeDe){
  const t = ctNorm(f.busca || '');
  const dig = String(f.busca || '').replace(/\D/g, '');
  return lista.filter(ct => (!f.unidade || unidadeDe(ct) === f.unidade) && (!(f.cats || []).length || f.cats.includes(ct.cat)) && (!f.tipo || ct.tp === f.tipo)
    && (!f.situacao || ct.n.situacao === f.situacao)
    && (!t || ctNorm(`${ct.nome} ${ct.obj} ${ct.cc} ${ct.num}`).includes(t) || (dig.length >= 3 && ct.tipoFav === 'CNPJ' && ct.fav.includes(dig))));
}
// resumo: totais, por categoria e por mês (executado no mês e a executar no fim do mês)
function ctResumo(lista, ate){
  const cats = new Map(), meses = Array.from({ length: ate }, (_, i) => ({ mes: i + 1, executado: 0, aExecutar: 0 }));
  let aExecutar = 0, executado = 0, ativos = 0, novos = 0;
  lista.forEach(ct => {
    const n = ct.n;
    aExecutar += n.aExecutar; executado += n.executado; if(n.situacao === 'execucao') ativos++; if(ct.novo) novos++;
    if(!cats.has(ct.cat)) cats.set(ct.cat, { cat: ct.cat, nome: ctCategoria(ct.cat).nome, contratos: 0, aExecutar: 0, executado: 0 });
    const c = cats.get(ct.cat); c.contratos++; c.aExecutar += n.aExecutar; c.executado += n.executado;
    for(let m = 1; m <= ate; m++){ meses[m - 1].executado += n.porMes[m] || 0; meses[m - 1].aExecutar += ct.ax[m] != null ? ct.ax[m] : 0; }
  });
  return { contratos: lista.length, ativos, novos, aExecutar, executado,
    porCategoria: [...cats.values()].sort((a, b) => (b.aExecutar + b.executado) - (a.aExecutar + a.executado)), porMes: meses };
}

/* ---------------- obras do ObrasGov × contratos ---------------- */
// cada contrato da obra (CNPJ do fornecedor + número) → o contrato do Tesouro Gerencial; devolve obraId → [contrato]
function ctContratosDasObras(obras, contratos){
  const porCnpj = new Map();
  contratos.forEach(ct => { if(ct.tipoFav === 'CNPJ'){ if(!porCnpj.has(ct.fav)) porCnpj.set(ct.fav, []); porCnpj.get(ct.fav).push(ct); } });
  const r = {};
  (obras || []).forEach(o => {
    const achados = [];
    (o.contratos || []).forEach(c => {
      const cand = porCnpj.get(String(c.cnpjFornecedor || '').replace(/\D/g, '')) || [];
      const peloNum = cand.filter(ct => c.numero && ct.num && ctNumeroIgual(ct.num, c.numero));
      // o mesmo contrato pode ter mais de um código no SIAFI (ex.: mudança de nomenclatura): entram todos
      const lista = peloNum.length ? peloNum : cand.length === 1 ? cand : [];
      lista.forEach(ct => { if(!achados.includes(ct)) achados.push(ct); });
    });
    if(achados.length) r[o.id] = achados;
  });
  return r;
}
// avanço financeiro da obra: executado acumulado (exAnt = executado nos anos anteriores importados + o do ano) ÷ (executado + a executar), mês a mês
function ctAvancoFinanceiro(cts){
  if(!cts || !cts.length) return null;
  const ate = Math.max(...cts.map(ct => ct.ax.length - 1));
  const serie = [];
  for(let m = 0; m <= ate; m++){
    let ex = 0, ax = 0;
    cts.forEach(ct => { ex += (ct.exAnt || 0) + (ct.ex[Math.min(m, ct.ex.length - 1)] || 0); ax += ct.ax[Math.min(m, ct.ax.length - 1)] || 0; });
    serie.push({ mes: m, executado: ex, aExecutar: ax, pct: ex + ax > 0 ? ex / (ex + ax) : null });
  }
  const u = serie[serie.length - 1];
  return { serie, executado: u.executado, aExecutar: u.aExecutar, total: u.executado + u.aExecutar, pct: u.pct };
}

/* ---------------- ObrasGov: a atualização está em dia? ----------------
 * O Tesouro Gerencial acompanha a execução; o ObrasGov tem de ser atualizado. Para cada obra em execução:
 *   execucao   — executado no contrato depois do mês da última atualização da execução física no ObrasGov (R$)
 *   prazo      — dias desde a última atualização acima do limite
 *   divergencia — distância (pontos percentuais) entre a execução financeira e a física, quando ≥ CT_DIVERGENCIA
 * devida = execucao > 0 ou prazo. A divergência é só um sinal para olhar a obra (um contrato pode cobrir parte dela). */
const CT_DIVERGENCIA = 25;
function ctAtualizacaoObra(o, cts, ano, limiteDias, hoje){
  const iso = o.execucaoAtualizadaEm ? String(o.execucaoAtualizadaEm).slice(0, 10) : '';
  const dias = iso ? Math.floor(((hoje || new Date()) - new Date(iso + 'T12:00:00')) / 864e5) : null;
  let execucao = 0;
  (cts || []).forEach(ct => {
    const a = iso ? Number(iso.slice(0, 4)) : 0, m = iso ? Number(iso.slice(5, 7)) : 0;
    const desde = a < ano ? 0 : a > ano ? 99 : m;   // meses do ano depois do mês da atualização
    for(let k = desde + 1; k < ct.ex.length; k++) execucao += ct.ex[k] - ct.ex[k - 1];
  });
  execucao = ctR(Math.max(0, execucao));
  const fin = ctAvancoFinanceiro(cts);
  const fis = o.execucaoFisica == null ? null : Number(o.execucaoFisica);
  const dif = fin && fin.pct != null && fis != null ? fin.pct * 100 - fis : null;
  const prazo = dias == null || dias > limiteDias;
  return { dias, execucao, prazo, divergencia: dif != null && Math.abs(dif) >= CT_DIVERGENCIA ? dif : null,
    devida: execucao >= 0.005 || prazo };
}
// contratos de obra com saldo a executar que nenhuma obra do ObrasGov alcançou (cadastro a conferir)
function ctObrasSemCadastro(contratos, porObra){
  const ligados = new Set(Object.values(porObra || {}).flat().map(ct => ct.ug + '|' + ct.cc));
  return contratos.filter(ct => ct.cat === 'obras' && !ligados.has(ct.ug + '|' + ct.cc) && ctUltimo(ct.ax) >= 0.005);
}

if(typeof module !== 'undefined') module.exports = { CT_MESES, CT_TIPOS, CT_CATEGORIAS, ctCategoria, ctNumeroContrato, ctNaturezaPorFavorecido, ctCompactar, ctExpandir, CT_POR_PARTE, ctUltimo: a => a.length ? a[a.length - 1] : 0,
  ctClassificar, ctMontarBase, ctNumeros, ctFiltrar, ctResumo, ctContratosDasObras, ctAvancoFinanceiro, ctAtualizacaoObra, ctObrasSemCadastro, CT_DIVERGENCIA };

/* ---------------- resumo das obras (gravado pela conta do GEDI em contratos_obras/atual) ----------------
 * bases = [{ ano, contratos }] dos exercícios importados (o mais recente é o atual). O executado dos anos anteriores
 * (exAnt) soma o executado de cada ano anterior do mesmo contrato. Devolve { ano, ate, anos, porObra, semObra } com
 * os contratos compactados (ctCompactar). */
function ctResumoObras(obras, bases){
  const ord = [...bases].sort((a, b) => a.ano - b.ano), atual = ord[ord.length - 1];
  const exAnt = new Map();
  ord.slice(0, -1).forEach(b => b.contratos.forEach(ct => { const k = ct.ug + '|' + ct.cc; exAnt.set(k, ctR((exAnt.get(k) || 0) + ctUltimo(ct.ex))); }));
  const comAnt = ct => ({ ...ct, exAnt: exAnt.get(ct.ug + '|' + ct.cc) || 0 });
  const por = ctContratosDasObras(obras, atual.contratos);
  const porObra = {};
  Object.entries(por).forEach(([id, l]) => { porObra[id] = l.map(ct => ctCompactar(comAnt(ct))); });
  return { ano: atual.ano, ate: atual.ate, anos: ord.map(b => b.ano), porObra,
    semObra: ctObrasSemCadastro(atual.contratos, por).map(ct => ctCompactar(comAnt(ct))) };
}
if(typeof module !== 'undefined') Object.assign(module.exports, { ctResumoObras });

/* ---------------- v6.41/v6.42 · empenhos de um contrato (correlação direta) ----------------
 * Liga cada empenho do Tesouro Gerencial (UG emitente, favorecido e processo da NE) aos contratos da mesma UG com o
 * mesmo contratado. Nunca pela descrição da NE (texto livre), nem pela natureza.
 *   processo   — o processo da NE é o do contrato no ContratosGov: ligação direta;
 *   confirmado — decisão gravada (contratos_vinculos/{ano}: decisoes["NE|UG|código"] = 'sim'), que prevalece;
 *   provavel   — v6.42: o contratado só tem esse contrato conhecido na UG. Não é direta: a base pode não ter um contrato
 *                antigo (anos não importados), o fornecedor pode ter vendido fora do contrato, ou ter contrato não
 *                registrado no SIAFI. A pessoa confirma (o contrato vem pré-selecionado);
 *   sugestao   — o contratado tem mais de um contrato possível na UG: a pessoa escolhe.
 * Processo diferente não exclui (o empenho anual de um contrato contínuo costuma sair em processo novo).
 * 'nao' gravado descarta, inclusive uma ligação direta ("Não é deste contrato").
 * Só entram os contratos que podem receber o empenho (ctCabeEmpenho): período pelo exercício e, com o ContratosGov,
 * pela vigência. Um empenho é de um só contrato: com uma ligação direta ou confirmada, as demais somem. */
const CT_VIAS = {
  processo:   { nome: 'Processo',     dica: 'O processo da NE é o do contrato no ContratosGov.', certa: true },
  confirmado: { nome: 'Confirmado',   dica: 'Ligação confirmada por uma pessoa.', certa: true },
  provavel:   { nome: 'Provável',     dica: 'O favorecido só tem este contrato conhecido nesta UG — falta confirmar (a base pode não ter contratos antigos, ou a compra pode ter sido fora do contrato).' },
  sugestao:   { nome: 'A confirmar',  dica: 'O favorecido tem mais de um contrato possível nesta UG: escolha de qual é o empenho.' },
};
const ctViaCerta = via => !!(CT_VIAS[via] && CT_VIAS[via].certa);
// o contrato pode receber o empenho? Empenho do exercício: contrato com execução ou saldo no ano (ou registrado nele);
// restos a pagar: contrato registrado antes do exercício. Com o ContratosGov (ct.gov.c: vi/vf = vigência), o ano da NE
// tem de estar dentro da vigência. Campos contábeis e datas, sem texto.
const ctAnoNE = e => Number(String(e.ne).slice(11, 15)) || null;
function ctCabeEmpenho(ct, e){
  const c = ct.gov && ct.gov.c, ano = ctAnoNE(e);
  if(c && ano){
    if(c.vf && Number(String(c.vf).slice(0, 4)) < ano) return false;
    if(c.vi && Number(String(c.vi).slice(0, 4)) > ano) return false;
  }
  if(!ct.n) return true;
  return e.exercicio ? (ct.n.executado > 0.005 || ct.n.aExecutar > 0.005 || !!ct.novo) : !ct.novo;
}
const ctDigitos = s => String(s || '').replace(/\D/g, '');
const ctChaveVinculo = (ne, ct) => `${ne}|${ct.ug}|${ct.cc}`;
// contratos, empenhos (TG.resumoEmpenhos), procDe(ct) = processo do contrato no ContratosGov (ou ''), decisoes {chave: 'sim'|'nao'}
function ctVincularEmpenhos(contratos, empenhos, procDe, decisoes, cabe){
  decisoes = decisoes || {};
  const porFav = new Map();
  (contratos || []).forEach(ct => {
    if(!ct.fav || ct.tipoFav === 'PF') return;
    const k = ct.ug + '|' + ct.fav;
    if(!porFav.has(k)) porFav.set(k, []);
    porFav.get(k).push(ct);
  });
  const porNE = new Map();
  for(const e of empenhos || []){
    if(!e.favorecido || /^pf$/i.test(e.favorecido)) continue;
    const todos = porFav.get((e.ug || String(e.ne).slice(0, 6)) + '|' + e.favorecido);
    if(!todos) continue;
    const cands = cabe ? todos.filter(ct => cabe(ct, e)) : todos;
    if(!cands.length) continue;
    const p = ctDigitos(e.processo), proc = ct => ctDigitos(procDe ? procDe(ct) : '');
    const vivos = cands.filter(ct => decisoes[ctChaveVinculo(e.ne, ct)] !== 'nao');
    if(!vivos.length) continue;
    const sim = vivos.filter(ct => decisoes[ctChaveVinculo(e.ne, ct)] === 'sim');
    const mesmos = p ? vivos.filter(ct => proc(ct) === p) : [];
    let lig;
    if(sim.length) lig = sim.map(ct => ({ e, ct, via: 'confirmado' }));
    else if(mesmos.length === 1) lig = [{ e, ct: mesmos[0], via: 'processo' }];
    else if(mesmos.length > 1) lig = mesmos.map(ct => ({ e, ct, via: 'sugestao' }));
    else if(vivos.length === 1) lig = [{ e, ct: vivos[0], via: 'provavel' }];
    else lig = vivos.map(ct => ({ e, ct, via: 'sugestao' }));
    porNE.set(e.ne, lig);
  }
  const porContrato = new Map();
  porNE.forEach(l => l.forEach(x => {
    const k = x.ct.ug + '|' + x.ct.cc;
    if(!porContrato.has(k)) porContrato.set(k, []);
    porContrato.get(k).push(x);
  }));
  return { porNE, porContrato };
}
// valores de um empenho na tela do contrato: do exercício (empenhado, liquidado, pago; saldo = a liquidar, como no SIAFI)
// ou de restos a pagar (inscrito, liquidado no ano dos não processados, pago); saldo do empenho = valor − cancelado − liquidado
const ctValoresNE = e => e.exercicio
  ? { valor: e.empenhado || 0, liquidado: e.liquidado || 0, pago: e.pago || 0, saldo: e.saldoNE || 0 }
  : { valor: e.rpInscrito || 0, liquidado: e.rpnpLiquidado || 0, pago: e.rpPago || 0, saldo: e.saldoNE || 0 };
// endereço do empenho no Portal da Transparência: o ID é a própria NE completa (UG + gestão + ano + NE + número)
const PORTAL_NE = 'https://portaldatransparencia.gov.br/despesas/empenho/';
const ctLinkPortalNE = ne => /^\d{11}\d{4}NE\d{6}$/.test(String(ne)) ? PORTAL_NE + ne : '';

/* ---------------- v6.42 · fila "Empenhos a associar" ----------------
 * A associar: empenhos sem ligação direta nem confirmada, agrupados por UG + fornecedor, com os contratos candidatos do
 * grupo e os de cada empenho (via 'provavel' = um só candidato, que a tela já traz selecionado; 'sugestao' = vários).
 * Sem contrato: empenhos de naturezas típicas de contrato (CT_NAT_CONTRATO) cujo favorecido (CNPJ) não tem contrato
 * na base do Tesouro Gerencial para a UG — contrato que falta na base ou despesa sem contrato. Só aponta; não associa.
 * Campos padronizados apenas (UG, CNPJ, natureza), nunca a descrição. */
const CT_NAT_CONTRATO = [
  { p: '339037', nome: 'Locação de mão de obra' },
  { p: '339040', nome: 'Serviços de TIC (PJ)' },
  { p: '339039', nome: 'Outros serviços de terceiros (PJ)' },
  { p: '449051', nome: 'Obras e instalações' },
];
const ctNatContrato = nat => CT_NAT_CONTRATO.find(n => String(nat || '').startsWith(n.p)) || null;
function ctFilaEmpenhos(contratos, empenhos, procDe, decisoes, cabe){
  const r = ctVincularEmpenhos(contratos, empenhos, procDe, decisoes, cabe);
  const grupos = new Map();
  r.porNE.forEach((l, ne) => {
    if(l.some(x => ctViaCerta(x.via))) return;
    const e = l[0].e, k = e.ug + '|' + e.favorecido, alvo = grupos;
    if(!alvo.has(k)) alvo.set(k, { k, ug: e.ug, fav: e.favorecido, nome: e.favorecidoNome || '', cands: new Map(), nes: [], valor: 0 });
    const g = alvo.get(k);
    l.forEach(x => g.cands.set(x.ct.ug + '|' + x.ct.cc, x.ct));
    g.nes.push({ e, cands: l.map(x => x.ct), via: l[0].via });
    g.valor += ctValoresNE(e).valor;
  });
  const comContrato = new Set((contratos || []).filter(ct => ct.fav).map(ct => ct.ug + '|' + ct.fav));
  const sem = new Map();
  (empenhos || []).forEach(e => {
    if(!/^\d{14}$/.test(e.favorecido || '')) return;
    const nat = ctNatContrato(e.natureza);
    if(!nat || comContrato.has(e.ug + '|' + e.favorecido)) return;
    const k = e.ug + '|' + e.favorecido;
    if(!sem.has(k)) sem.set(k, { k, ug: e.ug, fav: e.favorecido, nome: e.favorecidoNome || '', nats: new Set(), nes: [], valor: 0 });
    const g = sem.get(k);
    g.nats.add(nat.nome); g.nes.push(e); g.valor += ctValoresNE(e).valor;
  });
  const ord = (a, b) => b.valor - a.valor;
  const lista = m => [...m.values()].map(g => ({ ...g, cands: [...g.cands.values()], nProv: g.nes.filter(n => n.via === 'provavel').length })).sort(ord);
  return {
    associar: lista(grupos),
    semContrato: [...sem.values()].map(g => ({ ...g, nats: [...g.nats] })).sort(ord),
  };
}
