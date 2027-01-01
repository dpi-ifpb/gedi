/* ================= Leitura dos relatórios do Tesouro Gerencial =================
 * Funções puras (sem tela e sem banco): reconhecem o arquivo, conferem a estrutura,
 * transformam cada linha num registro do GEDI e calculam as análises.
 * Usadas pela área de Integrações (envio manual) e, no futuro, pela leitura
 * automática das submissões que chegam por e-mail — as duas passam por aqui.
 *
 * Relatórios aceitos (ver RELATORIOS_TG):
 *   dotacao  Dotação: dotação inicial, suplementar, especial, extraordinária,
 *            cancelada/remanejada e crédito indisponível, por dia, evento e classificação.
 *   nc       Créditos: provisões e destaques recebidos e concedidos, por documento.
 *   execucao Execuções: empenhado, liquidado, pago e restos a pagar, por dia, empenho (NE) e classificação.
 *   eventos  Execuções – eventos: o que aconteceu com cada empenho (emissão, reforço, anulação,
 *            cancelamento de restos a pagar), por dia, NE e evento do SIAFI. Dá nome aos movimentos
 *            do relatório de execuções, que fornece os valores.
 *   pagamentos Ordens bancárias: cada OB paga, com o favorecido (CPF/CNPJ e nome), a ação, a natureza e a observação.
 *            O CPF é guardado mascarado (***.456.789-**); o completo sai em res.privado (OB → CPF), que vai para
 *            uma área que nenhum navegador lê (pag_privado) e só o serviço de exportação usa.
 */
const TG = (() => {

  /* ---------------- catálogo dos relatórios ---------------- */
  // grupos de colunas do cabeçalho do Tesouro Gerencial. "partes" = nomes das colunas do grupo
  // (o TG escreve o título só na 1ª coluna; as seguintes vêm em branco: código, nome…)
  const GRUPOS = {
    'Dia Lançamento':        ['dia'],
    'NC - Dia Emissão':      ['dia'],
    'Evento':                ['evento', 'eventoNome'],
    'Esfera Orçamentária':   ['esfera', 'esferaNome'],
    'Tipo Crédito':          ['tipoCredito', 'tipoCreditoNome'],
    'UG Executora':          ['ug', 'ugNome'],
    'UG Responsável':        ['ugr', 'ugrNome'],
    'UGR':                   ['ugr', 'ugrNome'],
    'Emitente - UG':         ['ugEmitente', 'ugEmitenteNome'],
    'Favorecido Doc.':       ['ugFavorecida', 'ugFavorecidaNome'],
    'Fonte SOF':             ['fonte'],
    'Resultado Primário Lei':['rp', 'rpNome'],
    'Plano Orçamentário':    ['uo', 'funcao', 'subfuncao', 'programa', 'acao', 'po', 'poNome'],
    'Programa Governo':      ['programa2', 'programaNome'],
    'Ação Governo':          ['acao2', 'acaoNome'],
    'Grupo Despesa':         ['gnd', 'gndNome'],
    'Natureza Despesa':      ['natureza', 'naturezaNome'],
    'PTRES':                 ['ptres'],
    'PI':                    ['pi', 'piNome'],
    'Conta Contábil':        ['conta', 'contaNome'],
    'Documento Origem':      ['documento'],
    'Documento':             ['docPag'],   // v6.49: o documento que pagou (OB, DF, DR, GR…), no relatório Pagamentos por documento
    'Doc - Observação':      ['observacao'],
    'NE CCor':               ['ne'],
    'NE CCor - Descrição':   ['descricao'],
    'NE - Descrição':        ['descricao'],
    'NE CCor - Núm. Processo': ['processo'],
    'NE CCor - Favorecido':  ['favorecido', 'favorecidoNome'],
    'Natureza Despesa Detalhada': ['natureza', 'naturezaNome'],
    'OB - Dia Saque Bacen':  ['saque'],   // v6.49: o dia do lançamento (quando vem) é o 'dia'; sem ele, o saque
    'OB':                    ['ob'],
    'OB - Tipo':             ['obTipo'],   // v6.50: OB Fatura, OB Judicial, OBC… (pagamentos por documento)
    'Fonte Recursos Detalhada': ['fonte', 'fonteNome'],
    'Item Informação':       ['item', 'itemNome'],
    'Conta Corrente':        ['cc'],
    'Mês Lançamento':        ['mesLanc'],
    // v6.51 · Compromissos a pagar (documento hábil do SIAFI, compromissos pendentes de realização)
    'DH - UG Emitente':      ['ug', 'ugNome'],
    'DH - Doc. Origem':      ['docOrigem'],
    'Documento Hábil':       ['dh'],
    'DH - Situação':         ['sit', 'sitNome'],
    'Compr. - Tipo Doc. Realização': ['real', 'realNome'],
    'Compr. - Tipo':         ['comp', 'compNome'],
    'DH Item - Nota Empenho':['ne'],
    'DH - Credor':           ['credor', 'credorNome'],
    'DH - Dia Emissão':      ['emissao'],
    'DH - Dia Ateste':       ['ateste'],
    'DH Item - Fonte Recursos Det.': ['fonte'],
    'DH Item - Natureza Despesa Det.': ['natureza'],
    'DH - Dia Vencimento':   ['venc'],
    'DH - Processo':         ['processo'],
  };

  // itens de informação do relatório de dotação (código → campo do GEDI)
  const ITENS_DOTACAO = {
    '9':  { campo: 'inicial',       nome: 'Dotação inicial' },
    '10': { campo: 'suplementar',   nome: 'Dotação suplementar' },
    '11': { campo: 'especial',      nome: 'Dotação especial' },
    '12': { campo: 'extraordinaria',nome: 'Dotação extraordinária' },
    '14': { campo: 'cancelada',     nome: 'Dotação cancelada e remanejada' },
    '20': { campo: 'indisponivel',  nome: 'Crédito indisponível' },
  };
  const ITENS_IGNORADOS = {
    '13': 'Dotação atualizada: o GEDI calcula (inicial + suplementar + especial + extraordinária + cancelada/remanejada).',
    '19': 'Crédito disponível: o GEDI calcula; trazer este item multiplica o arquivo com empenhos e provisões.',
  };
  const CAMPOS_DOTACAO = Object.values(ITENS_DOTACAO).map(i => i.campo);

  // itens de informação do relatório de execuções (todos na versão "controle empenho", que traz a NE)
  const ITENS_EXECUCAO = {
    '29': { campo: 'empenhado',      nome: 'Despesas empenhadas (controle empenho)', obrigatorio: true },
    '31': { campo: 'liquidado',      nome: 'Despesas liquidadas (controle empenho)', obrigatorio: true },
    '34': { campo: 'pago',           nome: 'Despesas pagas (controle empenho)', obrigatorio: true },
    '35': { campo: 'rppInscrito',    nome: 'Restos a pagar processados inscritos' },
    '36': { campo: 'rppReinscrito',  nome: 'Restos a pagar processados reinscritos' },
    '37': { campo: 'rppCancelado',   nome: 'Restos a pagar processados cancelados' },
    '38': { campo: 'rppPago',        nome: 'Restos a pagar processados pagos' },
    '40': { campo: 'rpnpInscrito',   nome: 'Restos a pagar não processados inscritos' },
    '41': { campo: 'rpnpReinscrito', nome: 'Restos a pagar não processados reinscritos' },
    '42': { campo: 'rpnpCancelado',  nome: 'Restos a pagar não processados cancelados' },
    '44': { campo: 'rpnpLiquidado',  nome: 'Restos a pagar não processados liquidados' },
    '46': { campo: 'rpnpPago',       nome: 'Restos a pagar não processados pagos' },
  };
  const CAMPOS_EXECUCAO = Object.values(ITENS_EXECUCAO).map(i => i.campo);
  // o relatório de eventos usa só os itens lançados na própria NE
  const ITENS_EVENTOS = { '29': ITENS_EXECUCAO['29'], '37': ITENS_EXECUCAO['37'], '42': ITENS_EXECUCAO['42'] };
  const CAMPOS_EVENTOS = Object.values(ITENS_EVENTOS).map(i => i.campo);
  // itens de saldo: o GEDI calcula, não devem vir
  const ITENS_SALDO_EXECUCAO = {
    '24': 'Despesas empenhadas a liquidar', '26': 'Despesas liquidadas a pagar', '30': 'Despesas empenhadas a liquidar (controle empenho)',
    '32': 'Despesas liquidadas a pagar (controle empenho)', '39': 'Restos a pagar processados a pagar', '43': 'Restos a pagar não processados a liquidar',
    '45': 'Restos a pagar não processados liquidados a pagar',
  };
  // campos de valor de cada relatório (para somar repetidos e comparar com a importação vigente)
  const CAMPOS_VALOR = { dotacao: CAMPOS_DOTACAO, nc: ['valor'], execucao: CAMPOS_EXECUCAO, eventos: CAMPOS_EVENTOS, pagamentos: ['valor'],
    documentos: ['valor'], contratos: ['movim', 'saldo'], contratosId: ['valor'], compromissos: ['valor'] };   // documentos: v6.50.1 (faltava; quebrava a conferência)

  const RELATORIOS_TG = {
    dotacao: {
      nome: 'Dotações',
      descricao: 'Dotação do IFPB (UO 26417) e crédito indisponível, lançamento a lançamento.',
      obrigatorios: ['Dia Lançamento', 'Evento', 'UG Executora', 'Fonte SOF', 'Resultado Primário Lei', 'Plano Orçamentário', 'Grupo Despesa'],
      opcionais: ['UG Responsável', 'Esfera Orçamentária', 'Tipo Crédito', 'Programa Governo', 'Ação Governo'],
      chave: ['dia', 'evento', 'esfera', 'ug', 'ugr', 'fonte', 'rp', 'uo', 'acao', 'po', 'gnd'],
      substitui: true,   // cada arquivo traz o ano inteiro e substitui o anterior
    },
    nc: {
      nome: 'Créditos',
      descricao: 'Provisões e destaques recebidos e concedidos pelas UGs do IFPB, por documento.',
      obrigatorios: ['NC - Dia Emissão', 'Documento Origem', 'UG Executora', 'Emitente - UG', 'Favorecido Doc.', 'Plano Orçamentário', 'Conta Contábil'],
      opcionais: ['UG Responsável', 'Doc - Observação', 'Resultado Primário Lei', 'Natureza Despesa', 'PTRES', 'PI', 'Ação Governo'],
      chave: ['documento', 'ug', 'ugr', 'ugFavorecida', 'uo', 'acao', 'po', 'natureza', 'ptres', 'pi', 'conta'],
      substitui: true,
    },
    execucao: {
      nome: 'Execuções',
      descricao: 'Empenhado, liquidado, pago e restos a pagar das UGs do IFPB (órgão 26417), por dia, empenho e classificação.',
      obrigatorios: ['Dia Lançamento', 'NE CCor', 'UG Executora', 'Natureza Despesa Detalhada', 'Fonte SOF', 'Resultado Primário Lei', 'Plano Orçamentário'],
      opcionais: ['NE CCor - Descrição', 'NE CCor - Núm. Processo', 'NE CCor - Favorecido', 'UG Responsável', 'PI', 'Ação Governo'],
      chave: ['dia', 'ne', 'ugr', 'natureza', 'pi', 'fonte', 'rp', 'uo', 'acao', 'po'],
      substitui: true,
    },
    eventos: {
      nome: 'Execuções – eventos',
      descricao: 'Emissões, reforços, anulações e cancelamentos de restos a pagar de cada empenho, pelo evento do SIAFI.',
      obrigatorios: ['Dia Lançamento', 'NE CCor', 'Evento'],
      opcionais: [],
      chave: ['dia', 'ne', 'evento'],
      substitui: true,
    },
    pagamentos: {
      nome: 'Ordens bancárias',
      descricao: 'Pagamentos (OB) das UGs do IFPB por favorecido, com ação, natureza e observação. O CPF fica mascarado; o completo, só para a exportação.',
      obrigatorios: ['OB - Dia Saque Bacen', 'OB', 'UG Executora', 'Favorecido Doc.', 'Ação Governo'],
      opcionais: ['UG Responsável', 'Item Informação', 'Resultado Primário Lei', 'NE CCor', 'Fonte Recursos Detalhada', 'Natureza Despesa Detalhada', 'Doc - Observação'],
      chave: ['ob', 'item', 'acao', 'fonte', 'natureza', 'ne', 'ugr'],
      substitui: true,
    },
    /* v6.49 · Pagamentos por documento: cada pagamento das NEs do IFPB pelo documento que o fez — OB (ao favorecido) e as
     * guias das retenções (DF/DARF, DR/DAR, GR/GRU, GP/GPS). Itens: Despesas pagas (controle empenho), que traz a NE, e
     * Restos a pagar pagos. Guardado já somado por NE × tipo de documento × favorecido × item, sem o número nem a data
     * de cada documento: ~4,8 mil linhas (5 partes) no lugar de ~83 mil. Pessoa física: nem CPF nem nome — vira "PF". */
    documentos: {
      nome: 'Pagamentos por documento',
      descricao: 'Pagamentos das NEs do IFPB por documento (OB ao favorecido e guias das retenções: DARF, DAR, GRU), somados por NE, tipo de documento e favorecido. Sem dados de pessoas físicas.',
      obrigatorios: ['Documento', 'Dia Lançamento', 'NE CCor', 'Favorecido Doc.', 'UG Executora', 'Item Informação'],
      opcionais: ['UG Responsável', 'OB - Dia Saque Bacen', 'OB', 'OB - Tipo', 'Resultado Primário Lei', 'Ação Governo', 'Fonte Recursos Detalhada', 'Natureza Despesa Detalhada', 'Doc - Observação'],
      chave: ['ne', 'tipo', 'fav', 'item', 'modo'],
      substitui: true,
    },
    // v6.37: contratos pelas contas de controle 8.1.2.3.1 (filtro: Órgão UGE 26417, Conta Contábil começando com 81231)
    contratos: {
      nome: 'Contratos',
      descricao: 'Saldos mensais dos contratos (em execução e executados) nas contas de controle 81231, por UG e código do contrato (conta corrente). Um arquivo por exercício.',
      obrigatorios: ['UG Executora', 'Conta Contábil', 'Conta Corrente', 'Mês Lançamento'],
      opcionais: [],
      chave: ['ug', 'conta', 'cc', 'mes'],
      substitui: true,
    },
    contratosId: {
      nome: 'Contratos e identificações',
      descricao: 'Favorecido e observação dos lançamentos de cada contrato nas contas 81231 (identifica o contratado, o número e o objeto). Um ou mais anos por arquivo; contratado pessoa física não é guardado.',
      obrigatorios: ['UG Executora', 'Conta Corrente', 'Favorecido Doc.'],
      opcionais: ['Doc - Observação'],
      chave: ['ug', 'cc', 'fav', 'obs'],
      substitui: true,   // cada arquivo substitui o que tem o mesmo primeiro ano do filtro
    },
    /* v6.51 · Compromissos a pagar: a fotografia dos compromissos dos documentos hábeis pendentes de realização (o que foi
     * liquidado e ainda não foi pago ou recolhido), de todos os tipos e anos. Métrica Realizável. Cada compromisso é
     * líquido (ao credor), dedução (retenção) ou encargo (patronal). Guarda só os que têm valor. */
    compromissos: {
      nome: 'Compromissos a pagar',
      descricao: 'Compromissos dos documentos hábeis pendentes de realização (líquido ao credor, deduções e encargos), com vencimento, situação, empenho e nota fiscal. Pessoa física: CPF mascarado, sem nome nem documento de origem.',
      obrigatorios: ['Documento Hábil', 'DH - Situação', 'Compr. - Tipo', 'DH Item - Nota Empenho', 'DH - Credor', 'DH - Dia Vencimento'],
      opcionais: ['DH - UG Emitente', 'DH - Doc. Origem', 'Compr. - Tipo Doc. Realização', 'DH - Dia Emissão', 'DH - Dia Ateste', 'DH Item - Fonte Recursos Det.', 'DH Item - Natureza Despesa Det.', 'DH - Processo'],
      chave: ['dh', 'sit', 'comp', 'real', 'ne', 'credor', 'fonte', 'natureza', 'venc', 'emissao', 'ateste', 'processo'],
      substitui: true,   // cada arquivo é a situação do dia: substitui o anterior
    },
  };

  // eventos do relatório de dotação → tipo de movimento no GEDI
  const TIPOS_EVENTO = {
    inicial:         'Dotação inicial',
    suplementacao:   'Suplementação',
    cancelamento:    'Cancelamento',
    remanejamento:   'Remanejamento (entrada)',
    contingenciamento: 'Contingenciamento',
    bloqueio:        'Bloqueio para remanejamento',
    pre_empenho:     'Pré-empenho',
    detalhamento:    'Detalhamento (se anula)',
    outro:           'Evento ainda não classificado',
  };
  const EVENTOS = {
    '201001': 'inicial', '201008': 'inicial', '206008': 'inicial',
    '201002': 'suplementacao', '206002': 'suplementacao',
    '201011': 'cancelamento', '206011': 'cancelamento',
    '201029': 'remanejamento', '206029': 'remanejamento',
    '201015': 'contingenciamento', '206015': 'contingenciamento', '201021': 'contingenciamento', '206021': 'contingenciamento', '201030': 'contingenciamento', '206030': 'contingenciamento',
    '200020': 'bloqueio', '205020': 'bloqueio', '301209': 'bloqueio', '301210': 'bloqueio', '306209': 'bloqueio', '306210': 'bloqueio',
    '401216': 'pre_empenho', '401217': 'pre_empenho', '401218': 'pre_empenho', '401219': 'pre_empenho',
    '301201': 'detalhamento', '301202': 'detalhamento', '306201': 'detalhamento', '306202': 'detalhamento',
  };
  const tipoEvento = codigo => EVENTOS[codigo] || 'outro';

  // eventos lançados na nota de empenho → tipo de movimento do empenho
  const TIPOS_MOV_EMPENHO = {
    emissao:        'Emissão',
    reforco:        'Reforço',
    anulacao:       'Anulação',
    suprimento:     'Ajuste de suprimento de fundos',
    cancelamento_rp:'Cancelamento de restos a pagar',
    outro:          'Evento ainda não classificado',
  };
  const EVENTOS_EMPENHO = {
    '401201': 'emissao', '401219': 'emissao',
    '401202': 'reforco',
    '401203': 'anulacao',
    '401009': 'suprimento', '401022': 'suprimento', '406009': 'suprimento', '406022': 'suprimento',
    '401011': 'cancelamento_rp', '401207': 'cancelamento_rp', '401012': 'cancelamento_rp', '406012': 'cancelamento_rp',
  };
  const tipoMovEmpenho = codigo => EVENTOS_EMPENHO[codigo] || 'outro';

  // privacidade: favorecido pessoa física (CPF) não é guardado; da descrição, só o ID do GEDI
  const ID_GEDI_TEXTO = /#[A-Z]{2}\.\d{4}\.[0-9A-Z]\.\d{3,4}(?:\.[0-9A-F]{1,8})?/g;
  const idsGediDe = texto => [...new Set(String(texto || '').toUpperCase().match(ID_GEDI_TEXTO) || [])];
  const ehCPF = cod => /^\d{11}$/.test(String(cod || '').trim());
  const digitos = s => String(s || '').replace(/\D/g, '');
  // números pessoais que às vezes aparecem no texto da NE (CPF, matrícula de estudante) são omitidos
  const mascararTexto = t => String(t || '')
    .replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[CPF omitido]')
    .replace(/(CPF\s*(?:N[º°O.]?\s*)?:?\s*)\d[\d.\-]{9,13}\d/gi, '$1[omitido]')
    .replace(/(MATR[IÍ]CULA\s*(?:N[º°O.]?\s*)?:?\s*)\d{6,}/gi, '$1[omitida]');

  // resultado primário: 0 financeiro, 1 obrigatório (pessoal, benefícios), 2 discricionário, 3 PAC/sem impacto, 6/7/8 emendas
  const RP_NOMES = { '0': 'Financeiro', '1': 'Obrigatório', '2': 'Discricionário', '3': 'Sem impacto fiscal', '6': 'Emenda individual', '7': 'Emenda de bancada', '8': 'Emenda de comissão', '9': 'Emenda de relator' };
  const RP_ACOMPANHADOS = ['2', '3', '6', '7', '8', '9'];   // fora da peça, RP 0 e 1 ficam de fora por padrão

  /* ---------------- leitura do arquivo ---------------- */
  // bytes → texto: UTF-16 (com BOM), UTF-8 ou Windows-1252 (o TG exporta os dois primeiros e o Excel o último).
  // Decodificação em JavaScript puro, para dar exatamente o mesmo texto no navegador e no Apps Script.
  const montarTexto = (n, codigo) => {
    const partes = [], TAM = 8192;
    for(let i = 0; i < n; i += TAM){
      const fim = Math.min(n, i + TAM), u = new Array(fim - i);
      for(let j = i; j < fim; j++) u[j - i] = codigo(j);
      partes.push(String.fromCharCode.apply(null, u));
    }
    return partes.join('');
  };
  function deUTF16(b, le){
    const n = b.length >> 1;
    const t = montarTexto(n, le ? j => b[2 * j] | (b[2 * j + 1] << 8) : j => (b[2 * j] << 8) | b[2 * j + 1]);
    return b.length % 2 ? t + '\uFFFD' : t;
  }
  function deUTF8(b){   // estrito: qualquer sequência inválida lança erro
    const u = []; let i = 0;
    const falha = () => { throw new Error('UTF-8 inválido'); };
    const cont = k => { const c = b[k]; if(c === undefined || (c & 0xC0) !== 0x80) falha(); return c & 0x3F; };
    while(i < b.length){
      const c = b[i];
      if(c < 0x80){ u.push(c); i++; continue; }
      let cp;
      if(c >= 0xC2 && c <= 0xDF){ cp = ((c & 0x1F) << 6) | cont(i + 1); i += 2; }
      else if(c >= 0xE0 && c <= 0xEF){
        cp = ((c & 0x0F) << 12) | (cont(i + 1) << 6) | cont(i + 2); i += 3;
        if(cp < 0x800 || (cp >= 0xD800 && cp <= 0xDFFF)) falha();
      } else if(c >= 0xF0 && c <= 0xF4){
        cp = ((c & 0x07) << 18) | (cont(i + 1) << 12) | (cont(i + 2) << 6) | cont(i + 3); i += 4;
        if(cp < 0x10000 || cp > 0x10FFFF) falha();
      } else falha();
      if(cp > 0xFFFF){ cp -= 0x10000; u.push(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF)); } else u.push(cp);
    }
    return montarTexto(u.length, j => u[j]);
  }
  const CP1252 = [0x20AC, 0x81, 0x201A, 0x192, 0x201E, 0x2026, 0x2020, 0x2021, 0x2C6, 0x2030, 0x160, 0x2039, 0x152, 0x8D, 0x17D, 0x8F,
    0x90, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x2DC, 0x2122, 0x161, 0x203A, 0x153, 0x9D, 0x17E, 0x178];
  const de1252 = b => montarTexto(b.length, j => b[j] >= 0x80 && b[j] <= 0x9F ? CP1252[b[j] - 0x80] : b[j]);
  function decodificar(buffer){
    const b = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if(b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return { texto: deUTF16(b.subarray(2), true), codificacao: 'UTF-16' };
    if(b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) return { texto: deUTF16(b.subarray(2), false), codificacao: 'UTF-16' };
    const semBom = (b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) ? b.subarray(3) : b;
    try { return { texto: deUTF8(semBom), codificacao: 'UTF-8' }; }
    catch(e){ return { texto: de1252(semBom), codificacao: 'Windows-1252 (Latin-1)' }; }
  }

  // CSV com aspas (RFC 4180), separador escolhido
  function lerCSV(texto, sep){
    const linhas = []; let campo = '', linha = [], aspas = false;
    for(let i = 0; i < texto.length; i++){
      const c = texto[i];
      if(aspas){
        if(c === '"'){ if(texto[i + 1] === '"'){ campo += '"'; i++; } else aspas = false; }
        else campo += c;
      } else if(c === '"') aspas = true;
      else if(c === sep){ linha.push(campo); campo = ''; }
      else if(c === '\n' || c === '\r'){
        if(c === '\r' && texto[i + 1] === '\n') i++;
        linha.push(campo); linhas.push(linha); linha = []; campo = '';
      } else campo += c;
    }
    if(campo !== '' || linha.length){ linha.push(campo); linhas.push(linha); }
    return linhas;
  }

  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const GRUPOS_NORM = Object.fromEntries(Object.keys(GRUPOS).map(g => [norm(g), g]));

  // "1.234,56" · "(1.234,56)" · "-1.234,56" · "" → número (ou null)
  function numeroBR(s){
    let t = String(s == null ? '' : s).trim();
    if(!t || t === '-') return null;
    let neg = false;
    if(/^\(.*\)$/.test(t)){ neg = true; t = t.slice(1, -1); }
    if(t.startsWith('-')){ neg = !neg; t = t.slice(1); }
    t = t.replace(/\./g, '').replace(',', '.');
    const v = Number(t);
    if(!isFinite(v)) return NaN;
    return Math.round((neg ? -v : v) * 100) / 100;
  }
  // dd/mm/aaaa → aaaa-mm-dd; "000/aaaa" (abertura do exercício: inscrição de restos a pagar) → 1º de janeiro
  function dataISO(s){
    const t = String(s || '').trim();
    const m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if(m) return `${m[3]}-${m[2]}-${m[1]}`;
    const a = t.match(/^000\/(\d{4})$/);
    return a ? `${a[1]}-01-01` : null;
  }
  // observações do SIAFI: quebras de linha viram caracteres de controle no TG
  // (exportado em Windows-1252, o mesmo caractere de controle chega como "Ž", que não ocorre no texto do SIAFI)
  const limparTexto = s => String(s || '').replace(/[\u0000-\u001F\u007F-\u009F\u017D]+/g, ' ').replace(/\s+/g, ' ').trim();

  // encontra a linha de cabeçalho e monta o mapa coluna → campo
  function mapearCabecalho(linhas){
    for(let i = 0; i < Math.min(linhas.length, 15); i++){
      const r = linhas[i];
      const achados = r.map(c => GRUPOS_NORM[norm(c)]).filter(Boolean);
      // títulos que o TG põe na 3ª linha do cabeçalho (sob "Item Informação"), ex.: Evento, Plano Orçamentário
      const abaixo = (linhas[i + 2] || []).map(c => GRUPOS_NORM[norm(c)]).filter(Boolean);
      if(achados.length < 3 && !(achados.length >= 2 && abaixo.length)) continue;
      // colunas: o título vale para ela e para as colunas vazias seguintes (até o tamanho do grupo)
      const colunas = []; let atual = null, pos = 0;
      // cabeçalho em mais de uma linha (relatório com itens nas colunas): a 3ª linha pode
      // trazer o título de um grupo que ficou sob "Item Informação" (ex.: Grupo Despesa)
      const sob = [linhas[i + 1] || [], linhas[i + 2] || []];
      // "Item Informação" só é coluna de texto nas ordens bancárias (com a coluna OB); nos outros relatórios é o
      // título dos itens nas colunas (dotação) e as colunas abaixo dele são valores
      const comOB = r.some(c => GRUPOS_NORM[norm(c)] === 'OB');
      for(let c = 0; c < r.length; c++){
        let titulo = GRUPOS_NORM[norm(r[c])];
        if(titulo === 'Item Informação' && !comOB) titulo = undefined;
        const alt = sob.map(l => GRUPOS_NORM[norm(l[c])]).find(Boolean);
        if(!titulo && alt) titulo = alt;
        if(titulo){ atual = titulo; pos = 0; }
        else if(norm(r[c]) && !/^\d+$/.test(String(r[c]).trim())){ atual = null; }   // outro título (ex.: Item Informação)
        const partes = atual ? GRUPOS[atual] : null;
        colunas.push(partes && pos < partes.length ? { grupo: atual, campo: partes[pos] } : null);
        if(atual) pos++;
      }
      return { linha: i, colunas, grupos: [...new Set(colunas.filter(Boolean).map(c => c.grupo))] };
    }
    return null;
  }

  // relatório com itens de informação nas colunas (dotação): códigos na linha do cabeçalho,
  // nomes na seguinte e métrica (credor, devedor ou líquido) na outra
  function colunasDeValor(linhas, cab){
    const r = linhas[cab.linha], nomes = linhas[cab.linha + 1] || [], metricas = linhas[cab.linha + 2] || [];
    const vals = [];
    r.forEach((c, i) => {
      const cod = String(c || '').trim();
      if(/^\d{1,3}$/.test(cod)) vals.push({ col: i, item: cod, nome: String(nomes[i] || '').trim(), metrica: norm(metricas[i]) });
    });
    return vals;
  }

  /* ---------------- planilha Excel (.xlsx) ----------------
   * O Tesouro Gerencial às vezes só exporta em Excel. A planilha (lida pelo SheetJS, linhas × colunas)
   * vira o mesmo texto do CSV: as células mescladas dos dados (dia, NE… repetidos) são preenchidas,
   * números viram texto com vírgula decimal e os campos são separados por tabulação. */
  function planilhaParaTexto(linhas, mesclas){
    const aoa = linhas.map(r => (r || []).slice());
    // cabeçalho: primeira linha com pelo menos dois títulos conhecidos
    let h = aoa.findIndex(r => r.filter(c => GRUPOS_NORM[norm(c)]).length >= 2);
    if(h < 0) h = 0;
    (mesclas || []).forEach(m => {
      if(m.s.c !== m.e.c || m.s.r < h + 3) return;          // só as verticais, abaixo do cabeçalho
      const v = (aoa[m.s.r] || [])[m.s.c];
      for(let r = m.s.r + 1; r <= m.e.r; r++){ if(!aoa[r]) aoa[r] = []; if(aoa[r][m.s.c] == null || aoa[r][m.s.c] === '') aoa[r][m.s.c] = v; }
    });
    const cel = v => {
      if(v == null) return '';
      if(typeof v === 'number') return String(v).replace('.', ',');
      if(v instanceof Date) return `${String(v.getDate()).padStart(2, '0')}/${String(v.getMonth() + 1).padStart(2, '0')}/${v.getFullYear()}`;
      return String(v).replace(/^'/, '');   // o Excel marca texto com apóstrofo ('-8)
    };
    return aoa.map(r => (r || []).map(c => `"${cel(c).replace(/"/g, '""')}"`).join('\t')).join('\r\n');
  }

  /* ---------------- leitura completa ---------------- */
  // devolve { tipo, ano, linhas, ignoradas, avisos, erros, codificacao, separador, cobreAte }
  // entrada: bytes do CSV, ou { texto, codificacao } (ex.: planilha Excel já convertida)
  function lerRelatorio(buffer){
    const res = { tipo: null, ano: null, linhas: [], ignoradas: 0, avisos: [], erros: [], codificacao: '', separador: '', titulo: '' };
    const { texto, codificacao } = buffer && typeof buffer.texto === 'string' ? buffer : decodificar(buffer);
    res.codificacao = codificacao;
    // separador: o que mais divide as primeiras linhas em colunas, respeitando as aspas
    // (a vírgula dos valores, 1.234,56, fica dentro das aspas e não conta)
    const primeiras = texto.split(/\r?\n/).slice(0, 8).join('\n');
    const colunasCom = c => Math.max(0, ...lerCSV(primeiras, c).map(l => l.length));
    const sep = ['\t', ';', ','].reduce((m, c) => colunasCom(c) > colunasCom(m) ? c : m, '\t');
    res.separador = /^Excel/.test(codificacao) ? 'células da planilha' : sep === '\t' ? 'tabulação' : sep === ',' ? 'vírgula' : 'ponto e vírgula';
    const linhas = lerCSV(texto, sep);
    res.titulo = limparTexto((linhas[0] || [])[0]);
    const cab = mapearCabecalho(linhas);
    if(!cab){ res.erros.push('Não encontrei o cabeçalho de um relatório do Tesouro Gerencial nas primeiras linhas do arquivo. Exporte o relatório em CSV, sem alterar as colunas.'); return res; }

    // qual relatório é?
    const tem = g => cab.grupos.includes(g);
    if(tem('Conta Corrente')) return lerContratos(linhas, cab, res);
    if(tem('Documento Hábil')) return lerCompromissos(linhas, cab, res);
    res.tipo = tem('Documento') && tem('Favorecido Doc.') ? 'documentos' : tem('OB') && tem('Favorecido Doc.') ? 'pagamentos' : tem('NE CCor') ? (tem('Evento') && !tem('Natureza Despesa Detalhada') ? 'eventos' : 'execucao')
      : tem('Documento Origem') || tem('Conta Contábil') ? 'nc' : (tem('Evento') || tem('Dia Lançamento') ? 'dotacao' : null);
    if(!res.tipo){ res.erros.push('As colunas não correspondem a nenhum relatório conhecido (Dotações, Créditos, Execuções, Execuções – eventos, Ordens bancárias, Pagamentos por documento, Contratos ou Contratos e identificações).'); return res; }
    if(res.tipo === 'execucao' && tem('Evento')) res.erros.push('O relatório de execuções não deve ter a coluna Evento: ela derruba as colunas de liquidado e pago. Os eventos vêm no relatório "Execuções – eventos", só com Dia Lançamento, NE CCor e Evento.');
    if(res.tipo === 'execucao' && tem('Documento Origem')) res.erros.push('Retire a coluna Documento Origem do relatório de execuções: ela repete a NE de origem e multiplica o arquivo (cada pagamento de bolsa vira uma linha).');
    const rel = RELATORIOS_TG[res.tipo];
    const faltam = rel.obrigatorios.filter(g => !tem(g));
    if(faltam.length) res.erros.push(`Faltam colunas obrigatórias no relatório de ${rel.nome}: ${faltam.join(', ')}.`);

    let inicio = cab.linha + 1, vals = [];
    const itensDoTipo = res.tipo === 'execucao' ? ITENS_EXECUCAO : res.tipo === 'eventos' ? ITENS_EVENTOS : null;
    if(itensDoTipo){
      vals = colunasDeValor(linhas, cab);
      inicio = cab.linha + 3;
      const presentes = new Set(vals.map(v => v.item));
      const faltamItens = Object.entries(itensDoTipo).filter(([c, it]) => (it.obrigatorio || res.tipo === 'eventos' && c === '29') && !presentes.has(c));
      if(faltamItens.length) res.erros.push(`Faltam itens de informação: ${faltamItens.map(([c, it]) => `${c} (${it.nome})`).join(', ')}.`);
      if(res.tipo === 'execucao'){
        const rp = Object.entries(ITENS_EXECUCAO).filter(([c, it]) => !it.obrigatorio && !presentes.has(c));
        if(rp.length) res.avisos.push(`Itens de restos a pagar que não vieram (os valores deles ficam de fora): ${rp.map(([c]) => c).join(', ')}.`);
        if(presentes.has('23') && !presentes.has('29')) res.erros.push('Use o item 29 (Despesas empenhadas – controle empenho) no lugar do 23: o 23 não traz o número da NE.');
      }
      [...presentes].forEach(it => {
        if(itensDoTipo[it]) return;
        if(ITENS_SALDO_EXECUCAO[it]) res.avisos.push(`Item ${it} (${ITENS_SALDO_EXECUCAO[it]}) é um saldo; o GEDI calcula e ignorou a coluna.`);
        else res.avisos.push(`Item ${it} (${(vals.find(v => v.item === it) || {}).nome || 'sem nome'}) não é usado neste relatório e foi ignorado.`);
      });
      if(vals.some(v => itensDoTipo[v.item] && /saldo/.test(v.metrica))) res.erros.push('O relatório usa a métrica "Saldo", que acumula os valores. Use "Movim. Líquido - Moeda Origem (Item Informação)" ou "Movim. Líquido - R$ (Item Informação)".');
      else if(vals.some(v => itensDoTipo[v.item] && !/liquido/.test(v.metrica))) res.erros.push('A métrica dos itens precisa ser "Movim. Líquido" (Moeda Origem ou R$, versão Item Informação).');
      if(vals.some(v => itensDoTipo[v.item] && /acum|no mes/.test(v.metrica))) res.erros.push('Use a métrica "Movim. Líquido" simples, sem "Acum." nem "no mês".');
    } else if(res.tipo === 'dotacao'){
      vals = colunasDeValor(linhas, cab);
      inicio = cab.linha + 3;
      const reconhecidos = vals.filter(v => ITENS_DOTACAO[v.item]);
      if(!reconhecidos.length) res.erros.push('Não encontrei colunas de itens de informação de dotação (9, 10, 11, 12, 14 ou 20).');
      [...new Set(vals.map(v => v.item))].forEach(it => {
        if(ITENS_IGNORADOS[it]) res.avisos.push(`Item ${it} ignorado. ${ITENS_IGNORADOS[it]}`);
        else if(!ITENS_DOTACAO[it]) res.avisos.push(`Item ${it} (${(vals.find(v => v.item === it) || {}).nome || 'sem nome'}) não é usado pelo GEDI e foi ignorado.`);
      });
      if(vals.some(v => ITENS_DOTACAO[v.item] && !/credor|devedor|liquido/.test(v.metrica)))
        res.erros.push('As métricas dos itens precisam ser "Movim. Credor" e "Movim. Devedor" (ou "Movim. Líquido"). Saldo não serve: ele soma os meses.');
      if(vals.some(v => /saldo/.test(v.metrica))) res.erros.push('O relatório usa a métrica "Saldo", que soma os meses. Troque por Movim. Credor e Movim. Devedor.');
    } else {
      const ultima = (linhas[cab.linha] || []).length - 1;
      const tituloValor = norm(linhas[cab.linha][ultima]);
      if(/saldo/.test(tituloValor)) res.erros.push(`O relatório de ${rel.nome.toLowerCase()} usa a métrica "Saldo", que soma os meses. Use "Movim. Líquido".`);
      vals = [{ col: ultima, item: 'valor', metrica: tituloValor }];
    }
    if(res.erros.length) return res;

    const campos = cab.colunas;
    const anos = {};
    const porChave = new Map();
    let ultimoDia = null;
    for(let i = inicio; i < linhas.length; i++){
      const r = linhas[i];
      if(!r || r.every(c => !String(c).trim())) continue;
      const reg = {};
      campos.forEach((c, j) => { if(c) reg[c.campo] = limparTexto(r[j]); });
      if(reg.dia === undefined && reg.saque !== undefined) reg.dia = reg.saque;
      const ndLinha = i + 1;
      reg.dia = dataISO(reg.dia);
      if(!reg.dia && res.tipo === 'pagamentos'){ res.ignoradas++; continue; }   // OB sem dia de saque ("NAO SE APLICA")
      if(res.tipo === 'documentos'){
        // o ano é o do documento (as guias não têm dia de saque); o "até" é o último saque de OB
        const doc = String(reg.docPag || '').trim(), m = /^\d{11}(\d{4})([A-Z]{2})\d{6}$/.exec(doc);
        const ne = String(reg.ne || '').trim();
        const v = numeroBR(r[vals[0].col]);
        if(Number.isNaN(v)){ res.erros.push(`Linha ${ndLinha}: valor que não é número.`); if(res.erros.length > 20) break; continue; }
        if(!m || !/^\d{11}\d{4}NE\d{6}$/.test(ne) || !v){ res.ignoradas++; continue; }
        const anoDoc = reg.dia ? reg.dia.slice(0, 4) : m[1];   // o ano do lançamento (ou o do documento)
        anos[anoDoc] = (anos[anoDoc] || 0) + 1;
        if(reg.dia && (!ultimoDia || reg.dia > ultimoDia)) ultimoDia = reg.dia;
        const d = digitos(reg.ugFavorecida);
        const fav = d.length === 14 ? d : d.length === 11 ? 'PF' : d.length === 6 ? 'UG' + d : 'OUTRO';
        // v6.50 · OB ao banco (BB/Caixa): o tipo da OB diz o que é — F = fatura (código de barras: pagamento ao fornecedor),
        // J = OB judicial (depósito em conta vinculada ou judicial); vazio = outra (só guardado para os bancos)
        const ot = String(reg.obTipo || '').toUpperCase(); if(reg.obTipo !== undefined) res.comTipoOB = true;
        const modo = ['00000000000191', '00360305000104'].includes(fav) && (m[2] === 'OB' || m[2] === 'NS') ? (/FATURA/.test(ot) ? 'F' : /JUDICIAL/.test(ot) ? 'J' : '') : '';
        const linha = { ne, ug: ne.slice(0, 6), tipo: m[2], fav, item: /restos/i.test(reg.itemNome || '') ? 'rp' : 'exercicio', valor: v, n: 1, modo };
        res.docs = res.docs || new Set(); res.docs.add(doc);
        // v6.50 · total por mês do lançamento e tipo de documento (o mês a mês do Panorama Financeiro, no próprio lote)
        if(reg.dia){ const mes = String(Number(reg.dia.slice(5, 7))); res.porMes = res.porMes || {}; const pm = res.porMes[mes] = res.porMes[mes] || {}; pm[m[2]] = Math.round(((pm[m[2]] || 0) + v) * 100) / 100; }
        // documento a documento (para a linha do tempo do empenho); os de pessoa física só nos empenhos que pagam também
        // a CNPJ/UG (ex.: rescisão paga direto aos trabalhadores), e sem CPF nem nome — ver o filtro no fim da leitura
        {
          res.porDoc = res.porDoc || new Map();
          const kd = ne + '|' + doc + '|' + (reg.dia || ''), jd = res.porDoc.get(kd);   // dia do lançamento: o do pagamento na execução
          if(jd) jd.valor = Math.round((jd.valor + v) * 100) / 100;
          else res.porDoc.set(kd, { ne, doc, dia: reg.dia || '', saque: dataISO(reg.saque) || '', fav, item: linha.item, valor: v, modo });
        }
        const k = chaveDe(linha, rel.chave), ja = porChave.get(k);   // somar é o esperado aqui (sem o aviso de repetidas)
        if(ja){ ja.valor = Math.round((ja.valor + v) * 100) / 100; ja.n++; } else porChave.set(k, linha);
        continue;
      }
      if(!reg.dia){ res.erros.push(`Linha ${ndLinha}: data inválida ou vazia.`); if(res.erros.length > 20) break; continue; }
      anos[reg.dia.slice(0, 4)] = (anos[reg.dia.slice(0, 4)] || 0) + 1;
      if(!ultimoDia || reg.dia > ultimoDia) ultimoDia = reg.dia;

      if(itensDoTipo){
        const itens = {}; let algum = false, invalido = false;
        vals.forEach(v => {
          const it = itensDoTipo[v.item]; if(!it) return;
          const n = numeroBR(r[v.col]);
          if(Number.isNaN(n)){ invalido = true; return; }
          if(n === null || Math.abs(n) < 0.005) return;
          itens[it.campo] = Math.round(((itens[it.campo] || 0) + n) * 100) / 100;
          algum = true;
        });
        if(invalido){ res.erros.push(`Linha ${ndLinha}: valor que não é número.`); continue; }
        if(!algum){ res.ignoradas++; continue; }
        const ne = String(reg.ne || '').trim();
        if(!/^\d{11}\d{4}NE\d{6}$/.test(ne)){ res.erros.push(`Linha ${ndLinha}: NE "${ne}" fora do padrão (UG, gestão, ano e número: 23 caracteres). Confira se o item é a versão "controle empenho".`); if(res.erros.length > 20) break; continue; }
        if(reg.dia.endsWith('-01-01') && /^000\//.test(String(r[campos.findIndex(c => c && c.campo === 'dia')] || '').trim())) res.abertura = (res.abertura || 0) + 1;
        if(res.tipo === 'eventos'){
          const linha = { dia: reg.dia, ne, evento: reg.evento || '', eventoNome: reg.eventoNome || '', tipoMov: tipoMovEmpenho(reg.evento), ...itens };
          juntar(porChave, chaveDe(linha, rel.chave), linha, res, CAMPOS_EVENTOS);
        } else {
          const pf = ehCPF(reg.favorecido);
          const linha = {
            dia: reg.dia, ne, ug: reg.ug || ne.slice(0, 6), ugNome: reg.ugNome || '', ugr: ugrDe({ ugr: reg.ugr, ug: reg.ug || ne.slice(0, 6) }), ugrNome: reg.ugrNome || '',
            natureza: reg.natureza || '', naturezaNome: reg.naturezaNome || '', pi: reg.pi && !/^-[89]$/.test(reg.pi) ? reg.pi : '', piNome: reg.piNome || '',
            fonte: reg.fonte || '', rp: reg.rp || '', rpNome: reg.rpNome || '', uo: reg.uo || '', acao: reg.acao || reg.acao2 || '', acaoNome: reg.acaoNome || '', po: reg.po || '', poNome: reg.poNome || '',
            // privacidade: de pessoa física não se guarda CPF, nome nem o texto da descrição (só o ID do GEDI, se houver)
            descricao: pf ? idsGediDe(reg.descricao).join(' ') : (reg.descricao && !/^(nao se aplica|-[89])$/i.test(reg.descricao) ? mascararTexto(reg.descricao) : ''),
            processo: reg.processo && !/^-[89]$/.test(reg.processo) ? reg.processo : '',
            favorecido: pf ? 'PF' : (/^-[89]$/.test(reg.favorecido || '') ? '' : reg.favorecido || ''),
            favorecidoNome: pf ? 'Pessoa física' : (/^-[89]$/.test(reg.favorecido || '') ? '' : reg.favorecidoNome || ''),
            ...itens,
          };
          if(pf) res.pessoasFisicas = (res.pessoasFisicas || 0) + 1;
          juntar(porChave, chaveDe(linha, rel.chave), linha, res, CAMPOS_EXECUCAO);
        }
      } else if(res.tipo === 'dotacao'){
        const itens = {}; let algum = false, invalido = false;
        vals.forEach(v => {
          const it = ITENS_DOTACAO[v.item]; if(!it) return;
          const n = numeroBR(r[v.col]);
          if(Number.isNaN(n)){ invalido = true; return; }
          if(n === null) return;
          if(/liquido/.test(v.metrica) && vals.some(o => o.item === v.item && /credor|devedor/.test(o.metrica))) return;  // credor+devedor já cobrem
          itens[it.campo] = Math.round(((itens[it.campo] || 0) + n) * 100) / 100;
        });
        if(invalido){ res.erros.push(`Linha ${ndLinha}: valor que não é número.`); continue; }
        Object.keys(itens).forEach(k => { if(Math.abs(itens[k]) < 0.005) delete itens[k]; else algum = true; });
        if(!algum){ res.ignoradas++; continue; }
        const linha = {
          dia: reg.dia, evento: reg.evento || '', eventoNome: reg.eventoNome || '', tipoEvento: tipoEvento(reg.evento),
          esfera: reg.esfera || '', ug: reg.ug || '', ugNome: reg.ugNome || '', ugr: ugrDe(reg), ugrNome: reg.ugrNome || '', fonte: reg.fonte || '',
          rp: reg.rp || '', rpNome: reg.rpNome || '', uo: reg.uo || '', acao: reg.acao || reg.acao2 || '',
          po: reg.po || '', poNome: reg.poNome || '', acaoNome: reg.acaoNome || '', gnd: reg.gnd || '', gndNome: reg.gndNome || '', ...itens,
        };
        juntar(porChave, chaveDe(linha, rel.chave), linha, res);
      } else if(res.tipo === 'pagamentos'){
        const v = numeroBR(r[vals[0].col]);
        if(Number.isNaN(v)){ res.erros.push(`Linha ${ndLinha}: valor que não é número.`); continue; }
        if(!v){ res.ignoradas++; continue; }
        const ob = String(reg.ob || '').trim();
        if(!/^\d{11}\d{4}OB\d{6}$/.test(ob)){ res.ignoradas++; continue; }   // sem OB ("-9"): pago por outro documento
        const doc = digitos(reg.ugFavorecida), nome = limparTexto(reg.ugFavorecidaNome);
        const tipoDoc = doc.length === 11 ? 'CPF' : doc.length === 14 ? 'CNPJ' : 'OUTRO';
        if(tipoDoc === 'CPF'){ res.privado = res.privado || {}; res.privado[ob] = doc; }
        const linha = {
          dia: reg.dia, ob, ug: reg.ug || ob.slice(0, 6), ugNome: reg.ugNome || '', ugr: ugrDe({ ugr: reg.ugr, ug: reg.ug || ob.slice(0, 6) }), ugrNome: reg.ugrNome || '',
          tipoDoc, doc: tipoDoc === 'CPF' ? `***.${doc.slice(3, 6)}.${doc.slice(6, 9)}-**` : (tipoDoc === 'CNPJ' ? doc : String(reg.ugFavorecida || '').trim()),
          favorecido: nome, item: /restos/i.test(reg.itemNome || '') ? 'rp' : 'exercicio', rp: reg.rp || '', rpNome: reg.rpNome || '',
          acao: reg.acao2 || reg.acao || '', acaoNome: reg.acaoNome || '', fonte: reg.fonte || '', fonteNome: reg.fonteNome || '',
          natureza: reg.natureza || '', naturezaNome: reg.naturezaNome || '',
          ne: /^\d{11}\d{4}NE\d{6}$/.test(String(reg.ne || '').trim()) ? String(reg.ne).trim() : '',
          obs: mascararTexto(reg.observacao || ''), valor: v,
        };
        juntar(porChave, chaveDe(linha, rel.chave), linha, res, ['valor']);
      } else {
        const v = numeroBR(r[vals[0].col]);
        if(Number.isNaN(v)){ res.erros.push(`Linha ${ndLinha}: valor que não é número.`); continue; }
        if(!v){ res.ignoradas++; continue; }
        if(!/^[56]/.test(reg.conta || '')){ res.avisos.push(`Linha ${ndLinha}: conta contábil ${reg.conta} não é de provisão nem de destaque e foi ignorada.`); res.ignoradas++; continue; }
        const linha = {
          dia: reg.dia, documento: reg.documento || '', observacao: reg.observacao || '',
          ugEmitente: reg.ugEmitente || '', ugEmitenteNome: reg.ugEmitenteNome || '',
          ug: reg.ug || '', ugNome: reg.ugNome || '', ugr: ugrDe(reg), ugrNome: reg.ugrNome || '', ugFavorecida: reg.ugFavorecida || '', ugFavorecidaNome: reg.ugFavorecidaNome || '',
          rp: reg.rp || '', rpNome: reg.rpNome || '', uo: reg.uo || '', acao: reg.acao || reg.acao2 || '', acaoNome: reg.acaoNome || '', po: reg.po || '', poNome: reg.poNome || '',
          natureza: reg.natureza || '', ptres: reg.ptres || '', pi: reg.pi || '', conta: reg.conta || '', contaNome: reg.contaNome || '', valor: v,
        };
        juntar(porChave, chaveDe(linha, rel.chave), linha, res, ['valor']);
      }
    }
    res.linhas = [...porChave.values()];
    const anosLista = Object.keys(anos).sort();
    if(res.tipo === 'pagamentos' || res.tipo === 'documentos'){
      res.ano = anosLista.length ? Number(anosLista.reduce((m, a) => anos[a] > anos[m] ? a : m)) : null;
      if(anosLista.length > 1 && res.tipo === 'documentos') res.avisos.push(`Há documentos emitidos fora de ${res.ano} (${anosLista.filter(a => Number(a) !== res.ano).map(a => `${anos[a]} linha(s) de ${a}`).join(', ')}): entram no exercício ${res.ano}, o ano de pagamento do relatório.`);
      else if(anosLista.length > 1) res.avisos.push(`Há pagamentos com saque fora de ${res.ano} (${anosLista.filter(a => Number(a) !== res.ano).map(a => `${anos[a]} em ${a}`).join(', ')}): entram no exercício ${res.ano}, o ano de pagamento do relatório.`);
    } else {
      if(anosLista.length > 1) res.erros.push(`O arquivo mistura anos (${anosLista.join(', ')}). Envie um arquivo por exercício.`);
      res.ano = anosLista.length ? Number(anosLista[anosLista.length - 1]) : null;
    }
    res.cobreAte = ultimoDia;
    if(!res.linhas.length && !res.erros.length) res.erros.push('O arquivo não tem nenhuma linha com valor.');
    if(res.tipo === 'dotacao'){
      const novos = [...new Set(res.linhas.filter(l => l.tipoEvento === 'outro').map(l => `${l.evento} · ${l.eventoNome}`))];
      if(novos.length) res.avisos.push(`Eventos ainda não classificados (entram nos totais normalmente): ${novos.join('; ')}.`);
    }
    if(res.tipo === 'eventos'){
      const novos = [...new Set(res.linhas.filter(l => l.tipoMov === 'outro').map(l => `${l.evento} · ${l.eventoNome}`))];
      if(novos.length) res.avisos.push(`Eventos de empenho ainda não classificados (os valores entram normalmente, com o nome do SIAFI): ${novos.join('; ')}.`);
    }
    if(res.tipo === 'pagamentos'){
      res.obs = new Set(res.linhas.map(l => l.ob)).size;
      const cpfs = Object.keys(res.privado || {}).length;
      if(cpfs) res.avisos.push(`${cpfs} ordem(ns) bancária(s) a pessoa física: o CPF fica mascarado na tela; o completo é guardado à parte, só para a exportação com código por e-mail.`);
    }
    if(res.tipo === 'documentos'){
      res.empenhos = new Set(res.linhas.map(l => l.ne)).size;
      res.porTipo = {}; res.linhas.forEach(l => { const t = res.porTipo[l.tipo] = res.porTipo[l.tipo] || { n: 0, valor: 0 }; t.n += l.n; t.valor = Math.round((t.valor + l.valor) * 100) / 100; });
      res.nDocs = res.docs ? res.docs.size : 0; delete res.docs;
      const docs = res.porDoc ? [...res.porDoc.values()].filter(d => Math.abs(d.valor) >= 0.005) : []; delete res.porDoc;
      const comPJ = new Set(docs.filter(d => d.fav !== 'PF').map(d => d.ne));
      res.documentos = docs.filter(d => d.fav !== 'PF' || comPJ.has(d.ne));
      if(res.linhas.some(l => l.fav === 'PF')) res.avisos.push('Pagamentos a pessoas físicas entram somados por empenho, sem CPF nem nome.');
    }
    if(res.tipo === 'execucao'){
      res.empenhos = new Set(res.linhas.map(l => l.ne)).size;
      if(res.pessoasFisicas) res.avisos.push(`${res.pessoasFisicas} linha(s) de empenhos a pessoa física: o CPF, o nome e o texto da descrição não são guardados (só o ID do GEDI, se estiver na descrição).`);
    }
    return res;
  }
  /* ---------------- contratos (v6.37) ----------------
   * "Contratos": UG Executora, Conta Contábil, Conta Corrente, Mês Lançamento × Movim. Líquido e Saldo (Conta Contábil).
   *   "000/AAAA" é o saldo de abertura (mês 0). Só as contas 81231 (a 71231 repete o total sem o contrato).
   * "Contratos e identificações": UG Executora, Conta Corrente, Favorecido Doc., Doc – Observação × Movim. Líquido.
   *   Os anos vêm do filtro do relatório; o exercício da importação é o primeiro deles (cada arquivo substitui o de
   *   mesmo primeiro ano). Favorecido pessoa física: nem CPF, nem nome, nem observação são guardados.
   * Os dados vão até a data de emissão do relatório (1ª linha do arquivo, dd/mm/aaaa). */
  const MESES_TG = ['000', 'JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  function lerContratos(linhas, cab, res){
    const tem = g => cab.grupos.includes(g);
    res.tipo = tem('Mês Lançamento') ? 'contratos' : 'contratosId';
    const rel = RELATORIOS_TG[res.tipo];
    const faltam = rel.obrigatorios.filter(g => !tem(g));
    if(faltam.length) res.erros.push(`Faltam colunas obrigatórias no relatório de ${rel.nome}: ${faltam.join(', ')}.`);
    const r0 = linhas[cab.linha];
    const colMet = re => r0.findIndex(c => re.test(norm(c)));
    const cMov = colMet(/^movim\. liquido/), cSal = colMet(/^saldo/);
    if(cMov < 0) res.erros.push('Falta a métrica "Movim. Líquido - R$ (Conta Contábil)".');
    if(res.tipo === 'contratos' && cSal < 0) res.erros.push('Falta a métrica "Saldo - R$ (Conta Contábil)".');
    if(res.tipo === 'contratos' && tem('Documento Origem')) res.erros.push('Retire as colunas de documento (Documento, Favorecido, Observação) do relatório de contratos: elas multiplicam as linhas. A identificação vem no relatório "Contratos e identificações".');
    if(res.erros.length) return res;
    const col = {}; cab.colunas.forEach((c, i) => { if(c && col[c.campo] == null) col[c.campo] = i; });
    const val = (r, campo) => col[campo] == null ? '' : limparTexto(r[col[campo]]);
    const emitido = dataISO(limparTexto((linhas[0] || [])[0]));
    const filtro = linhas.slice(0, cab.linha).map(l => (l || []).join(' ')).join(' ');
    const porChave = new Map(), anos = {};
    let ultimoMes = 0;
    for(let i = cab.linha + 1; i < linhas.length; i++){
      const r = linhas[i], nd = i + 1;
      if(!r || !val(r, 'ug')) continue;
      const ug = val(r, 'ug'), cc = val(r, 'cc');
      if(!/^\d{6}$/.test(ug) || !cc){ res.ignoradas++; continue; }
      const mov = numeroBR(r[cMov]);
      if(Number.isNaN(mov)){ res.erros.push(`Linha ${nd}: valor que não é número.`); continue; }
      if(res.tipo === 'contratos'){
        const conta = val(r, 'conta');
        if(!/^81231\d{4}$/.test(conta)){ res.ignoradas++; continue; }   // 71231 e outras: fora
        const m = /^([A-Z0-9]{3})\/(\d{4})$/.exec(val(r, 'mesLanc').toUpperCase());
        const mes = m ? MESES_TG.indexOf(m[1]) : -1;
        if(mes < 0){ res.avisos.length < 5 && res.avisos.push(`Linha ${nd}: mês "${val(r, 'mesLanc')}" não reconhecido; linha ignorada.`); res.ignoradas++; continue; }
        anos[m[2]] = (anos[m[2]] || 0) + 1;
        const saldo = numeroBR(r[cSal]);
        if(Number.isNaN(saldo)){ res.erros.push(`Linha ${nd}: saldo que não é número.`); continue; }
        if(mes > ultimoMes && Math.abs(mov || 0) >= 0.005) ultimoMes = mes;
        const linha = { ug, ugNome: val(r, 'ugNome'), conta, contaNome: val(r, 'contaNome'), cc, mes, movim: mov || 0, saldo: saldo || 0 };
        juntar(porChave, chaveDe(linha, rel.chave), linha, res, CAMPOS_VALOR.contratos);
      } else {
        const doc = digitos(val(r, 'ugFavorecida')), pf = doc.length === 11;
        if(pf) res.pessoasFisicas = (res.pessoasFisicas || 0) + 1;
        const favBruto = val(r, 'ugFavorecida');
        const linha = { ug, ugNome: val(r, 'ugNome'), cc,
          fav: pf ? 'PF' : /^-[89]$/.test(favBruto) ? '' : (doc.length === 14 || doc.length === 6 ? doc : favBruto),
          favNome: pf || /^-[89]$/.test(favBruto) ? '' : val(r, 'ugFavorecidaNome'),
          obs: pf ? '' : mascararTexto(val(r, 'observacao')).slice(0, 400), valor: mov || 0 };
        if(!linha.valor && !linha.fav){ res.ignoradas++; continue; }
        juntar(porChave, chaveDe(linha, rel.chave), linha, res, CAMPOS_VALOR.contratosId);
      }
    }
    res.linhas = [...porChave.values()];
    if(res.tipo === 'contratos'){
      const lista = Object.keys(anos).sort();
      if(lista.length > 1) res.erros.push(`O arquivo mistura anos (${lista.join(', ')}). Envie um arquivo de contratos por exercício.`);
      res.ano = lista.length ? Number(lista[lista.length - 1]) : null;
      res.ultimoMes = ultimoMes;
      res.cobreAte = emitido && res.ano && emitido.startsWith(String(res.ano)) ? emitido
        : res.ano ? `${res.ano}-${String(Math.max(1, ultimoMes)).padStart(2, '0')}-${String(new Date(res.ano, Math.max(1, ultimoMes), 0).getDate()).padStart(2, '0')}` : null;
      res.contratos = new Set(res.linhas.map(l => l.ug + '|' + l.cc)).size;
    } else {
      const f = /Ano Lan[cç]amento\}\s*(?:=|Na Lista)\s*\(?([\d,\s]+)\)?/i.exec(filtro);
      res.anos = f ? [...new Set(f[1].split(',').map(x => Number(x.trim())).filter(x => x >= 2000 && x <= 2100))].sort() : [];
      if(!res.anos.length) res.erros.push('Não encontrei no filtro do relatório o(s) ano(s) de lançamento (ex.: "{Ano Lançamento} = 2026"). Exporte o relatório com o filtro de anos.');
      res.ano = res.anos.length ? res.anos[0] : null;
      res.cobreAte = emitido || null;
      res.contratos = new Set(res.linhas.map(l => l.ug + '|' + l.cc)).size;
      if(res.pessoasFisicas) res.avisos.push(`${res.pessoasFisicas} linha(s) com favorecido pessoa física: o CPF, o nome e a observação não são guardados (o contrato aparece como "Pessoa física").`);
      if(res.anos.length > 1) res.avisos.push(`Anos de ${res.anos[0]} a ${res.anos[res.anos.length - 1]}: este arquivo substitui o que tiver o mesmo primeiro ano (${res.anos[0]}).`);
    }
    if(!res.linhas.length && !res.erros.length) res.erros.push('O arquivo não tem nenhuma linha das contas de contratos (81231).');
    return res;
  }

  /* ---------------- compromissos a pagar (v6.51) ----------------
   * Uma linha por compromisso × documento de origem: o TG repete o compromisso, com o valor inteiro, para cada nota
   * fiscal do documento hábil. A leitura junta as linhas que só diferem pela nota (o valor conta uma vez; as notas ficam
   * numa lista). Zeros (compromissos já realizados) saem. Dedução e encargo não têm empenho (ficam no documento, não no
   * item): ganham o empenho do documento quando ele tem um só; com vários, a parte de cada empenho, na proporção do
   * líquido em aberto (campo "rateio": "NE=valor NE=valor"). Pessoa física: CPF mascarado, sem nome e sem nota. */
  const MASCARA_CPF = d => `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  const NE_OK = ne => /^\d{11}\d{4}NE\d{6}$/.test(ne);
  function lerCompromissos(linhas, cab, res){
    res.tipo = 'compromissos';
    const rel = RELATORIOS_TG.compromissos, tem = g => cab.grupos.includes(g);
    const faltam = rel.obrigatorios.filter(g => !tem(g));
    if(faltam.length) res.erros.push(`Faltam colunas obrigatórias no relatório de ${rel.nome}: ${faltam.join(', ')}.`);
    const ultima = (linhas[cab.linha] || []).length - 1, met = norm(linhas[cab.linha][ultima]);
    if(!/realizavel/.test(met)) res.erros.push('A métrica do relatório de compromissos precisa ser "Realizável".');
    if(res.erros.length) return res;
    const col = {}; cab.colunas.forEach((c, i) => { if(c && col[c.campo] == null) col[c.campo] = i; });
    const val = (r, c) => col[c] == null ? '' : limparTexto(r[col[c]]);
    const semInfo = t => !t || /^-[789]$/.test(t) || /^sem informacao$/i.test(t);
    const grupos = new Map(), nesDoDH = new Map();
    let brutoTotal = 0, nfDivergente = 0;
    for(let i = cab.linha + 1; i < linhas.length; i++){
      const r = linhas[i], nd = i + 1;
      if(!r || r.every(c => !String(c).trim())) continue;
      const dh = val(r, 'dh');
      if(!/^\d{11}\d{4}[A-Z]{2}\d{6}$/.test(dh)){ res.ignoradas++; continue; }
      const v = numeroBR(r[ultima]);
      if(Number.isNaN(v)){ res.erros.push(`Linha ${nd}: valor que não é número.`); if(res.erros.length > 20) break; continue; }
      const ne = val(r, 'ne');
      if(NE_OK(ne)){ const s = nesDoDH.get(dh) || nesDoDH.set(dh, new Set()).get(dh); s.add(ne); }
      if(!v){ res.ignoradas++; continue; }
      brutoTotal += v;
      const d = digitos(val(r, 'credor')), pf = d.length === 11;
      const l = {
        ug: val(r, 'ug') || dh.slice(0, 6), ugNome: val(r, 'ugNome'), dh, sit: val(r, 'sit'), sitNome: val(r, 'sitNome'),
        comp: (val(r, 'comp') || 'L').slice(0, 1), real: semInfo(val(r, 'real')) ? '' : val(r, 'real'), realNome: val(r, 'realNome'),
        ne: NE_OK(ne) ? ne : '', credor: pf ? MASCARA_CPF(d) : d.length === 14 || d.length === 6 ? d : (semInfo(val(r, 'credor')) ? '' : val(r, 'credor')),
        credorNome: pf ? '' : val(r, 'credorNome'), emissao: dataISO(val(r, 'emissao')) || '', ateste: dataISO(val(r, 'ateste')) || '',
        venc: dataISO(val(r, 'venc')) || '', fonte: semInfo(val(r, 'fonte')) ? '' : val(r, 'fonte'), natureza: semInfo(val(r, 'natureza')) ? '' : val(r, 'natureza'),
        processo: semInfo(val(r, 'processo')) ? '' : val(r, 'processo'), valor: v, pf,
      };
      // a nota entra na chave interna mesmo de pessoa física (para desfazer a repetição), mas só é guardada de PJ/UG
      const nf = semInfo(val(r, 'docOrigem')) ? '' : val(r, 'docOrigem').replace(/\s+/g, ' ');
      const k = chaveDe(l, rel.chave);
      let g = grupos.get(k);
      if(!g){ g = { l, porNF: new Map() }; grupos.set(k, g); }
      g.porNF.set(nf, soma(g.porNF.get(nf), v));
    }
    // uma linha por compromisso: o valor de uma nota (todas trazem o mesmo); notas em lista
    const lista = [];
    grupos.forEach(g => {
      const vs = [...g.porNF.values()], nfs = g.l.pf ? [] : [...g.porNF.keys()].filter(Boolean);
      if(vs.some(x => Math.abs(x - vs[0]) >= 0.005)) nfDivergente++;
      g.l.valor = Math.max(...vs); g.l.nfs = nfs.join(' ');
      g.l.repeticoes = g.porNF.size;
      lista.push(g.l);
    });
    // dedução e encargo sem empenho: o do documento (um) ou a parte de cada um (vários), pelo líquido em aberto
    const liqPorDH = new Map();
    lista.forEach(l => { if(l.comp === 'L' && l.ne){ const m = liqPorDH.get(l.dh) || liqPorDH.set(l.dh, new Map()).get(l.dh); m.set(l.ne, soma(m.get(l.ne), l.valor)); } });
    lista.forEach(l => {
      l.rateio = '';
      if(l.ne) return;
      const nes = [...(nesDoDH.get(l.dh) || [])];
      if(nes.length === 1){ l.ne = nes[0]; return; }
      if(nes.length > 1){
        const pesos = liqPorDH.get(l.dh), tot = pesos ? [...pesos.values()].reduce((a, b) => a + b, 0) : 0;
        let resto = l.valor;
        l.rateio = nes.map((ne, i) => {
          const p = i === nes.length - 1 ? resto : Math.round(l.valor * (tot ? (pesos.get(ne) || 0) / tot : 1 / nes.length) * 100) / 100;
          resto = soma(resto, -p); return `${ne}=${p}`;
        }).join(' ');
      }
    });
    res.linhas = lista;
    res.brutoArquivo = Math.round(brutoTotal * 100) / 100;
    res.total = Math.round(lista.reduce((s, l) => s + l.valor, 0) * 100) / 100;
    const emis = lista.map(l => l.emissao).filter(Boolean).sort();
    res.cobreAte = emis.length ? emis[emis.length - 1] : null;
    res.ano = res.cobreAte ? Number(res.cobreAte.slice(0, 4)) : null;
    res.documentosHabeis = new Set(lista.map(l => l.dh)).size;
    const repetidos = lista.filter(l => l.repeticoes > 1).length;
    if(repetidos) res.avisos.push(`${repetidos} compromisso(s) vieram repetidos, uma vez para cada documento de origem (nota fiscal): o valor conta uma vez (arquivo ${fmtNum(res.brutoArquivo)}; sem as repetições ${fmtNum(res.total)}).`);
    if(nfDivergente) res.avisos.push(`${nfDivergente} compromisso(s) com valores diferentes entre as notas fiscais: ficou o maior. Confira no SIAFI.`);
    const rateados = lista.filter(l => l.rateio).length;
    if(rateados) res.avisos.push(`${rateados} dedução(ões) ou encargo(s) de documentos com mais de um empenho: divididos entre os empenhos na proporção do líquido (aparecem como retenção do documento).`);
    res.pessoasFisicas = lista.filter(l => l.pf).length;   // v6.51.2: a contagem ficou, por engano, na leitura da execução
    if(res.pessoasFisicas) res.avisos.push(`${res.pessoasFisicas} compromisso(s) com credor pessoa física: o CPF fica mascarado; o nome e o documento de origem não são guardados.`);
    lista.forEach(l => { delete l.repeticoes; delete l.pf; });
    if(!lista.length) res.erros.push('O arquivo não tem nenhum compromisso com valor a realizar.');
    return res;
  }
  const fmtNum = v => 'R$ ' + Number(v || 0).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // UGR vazia, '-8'/'-9' (sem informação) ou igual à UG executora = sem UGR
  const ugrDe = reg => { const u = String(reg.ugr || '').trim(); return /^\d{6}$/.test(u) && u !== reg.ug ? u : ''; };
  const chaveDe = (l, campos) => campos.map(c => l[c] || '').join('|');
  // a mesma chave duas vezes no arquivo: soma (o TG não deveria repetir, mas não se perde valor)
  function juntar(mapa, chave, linha, res, camposValor){
    const ja = mapa.get(chave);
    if(!ja){ mapa.set(chave, linha); return; }
    const campos = camposValor || CAMPOS_DOTACAO;
    campos.forEach(c => { if(linha[c] != null) ja[c] = Math.round(((ja[c] || 0) + linha[c]) * 100) / 100; });
    if(res.avisos.filter(a => a.startsWith('Linhas repetidas')).length === 0) res.avisos.push('Linhas repetidas com a mesma classificação foram somadas.');
  }

  /* ---------------- conferência com a importação vigente ---------------- */
  // compara os registros novos com os da importação em vigor: novas, alteradas, que saíram e iguais
  function conferir(tipo, novas, vigentes){
    const rel = RELATORIOS_TG[tipo];
    const valoresDe = l => (CAMPOS_VALOR[tipo] || ['valor']).map(c => l[c] || 0).join('|');
    const antes = new Map((vigentes || []).map(l => [chaveDe(l, rel.chave), l]));
    const r = { novas: [], alteradas: [], sairam: [], iguais: 0 };
    const vistas = new Set();
    novas.forEach(l => {
      const k = chaveDe(l, rel.chave); vistas.add(k);
      const a = antes.get(k);
      if(!a) r.novas.push(l);
      else if(valoresDe(a) !== valoresDe(l)) r.alteradas.push({ antes: a, depois: l });
      else r.iguais++;
    });
    antes.forEach((l, k) => { if(!vistas.has(k)) r.sairam.push(l); });
    return r;
  }

  /* ---------------- armazenamento compacto ----------------
   * O Firestore não guarda listas dentro de listas: cada registro vira uma linha de texto
   * separada por tabulação, com os campos na ordem de CAMPOS_GRAVADOS. */
  const CAMPOS_GRAVADOS = {
    dotacao: ['dia', 'evento', 'esfera', 'ug', 'fonte', 'rp', 'uo', 'acao', 'po', 'gnd', ...CAMPOS_DOTACAO, 'ugr'],
    nc: ['dia', 'documento', 'observacao', 'ugEmitente', 'ug', 'ugFavorecida', 'rp', 'uo', 'acao', 'po', 'natureza', 'ptres', 'pi', 'conta', 'valor', 'ugr'],
    // a UG executora sai dos 6 primeiros dígitos da NE; descrição, processo e favorecido ficam no dicionário de NEs
    execucao: ['dia', 'ne', 'ugr', 'natureza', 'pi', 'fonte', 'rp', 'uo', 'acao', 'po', ...CAMPOS_EXECUCAO],
    eventos: ['dia', 'ne', 'evento', ...CAMPOS_EVENTOS],
    pagamentos: ['dia', 'ob', 'ug', 'ugr', 'tipoDoc', 'doc', 'favorecido', 'item', 'rp', 'acao', 'fonte', 'natureza', 'ne', 'obs', 'valor'],
    documentos: ['ne', 'tipo', 'fav', 'item', 'valor', 'n', 'modo'],   // modo (v6.50) no fim
    contratos: ['ug', 'conta', 'cc', 'mes', 'movim', 'saldo'],
    contratosId: ['ug', 'cc', 'fav', 'favNome', 'obs', 'valor'],
    compromissos: ['dh', 'sit', 'comp', 'real', 'ne', 'credor', 'emissao', 'ateste', 'venc', 'fonte', 'natureza', 'processo', 'valor', 'ug', 'nfs', 'rateio'],
  };
  const NUMERICOS = new Set([...CAMPOS_DOTACAO, 'valor', ...CAMPOS_EXECUCAO, 'mes', 'movim', 'saldo', 'n']);
  // dicionário de NEs (execução): linhas que começam com "@", gravadas junto com as demais
  const CAMPOS_NE = ['descricao', 'processo', 'favorecido', 'favorecidoNome'];
  const MARCA_NE = '@';
  // nomes (de UG, PO, evento…) ficam num dicionário à parte, para não repetir em cada linha
  const NOMES = {
    dotacao: [['evento', 'eventoNome'], ['ug', 'ugNome'], ['ugr', 'ugrNome'], ['rp', 'rpNome'], ['acao', 'acaoNome'], ['po', 'poNome', 'acao'], ['gnd', 'gndNome']],
    nc: [['ugEmitente', 'ugEmitenteNome', null, 'ug'], ['ug', 'ugNome'], ['ugr', 'ugrNome'], ['ugFavorecida', 'ugFavorecidaNome', null, 'ug'], ['rp', 'rpNome'], ['acao', 'acaoNome'], ['po', 'poNome', 'acao'], ['conta', 'contaNome']],
    execucao: [['ug', 'ugNome'], ['ugr', 'ugrNome'], ['natureza', 'naturezaNome'], ['pi', 'piNome'], ['rp', 'rpNome'], ['acao', 'acaoNome'], ['po', 'poNome', 'acao']],
    eventos: [['evento', 'eventoNome']],
    pagamentos: [['ug', 'ugNome'], ['ugr', 'ugrNome'], ['rp', 'rpNome'], ['acao', 'acaoNome'], ['fonte', 'fonteNome'], ['natureza', 'naturezaNome']],
    documentos: [],
    contratos: [['ug', 'ugNome'], ['conta', 'contaNome']],
    contratosId: [['ug', 'ugNome']],
    compromissos: [['ug', 'ugNome'], ['sit', 'sitNome'], ['real', 'realNome'], ['credor', 'credorNome']],
  };
  function compactar(tipo, linhas){
    const campos = CAMPOS_GRAVADOS[tipo];
    const texto = linhas.map(l => campos.map(c => {
      const v = l[c]; if(v == null) return '';
      return String(v).replace(/[\t\n\r]/g, ' ');
    }).join('\t')).map(t => tipo === 'documentos' || tipo === 'compromissos' ? t.replace(/\t+$/, '') : t);   // v6.50: sem campos vazios no fim
    const nomes = {};
    NOMES[tipo].forEach(([cod, nome, pai, dic]) => {
      const d = nomes[dic || cod] = nomes[dic || cod] || {};
      linhas.forEach(l => { if(l[cod] && l[nome]) d[pai ? `${l[pai]}.${l[cod]}` : l[cod]] = l[nome]; });
    });
    if(tipo === 'execucao'){
      const vistos = new Map();
      linhas.forEach(l => { if(!vistos.has(l.ne)) vistos.set(l.ne, l); });
      vistos.forEach((l, ne) => texto.push([MARCA_NE, ne, ...CAMPOS_NE.map(c => String(l[c] || '').replace(/[\t\n\r]/g, ' '))].join('\t')));
    }
    return { linhas: texto, nomes };
  }
  /* v6.49 · documentos de pagamento, um por linha, depois das linhas somadas do lote "documentos" (marca "#"):
   * "#\tNE\tdocumento\tdia do lançamento\tdia do saque\tfavorecido\titem\tvalor", em ordem de NE — cada parte cobre uma faixa de NEs,
   * e o detalhe do empenho lê só a parte (ou as duas) da faixa dele. */
  const MARCA_DOC = '#';
  const CAMPOS_DOC = ['ne', 'doc', 'dia', 'saque', 'fav', 'item', 'valor', 'modo'];   // modo (v6.50) no fim: lotes antigos seguem válidos
  const compactarDocs = docs => docs.slice().sort((a, b) => a.ne < b.ne ? -1 : a.ne > b.ne ? 1 : (a.dia || '9') < (b.dia || '9') ? -1 : (a.dia || '9') > (b.dia || '9') ? 1 : a.doc < b.doc ? -1 : 1)
    .map(d => [MARCA_DOC, ...CAMPOS_DOC.map(c => String(d[c] == null ? '' : d[c]))].join('\t'));
  const expandirDocs = textos => textos.filter(t => t.startsWith(MARCA_DOC + '\t')).map(t => {
    const p = t.split('\t'), d = {};
    CAMPOS_DOC.forEach((c, i) => { d[c] = p[i + 1] || ''; });
    d.valor = Number(d.valor) || 0; d.tipo = d.doc.slice(15, 17); d.ug = d.ne.slice(0, 6);
    return d;
  });
  function expandir(tipo, textos, nomes){
    const campos = CAMPOS_GRAVADOS[tipo];
    if(tipo === 'documentos') textos = textos.filter(t => !t.startsWith(MARCA_DOC + '\t'));
    const n = nomes || {};
    let dicNE = null;
    if(tipo === 'execucao'){
      dicNE = new Map();
      textos = textos.filter(t => {
        if(!t.startsWith(MARCA_NE + '\t')) return true;
        const p = t.split('\t'), info = {};
        CAMPOS_NE.forEach((c, i) => info[c] = p[i + 2] || '');
        dicNE.set(p[1], info);
        return false;
      });
    }
    return textos.map(t => {
      const partes = t.split('\t'), l = {};
      campos.forEach((c, i) => {
        const v = partes[i] == null ? '' : partes[i];
        if(NUMERICOS.has(c)){ if(v !== '') l[c] = Number(v); }
        else l[c] = v;
      });
      if(tipo === 'execucao'){ l.ug = l.ne.slice(0, 6); Object.assign(l, dicNE.get(l.ne) || {}); }
      NOMES[tipo].forEach(([cod, nome, pai, dic]) => { const d = n[dic || cod] || {}; l[nome] = d[pai ? `${l[pai]}.${l[cod]}` : l[cod]] || ''; });
      if(tipo === 'dotacao') l.tipoEvento = tipoEvento(l.evento);
      if(tipo === 'eventos') l.tipoMov = tipoMovEmpenho(l.evento);
      if(tipo === 'documentos') l.ug = l.ne.slice(0, 6);
      return l;
    });
  }
  // divide em partes de até "tamanho" linhas (cada parte é um documento no banco)
  function emPartes(lista, tamanho){
    const out = [];
    for(let i = 0; i < lista.length; i += tamanho) out.push(lista.slice(i, i + tamanho));
    return out.length ? out : [[]];
  }

  // tipos de documento de pagamento (posições 16–17 do número do documento)
  const DOCS_PAG = { OB: 'Ordem bancária', DF: 'DARF', DR: 'DAR', GR: 'GRU', GP: 'GPS', NS: 'Nota de sistema', PF: 'Programação financeira' };
  const nomeDocPag = t => DOCS_PAG[t] ? `${t} · ${DOCS_PAG[t]}` : t;

  /* ---------------- análises ---------------- */
  const soma = (a, b) => Math.round(((a || 0) + (b || 0)) * 100) / 100;
  const atualizada = l => soma(soma(soma(l.inicial, l.suplementar), soma(l.especial, l.extraordinaria)), l.cancelada);

  // dotação agrupada (por padrão: ação · PO · RP), com o indisponível separado por tipo de evento
  function resumoDotacao(linhas, opcoes){
    const o = opcoes || {};
    const chaveGrupo = o.chave || (l => `${l.acao}|${l.po}|${l.rp}`);
    const grupos = new Map();
    linhas.forEach(l => {
      const k = chaveGrupo(l);
      let g = grupos.get(k);
      if(!g){
        g = { chave: k, acao: l.acao, acaoNome: l.acaoNome, po: l.po, poNome: l.poNome, rp: l.rp, rpNome: l.rpNome,
              inicial: 0, suplementar: 0, especial: 0, extraordinaria: 0, cancelada: 0, indisponivel: 0,
              indisponivelPorTipo: {}, movimentos: 0 };
        grupos.set(k, g);
      }
      CAMPOS_DOTACAO.forEach(c => { if(l[c]) g[c] = soma(g[c], l[c]); });
      if(l.indisponivel){ g.indisponivelPorTipo[l.tipoEvento] = soma(g.indisponivelPorTipo[l.tipoEvento], l.indisponivel); }
      if(!g.acaoNome && l.acaoNome) g.acaoNome = l.acaoNome;
      g.movimentos++;
    });
    return [...grupos.values()].map(g => ({ ...g, atualizada: atualizada(g) }))
      .sort((a, b) => a.acao.localeCompare(b.acao) || a.po.localeCompare(b.po) || a.rp.localeCompare(b.rp));
  }

  // notas de crédito: crédito líquido de cada UG (recebido − concedido), pela UG Executora
  const ehRecebido = conta => String(conta).startsWith('5');
  const ehDestaque = conta => /^[56]2222/.test(String(conta));   // conta de destaque (entre órgãos)
  // crédito de outro órgão: pela unidade orçamentária (UO), e não só pela conta. O crédito do FNDE, por
  // exemplo, chega à Reitoria como destaque e segue aos campi como PROVISÃO, ainda na UO 26298.
  const UO_IFPB = '26417';
  const ehOutroOrgao = l => ehDestaque(l.conta) || (!!l.uo && l.uo !== UO_IFPB);
  function creditoPorUG(linhas, opcoes){
    const o = opcoes || {};
    const filtro = o.filtro || (() => true);
    const ugs = new Map();
    linhas.filter(filtro).forEach(l => {
      const k = `${l.ug}|${l.ugr || ''}`;
      let u = ugs.get(k);
      if(!u){ u = { chave: k, ug: l.ug, ugNome: l.ugNome, ugr: l.ugr || '', ugrNome: l.ugrNome || '', provisaoRecebida: 0, destaqueRecebido: 0, provisaoConcedida: 0, destaqueConcedido: 0, documentos: new Set() }; ugs.set(k, u); }
      const campo = (ehRecebido(l.conta) ? (ehDestaque(l.conta) ? 'destaqueRecebido' : 'provisaoRecebida') : (ehDestaque(l.conta) ? 'destaqueConcedido' : 'provisaoConcedida'));
      u[campo] = soma(u[campo], l.valor);
      u.documentos.add(l.documento);
    });
    return [...ugs.values()].map(u => ({ ...u, documentos: u.documentos.size,
      liquido: soma(soma(u.provisaoRecebida, u.destaqueRecebido), -soma(u.provisaoConcedida, u.destaqueConcedido)) }));
  }
  // quanto a setorial (Reitoria) descentralizou para as outras UGs do IFPB, por ação · PO · RP
  function descentralizadoPelaSetorial(linhas, ugSetorial){
    const m = new Map();
    linhas.forEach(l => {
      if(l.ug !== ugSetorial || ehRecebido(l.conta) || ehOutroOrgao(l) || l.ugFavorecida === ugSetorial) return;
      const k = `${l.acao}|${l.po}|${l.rp}`;
      m.set(k, soma(m.get(k), l.valor));
    });
    return m;
  }

  /* ---------------- execução ----------------
   * Empenho do exercício (NE do mesmo ano): empenhado, liquidado e pago; a liquidar = empenhado − liquidado;
   * a pagar = liquidado − pago. Empenho de anos anteriores (restos a pagar): inscrito + reinscrito − cancelado − pago;
   * nos não processados, liquidado separado. */
  const anoDaNE = ne => Number(String(ne).slice(11, 15)) || null;
  const numeroCurtoNE = ne => String(ne).slice(11);   // 2026NE000068
  function resumoEmpenhos(linhas, ano){
    const m = new Map();
    linhas.forEach(l => {
      let e = m.get(l.ne);
      if(!e){
        e = { ne: l.ne, anoNE: anoDaNE(l.ne), ug: l.ug, ugNome: l.ugNome, ugr: l.ugr, ugrNome: l.ugrNome, natureza: l.natureza, naturezaNome: l.naturezaNome,
              naturezas: new Set(), acao: l.acao, po: l.po, rp: l.rp, uo: l.uo || '', ugrNome: l.ugrNome || '', pi: l.pi, fonte: l.fonte, descricao: l.descricao || '', processo: l.processo || '',
              favorecido: l.favorecido || '', favorecidoNome: l.favorecidoNome || '', ultimoDia: l.dia };
        CAMPOS_EXECUCAO.forEach(c => e[c] = 0);
        m.set(l.ne, e);
      }
      CAMPOS_EXECUCAO.forEach(c => { if(l[c]) e[c] = soma(e[c], l[c]); });
      e.naturezas.add(l.natureza);
      if(l.dia > e.ultimoDia) e.ultimoDia = l.dia;
    });
    m.forEach(e => {
      e.exercicio = e.anoNE === ano;
      e.rpInscrito = soma(soma(e.rppInscrito, e.rppReinscrito), soma(e.rpnpInscrito, e.rpnpReinscrito));
      e.rpCancelado = soma(e.rppCancelado, e.rpnpCancelado);
      e.rpPago = soma(e.rppPago, e.rpnpPago);
      e.rpSaldo = soma(e.rpInscrito, -soma(e.rpCancelado, e.rpPago));
      e.aLiquidar = soma(e.empenhado, -e.liquidado);
      e.aPagar = soma(e.liquidado, -e.pago);
      // v6.41 · uma regra para todo empenho (como o SIAFI): saldo do empenho = valor − cancelado − liquidado (o que ainda
      // pode ser liquidado ou cancelado); a pagar = liquidado − pago. Restos a pagar processados já entram liquidados
      // (saldo zero; a pagar = inscrito − cancelado − pago); não processados: inscrito − cancelado − liquidado no ano.
      const rppAPagar = soma(soma(e.rppInscrito, e.rppReinscrito), -soma(e.rppCancelado, e.rppPago));
      const rpnpSaldo = soma(soma(e.rpnpInscrito, e.rpnpReinscrito), -soma(e.rpnpCancelado, e.rpnpLiquidado));
      e.saldoNE = e.exercicio ? e.aLiquidar : rpnpSaldo;
      e.aPagarNE = e.exercicio ? e.aPagar : soma(rppAPagar, soma(e.rpnpLiquidado, -e.rpnpPago));
    });
    return m;
  }
  // os dois relatórios se conferem: empenhado (e cancelamentos de RP) por NE e dia
  function conferirEventos(execucao, eventos){
    const a = new Map(), b = new Map();
    const add = (mapa, l) => CAMPOS_EVENTOS.forEach(c => { if(l[c]){ const k = `${l.dia}|${l.ne}|${c}`; mapa.set(k, soma(mapa.get(k), l[c])); } });
    execucao.forEach(l => add(a, l)); eventos.forEach(l => add(b, l));
    const chaves = new Set([...a.keys(), ...b.keys()]), divergencias = [];
    chaves.forEach(k => { const x = a.get(k) || 0, y = b.get(k) || 0; if(Math.abs(x - y) >= 0.005){ const [dia, ne, campo] = k.split('|'); divergencias.push({ dia, ne, campo, execucao: x, eventos: y }); } });
    return { chaves: chaves.size, divergencias: divergencias.sort((p, q) => q.dia.localeCompare(p.dia)) };
  }
  // movimentos de uma NE, em ordem, com o saldo a cada passo
  function linhaDoTempoNE(ne, execucao, eventos, ano){
    const ex = execucao.filter(l => l.ne === ne), ev = (eventos || []).filter(l => l.ne === ne);
    const movs = [];
    const porDia = new Map();
    ex.forEach(l => { const d = porDia.get(l.dia) || {}; CAMPOS_EXECUCAO.forEach(c => { if(l[c]) d[c] = soma(d[c], l[c]); }); porDia.set(l.dia, d); });
    const evDia = new Map(); ev.forEach(l => { const k = l.dia; (evDia.get(k) || evDia.set(k, []).get(k)).push(l); });
    [...new Set([...porDia.keys(), ...evDia.keys()])].sort().forEach(dia => {
      const d = porDia.get(dia) || {}, evs = evDia.get(dia) || [];
      // empenho: pelos eventos (nome exato); a diferença, se houver, aparece pelo sinal
      let semEvento = d.empenhado || 0;
      evs.filter(e => e.empenhado).forEach(e => { movs.push({ dia, tipo: e.tipoMov, nome: e.tipoMov === 'outro' ? e.eventoNome : TIPOS_MOV_EMPENHO[e.tipoMov], evento: e.evento, campo: 'empenhado', valor: e.empenhado }); semEvento = soma(semEvento, -e.empenhado); });
      if(Math.abs(semEvento) >= 0.005) movs.push({ dia, tipo: semEvento > 0 ? 'reforco' : 'anulacao', nome: semEvento > 0 ? 'Empenho (sem evento no relatório de eventos)' : 'Anulação (sem evento no relatório de eventos)', campo: 'empenhado', valor: semEvento, semEvento: true });
      const passo = (campo, pos, neg) => { if(d[campo]) movs.push({ dia, campo, valor: d[campo], nome: d[campo] > 0 ? pos : neg }); };
      passo('rppInscrito', 'Inscrição em restos a pagar processados', 'Ajuste da inscrição (processados)');
      passo('rpnpInscrito', 'Inscrição em restos a pagar não processados', 'Ajuste da inscrição (não processados)');
      passo('rppReinscrito', 'Reinscrição em restos a pagar processados', 'Ajuste da reinscrição');
      passo('rpnpReinscrito', 'Reinscrição em restos a pagar não processados', 'Ajuste da reinscrição');
      passo('liquidado', 'Liquidação', 'Estorno de liquidação');
      passo('rpnpLiquidado', 'Liquidação de restos a pagar', 'Estorno de liquidação de restos a pagar');
      passo('pago', 'Pagamento', 'Cancelamento ou devolução de pagamento');
      passo('rppPago', 'Pagamento de restos a pagar processados', 'Cancelamento ou devolução de pagamento');
      passo('rpnpPago', 'Pagamento de restos a pagar não processados', 'Cancelamento ou devolução de pagamento');
      ['rppCancelado', 'rpnpCancelado'].forEach(c => {
        let resto = d[c] || 0;
        evs.filter(e => e[c]).forEach(e => { movs.push({ dia, campo: c, valor: e[c], nome: e.tipoMov === 'outro' ? e.eventoNome : TIPOS_MOV_EMPENHO[e.tipoMov], evento: e.evento }); resto = soma(resto, -e[c]); });
        if(Math.abs(resto) >= 0.005) movs.push({ dia, campo: c, valor: resto, nome: 'Cancelamento de restos a pagar' });
      });
    });
    // saldos acumulados
    const t = { empenhado: 0, liquidado: 0, pago: 0, rp: 0, rpLiq: 0 };
    movs.forEach(m => {
      if(m.campo === 'empenhado') t.empenhado = soma(t.empenhado, m.valor);
      if(m.campo === 'liquidado') t.liquidado = soma(t.liquidado, m.valor);
      if(m.campo === 'pago') t.pago = soma(t.pago, m.valor);
      if(/Inscrito|Reinscrito/.test(m.campo)) t.rp = soma(t.rp, m.valor);
      if(/Cancelado|^rpp?n?pPago$/.test(m.campo) || m.campo === 'rppPago' || m.campo === 'rpnpPago') t.rp = soma(t.rp, -m.valor);
      m.saldoEmpenho = t.empenhado; m.aLiquidar = soma(t.empenhado, -t.liquidado); m.aPagar = soma(t.liquidado, -t.pago); m.saldoRP = t.rp;
    });
    return { movimentos: movs, exercicio: anoDaNE(ne) === ano };
  }

  /* ---------------- crédito sem direcionamento ----------------
   * Para cada UG, o crédito disponível entra (dotação disponível na setorial; provisões recebidas nos campi)
   * e sai quando ganha destino (empenho ou repasse a outra UG) ou fica indisponível. O que sobra é o crédito
   * disponível sem direcionamento. A idade é contada por ordem de chegada (o crédito mais antigo é o
   * primeiro a ser usado): mostra há quanto tempo o saldo está parado e quanto tempo, em média, o crédito
   * levou para ganhar destino.
   * movs: [{ dia, valor, tipo }] — valor > 0 entra; valor < 0 sai. tipo: 'empenho' | 'preempenho' | 'repasse' | 'credito'. */
  const diasEntre = (a, b) => Math.max(0, Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5));
  function idadeDoSaldo(movs, dataRef){
    const lotes = []; let divida = 0, pondDest = 0, totDest = 0;
    [...movs].filter(m => m.valor && Math.abs(m.valor) >= 0.005).sort((a, b) => a.dia.localeCompare(b.dia) || b.valor - a.valor).forEach(m => {
      let v = Math.round(m.valor * 100) / 100;
      if(v > 0){
        if(divida > 0){ const p = Math.min(divida, v); divida = soma(divida, -p); v = soma(v, -p); }
        if(v >= 0.005) lotes.push({ dia: m.dia, valor: v });
        return;
      }
      let r = -v;
      while(r >= 0.005 && lotes.length){
        const l = lotes[0], p = Math.min(l.valor, r);
        if(m.tipo === 'empenho' || m.tipo === 'preempenho' || m.tipo === 'repasse'){ pondDest += diasEntre(l.dia, m.dia) * p; totDest += p; }
        l.valor = soma(l.valor, -p); r = soma(r, -p);
        if(l.valor < 0.005) lotes.shift();
      }
      if(r >= 0.005) divida = soma(divida, r);   // saiu mais do que tinha chegado (datas dos relatórios diferentes)
    });
    const faixas = { ate30: 0, ate90: 0, mais90: 0 };
    let pond = 0, tot = 0;
    lotes.forEach(l => {
      const d = diasEntre(l.dia, dataRef);
      faixas[d <= 30 ? 'ate30' : d <= 90 ? 'ate90' : 'mais90'] += l.valor;
      pond += d * l.valor; tot += l.valor;
    });
    return {
      saldo: soma(tot, -divida), lotes, faixas, divida,
      idadeMedia: tot >= 0.005 ? pond / tot : null,
      maisAntigo: lotes.length ? lotes[0].dia : null,
      tempoAteDestino: totDest >= 0.005 ? pondDest / totDest : null,
    };
  }
  // indisponível por natureza: contingenciado, bloqueado (bloqueio para remanejamento, já líquido do cancelamento), pré-empenho
  function indisponivelPorNatureza(linhasDotacao){
    const t = { contingenciado: 0, bloqueado: 0, preEmpenho: 0, outro: 0 };
    linhasDotacao.forEach(l => {
      if(!l.indisponivel) return;
      const k = l.tipoEvento === 'contingenciamento' ? 'contingenciado' : (l.tipoEvento === 'bloqueio' || l.tipoEvento === 'cancelamento') ? 'bloqueado' : l.tipoEvento === 'pre_empenho' ? 'preEmpenho' : 'outro';
      t[k] = soma(t[k], l.indisponivel);
    });
    return t;
  }

  return {
    ITENS_EXECUCAO, ITENS_EVENTOS, CAMPOS_EXECUCAO, CAMPOS_EVENTOS, CAMPOS_VALOR, TIPOS_MOV_EMPENHO, EVENTOS_EMPENHO, tipoMovEmpenho,
    nomeDocPag, compactarDocs, expandirDocs, idsGediDe, ehCPF, digitos, mascararTexto, norm, planilhaParaTexto, idadeDoSaldo, indisponivelPorNatureza, diasEntre, anoDaNE, numeroCurtoNE, resumoEmpenhos, conferirEventos, linhaDoTempoNE,
    RELATORIOS_TG, ITENS_DOTACAO, ITENS_IGNORADOS, GRUPOS, EVENTOS, TIPOS_EVENTO, RP_NOMES, RP_ACOMPANHADOS, CAMPOS_GRAVADOS,
    decodificar, lerCSV, numeroBR, dataISO, limparTexto, lerRelatorio, conferir, compactar, expandir, emPartes,
    resumoDotacao, creditoPorUG, descentralizadoPelaSetorial, tipoEvento, atualizada, ehRecebido, ehDestaque, ehOutroOrgao, UO_IFPB, chaveDe,
  };
})();
if(typeof module !== 'undefined') module.exports = TG;
