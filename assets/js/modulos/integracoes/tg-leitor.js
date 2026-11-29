/* ================= Leitura dos relatórios do Tesouro Gerencial =================
 * Funções puras (sem tela e sem banco): reconhecem o arquivo, conferem a estrutura,
 * transformam cada linha num registro do GEDI e calculam as análises.
 * Usadas pela área de Integrações (envio manual) e, no futuro, pela leitura
 * automática das submissões que chegam por e-mail — as duas passam por aqui.
 *
 * Relatórios aceitos (ver RELATORIOS_TG):
 *   dotacao  Dotação: dotação inicial, suplementar, especial, extraordinária,
 *            cancelada/remanejada e crédito indisponível, por dia, evento e classificação.
 *   nc       Notas de crédito: provisões e destaques recebidos e concedidos, por documento.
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
    'Doc - Observação':      ['observacao'],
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

  const RELATORIOS_TG = {
    dotacao: {
      nome: 'Dotação',
      descricao: 'Dotação do IFPB (UO 26417) e crédito indisponível, lançamento a lançamento.',
      obrigatorios: ['Dia Lançamento', 'Evento', 'UG Executora', 'Fonte SOF', 'Resultado Primário Lei', 'Plano Orçamentário', 'Grupo Despesa'],
      opcionais: ['UG Responsável', 'Esfera Orçamentária', 'Tipo Crédito', 'Programa Governo', 'Ação Governo'],
      chave: ['dia', 'evento', 'esfera', 'ug', 'ugr', 'fonte', 'rp', 'uo', 'acao', 'po', 'gnd'],
      substitui: true,   // cada arquivo traz o ano inteiro e substitui o anterior
    },
    nc: {
      nome: 'Notas de crédito',
      descricao: 'Provisões e destaques recebidos e concedidos pelas UGs do IFPB, por documento.',
      obrigatorios: ['NC - Dia Emissão', 'Documento Origem', 'UG Executora', 'Emitente - UG', 'Favorecido Doc.', 'Plano Orçamentário', 'Conta Contábil'],
      opcionais: ['UG Responsável', 'Doc - Observação', 'Resultado Primário Lei', 'Natureza Despesa', 'PTRES', 'PI'],
      chave: ['documento', 'ug', 'ugr', 'ugFavorecida', 'uo', 'acao', 'po', 'natureza', 'ptres', 'pi', 'conta'],
      substitui: true,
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

  // resultado primário: 0 financeiro, 1 obrigatório (pessoal, benefícios), 2 discricionário, 3 PAC/sem impacto, 6/7/8 emendas
  const RP_NOMES = { '0': 'Financeiro', '1': 'Obrigatório', '2': 'Discricionário', '3': 'Sem impacto fiscal', '6': 'Emenda individual', '7': 'Emenda de bancada', '8': 'Emenda de comissão', '9': 'Emenda de relator' };
  const RP_ACOMPANHADOS = ['2', '3', '6', '7', '8', '9'];   // fora da peça, RP 0 e 1 ficam de fora por padrão

  /* ---------------- leitura do arquivo ---------------- */
  // bytes → texto: UTF-16 (com BOM), UTF-8 ou Windows-1252 (o TG exporta os dois primeiros e o Excel o último)
  function decodificar(buffer){
    const b = new Uint8Array(buffer);
    if(b.length >= 2 && b[0] === 0xFF && b[1] === 0xFE) return { texto: new TextDecoder('utf-16le').decode(b.subarray(2)), codificacao: 'UTF-16' };
    if(b.length >= 2 && b[0] === 0xFE && b[1] === 0xFF) return { texto: new TextDecoder('utf-16be').decode(b.subarray(2)), codificacao: 'UTF-16' };
    const semBom = (b.length >= 3 && b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) ? b.subarray(3) : b;
    try { return { texto: new TextDecoder('utf-8', { fatal: true }).decode(semBom), codificacao: 'UTF-8' }; }
    catch(e){ return { texto: new TextDecoder('windows-1252').decode(semBom), codificacao: 'Windows-1252 (Latin-1)' }; }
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
  // dd/mm/aaaa → aaaa-mm-dd
  function dataISO(s){
    const m = String(s || '').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
  }
  // observações do SIAFI: quebras de linha viram caracteres de controle no TG
  const limparTexto = s => String(s || '').replace(/[\u0000-\u001F\u007F-\u009F]+/g, ' ').replace(/\s+/g, ' ').trim();

  // encontra a linha de cabeçalho e monta o mapa coluna → campo
  function mapearCabecalho(linhas){
    for(let i = 0; i < Math.min(linhas.length, 15); i++){
      const r = linhas[i];
      const achados = r.map(c => GRUPOS_NORM[norm(c)]).filter(Boolean);
      if(achados.length < 3) continue;
      // colunas: o título vale para ela e para as colunas vazias seguintes (até o tamanho do grupo)
      const colunas = []; let atual = null, pos = 0;
      // cabeçalho em mais de uma linha (relatório com itens nas colunas): a 3ª linha pode
      // trazer o título de um grupo que ficou sob "Item Informação" (ex.: Grupo Despesa)
      const sob = [linhas[i + 1] || [], linhas[i + 2] || []];
      for(let c = 0; c < r.length; c++){
        let titulo = GRUPOS_NORM[norm(r[c])];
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

  /* ---------------- leitura completa ---------------- */
  // devolve { tipo, ano, linhas, ignoradas, avisos, erros, codificacao, separador, cobreAte }
  function lerRelatorio(buffer){
    const res = { tipo: null, ano: null, linhas: [], ignoradas: 0, avisos: [], erros: [], codificacao: '', separador: '', titulo: '' };
    const { texto, codificacao } = decodificar(buffer);
    res.codificacao = codificacao;
    const primeiras = texto.split(/\r?\n/).slice(0, 6).join('\n');
    const sep = (primeiras.match(/\t/g) || []).length > (primeiras.match(/,/g) || []).length / 2 ? '\t' : (primeiras.includes(';') && !primeiras.includes(',') ? ';' : ',');
    res.separador = sep === '\t' ? 'tabulação' : sep === ',' ? 'vírgula' : 'ponto e vírgula';
    const linhas = lerCSV(texto, sep);
    res.titulo = limparTexto((linhas[0] || [])[0]);
    const cab = mapearCabecalho(linhas);
    if(!cab){ res.erros.push('Não encontrei o cabeçalho de um relatório do Tesouro Gerencial nas primeiras linhas do arquivo. Exporte o relatório em CSV, sem alterar as colunas.'); return res; }

    // qual relatório é?
    const tem = g => cab.grupos.includes(g);
    res.tipo = tem('Documento Origem') || tem('Conta Contábil') ? 'nc' : (tem('Evento') || tem('Dia Lançamento') ? 'dotacao' : null);
    if(!res.tipo){ res.erros.push('As colunas não correspondem a nenhum relatório conhecido (Dotação ou Notas de crédito).'); return res; }
    const rel = RELATORIOS_TG[res.tipo];
    const faltam = rel.obrigatorios.filter(g => !tem(g));
    if(faltam.length) res.erros.push(`Faltam colunas obrigatórias no relatório de ${rel.nome}: ${faltam.join(', ')}.`);

    let inicio = cab.linha + 1, vals = [];
    if(res.tipo === 'dotacao'){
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
      if(/saldo/.test(tituloValor)) res.erros.push('O relatório de notas de crédito usa a métrica "Saldo", que soma os meses. Use "Movim. Líquido".');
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
      const ndLinha = i + 1;
      reg.dia = dataISO(reg.dia);
      if(!reg.dia){ res.erros.push(`Linha ${ndLinha}: data inválida ou vazia.`); if(res.erros.length > 20) break; continue; }
      anos[reg.dia.slice(0, 4)] = (anos[reg.dia.slice(0, 4)] || 0) + 1;
      if(!ultimoDia || reg.dia > ultimoDia) ultimoDia = reg.dia;

      if(res.tipo === 'dotacao'){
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
      } else {
        const v = numeroBR(r[vals[0].col]);
        if(Number.isNaN(v)){ res.erros.push(`Linha ${ndLinha}: valor que não é número.`); continue; }
        if(!v){ res.ignoradas++; continue; }
        if(!/^[56]/.test(reg.conta || '')){ res.avisos.push(`Linha ${ndLinha}: conta contábil ${reg.conta} não é de provisão nem de destaque e foi ignorada.`); res.ignoradas++; continue; }
        const linha = {
          dia: reg.dia, documento: reg.documento || '', observacao: reg.observacao || '',
          ugEmitente: reg.ugEmitente || '', ugEmitenteNome: reg.ugEmitenteNome || '',
          ug: reg.ug || '', ugNome: reg.ugNome || '', ugr: ugrDe(reg), ugrNome: reg.ugrNome || '', ugFavorecida: reg.ugFavorecida || '', ugFavorecidaNome: reg.ugFavorecidaNome || '',
          rp: reg.rp || '', rpNome: reg.rpNome || '', uo: reg.uo || '', acao: reg.acao || '', po: reg.po || '', poNome: reg.poNome || '',
          natureza: reg.natureza || '', ptres: reg.ptres || '', pi: reg.pi || '', conta: reg.conta || '', contaNome: reg.contaNome || '', valor: v,
        };
        juntar(porChave, chaveDe(linha, rel.chave), linha, res, 'valor');
      }
    }
    res.linhas = [...porChave.values()];
    const anosLista = Object.keys(anos).sort();
    if(anosLista.length > 1) res.erros.push(`O arquivo mistura anos (${anosLista.join(', ')}). Envie um arquivo por exercício.`);
    res.ano = anosLista.length ? Number(anosLista[anosLista.length - 1]) : null;
    res.cobreAte = ultimoDia;
    if(!res.linhas.length && !res.erros.length) res.erros.push('O arquivo não tem nenhuma linha com valor.');
    if(res.tipo === 'dotacao'){
      const novos = [...new Set(res.linhas.filter(l => l.tipoEvento === 'outro').map(l => `${l.evento} · ${l.eventoNome}`))];
      if(novos.length) res.avisos.push(`Eventos ainda não classificados (entram nos totais normalmente): ${novos.join('; ')}.`);
    }
    return res;
  }
  // UGR vazia, '-8'/'-9' (sem informação) ou igual à UG executora = sem UGR
  const ugrDe = reg => { const u = String(reg.ugr || '').trim(); return /^\d{6}$/.test(u) && u !== reg.ug ? u : ''; };
  const chaveDe = (l, campos) => campos.map(c => l[c] || '').join('|');
  // a mesma chave duas vezes no arquivo: soma (o TG não deveria repetir, mas não se perde valor)
  function juntar(mapa, chave, linha, res, campoUnico){
    const ja = mapa.get(chave);
    if(!ja){ mapa.set(chave, linha); return; }
    const campos = campoUnico ? [campoUnico] : CAMPOS_DOTACAO;
    campos.forEach(c => { if(linha[c] != null) ja[c] = Math.round(((ja[c] || 0) + linha[c]) * 100) / 100; });
    if(res.avisos.filter(a => a.startsWith('Linhas repetidas')).length === 0) res.avisos.push('Linhas repetidas com a mesma classificação foram somadas.');
  }

  /* ---------------- conferência com a importação vigente ---------------- */
  // compara os registros novos com os da importação em vigor: novas, alteradas, que saíram e iguais
  function conferir(tipo, novas, vigentes){
    const rel = RELATORIOS_TG[tipo];
    const valoresDe = l => tipo === 'nc' ? String(l.valor) : CAMPOS_DOTACAO.map(c => l[c] || 0).join('|');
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
  };
  const NUMERICOS = new Set([...CAMPOS_DOTACAO, 'valor']);
  // nomes (de UG, PO, evento…) ficam num dicionário à parte, para não repetir em cada linha
  const NOMES = {
    dotacao: [['evento', 'eventoNome'], ['ug', 'ugNome'], ['ugr', 'ugrNome'], ['rp', 'rpNome'], ['acao', 'acaoNome'], ['po', 'poNome', 'acao'], ['gnd', 'gndNome']],
    nc: [['ugEmitente', 'ugEmitenteNome', null, 'ug'], ['ug', 'ugNome'], ['ugr', 'ugrNome'], ['ugFavorecida', 'ugFavorecidaNome', null, 'ug'], ['rp', 'rpNome'], ['po', 'poNome', 'acao'], ['conta', 'contaNome']],
  };
  function compactar(tipo, linhas){
    const campos = CAMPOS_GRAVADOS[tipo];
    const texto = linhas.map(l => campos.map(c => {
      const v = l[c]; if(v == null) return '';
      return String(v).replace(/[\t\n\r]/g, ' ');
    }).join('\t'));
    const nomes = {};
    NOMES[tipo].forEach(([cod, nome, pai, dic]) => {
      const d = nomes[dic || cod] = nomes[dic || cod] || {};
      linhas.forEach(l => { if(l[cod] && l[nome]) d[pai ? `${l[pai]}.${l[cod]}` : l[cod]] = l[nome]; });
    });
    return { linhas: texto, nomes };
  }
  function expandir(tipo, textos, nomes){
    const campos = CAMPOS_GRAVADOS[tipo];
    const n = nomes || {};
    return textos.map(t => {
      const partes = t.split('\t'), l = {};
      campos.forEach((c, i) => {
        const v = partes[i] == null ? '' : partes[i];
        if(NUMERICOS.has(c)){ if(v !== '') l[c] = Number(v); }
        else l[c] = v;
      });
      NOMES[tipo].forEach(([cod, nome, pai, dic]) => { const d = n[dic || cod] || {}; l[nome] = d[pai ? `${l[pai]}.${l[cod]}` : l[cod]] || ''; });
      if(tipo === 'dotacao') l.tipoEvento = tipoEvento(l.evento);
      return l;
    });
  }
  // divide em partes de até "tamanho" linhas (cada parte é um documento no banco)
  function emPartes(lista, tamanho){
    const out = [];
    for(let i = 0; i < lista.length; i += tamanho) out.push(lista.slice(i, i + tamanho));
    return out.length ? out : [[]];
  }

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
  const ehDestaque = conta => /^[56]2222/.test(String(conta));   // destaque = crédito de outro órgão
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
      if(l.ug !== ugSetorial || ehRecebido(l.conta) || ehDestaque(l.conta) || l.ugFavorecida === ugSetorial) return;
      const k = `${l.acao}|${l.po}|${l.rp}`;
      m.set(k, soma(m.get(k), l.valor));
    });
    return m;
  }

  return {
    RELATORIOS_TG, ITENS_DOTACAO, ITENS_IGNORADOS, GRUPOS, EVENTOS, TIPOS_EVENTO, RP_NOMES, RP_ACOMPANHADOS, CAMPOS_GRAVADOS,
    decodificar, lerCSV, numeroBR, dataISO, limparTexto, lerRelatorio, conferir, compactar, expandir, emPartes,
    resumoDotacao, creditoPorUG, descentralizadoPelaSetorial, tipoEvento, atualizada, ehRecebido, ehDestaque, chaveDe,
  };
})();
if(typeof module !== 'undefined') module.exports = TG;
