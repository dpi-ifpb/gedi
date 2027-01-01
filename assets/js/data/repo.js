/* ================= Repositório de dados (camada única de acesso ao banco) =================
 * TODA leitura e gravação passa por aqui. As telas nunca chamam o Firebase diretamente.
 * Para migrar de banco, reescreva só este arquivo mantendo as mesmas funções e o mesmo
 * formato dos objetos devolvidos.
 *
 * AUDITORIA E HISTÓRICO (todas as entidades)
 *   Todo documento guarda criadoPor/criadoEm/atualizadoPor/atualizadoEm e um número de
 *   versão. Cada gravação cria, na MESMA transação, um registro em "historico"
 *   ({coleção}_{id}_{versão}) com quem fez, quando, a ação e o que mudou (de → para).
 *   As regras de segurança recusam qualquer gravação sem esse registro.
 *
 * ID DA DESPESA (gerado no deferimento)
 *   #UU.NNNN.O.FFF[.HHHHH]
 *   UU    unidade executora (quem recebe o recurso)
 *   NNNN  sequencial da unidade no ano
 *   O     código da origem
 *   FFF   financiador (000 = sem financiador)
 *   HHHHH unidades beneficiadas em hexadecimal — só quando as beneficiárias não são
 *         apenas a executora. Cada caractere = 4 unidades, na ordem da tabela de
 *         posições do ano (1ª unidade = bit mais à esquerda do 1º caractere).
 *   A identidade permanente é a "base" (#UU.NNNN.O.FFF); o bloco de beneficiárias
 *   pode ser ajustado depois, com histórico.
 */
const Repo = (() => {
  // v6.31: o contador de leituras (nucleo/leituras.js) se instala na primeira vez
  const db = () => { const fs = firebase.firestore(); if(typeof instalarContadorLeituras === 'function') instalarContadorLeituras(fs); return fs; };
  const agora = () => firebase.firestore.FieldValue.serverTimestamp();
  const emailAtual = () => ((firebase.auth().currentUser || {}).email || '').toLowerCase();
  const paraData = (ts) => (ts && typeof ts.toDate === 'function') ? ts.toDate() : null;
  const arred2 = (v) => Math.round(Number(v) * 100) / 100;
  // vigência: lista de períodos { de, ate } (null = sem limite); vazia = sempre
  const normalizarVigencia = v => (Array.isArray(v) ? v : []).map(p => ({
    de: Number.isInteger(p && p.de) ? p.de : null, ate: Number.isInteger(p && p.ate) ? p.ate : null }));
  const META = ['criadoPor', 'criadoEm', 'atualizadoPor', 'atualizadoEm', 'versao'];

  /* ---------------- ID ---------------- */
  const montarIdBase = (unidade, seq, origemCodigo, financiador) =>
    `#${unidade}.${String(seq).padStart(4, '0')}.${origemCodigo}.${financiador}`;
  const ID_REGEX = /^#([A-Z]{2})\.(\d{4})\.([0-9A-Z])\.(\d{3})(?:\.([0-9A-F]{1,8}))?$/;
  const ID_LEGADO_REGEX = /^#([A-Z]{2})\.(\d{4})\.([0-9A-Z])\.(\d{4})$/; // planilha antiga (financiador com 4 dígitos)

  // beneficiárias → hexadecimal, pela tabela de posições (lista ordenada de códigos)
  function codificarBeneficiarias(beneficiarias, posicoes){
    const largura = Math.ceil(posicoes.length / 4);
    const bits = posicoes.map(c => beneficiarias.includes(c) ? '1' : '0').join('').padEnd(largura * 4, '0');
    let hex = '';
    for(let i = 0; i < bits.length; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16).toUpperCase();
    return hex;
  }
  function decodificarBeneficiarias(hex, posicoes){
    const bits = hex.split('').map(c => parseInt(c, 16).toString(2).padStart(4, '0')).join('');
    return posicoes.filter((_, i) => bits[i] === '1');
  }
  // ID completo: base + bloco de beneficiárias (se não for só a executora)
  function idCompleto(idBase, executora, beneficiarias, posicoes){
    const bens = (beneficiarias || []).filter(Boolean);
    const soExecutora = !bens.length || (bens.length === 1 && bens[0] === executora);
    if(soExecutora) return idBase;
    if(!posicoes || !posicoes.length) throw new Error('Cadastre a tabela de posições das unidades deste ano (Administração → Unidades e Origens) para indicar beneficiárias.');
    const fora = bens.filter(c => !posicoes.includes(c));
    if(fora.length) throw new Error(`Unidade(s) fora da tabela de posições do ano: ${fora.join(', ')}.`);
    return `${idBase}.${codificarBeneficiarias(bens, posicoes)}`;
  }

  /* ---------------- gravação com auditoria + histórico ----------------
   * escrever() roda DENTRO de uma transação, depois de todas as leituras.
   * antes = dados atuais do documento (null se não existe). */
  function semMeta(o){ const r = {}; Object.keys(o || {}).forEach(k => { if(!META.includes(k)) r[k] = o[k]; }); return r; }
  function limpar(v){ return v === undefined ? null : v; }
  function diferencas(antes, mudancas){
    const alt = {};
    Object.keys(semMeta(mudancas)).forEach(k => {
      const de = antes ? limpar(antes[k]) : null;
      const para = limpar(mudancas[k]);
      if(JSON.stringify(de) !== JSON.stringify(para)) alt[k] = { de, para };
    });
    return alt;
  }
  function escrever(tx, ref, antes, mudancas, acao){
    const col = ref.parent.id;
    const versao = ((antes && antes.versao) || 0) + 1;
    const hist = db().collection('historico').doc(`${col}_${ref.id}_${versao}`);
    if(acao === 'excluir'){
      tx.set(hist, { entidade: col, docId: ref.id, versao, acao, por: emailAtual(), em: agora(), alteracoes: { _documento: { de: semMeta(antes), para: null } } });
      tx.delete(ref);
      return;
    }
    const meta = { atualizadoPor: emailAtual(), atualizadoEm: agora(), versao };
    if(antes){
      tx.update(ref, { ...mudancas, ...meta });
    } else {
      tx.set(ref, { ...mudancas, ...meta, criadoPor: emailAtual(), criadoEm: agora() });
    }
    tx.set(hist, { entidade: col, docId: ref.id, versao, acao: acao || (antes ? 'alterar' : 'criar'),
      por: emailAtual(), em: agora(), alteracoes: diferencas(antes, mudancas) });
  }
  async function ler(tx, ref){ const s = await tx.get(ref); return s.exists ? s.data() : null; }
  // gravação simples de um documento
  async function salvar(ref, mudancas, opcoes){
    const o = opcoes || {};
    return db().runTransaction(async tx => {
      const antes = await ler(tx, ref);
      if(o.criar && antes) throw new Error(o.msgExiste || 'Registro já existe.');
      if(o.exigirExistente && !antes) throw new Error('Registro não encontrado.');
      escrever(tx, ref, antes, mudancas, o.acao);
    });
  }
  const auditoria = d => ({
    criadoPor: d.criadoPor || '', criadoEm: paraData(d.criadoEm),
    atualizadoPor: d.atualizadoPor || '', atualizadoEm: paraData(d.atualizadoEm), versao: d.versao || 0,
  });

  function observarColecao(nome, mapear, onDados, onErro, consulta){
    return (consulta || db().collection(nome)).onSnapshot(
      snap => onDados(snap.docs.map(d => mapear(d.id, d.data()))),
      err => { console.error(`[repo] ${nome}:`, err); if(onErro) onErro(err); }
    );
  }

  /* ---------------- histórico (consulta) ---------------- */
  const historico = {
    async listar(entidade, docId){
      const snap = await db().collection('historico').where('entidade', '==', entidade).where('docId', '==', docId).get();
      return snap.docs.map(d => { const x = d.data(); return { ...x, em: paraData(x.em) }; }).sort((a, b) => b.versao - a.versao);
    },
    // todos os registros de uma entidade, do mais recente para o mais antigo (ordenação no cliente: dispensa índice composto)
    async listarEntidade(entidade){
      const snap = await db().collection('historico').where('entidade', '==', entidade).get();
      return snap.docs.map(d => { const x = d.data(); return { ...x, em: paraData(x.em) }; })
        .sort((a, b) => (b.em ? b.em.getTime() : 0) - (a.em ? a.em.getTime() : 0));
    },
  };

  /* ---------------- usuários ---------------- */
  function perfisDe(dados){
    if(!dados) return [];
    if(Array.isArray(dados.perfis)) return dados.perfis;
    return PERFIS_LEGADO[dados.grupo] || [];
  }
  // escopo por perfil; cadastro antigo do registrador usava o campo "unidades"
  function escoposDe(d){
    const e = (d && typeof d.escopos === 'object' && d.escopos) || {};
    const out = {};
    PERFIS_POR_UNIDADE.forEach(p => {
      const x = e[p] || (p === 'registrador_despesas' && Array.isArray(d.unidades) && d.unidades.length ? { todas: false, unidades: d.unidades } : null)
        // leitor cadastrado antes do escopo por unidade: continua vendo todas
        || (p === 'leitor_orcamentario_financeiro' && perfisDe(d).includes(p) ? { todas: true, unidades: [] } : null);
      if(x) out[p] = { todas: !!x.todas, unidades: Array.isArray(x.unidades) ? x.unidades : [] };
    });
    return out;
  }
  const usuarios = {
    async acessoDoUsuario(email){
      const doc = await db().collection('usuarios').doc(email.toLowerCase()).get();
      if(!doc.exists) return null;
      const d = doc.data();
      return { perfis: perfisDe(d), escopos: escoposDe(d) };
    },
    observar(onDados, onErro){
      return observarColecao('usuarios', (email, d) => ({
        email, perfis: perfisDe(d), escopos: escoposDe(d),
        legado: !Array.isArray(d.perfis) && d.grupo ? d.grupo : null, ...auditoria(d),
      }), onDados, onErro);
    },
    // escopos = { perfil: { todas: bool, unidades: [...] } } — só para os perfis ligados a unidades
    salvar(email, perfis, escopos, novo){
      const ref = db().collection('usuarios').doc(email.toLowerCase());
      const esc = {};
      PERFIS_POR_UNIDADE.filter(p => perfis.includes(p)).forEach(p => {
        const e = (escopos || {})[p] || {};
        esc[p] = { todas: !!e.todas, unidades: e.todas ? [] : (e.unidades || []).slice().sort() };
      });
      const dados = { perfis, escopos: esc, unidades: [] };
      return db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(novo && antes) throw new Error('Este e-mail já está cadastrado.');
        escrever(tx, ref, antes, dados);
      });
    },
    excluir(email){
      const ref = db().collection('usuarios').doc(email.toLowerCase());
      return db().runTransaction(async tx => { escrever(tx, ref, await ler(tx, ref), null, 'excluir'); });
    },
  };

  /* ---------------- tabelas de apoio ---------------- */
  const unidades = {
    observar(onDados, onErro){
      return observarColecao('unidades', (codigo, d) => ({ codigo, nome: d.nome, ug: d.ug || '', ativo: d.ativo !== false,
        tipo: d.tipo || '', administradaPor: d.administradaPor || '', vigencia: normalizarVigencia(d.vigencia), ...auditoria(d) }), onDados, onErro);
    },
    // extra: { tipo, administradaPor, vigencia }
    criar(codigo, nome, ug, extra){
      return salvar(db().collection('unidades').doc(codigo), { nome, ug: ug || '', ativo: true, ...(extra || {}) }, { criar: true, msgExiste: `Já existe uma unidade com o código ${codigo}.` });
    },
    atualizar(codigo, dados){ return salvar(db().collection('unidades').doc(codigo), dados, { exigirExistente: true, acao: 'ativo' in dados ? (dados.ativo ? 'reativar' : 'inativar') : 'alterar' }); },
  };
  /* UG Responsável (UGR) do SIAFI: ugrs/{código de 6 dígitos} → { nome, tipo, ug, unidade, vigencia, ativo }
   *   tipo "unidade": os valores vão para a unidade indicada (ex.: Pedras de Fogo, executada pela Reitoria)
   *   tipo "setor":   aparece separado dentro da UG executora (ex.: Pró-Reitoria de Extensão); não é unidade
   *   tipo "outro":   fica somado à UG executora */
  const ugrs = {
    observar(onDados, onErro){
      return observarColecao('ugrs', (codigo, d) => ({ codigo, nome: d.nome || '', tipo: d.tipo || 'outro', ug: d.ug || '', unidade: d.unidade || '',
        vigencia: normalizarVigencia(d.vigencia), ativo: d.ativo !== false, ...auditoria(d) }), onDados, onErro);
    },
    salvar(codigo, dados, novo){
      return salvar(db().collection('ugrs').doc(codigo), dados, novo
        ? { criar: true, msgExiste: `A UGR ${codigo} já está cadastrada.` }
        : { exigirExistente: true, acao: 'ativo' in dados && Object.keys(dados).length === 1 ? (dados.ativo ? 'reativar' : 'inativar') : 'alterar' });
    },
  };
  /* Peça orçamentária (distribuição interna do crédito por unidade): pecas/{ano}_{número}
   *   tipo: PLOA (proposta) · LOA (aprovada) · Ajuste (redistribuições no ano, ex.: revisão de contingenciamento)
   *   situacao: rascunho (editável) → vigente (uma por exercício) → substituida; ou descartada
   *   linhas: "UNIDADE\tação\tGND\tRP\tvalor" (só valores diferentes de zero) */
  const pecas = {
    observar(onDados, onErro){
      return observarColecao('pecas', (id, d) => ({ id, ano: d.ano, numero: d.numero, tipo: d.tipo || 'LOA', nome: d.nome || '', motivo: d.motivo || '',
        situacao: d.situacao || 'rascunho', origem: d.origem || '', base: d.base || '', linhas: Array.isArray(d.linhas) ? d.linhas : [],
        publicadoEm: paraData(d.publicadoEm), ...auditoria(d) }), onDados, onErro);
    },
    criar(id, dados){ return salvar(db().collection('pecas').doc(id), { ...dados, situacao: 'rascunho' }, { criar: true, msgExiste: 'Já existe uma versão com este número; recarregue a página.' }); },
    salvarRascunho(id, dados){
      return db().runTransaction(async tx => {
        const ref = db().collection('pecas').doc(id);
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Versão não encontrada.');
        if(antes.situacao !== 'rascunho') throw new Error('Só um rascunho pode ser editado. Crie uma nova versão.');
        escrever(tx, ref, antes, dados);
      });
    },
    descartar(id){
      return db().runTransaction(async tx => {
        const ref = db().collection('pecas').doc(id);
        const antes = await ler(tx, ref);
        if(!antes || antes.situacao !== 'rascunho') throw new Error('Só um rascunho pode ser descartado.');
        escrever(tx, ref, antes, { situacao: 'descartada' }, 'descartar');
      });
    },
    // publica um rascunho: ele passa a valer e a versão vigente do exercício fica substituída
    publicar(id, idVigente){
      return db().runTransaction(async tx => {
        const ref = db().collection('pecas').doc(id);
        const refV = idVigente ? db().collection('pecas').doc(idVigente) : null;
        const antes = await ler(tx, ref);
        const antesV = refV ? await ler(tx, refV) : null;
        if(!antes || antes.situacao !== 'rascunho') throw new Error('Só um rascunho pode ser publicado.');
        if(antesV && antesV.situacao === 'vigente') escrever(tx, refV, antesV, { situacao: 'substituida' }, 'substituir');
        escrever(tx, ref, antes, { situacao: 'vigente', publicadoEm: agora() }, 'publicar');
      });
    },
  };
  const origens = {
    observar(onDados, onErro){
      return observarColecao('origens', (sigla, d) => ({ sigla, codigo: d.codigo, rp: d.rp || '', ativo: d.ativo !== false, ...auditoria(d) }), onDados, onErro);
    },
    async criar(sigla, codigo){
      const repetido = await db().collection('origens').where('codigo', '==', codigo).limit(1).get();
      if(!repetido.empty) throw new Error(`O código "${codigo}" já é usado pela origem ${repetido.docs[0].id}.`);
      return salvar(db().collection('origens').doc(sigla), { codigo, ativo: true }, { criar: true, msgExiste: `A origem ${sigla} já existe.` });
    },
    atualizar(sigla, dados){ return salvar(db().collection('origens').doc(sigla), dados, { exigirExistente: true, acao: 'ativo' in dados ? (dados.ativo ? 'reativar' : 'inativar') : 'alterar' }); },
  };
  const acoes = {
    observar(onDados, onErro){
      return observarColecao('acoes', (codigo, d) => ({ codigo, descricao: d.descricao || '', ativo: d.ativo !== false, ...auditoria(d) }), onDados, onErro);
    },
    criar(codigo, descricao){
      return salvar(db().collection('acoes').doc(codigo), { descricao, ativo: true }, { criar: true, msgExiste: `A ação ${codigo} já existe.` });
    },
    atualizar(codigo, dados){ return salvar(db().collection('acoes').doc(codigo), dados, { exigirExistente: true, acao: 'ativo' in dados ? (dados.ativo ? 'reativar' : 'inativar') : 'alterar' }); },
  };
  // PTRES: ptres/{código} → { acao, descricao, ativo } (um PTRES pertence a uma ação)
  const ptres = {
    observar(onDados, onErro){
      return observarColecao('ptres', (codigo, d) => ({ codigo, acao: d.acao || '', descricao: d.descricao || '', ativo: d.ativo !== false, ...auditoria(d) }), onDados, onErro);
    },
    criar(codigo, acao, descricao){
      return salvar(db().collection('ptres').doc(codigo), { acao, descricao: descricao || '', ativo: true }, { criar: true, msgExiste: `O PTRES ${codigo} já existe.` });
    },
    atualizar(codigo, dados){ return salvar(db().collection('ptres').doc(codigo), dados, { exigirExistente: true, acao: 'ativo' in dados ? (dados.ativo ? 'reativar' : 'inativar') : 'alterar' }); },
  };
  // tabela de posições das unidades no bloco de beneficiárias, por ano: posicoes/{ano} → { unidades: [...] }
  const posicoes = {
    observar(onDados, onErro){
      return observarColecao('posicoes', (ano, d) => ({ ano: Number(ano), unidades: d.unidades || [], ...auditoria(d) }), onDados, onErro);
    },
    criar(ano, lista){
      return salvar(db().collection('posicoes').doc(String(ano)), { unidades: lista }, { criar: true, msgExiste: `A tabela de ${ano} já existe.` });
    },
    // só acrescenta ao final: posições já usadas em IDs nunca mudam
    acrescentar(ano, codigo){
      const ref = db().collection('posicoes').doc(String(ano));
      return db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Tabela não encontrada.');
        if(antes.unidades.includes(codigo)) throw new Error('A unidade já está na tabela.');
        escrever(tx, ref, antes, { unidades: [...antes.unidades, codigo] });
      });
    },
  };
  // carga inicial: só cria o que ainda não existe
  // carga dos valores padrão: cria só o que ainda não existe (nada é sobrescrito) e devolve quantos criou
  /* Dados básicos (pasta dados/base do repositório): aplica o que a conferência mandou.
   * operacoes: [{ colecao, id, dados, novo }] — cria (novo) ou altera só os campos informados. */
  async function aplicarDadosBasicos(operacoes){
    const feitos = { criados: 0, alterados: 0, erros: [] };
    for(const op of operacoes){
      try{
        await salvar(db().collection(op.colecao).doc(op.id), op.dados, op.novo
          ? { criar: true, acao: 'carga de dados básicos' } : { exigirExistente: true, acao: 'atualização pelos dados básicos' });
        feitos[op.novo ? 'criados' : 'alterados']++;
      } catch(e){ feitos.erros.push(`${op.colecao}/${op.id}: ${e.message || e}`); }
    }
    return feitos;
  }

  const financiadores = {
    observar(onDados, onErro){
      return observarColecao('financiadores', (codigo, d) => ({ codigo, descricao: d.descricao, ativo: d.ativo !== false, ...auditoria(d) }), onDados, onErro);
    },
    criar(codigo, descricao){
      return salvar(db().collection('financiadores').doc(codigo), { descricao, ativo: true }, { criar: true, msgExiste: `O código ${codigo} já está em uso por outro financiador.` });
    },
    atualizar(codigo, dados){ return salvar(db().collection('financiadores').doc(codigo), dados, { exigirExistente: true, acao: 'ativo' in dados ? (dados.ativo ? 'reativar' : 'inativar') : 'alterar' }); },
  };

  /* ---------------- transferências ----------------
   * Três tipos (campo "tipo"):
   *   despesa  automática: a fonte (Reitoria) banca uma despesa de outra unidade. Objeto definido.
   *            id "auto_{docId da despesa}", código = base do ID da despesa (#AR.0001.2.000).
   *   repasse  manual: recurso repassado a outra unidade, que prioriza os pagamentos. Sem objeto.
   *            código #TR.NNNN (sequencial do ano).
   *   troca    troca orçamentária: mesma unidade, muda ação, origem ou natureza. Exige pedido
   *            formal (processo). Código #TO.NNNN.
   * de / para = { unidade, ptres, acao, origem, natureza }; valor = PLANEJADO.
   * lancamentos = documentos que realizam a transferência (NC no Tesouro Gerencial; para a troca,
   *   o documento da alteração). Anulação = valor negativo. realizado = soma dos lançamentos.
   * status (calculado): prevista (nada lançado) · parcial (realizado ≠ planejado) · realizada (bate) · cancelada.
   */
  const TIPOS_TRANSF = ['despesa', 'repasse', 'troca'];
  const realizadoTransf = t => (t.lancamentos || []).reduce((s, l) => s + (Number(l.valor) || 0), 0);
  function statusTransferencia(t){
    if(t.cancelada) return 'cancelada';
    const realizado = (t.lancamentos || []).reduce((s, l) => s + (Number(l.valor) || 0), 0);
    if(Math.abs(realizado) < 0.005) return 'prevista';
    return Math.abs(realizado - t.valor) < 0.005 ? 'realizada' : 'parcial';
  }
  const ponta = p => ({ unidade: p.unidade, ptres: p.ptres || '', acao: p.acao || '', origem: p.origem, natureza: p.natureza });
  const transferencias = {
    observar(onDados, onErro){
      return observarColecao('transferencias', (docId, d) => {
        const lanc = Array.isArray(d.lancamentos) ? d.lancamentos : [];
        return {
          docId, ano: d.ano, tipo: d.tipo || (d.automatica ? 'despesa' : 'repasse'), codigo: d.codigo || '',
          de: d.de || {}, para: d.para || {}, valor: Number(d.valor) || 0, status: d.status || 'prevista',
          lancamentos: lanc, realizado: arred2(lanc.reduce((s, l) => s + (Number(l.valor) || 0), 0)),
          justificativa: d.justificativa || '', processo: d.processo || '', documento: d.documento || '',
          automatica: d.tipo === 'despesa' || !!d.automatica, despesa: d.despesa || null, cancelada: !!d.cancelada,
          ativo: d.ativo !== false, ...auditoria(d),
        };
      }, onDados, onErro);
    },
    campos(x){
      return { ano: Number(x.ano), de: ponta(x.de), para: ponta(x.para), valor: arred2(x.valor),
        justificativa: String(x.justificativa || '').trim(), processo: String(x.processo || '').trim(),
        documento: String(x.documento || '').trim() };
    },
    // repasse ou troca (manuais), com código sequencial do ano
    async criar(x){
      if(!['repasse', 'troca'].includes(x.tipo)) throw new Error('Tipo de transferência inválido.');
      const ano = Number(x.ano);
      const contRef = db().collection('contadores').doc(`${ano}_${x.tipo === 'troca' ? 'TO' : 'TR'}`);
      const ref = db().collection('transferencias').doc();
      return db().runTransaction(async tx => {
        const c = await tx.get(contRef);
        const seq = (c.exists ? c.data().ultimo : 0) + 1;
        const codigo = `#${x.tipo === 'troca' ? 'TO' : 'TR'}.${String(seq).padStart(4, '0')}`;
        const dados = { ...transferencias.campos(x), tipo: x.tipo, codigo, lancamentos: [], cancelada: false, automatica: false, despesa: null, ativo: true };
        dados.status = statusTransferencia(dados);
        tx.set(contRef, { ultimo: seq });
        escrever(tx, ref, null, dados, 'criar');
        return codigo;
      });
    },
    async atualizar(docId, x){
      const ref = db().collection('transferencias').doc(docId);
      return db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Transferência não encontrada.');
        if(antes.tipo === 'despesa') throw new Error('A transferência automática acompanha a despesa e não é editada aqui.');
        const mud = transferencias.campos(x);
        mud.status = statusTransferencia({ ...antes, ...mud });
        escrever(tx, ref, antes, mud);
      });
    },
    // lançamento de NC / anulação / documento de alteração: l = { tipo, numero, data, valor (negativo na anulação) }
    async adicionarLancamento(docId, l){
      const ref = db().collection('transferencias').doc(docId);
      return db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Transferência não encontrada.');
        if(antes.cancelada) throw new Error('Transferência cancelada.');
        const lanc = [...(antes.lancamentos || []), { ...l, valor: arred2(l.valor), id: Math.random().toString(36).slice(2, 10), por: emailAtual(), registradoEm: new Date().toISOString() }];
        escrever(tx, ref, antes, { lancamentos: lanc, status: statusTransferencia({ ...antes, lancamentos: lanc }) }, l.valor < 0 ? 'lançar anulação' : 'lançar documento');
      });
    },
    async removerLancamento(docId, lancId){
      const ref = db().collection('transferencias').doc(docId);
      return db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        const lanc = (antes.lancamentos || []).filter(x => x.id !== lancId);
        escrever(tx, ref, antes, { lancamentos: lanc, status: statusTransferencia({ ...antes, lancamentos: lanc }) }, 'excluir lançamento');
      });
    },
    async definirCancelada(docId, cancelada){
      const ref = db().collection('transferencias').doc(docId);
      return db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(antes.tipo === 'despesa') throw new Error('A transferência automática é cancelada pela despesa (inativando-a).');
        if(cancelada && (antes.lancamentos || []).length) throw new Error('Há documentos lançados. Lance a anulação antes de cancelar.');
        escrever(tx, ref, antes, { cancelada: !!cancelada, status: statusTransferencia({ ...antes, cancelada: !!cancelada }) }, cancelada ? 'cancelar' : 'reativar');
      });
    },
  };

  /* ---------------- despesas ---------------- */
  const STATUS = { PENDENTE: 'pendente', AJUSTE: 'ajuste', DEFERIDA: 'deferida', INDEFERIDA: 'indeferida' };
  const FONTE_PADRAO = 'RE';
  const SEM_TRANSFERENCIA = ['RE', 'IF']; // Reitoria e "- Institucional -" usam o recurso da própria Reitoria

  function mapearDespesa(docId, d){
    const status = d.status || (d.id ? STATUS.DEFERIDA : STATUS.PENDENTE);
    const a = d.analise || {};
    return {
      docId, id: d.id || null, idBase: d.idBase || d.id || null, ano: d.ano, unidade: d.unidade,
      fonte: d.fonte || FONTE_PADRAO, descricao: d.descricao || '',
      valor: Number(d.valor) || 0, natureza: d.natureza || '', processo: d.processo || '', linkSuap: d.linkSuap || '',
      status, origem: d.origem || '', ptres: d.ptres || '', acao: d.acao || '', financiador: d.financiador || '',
      beneficiarias: Array.isArray(d.beneficiarias) ? d.beneficiarias : (d.unidade ? [d.unidade] : []),
      transferencia: d.transferencia || null,
      analise: { observacao: a.observacao || '', por: a.por || '', em: paraData(a.em) },
      ajuste: d.ajuste ? { motivo: d.ajuste.motivo || '', por: d.ajuste.por || '', em: paraData(d.ajuste.em) } : null,
      cancelamento: d.cancelamento ? { motivo: d.cancelamento.motivo || '', por: d.cancelamento.por || '', em: paraData(d.cancelamento.em) } : null,
      situacaoLegado: d.situacaoLegado || '', percentual: !!d.percentual,
      // distribuição por unidade beneficiada (R$), quando a demanda tem mais de uma beneficiada
      distribuicao: d.distribuicao && typeof d.distribuicao === 'object' ? d.distribuicao : null,
      // associação com empenhos do Tesouro Gerencial: [{ ne, ug, valor (empenhado na associação), via, por, em }]; rejeitadas: [ne]
      nes: Array.isArray(d.nes) ? d.nes : [], nesRejeitadas: Array.isArray(d.nesRejeitadas) ? d.nesRejeitadas : [],
      empenhos: Array.isArray(d.empenhos) ? d.empenhos : [],
      pagamentos: Array.isArray(d.pagamentos) ? d.pagamentos : [],
      execucao: Array.isArray(d.execucao) ? d.execucao : [],
      ativo: d.ativo !== false, ...auditoria(d),
    };
  }
  function camposRegistro(x){
    return {
      ano: Number(x.ano), unidade: x.unidade, fonte: x.fonte || x.unidade,
      descricao: String(x.descricao).trim(), valor: arred2(x.valor), natureza: x.natureza,
      processo: String(x.processo || '').trim(), linkSuap: String(x.linkSuap || '').trim(), percentual: !!x.percentual,
    };
  }
  const precisaTransferencia = d => d.status === STATUS.DEFERIDA && d.ativo !== false
    && d.unidade !== d.fonte && !(SEM_TRANSFERENCIA.includes(d.unidade) && SEM_TRANSFERENCIA.includes(d.fonte || FONTE_PADRAO));

  /* Mantém a transferência automática coerente com a despesa (mesma transação).
   * O PLANEJADO acompanha sempre a despesa (valor, ação, origem, natureza). Se já houver NC
   * lançada e as pontas mudarem, o GEDI avisa para conferir as NCs. Inativar a despesa cancela
   * a transferência só se não houver NC; havendo, ela fica e o GEDI pede a anulação. */
  function sincronizarTransferencia(tx, docId, despesaDepois, transfAntes, avisos){
    const ref = db().collection('transferencias').doc(`auto_${docId}`);
    const deveExistir = precisaTransferencia(despesaDepois);
    const pt = u => ({ unidade: u, ptres: despesaDepois.ptres || '', acao: despesaDepois.acao, origem: despesaDepois.origem, natureza: despesaDepois.natureza });
    const alvo = {
      ano: despesaDepois.ano, codigo: despesaDepois.idBase, de: pt(despesaDepois.fonte || FONTE_PADRAO), para: pt(despesaDepois.unidade),
      valor: despesaDepois.valor, justificativa: `Despesa ${despesaDepois.id}: ${despesaDepois.descricao}`,
    };
    if(!transfAntes){
      if(!deveExistir) return null;
      const dados = { ...alvo, tipo: 'despesa', lancamentos: [], cancelada: false, processo: '', documento: '', automatica: true, despesa: docId, ativo: true };
      dados.status = statusTransferencia(dados);
      escrever(tx, ref, null, dados, 'criar (deferimento)');
      return ref.id;
    }
    const temLanc = (transfAntes.lancamentos || []).length > 0;
    if(!deveExistir){
      if(temLanc && realizadoTransf(transfAntes) > 0.004){ avisos.push('A transferência desta despesa já tem NC lançada e não foi cancelada. Registre a anulação da NC na tela Transferências.'); return ref.id; }
      if(!transfAntes.cancelada) escrever(tx, ref, transfAntes, { cancelada: true, status: 'cancelada' }, 'cancelar (despesa)');
      return ref.id;
    }
    const mud = { ...alvo, cancelada: false };
    mud.status = statusTransferencia({ ...transfAntes, ...mud });
    if(temLanc && (JSON.stringify(alvo.de) !== JSON.stringify(transfAntes.de) || JSON.stringify(alvo.para) !== JSON.stringify(transfAntes.para)))
      avisos.push('A transferência já tem NC lançada e ação, origem ou natureza mudaram: confira as NCs.');
    if(temLanc && alvo.valor !== transfAntes.valor)
      avisos.push(`O valor planejado da transferência passou a ${alvo.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}; ela fica parcial até as NCs somarem esse valor.`);
    if(JSON.stringify(diferencas(transfAntes, mud)) !== '{}') escrever(tx, ref, transfAntes, mud, 'alterar (despesa)');
    return ref.id;
  }

  async function reservarId(tx, ano, unidade, origemCodigo, financiador){
    const contadorRef = db().collection('contadores').doc(`${ano}_${unidade}`);
    const cont = await tx.get(contadorRef);
    let seq = (cont.exists ? cont.data().ultimo : 0) + 1;
    for(let tentativas = 0; ; tentativas++){
      if(seq > 9999) throw new Error(`A unidade ${unidade} atingiu o limite de 9999 despesas em ${ano}.`);
      const idBase = montarIdBase(unidade, seq, origemCodigo, financiador);
      const idxRef = db().collection('ids').doc(`${ano}_${idBase.replace('#', '')}`);
      if(!(await tx.get(idxRef)).exists) return { idBase, seq, contadorRef, idxRef };
      if(tentativas > 50) throw new Error('Não foi possível reservar um número livre. Tente novamente.');
      seq++;
    }
  }
  const lerPosicoes = async (tx, ano) => {
    const p = await ler(tx, db().collection('posicoes').doc(String(ano)));
    return p ? p.unidades : null;
  };

  const despesas = {
    STATUS, FONTE_PADRAO,
    observar(onDados, onErro, unidadesLista){
      const col = db().collection('despesas');
      const mapear = snap => snap.docs.map(d => mapearDespesa(d.id, d.data()));
      const falha = err => { console.error('[repo] despesas:', err); if(onErro) onErro(err); };
      if(!Array.isArray(unidadesLista)) return col.onSnapshot(snap => onDados(mapear(snap)), falha);
      if(!unidadesLista.length){ onDados([]); return () => {}; }
      const partes = {};
      const unsubs = unidadesLista.map(u => col.where('unidade', '==', u).onSnapshot(snap => {
        partes[u] = mapear(snap);
        if(Object.keys(partes).length === unidadesLista.length) onDados([].concat(...Object.values(partes)));
      }, falha));
      return () => unsubs.forEach(f => f());
    },

    // REGISTRO: pendente, sem ID
    // DEMANDA: aguarda priorização, sem ID; devolve o id do documento
    async registrar(x){
      const ref = db().collection('despesas').doc();
      await salvar(ref, {
        ...camposRegistro(x), status: STATUS.PENDENTE, id: null, idBase: null, origem: null, acao: null,
        financiador: null, beneficiarias: [x.unidade], ativo: true,
      }, { acao: 'demandar' });
      return ref.id;
    },
    // CADASTRO completo (gestor de planejamento): demanda + priorização em seguida. Devolve o ID gerado.
    async cadastrar(x, a){
      const docId = await despesas.registrar(x);
      try{ return await despesas.deferir(docId, a); }
      catch(e){ e.message = `A demanda foi gravada, mas a priorização falhou: ${e.message || e}. Ela está em "Aguardando priorização".`; throw e; }
    },
    // edição dos campos do registro; em deferida, sincroniza a transferência automática
    async atualizarRegistro(docId, x, opcoes){
      const reenviar = !!(opcoes && opcoes.reenviar);
      const ref = db().collection('despesas').doc(docId);
      const tRef = db().collection('transferencias').doc(`auto_${docId}`);
      const avisos = [];
      await db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Despesa não encontrada.');
        const campos = camposRegistro(x);
        if(antes.status === STATUS.DEFERIDA){ delete campos.ano; delete campos.unidade; } // ano e executora fazem parte do ID
        if(reenviar){
          if(antes.status !== STATUS.AJUSTE) throw new Error('Só demandas em ajuste podem ser reenviadas.');
          campos.status = STATUS.PENDENTE;
        }
        const transfAntes = antes.status === STATUS.DEFERIDA ? await ler(tx, tRef) : null;
        escrever(tx, ref, antes, campos, reenviar ? 'reenviar para análise' : undefined);
        if(antes.status === STATUS.DEFERIDA) sincronizarTransferencia(tx, docId, { ...antes, ...campos }, transfAntes, avisos);
      });
      return avisos;
    },

    /* ANÁLISE · deferir: gera o ID, grava a análise e cria a transferência automática.
     * a = { origem, origemCodigo, acao, financiador, beneficiarias:[], observacao } */
    async deferir(docId, a){
      const ref = db().collection('despesas').doc(docId);
      const tRef = db().collection('transferencias').doc(`auto_${docId}`);
      const financiador = a.financiador || FINANCIADOR_NENHUM;
      return db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Despesa não encontrada.');
        if(antes.status === STATUS.DEFERIDA || antes.idBase) throw new Error('Esta despesa já foi deferida.');
        const pos = await lerPosicoes(tx, antes.ano);
        const transfAntes = await ler(tx, tRef);
        const r = await reservarId(tx, antes.ano, antes.unidade, a.origemCodigo, financiador);
        const id = idCompleto(r.idBase, antes.unidade, a.beneficiarias, pos);
        const mud = {
          status: STATUS.DEFERIDA, idBase: r.idBase, id, origem: a.origem, ptres: a.ptres || '', acao: a.acao, financiador,
          ...(a.fonte ? { fonte: a.fonte } : {}),
          beneficiarias: a.beneficiarias && a.beneficiarias.length ? a.beneficiarias : [antes.unidade],
          distribuicao: a.distribuicao || null,
          analise: { resultado: STATUS.DEFERIDA, observacao: String(a.observacao || '').trim(), por: emailAtual(), em: agora() },
        };
        const depois = { ...antes, ...mud };
        const tid = sincronizarTransferencia(tx, docId, depois, transfAntes, []);
        if(tid) mud.transferencia = tid;
        tx.set(r.contadorRef, { ultimo: r.seq });
        tx.set(r.idxRef, { despesa: docId });
        escrever(tx, ref, antes, mud, 'priorizar');
        return id;
      });
    },
    // DEVOLVER PARA AJUSTE: em análise → em ajuste, com o motivo (o demandante ajusta e reenvia)
    async devolver(docId, motivo){
      const ref = db().collection('despesas').doc(docId);
      await db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Demanda não encontrada.');
        if((antes.status || STATUS.PENDENTE) !== STATUS.PENDENTE) throw new Error('Só demandas em análise podem ser devolvidas para ajuste.');
        escrever(tx, ref, antes, {
          status: STATUS.AJUSTE, ajuste: { motivo: String(motivo).trim(), por: emailAtual(), em: agora() },
        }, 'devolver para ajuste');
      });
    },
    /* CANCELAR (até o 1º empenho). Se a transferência automática já tem NC (saldo realizado),
     * é preciso anular a NC antes; sem saldo, a transferência é cancelada junto. */
    async cancelar(docId, motivo){
      const ref = db().collection('despesas').doc(docId);
      const tRef = db().collection('transferencias').doc(`auto_${docId}`);
      const avisos = [];
      await db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Demanda não encontrada.');
        if(antes.ativo === false) throw new Error('Esta demanda já está cancelada.');
        if((antes.empenhos || []).length) throw new Error('A demanda já tem empenho e não pode mais ser cancelada.');
        const transfAntes = antes.status === STATUS.DEFERIDA ? await ler(tx, tRef) : null;
        if(transfAntes && !transfAntes.cancelada && realizadoTransf(transfAntes) > 0.004)
          throw new Error('A transferência desta demanda já tem NC lançada. Peça ao gestor de orçamento a anulação da NC antes de cancelar.');
        escrever(tx, ref, antes, { ativo: false, cancelamento: { motivo: String(motivo).trim(), por: emailAtual(), em: agora() } }, 'cancelar');
        if(antes.status === STATUS.DEFERIDA) sincronizarTransferencia(tx, docId, { ...antes, ativo: false }, transfAntes, avisos);
      });
      return avisos;
    },
    indeferir(docId, observacao){
      return salvar(db().collection('despesas').doc(docId), {
        status: STATUS.INDEFERIDA,
        analise: { resultado: STATUS.INDEFERIDA, observacao: String(observacao).trim(), por: emailAtual(), em: agora() },
      }, { exigirExistente: true, acao: 'não priorizar' });
    },
    /* analista corrige origem, ação, financiador e beneficiárias de uma deferida.
     * A base do ID não muda; o bloco de beneficiárias acompanha a correção. */
    async atualizarAnalise(docId, a){
      const ref = db().collection('despesas').doc(docId);
      const tRef = db().collection('transferencias').doc(`auto_${docId}`);
      const avisos = [];
      await db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        if(!antes) throw new Error('Despesa não encontrada.');
        const pos = await lerPosicoes(tx, antes.ano);
        const transfAntes = await ler(tx, tRef);
        const beneficiarias = a.beneficiarias && a.beneficiarias.length ? a.beneficiarias : [antes.unidade];
        const mud = {
          origem: a.origem, ptres: a.ptres || '', acao: a.acao, financiador: a.financiador || FINANCIADOR_NENHUM, beneficiarias,
          distribuicao: a.distribuicao || null,
          ...(a.fonte ? { fonte: a.fonte } : {}),
          id: idCompleto(antes.idBase || antes.id, antes.unidade, beneficiarias, pos),
          analise: { resultado: STATUS.DEFERIDA, observacao: String(a.observacao || '').trim(), por: emailAtual(), em: agora() },
        };
        const tid = sincronizarTransferencia(tx, docId, { ...antes, ...mud }, transfAntes, avisos);
        if(tid) mud.transferencia = tid;
        escrever(tx, ref, antes, mud, 'alterar priorização');
      });
      return avisos;
    },
    async definirAtivo(docId, ativo){
      const ref = db().collection('despesas').doc(docId);
      const tRef = db().collection('transferencias').doc(`auto_${docId}`);
      const avisos = [];
      await db().runTransaction(async tx => {
        const antes = await ler(tx, ref);
        const transfAntes = antes && antes.status === STATUS.DEFERIDA ? await ler(tx, tRef) : null;
        escrever(tx, ref, antes, { ativo: !!ativo }, ativo ? 'reativar' : 'inativar');
        if(antes.status === STATUS.DEFERIDA) sincronizarTransferencia(tx, docId, { ...antes, ativo: !!ativo }, transfAntes, avisos);
      });
      return avisos;
    },

    /* ASSOCIAÇÃO DEMANDA ↔ EMPENHO (revisão do sistêmico). itens = [{ docId, ne, ug, valor, via }] */
    async associarEmpenhos(itens){
      const porDemanda = new Map();
      itens.forEach(i => { if(!porDemanda.has(i.docId)) porDemanda.set(i.docId, []); porDemanda.get(i.docId).push(i); });
      for(const [docId, lista] of porDemanda){
        const ref = db().collection('despesas').doc(docId);
        await db().runTransaction(async tx => {
          const d = await ler(tx, ref);
          if(!d || d.status !== STATUS.DEFERIDA) throw new Error('Só demandas priorizadas são associadas a empenhos.');
          const nes = (Array.isArray(d.nes) ? d.nes : []).filter(n => !lista.some(i => i.ne === n.ne));
          lista.forEach(i => nes.push({ ne: i.ne, ug: i.ug || '', valor: Math.round(Number(i.valor || 0) * 100) / 100, via: i.via || 'manual', por: emailAtual(), em: new Date().toISOString() }));
          const rej = (Array.isArray(d.nesRejeitadas) ? d.nesRejeitadas : []).filter(ne => !lista.some(i => i.ne === ne));
          escrever(tx, ref, d, { nes, nesRejeitadas: rej }, 'associar empenho');
        });
      }
    },
    // não é desta demanda: some da associação e não volta a ser sugerida
    async rejeitarAssociacao(docId, ne){
      const ref = db().collection('despesas').doc(docId);
      await db().runTransaction(async tx => {
        const d = await ler(tx, ref);
        const rej = Array.isArray(d.nesRejeitadas) ? d.nesRejeitadas.slice() : [];
        if(!rej.includes(ne)) rej.push(ne);
        escrever(tx, ref, d, { nes: (Array.isArray(d.nes) ? d.nes : []).filter(n => n.ne !== ne), nesRejeitadas: rej }, 'rejeitar associação');
      });
    },
    // o empenho mudou de valor e a mudança foi conferida: a associação passa a guardar o valor atual
    async conferirAssociacao(docId, ne, valor){
      const ref = db().collection('despesas').doc(docId);
      await db().runTransaction(async tx => {
        const d = await ler(tx, ref);
        const nes = (Array.isArray(d.nes) ? d.nes : []).map(n => n.ne === ne ? { ...n, valor: Math.round(Number(valor) * 100) / 100, conferidoPor: emailAtual(), conferidoEm: new Date().toISOString() } : n);
        escrever(tx, ref, d, { nes }, 'conferir associação');
      });
    },

    /* EXECUÇÃO: não há lançamento manual — vem do Tesouro Gerencial, pela associação (nes) */

    /* Importação (administrador) de despesas JÁ ANALISADAS (deferidas), uma por transação.
     * l = { id|null, ano, unidade, descricao, valor, origem, origemCodigo, acao, natureza, financiador, situacaoLegado } */
    async importar(linhas, onProgresso){
      const total = linhas.length;
      let feitos = 0;
      const resultado = { gravadas: 0, geradas: [], ignoradas: [] };
      for(const l of linhas){
        const ano = Number(l.ano);
        await db().runTransaction(async tx => {
          const ref = db().collection('despesas').doc();
          const tRef = db().collection('transferencias').doc(`auto_${ref.id}`);
          let idBase, seq, contadorRef, idxRef;
          if(l.id){
            const m = l.id.match(ID_REGEX);
            idBase = l.id; seq = parseInt(m[2], 10);
            idxRef = db().collection('ids').doc(`${ano}_${idBase.replace('#', '')}`);
            contadorRef = db().collection('contadores').doc(`${ano}_${m[1]}`);
            const [idx, cont] = await Promise.all([tx.get(idxRef), tx.get(contadorRef)]);
            if(idx.exists){ resultado.ignoradas.push(l); return; }
            if(cont.exists && cont.data().ultimo >= seq) contadorRef = null;
          } else {
            const r = await reservarId(tx, ano, l.unidade, l.origemCodigo, l.financiador || FINANCIADOR_NENHUM);
            ({ idBase, seq, contadorRef, idxRef } = r);
          }
          const dados = {
            ...camposRegistro(l), status: STATUS.DEFERIDA, idBase, id: idBase, origem: l.origem, ptres: l.ptres || '', acao: l.acao || null,
            financiador: l.financiador || FINANCIADOR_NENHUM, beneficiarias: [l.unidade], situacaoLegado: l.situacaoLegado || '',
            analise: { resultado: STATUS.DEFERIDA, observacao: 'Importada da planilha de despesas', por: emailAtual(), em: agora() },
            ativo: true, importado: true,
          };
          const tid = sincronizarTransferencia(tx, ref.id, dados, null, []);
          if(tid) dados.transferencia = tid;
          if(contadorRef) tx.set(contadorRef, { ultimo: seq });
          tx.set(idxRef, { despesa: ref.id });
          escrever(tx, ref, null, dados, 'importar');
          if(l.id) resultado.gravadas++; else { resultado.geradas.push({ linha: l, id: idBase }); resultado.gravadas++; }
        });
        feitos++; if(onProgresso) onProgresso(feitos, total);
      }
      return resultado;
    },
  };

  /* ---------------- integrações (Tesouro Gerencial) ----------------
   * tg_lotes/{id}: uma importação (relatório, exercício, arquivo, resumo, nomes de UG/PO/evento)
   * tg_lotes/{id}/partes/{pNNN}: as linhas, em partes de até 1000 (texto separado por tabulação).
   * Cada importação traz o ano inteiro; a vigente é a mais recente ativa com linhas guardadas.
   * Remover marca o lote como removido (a anterior volta a valer); nada é apagado, exceto as
   * linhas de importações antigas (além das 10 mais recentes de cada relatório e exercício). */
  const PARTES_POR_DOC = 1000;   // o mesmo TG_PARTES_POR_DOC de modelo/importacao.js (repo.js carrega antes do modelo)
  const mapearLote = (id, d) => ({
    id, tipo: d.tipo, ano: d.ano, arquivo: d.arquivo || '', digital: d.digital || '', origem: d.origem || 'manual',
    codificacao: d.codificacao || '', resumo: d.resumo || {}, nomes: d.nomes || {}, partes: d.partes || 0, privado: d.privado || 0,
    status: d.status || 'ativo', motivo: d.motivo || '', partesDescartadas: !!d.partesDescartadas,
    criadoPor: d.criadoPor || '', email: d.email || null, motivosRevisao: d.motivosRevisao || [],
    revisadoPor: d.revisadoPor || '', revisadoEm: paraData(d.revisadoEm),
    em: paraData(d.criadoEm), removidoEm: paraData(d.removidoEm), conferidoEm: paraData(d.conferidoEm),
  });
  /* v6.31 · lista das importações guardada no navegador. Toda gravação em tg_lotes (aqui e na importação automática)
   * sobe tg_meta/lotes.versao na mesma gravação; ao abrir, lê-se esse documento (1 leitura) e só se relê a lista quando
   * a versão mudou. Sem o documento (antes da 1ª gravação com a v6.31), lê a lista como antes. */
  const refMetaLotes = () => db().collection('tg_meta').doc('lotes');
  const subirVersaoLotes = b => b.set(refMetaLotes(), { versao: firebase.firestore.FieldValue.increment(1), atualizadoEm: agora() }, { merge: true });
  async function lotesComCache(chave, consulta){
    let versao = null;
    try { const m = await refMetaLotes().get(); versao = m.exists ? (m.data().versao || null) : null; } catch(e){ /* sem permissão ou sem rede: lê a lista */ }
    const k = 'lotes:' + chave;
    if(versao !== null){ const g = await CacheLocal.ler(k); if(g && g.versao === versao && Array.isArray(g.lotes)) return g.lotes; }
    const s = await consulta();
    const lotes = s.docs.map(d => mapearLote(d.id, d.data())).sort((a, b) => (b.em || 0) - (a.em || 0));
    if(versao !== null) CacheLocal.gravar(k, { versao, lotes });
    return lotes;
  }
  /* v6.32 · Plataforma Nilo Peçanha. pnp/indice (versão, anos, arquivos importados) · pnp_anos/{ano} (agregados) ·
   * pnp_rapp/{ano} (registro manual). Abrir a tela: o índice (1 leitura) e, se a versão mudou, o ano e a RAPP dele. */
  const pnp = {
    async indice(){
      const d = await db().collection('pnp').doc('indice').get();
      if(!d.exists) return null;
      const x = d.data(), arquivos = {};
      Object.entries(x.arquivos || {}).forEach(([k, a]) => { arquivos[k] = { ...a, em: paraData(a.em) }; });
      return { ...x, arquivos, atualizadoEm: paraData(x.atualizadoEm) };
    },
    // ano + RAPP, guardados no navegador pela versão do índice
    async ano(ano, versao){
      const k = `pnp:ano:${ano}`;
      if(versao != null){ const g = await CacheLocal.ler(k); if(g && g.versao === versao) return g; }
      const [d, r] = await Promise.all([db().collection('pnp_anos').doc(String(ano)).get(), db().collection('pnp_rapp').doc(String(ano)).get()]);
      const rapp = r.exists ? { ...r.data(), criadoEm: paraData(r.data().criadoEm), editadoEm: paraData(r.data().editadoEm) } : null;
      const out = { versao, doc: d.exists ? d.data() : null, rapp };
      if(versao != null) CacheLocal.gravar(k, out);
      return out;
    },
    // todos os registros de RAPP (um por ano; poucos e pequenos), guardados pela versão do índice
    async rapps(versao){
      const k = 'pnp:rapps';
      if(versao != null){ const g = await CacheLocal.ler(k); if(g && g.versao === versao) return g.rapps; }
      const s = await db().collection('pnp_rapp').get();
      const rapps = Object.fromEntries(s.docs.map(d => [d.id, { ...d.data(), criadoEm: paraData(d.data().criadoEm), editadoEm: paraData(d.data().editadoEm) }]));
      if(versao != null) CacheLocal.gravar(k, { versao, rapps });
      return rapps;
    },
    // grava os agregados lidos (porArquivo = [{ tipo, nome, arquivo, anos: {ano: secao}, linhas, linhasIfpb }]):
    // cada tipo substitui inteiro o seu bloco em cada ano que o arquivo traz; os outros blocos ficam
    async importar(porArquivo){
      const b = db().batch();
      const porAno = {};
      porArquivo.forEach(a => Object.entries(a.anos).forEach(([ano, sec]) => { (porAno[ano] || (porAno[ano] = {}))[a.tipo] = sec; }));
      Object.entries(porAno).forEach(([ano, secoes]) => {
        b.set(db().collection('pnp_anos').doc(ano), { ano, ...secoes, atualizadoEm: agora(), atualizadoPor: emailAtual() },
          { mergeFields: ['ano', ...Object.keys(secoes), 'atualizadoEm', 'atualizadoPor'] });
      });
      const arquivos = {};
      porArquivo.forEach(a => { arquivos[a.tipo] = { nome: a.nome, arquivo: a.arquivo, anos: Object.keys(a.anos).sort(), linhas: a.linhas, linhasIfpb: a.linhasIfpb, em: agora(), por: emailAtual() }; });
      b.set(db().collection('pnp').doc('indice'), { versao: firebase.firestore.FieldValue.increment(1),
        anos: firebase.firestore.FieldValue.arrayUnion(...Object.keys(porAno)), arquivos, atualizadoEm: agora(), atualizadoPor: emailAtual() }, { merge: true });
      b.set(db().collection('historico').doc(), { entidade: 'pnp_anos', docId: Object.keys(porAno).sort().join(','), versao: 1, acao: 'importar',
        por: emailAtual(), em: agora(), alteracoes: { arquivos: { de: null, para: porArquivo.map(a => `${a.nome} (${a.arquivo})`).join('; ') } } });
      await b.commit();
    },
    // registro da RAPP de um ano: valores = { unidades: {campus: {mat, prof}}, rede }; anterior = o registro atual (ou null)
    async salvarRapp(ano, valores, anterior){
      const ref = db().collection('pnp_rapp').doc(String(ano));
      const b = db().batch();
      const dados = { ano: String(ano), unidades: valores.unidades, rede: valores.rede == null ? null : Number(valores.rede),
        editadoPor: emailAtual(), editadoEm: agora() };
      if(anterior) b.set(ref, { ...dados, criadoPor: anterior.criadoPor, criadoEm: firebase.firestore.Timestamp.fromDate(anterior.criadoEm) });
      else b.set(ref, { ...dados, criadoPor: emailAtual(), criadoEm: agora() });
      b.set(db().collection('pnp').doc('indice'), { versao: firebase.firestore.FieldValue.increment(1), atualizadoEm: agora(), atualizadoPor: emailAtual() }, { merge: true });
      b.set(db().collection('historico').doc(), { entidade: 'pnp_rapp', docId: String(ano), versao: 1, acao: anterior ? 'editar' : 'cadastrar',
        por: emailAtual(), em: agora(), alteracoes: { rapp: { de: anterior ? { unidades: anterior.unidades, rede: anterior.rede } : null, para: { unidades: valores.unidades, rede: dados.rede } } } });
      await b.commit();
    },
  };
  // v6.31 · leituras do banco: os documentos de uso (contagens por dia e pessoa) desde um dia (só o administrador lê)
  const usoLeituras = {
    async desde(dia){
      const s = await db().collection('uso_leituras').where('dia', '>=', dia).get();
      return s.docs.map(d => d.data());
    },
  };
  const integracoes = {
    PARTES_POR_DOC,
    // sem a visão sistêmica, a consulta exclui a dotação (as regras do Firestore exigem esse filtro)
    // importações de alguns tipos (o panorama da assistência lê dotação, créditos e execuções)
    lotesDosTipos(tipos){
      return lotesComCache('tipos:' + tipos.slice().sort().join(','), () => db().collection('tg_lotes').where('tipo', 'in', tipos).get());
    },
    listarLotes(incluirDotacao){
      const col = db().collection('tg_lotes');
      return lotesComCache(incluirDotacao ? 'todos' : 'sem-dotacao', () => (incluirDotacao ? col : col.where('tipo', 'in', ['nc', 'execucao', 'eventos'])).get());
    },
    // linhas (texto) de um lote, na ordem das partes. As partes de uma importação nunca mudam depois de gravadas, então,
    // com guardar, ficam no navegador (CacheLocal, apagado no fim da sessão): a 2ª abertura não lê nada do banco.
    async lerPartes(loteId, guardar){
      const chave = `tg:${loteId}`;
      if(guardar){ const g = await CacheLocal.ler(chave); if(Array.isArray(g)) return g; }
      const s = await db().collection('tg_lotes').doc(loteId).collection('partes').get();
      const linhas = s.docs.sort((a, b) => a.id.localeCompare(b.id)).flatMap(d => d.data().linhas || []);
      if(guardar && linhas.length) CacheLocal.gravar(chave, linhas);
      return linhas;
    },
    // grava o plano de uma importação (modelo/importacao.js): o lote, o registro no histórico e as partes.
    // Arquivos grandes (execução) vão em vários lotes de gravação; se algum falhar depois do primeiro,
    // a importação é marcada como removida (incompleta). A importação automática grava o mesmo plano.
    async importar(plano, aoProgredir){
      const { id, lote, partes, historico } = plano, privado = plano.privado || [];
      const ref = db().collection('tg_lotes').doc(id);
      // grupos de até 8 partes e ~1,5 MB de texto por gravação (v6.30.2: o Firestore recusa envios grandes —
      // "Transaction too big" —, e as ordens bancárias do ano inteiro passaram do limite com 8 partes)
      // v6.35.2: ~700 KB por gravação e, se o Firestore ainda recusar, o grupo se divide ao meio até caber
      const POR_GRAVACAO = 8, BYTES_GRAVACAO = 700000;
      const grandeDemais = e => /Transaction too big|Decrease transaction size|payload size|too large/i.test(String(e && e.message || e));
      const gravarDividindo = async (escreve, itens) => {
        const bb = db().batch(); itens.forEach(x => escreve(bb, x));
        try { await bb.commit(); }
        catch(e){
          if(!grandeDemais(e) || itens.length < 2) throw e;
          const meio = Math.ceil(itens.length / 2);
          await gravarDividindo(escreve, itens.slice(0, meio)); await gravarDividindo(escreve, itens.slice(meio));
        }
      };
      const grupos = []; let atual = [], bytes = 0;
      partes.forEach((linhas, i) => {
        const tam = JSON.stringify(linhas).length;
        if(atual.length && (atual.length >= POR_GRAVACAO || bytes + tam > BYTES_GRAVACAO)){ grupos.push(atual); atual = []; bytes = 0; }
        atual.push(i); bytes += tam;
      });
      if(atual.length) grupos.push(atual);
      const doc = i => ref.collection('partes').doc('p' + String(i).padStart(3, '0'));
      const poeParte = (bb, i) => bb.set(doc(i), { linhas: partes[i] });
      const cabeca = lista => { const b = db().batch(); b.set(ref, { ...lote, criadoEm: agora() }); lista.forEach(i => poeParte(b, i));
        b.set(db().collection('historico').doc(`tg_lotes_${id}_1`), { ...historico, em: agora() }); subirVersaoLotes(b); return b; };
      // 1ª gravação: o lote, o histórico e o primeiro grupo; grande demais → vai com uma parte só e o resto segue depois
      let primeiro = grupos[0] || [], depois = [];
      try { await cabeca(primeiro).commit(); }
      catch(e){ if(!grandeDemais(e) || primeiro.length < 2) throw e; await cabeca(primeiro.slice(0, 1)).commit(); depois = primeiro.slice(1); }
      let gravadas = primeiro.length - depois.length;
      if(aoProgredir) aoProgredir(gravadas, partes.length);
      try {
        if(depois.length){ await gravarDividindo(poeParte, depois); gravadas += depois.length; if(aoProgredir) aoProgredir(gravadas, partes.length); }
        for(let g = 1; g < grupos.length; g++){
          await gravarDividindo(poeParte, grupos[g]);
          gravadas += grupos[g].length;
          if(aoProgredir) aoProgredir(gravadas, partes.length);
        }
        // ordens bancárias: o CPF completo, à parte (só se grava; nenhum navegador lê de volta), em grupos pelo tamanho
        const poePriv = (bb, i) => bb.set(db().collection('pag_privado').doc(id).collection('partes').doc('p' + String(i).padStart(3, '0')), { texto: privado[i] });
        const gp = []; let at = [], by = 0;
        privado.forEach((t, i) => { if(at.length && (at.length >= 4 || by + t.length > BYTES_GRAVACAO)){ gp.push(at); at = []; by = 0; } at.push(i); by += t.length; });
        if(at.length) gp.push(at);
        for(const g of gp) await gravarDividindo(poePriv, g);
      } catch(e){
        try { await integracoes.remover(id, 'Envio interrompido: nem todas as partes do arquivo foram gravadas. Envie o arquivo de novo.'); } catch(e2){ console.error(e2); }
        throw e;
      }
      return id;
    },
    // arquivo idêntico ao vigente, enviado de novo: registra que a fonte foi conferida agora, sem mudanças
    async marcarConferido(loteId){
      const b = db().batch();
      b.update(db().collection('tg_lotes').doc(loteId), { conferidoEm: agora() });
      subirVersaoLotes(b);
      await b.commit();
    },
    async remover(loteId, motivo){
      const ref = db().collection('tg_lotes').doc(loteId);
      const b = db().batch();
      b.update(ref, { status: 'removido', motivo, removidoPor: emailAtual(), removidoEm: agora() });
      b.set(db().collection('historico').doc(`tg_lotes_${loteId}_2`), { entidade: 'tg_lotes', docId: loteId, versao: 2, acao: 'remover',
        por: emailAtual(), em: agora(), alteracoes: { status: { de: 'ativo', para: 'removido' }, motivo: { de: null, para: motivo } } });
      subirVersaoLotes(b);
      await b.commit();
    },
    // importação automática que aguardava revisão: aprovar (passa a valer) ou descartar (fica removida)
    async revisar(loteId, aprovar, motivo){
      const ref = db().collection('tg_lotes').doc(loteId);
      const b = db().batch();
      const para = aprovar ? 'ativo' : 'removido';
      b.update(ref, { status: para, revisadoPor: emailAtual(), revisadoEm: agora(), ...(aprovar ? {} : { motivo, removidoPor: emailAtual(), removidoEm: agora() }) });
      b.set(db().collection('historico').doc(`tg_lotes_${loteId}_r`), { entidade: 'tg_lotes', docId: loteId, versao: 2, acao: aprovar ? 'aprovar' : 'descartar',
        por: emailAtual(), em: agora(), alteracoes: { status: { de: 'revisao', para }, ...(aprovar ? {} : { motivo: { de: null, para: motivo } }) } });
      subirVersaoLotes(b);
      await b.commit();
    },
    // apaga as linhas de uma importação antiga (o resumo continua no histórico)
    // v6.31: com o número de partes (do resumo do lote), apaga pelos nomes, sem ler as partes antes
    async descartarPartes(loteId, nPrivado, nPartes){
      const ref = db().collection('tg_lotes').doc(loteId);
      const b = db().batch();
      if(nPartes > 0) for(let i = 0; i < nPartes; i++) b.delete(ref.collection('partes').doc('p' + String(i).padStart(3, '0')));
      else (await ref.collection('partes').get()).docs.forEach(d => b.delete(d.ref));
      // ordens bancárias: o CPF completo da importação antiga também sai (pelos nomes, sem ler)
      for(let i = 0; i < (nPrivado || 0); i++) b.delete(db().collection('pag_privado').doc(loteId).collection('partes').doc('p' + String(i).padStart(3, '0')));
      b.update(ref, { partesDescartadas: true });
      subirVersaoLotes(b);
      await b.commit();
    },
  };

  /* ---------------- importação automática ----------------
   * tg_automatica/agenda: ligada ou não, dias e horários (só o administrador altera; fica no histórico)
   * tg_automatica/estado: o que a conta do GEDI informa a cada verificação; e as verificações em
   * tg_automatica/estado/verificacoes/{id}. O pedido "verificar agora" fica na própria agenda. */
  const automatica = {
    async ler(){
      const col = db().collection('tg_automatica');
      const [a, e, v] = await Promise.all([col.doc('agenda').get(), col.doc('estado').get(),
        col.doc('estado').collection('verificacoes').orderBy('em', 'desc').limit(15).get().catch(() => ({ docs: [] }))]);
      const ag = a.exists ? a.data() : {};
      return {
        agenda: { ativa: !!ag.ativa, dias: ag.dias || [1, 2, 3, 4, 5], horarios: ag.horarios || ['07:00'],
          atualizadoPor: ag.atualizadoPor || '', atualizadoEm: paraData(ag.atualizadoEm),
          pedido: ag.pedido ? { por: ag.pedido.por, em: paraData(ag.pedido.em) } : null },
        estado: e.exists ? { ...e.data(), ultimaEm: paraData(e.data().ultimaEm) } : null,
        verificacoes: v.docs.map(d => ({ id: d.id, ...d.data(), em: paraData(d.data().em) })),
      };
    },
    async salvarAgenda(nova, antiga){
      const ref = db().collection('tg_automatica').doc('agenda');
      const b = db().batch();
      const dados = { ativa: !!nova.ativa, dias: nova.dias, horarios: nova.horarios };
      b.set(ref, { ...dados, atualizadoPor: emailAtual(), atualizadoEm: agora() }, { merge: true });
      const alt = {};
      ['ativa', 'dias', 'horarios'].forEach(k => { if(JSON.stringify(antiga[k]) !== JSON.stringify(dados[k])) alt[k] = { de: antiga[k], para: dados[k] }; });
      b.set(db().collection('historico').doc(`tg_automatica_agenda_${Date.now()}`), { entidade: 'tg_automatica', docId: 'agenda', versao: 1, acao: 'editar', por: emailAtual(), em: agora(), alteracoes: alt });
      await b.commit();
    },
    async pedirVerificacao(){
      await db().collection('tg_automatica').doc('agenda').set({ pedido: { por: emailAtual(), em: agora() } }, { merge: true });
    },
  };

  /* ---------------- contratos (contas de controle 81231 do Tesouro Gerencial) ----------------
   * Montados pela conta do GEDI (automacao/importacao-automatica) a cada importação dos relatórios de contratos:
   * contratos_base/{ano}: { ano, ate (último mês), cobreAte, anosId, chave, partes, geradoEm } e partes/{pNNN}: { linhas },
   *   um contrato por linha de texto (modelo/contratos.js · ctCompactar). 839 contratos ≈ 2 documentos.
   * contratos_obras/atual: { ano, ate, anos, porObra: { obraId: [linha] }, semObra: [linha], calculadoEm }, o cruzamento
   *   com o ObrasGov, lido também pelo Leitor do Panorama de Obras (que não vê o Financeiro). */
  const contratos = {
    async base(ano){
      const ref = db().collection('contratos_base').doc(String(ano));
      const d = await ref.get();
      if(!d.exists) return null;
      const x = d.data();
      const s = await ref.collection('partes').get();
      const linhas = s.docs.sort((a, b) => a.id.localeCompare(b.id)).flatMap(p => p.data().linhas || []);
      return { ...x, geradoEm: quando(x.geradoEm), contratos: linhas.map(ctExpandir) };
    },
    /* v6.41 · contratos_vinculos/{ano}: { ano, decisoes: { "NE|UG|código": { d: 'sim' | 'nao', por, em } } } — as ligações
     * empenho × contrato que uma pessoa confirmou ou descartou (as diretas não são gravadas: saem dos campos). */
    async vinculos(ano){
      const d = await db().collection('contratos_vinculos').doc(String(ano)).get();
      const x = d.exists ? d.data().decisoes || {} : {}, r = {};
      Object.entries(x).forEach(([k, v]) => { if(v && (v.d === 'sim' || v.d === 'nao')) r[k] = v.d; });
      return r;
    },
    async decidirVinculo(ano, chave, d){
      await db().collection('contratos_vinculos').doc(String(ano)).set({ ano: Number(ano), decisoes: { [chave]: { d, por: emailAtual(), em: agora() } } }, { merge: true });
    },
    // v6.42 · várias decisões de uma vez (a fila e o "aplicar a todos" do grupo): uma gravação
    async decidirVinculos(ano, mapa){
      const por = emailAtual(), em = agora(), decisoes = {};
      Object.entries(mapa).forEach(([k, d]) => { decisoes[k] = { d, por, em }; });
      await db().collection('contratos_vinculos').doc(String(ano)).set({ ano: Number(ano), decisoes }, { merge: true });
    },
    async dasObras(){
      const d = await db().collection('contratos_obras').doc('atual').get();
      if(!d.exists) return null;
      const x = d.data();
      const porObra = {};
      Object.entries(x.porObra || {}).forEach(([id, l]) => { porObra[id] = (l || []).map(ctExpandir); });
      return { ...x, porObra, semObra: (x.semObra || []).map(ctExpandir), calculadoEm: quando(x.calculadoEm) };
    },
  };

  /* ---------------- pagamentos (ordens bancárias por favorecido) ----------------
   * O relatório "Ordens bancárias" entra como os demais do Tesouro Gerencial: tg_lotes/{id} (tipo pagamentos) e as
   *   partes, com o CPF já mascarado (tg-leitor.js). Leem: quem vê o Financeiro e o gestor da assistência.
   * pag_privado/{id}/partes/{pNNN}: { texto: 'OB\tCPF\nOB\tCPF…' }, o CPF completo. Nenhum navegador lê (regras); só a
   *   conta do GEDI, no serviço de exportação do Apps Script, que confere a permissão e o código enviado por e-mail. */
  /* ---------------- v6.49 · pagamentos por documento ----------------
   * tg_lotes/{id} (tipo documentos) e as partes: primeiro as linhas somadas por NE × documento × favorecido × item
   *   (resumo.partesSomadas partes, ~5), depois os documentos um a um em ordem de NE (resumo.cortes = primeiro NE de cada
   *   parte). Lote importado não muda: cada parte lida fica no navegador (CacheLocal), sem prazo.
   *   Contratos e empenhos leem só as partes somadas; o detalhe de um empenho, só a parte (ou as duas) da sua faixa. */
  const pagDocs = {
    async vigente(ano){
      const l = (await integracoes.lotesDosTipos(['documentos'])).filter(x => x.status === 'ativo' && Number(x.ano) === Number(ano));
      return l[0] || null;
    },
    async parte(lote, i){
      const id = 'p' + String(i).padStart(3, '0'), chave = `tg:${lote.id}:${id}`;
      const g = await CacheLocal.ler(chave); if(Array.isArray(g)) return g;
      const d = await db().collection('tg_lotes').doc(lote.id).collection('partes').doc(id).get();
      const linhas = d.exists ? d.data().linhas || [] : [];
      CacheLocal.gravar(chave, linhas);
      return linhas;
    },
    // as linhas somadas (todas as NEs do exercício)
    async somadas(lote){
      const n = (lote.resumo || {}).partesSomadas || lote.partes;
      const partes = await Promise.all(Array.from({ length: n }, (_, i) => this.parte(lote, i)));
      return TG.expandir('documentos', partes.flat(), lote.nomes);
    },
    // os documentos de um empenho
    async doNE(lote, ne){
      const r = lote.resumo || {}, cortes = r.cortes || [], base = r.partesSomadas || 0;
      const ix = [];
      cortes.forEach((c, i) => { const prox = cortes[i + 1]; if(c <= ne && (!prox || prox >= ne)) ix.push(i); });
      const partes = await Promise.all(ix.map(i => this.parte(lote, base + i)));
      return TG.expandirDocs(partes.flat()).filter(d => d.ne === ne);
    },
  };

  // v6.51 · compromissos a pagar: a fotografia mais recente (relatório do dia), de qualquer exercício. As partes ficam no
  // navegador (CacheLocal): a mesma importação não é lida duas vezes.
  const compromissos = {
    async vigente(){
      const l = (await integracoes.lotesDosTipos(['compromissos'])).filter(x => x.status === 'ativo' && !x.partesDescartadas)
        .sort((a, b) => (Number(b.ano) - Number(a.ano)) || String((b.resumo || {}).cobreAte || '').localeCompare(String((a.resumo || {}).cobreAte || '')));
      return l[0] || null;
    },
    async linhas(lote){
      return TG.expandir('compromissos', await integracoes.lerPartes(lote.id, true), lote.nomes);
    },
  };
  const pagamentos = {
    // importação vigente do relatório "Ordens bancárias" (tg_lotes, tipo pagamentos) do exercício
    async vigente(ano){
      // v6.31: pela lista guardada no navegador (lotesComCache), filtrada pelo exercício
      const l = (await integracoes.lotesDosTipos(['pagamentos'])).filter(x => x.status === 'ativo' && Number(x.ano) === Number(ano));
      const v = l[0] || null;
      return v ? { ...v, cobreAte: (v.resumo || {}).cobreAte || '' } : null;
    },
    async linhas(lote){
      const textos = await integracoes.lerPartes(lote.id);
      return TG.expandir('pagamentos', textos, lote.nomes);
    },
    // serviço de exportação (Apps Script publicado como aplicativo web): recebe o token do login, confere o perfil
    // e o código; só ele lê o CPF completo
    async servico(acao, dados){
      // o endereço do serviço fica em Administração → Configurações (config/servicos)
      const cfg = await config.ler('servicos').catch(() => null);
      const url = String((cfg && cfg.exportacaoUrl) || SERVICO_EXPORTACAO_URL || '').trim();
      if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw new Error('O serviço de exportação ainda não foi implantado. Fale com o administrador do GEDI.');
      const token = await firebase.auth().currentUser.getIdToken();
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ acao, token, ...(dados || {}) }) });
      const j = await r.json().catch(() => ({ ok: false, erro: 'Resposta inválida do serviço de exportação.' }));
      if(!j.ok) throw new Error(j.erro || 'O serviço de exportação recusou o pedido.');
      return j;
    },
    pedirCodigo(tipo){ return pagamentos.servico('codigo', { tipo }); },
    exportar(d){ return pagamentos.servico('exportar', d); },
  };

  /* ---------------- configurações (Administração → Configurações) ----------------
   * config/{id}: ajustes do sistema que só o administrador altera. Hoje: config/assistencia =
   *   { acoes: ['21IH', '21IV', '2994'], beneficios: [{ codigo: 'PAE_01', nome, acoes: [], ativo }] }. */
  const config = {
    async ler(id){ const d = await db().collection('config').doc(id).get(); return d.exists ? d.data() : null; },
    async salvar(id, dados){
      await db().collection('config').doc(id).set({ ...dados, atualizadoPor: emailAtual(), atualizadoEm: agora() }, { merge: true });
    },
  };

  /* ---------------- assistência estudantil: associação das OBs aos benefícios ----------------
   * v6.28: em blocos, para gastar o mínimo da cota de leituras (ver blocoDaOB em modelo/assistencia.js).
   *   assist_assoc/{ano}: { ano, versoes: { bNN: n }, atualizadoPor, atualizadoEm } — o índice (1 leitura por abertura)
   *   assist_assoc/{ano}/blocos/{bNN}: { ano, versao, m: { OB: { beneficio, mesRef, associadoPor, associadoEm } }, atualizadoPor, atualizadoEm }
   * O navegador guarda os blocos (CacheLocal) e só relê os que mudaram de versão desde a última leitura.
   * assist_associacoes/{OB} (um documento por OB) é o formato antigo: lido só se o exercício ainda não foi convertido.
   * Grava o gestor da assistência e o administrador. */
  const raizAssoc = ano => db().collection('assist_assoc').doc(String(Number(ano)));
  const assistencia = {
    async associacoes(ano){
      ano = Number(ano);
      const idx = await raizAssoc(ano).get();
      if(!idx.exists){
        const s = await db().collection('assist_associacoes').where('ano', '==', ano).get();
        if(s.size) console.warn(`Associações de ${ano} ainda no formato antigo (${s.size} leituras): rode a conversão para blocos.`);
        return s.docs.map(d => ({ ob: d.id, ...d.data() }));
      }
      const versoes = (idx.data() || {}).versoes || {};
      const chave = 'assoc:' + ano;
      const guardado = (await CacheLocal.ler(chave)) || { blocos: {} };
      const blocos = guardado.blocos || {};
      const faltam = Object.keys(versoes).filter(b => !blocos[b] || blocos[b].versao !== versoes[b]);
      const lidos = await Promise.all(faltam.map(b => raizAssoc(ano).collection('blocos').doc(b).get()));
      lidos.forEach(d => {
        if(!d.exists){ delete blocos[d.id]; return; }
        const x = d.data() || {}, m = {};
        Object.entries(x.m || {}).forEach(([ob, a]) => { m[ob] = { beneficio: a.beneficio, mesRef: a.mesRef, associadoPor: a.associadoPor || '',
          associadoEm: a.associadoEm && a.associadoEm.toDate ? a.associadoEm.toDate().getTime() : (typeof a.associadoEm === 'number' ? a.associadoEm : null) }; });
        blocos[d.id] = { versao: x.versao, m };
      });
      Object.keys(blocos).forEach(b => { if(!(b in versoes)) delete blocos[b]; });
      if(faltam.length) await CacheLocal.gravar(chave, { blocos });
      const out = [];
      Object.values(blocos).forEach(bl => Object.entries(bl.m).forEach(([ob, a]) => out.push({ ob, ano, ...a, associadoEm: a.associadoEm ? new Date(a.associadoEm) : null })));
      return out;
    },
    // um lote de gravação: cada bloco afetado (só as OBs que mudam) e o índice, de uma vez (sem leituras)
    async gravarNosBlocos(ano, obs, valor){
      ano = Number(ano);
      const FV = firebase.firestore.FieldValue, por = emailAtual(), porBloco = {};
      obs.forEach(ob => { const b = blocoDaOB(ob); (porBloco[b] = porBloco[b] || []).push(ob); });
      // lotes de até ~400 OBs: cada associação gera entradas de índice, e um lote grande demais é recusado pelo Firestore
      const fila = Object.entries(porBloco);
      while(fila.length){
        const b = db().batch(), versoes = {}; let n = 0;
        while(fila.length && (n === 0 || n + fila[0][1].length <= 400)){
          const [bl, lista] = fila.shift(); n += lista.length;
          const m = {}; lista.forEach(ob => { m[ob] = valor(); });
          b.set(raizAssoc(ano).collection('blocos').doc(bl), { ano, versao: FV.increment(1), m, atualizadoPor: por, atualizadoEm: agora() }, { merge: true });
          versoes[bl] = FV.increment(1);
        }
        b.set(raizAssoc(ano), { ano, versoes, atualizadoPor: por, atualizadoEm: agora() }, { merge: true });
        await b.commit();
      }
    },
    async associar(ano, obs, beneficio, mesRef){
      const por = emailAtual();
      await assistencia.gravarNosBlocos(ano, obs, () => ({ beneficio, mesRef, associadoPor: por, associadoEm: agora() }));
    },
    async desassociar(ano, obs){
      await assistencia.gravarNosBlocos(ano, obs, () => firebase.firestore.FieldValue.delete());
    },
  };

  /* ---------------- obras (ObrasGov) ----------------
   * obras_lotes/{id}: cada consulta ao ObrasGov que trouxe dados novos (resumo, data de atualização da fonte, quem pediu)
   *   e obras_lotes/{id}/partes/{pNNN}: as obras normalizadas (modelo/obras.js), em partes. Gravadas só pela conta do GEDI.
   * obras_automatica/agenda: ligada ou não, dias, horários e o pedido "Importar agora" (só o administrador altera);
   * obras_automatica/estado/verificacoes/{id}: cada consulta, com ou sem mudança, e as falhas. */
  const quando = v => paraData(v) || (typeof v === 'string' || v instanceof Date ? new Date(v) : null);
  const obras = {
    async listarLotes(){
      const s = await db().collection('obras_lotes').get();
      return s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, em: quando(x.criadoEm || x.em), conferidoEm: quando(x.conferidoEm) }; }).sort((a, b) => (b.em || 0) - (a.em || 0));
    },
    async lerObras(loteId){
      const s = await db().collection('obras_lotes').doc(loteId).collection('partes').get();
      return s.docs.sort((a, b) => a.id.localeCompare(b.id)).flatMap(d => d.data().obras || []);
    },
    async lerAutomatica(){
      const col = db().collection('obras_automatica');
      const [a, v] = await Promise.all([col.doc('agenda').get(), col.doc('estado').collection('verificacoes').orderBy('em', 'desc').limit(15).get().catch(() => ({ docs: [] }))]);
      const ag = a.exists ? a.data() : {};
      return {
        agenda: { ativa: !!ag.ativa, dias: ag.dias || [0], horarios: ag.horarios || ['07:00'], cnpj: ag.cnpj || OBRAS.CNPJ_IFPB, atualizadoPor: ag.atualizadoPor || '', atualizadoEm: quando(ag.atualizadoEm),
          pedido: ag.pedido ? { por: ag.pedido.por, em: quando(ag.pedido.em) } : null },
        verificacoes: v.docs.map(d => ({ id: d.id, ...d.data(), em: quando(d.data().em) })).sort((x, y) => (y.em || 0) - (x.em || 0)),
      };
    },
    async salvarAgenda(nova, antiga){
      const ref = db().collection('obras_automatica').doc('agenda');
      const b = db().batch();
      const dados = { ativa: !!nova.ativa, dias: nova.dias, horarios: nova.horarios, cnpj: nova.cnpj };
      b.set(ref, { ...dados, atualizadoPor: emailAtual(), atualizadoEm: agora() }, { merge: true });
      const alt = {};
      ['ativa', 'dias', 'horarios', 'cnpj'].forEach(k => { if(JSON.stringify(antiga[k]) !== JSON.stringify(dados[k])) alt[k] = { de: antiga[k], para: dados[k] }; });
      b.set(db().collection('historico').doc(`obras_automatica_agenda_${Date.now()}`), { entidade: 'obras_automatica', docId: 'agenda', versao: 1, acao: 'editar', por: emailAtual(), em: agora(), alteracoes: alt });
      await b.commit();
    },
    // resumo financeiro das obras (calculado pela conta do GEDI a partir das execuções do Tesouro Gerencial)
    async lerFinanceiro(){
      const d = await db().collection('obras_financeiro').doc('atual').get();
      if(!d.exists) return null;
      const x = d.data();
      return { ...x, calculadoEm: quando(x.calculadoEm), execucaoEm: quando(x.execucaoEm), execucaoConferidoEm: quando(x.execucaoConferidoEm) };
    },
    async pedirImportacao(){
      await db().collection('obras_automatica').doc('agenda').set({ pedido: { por: emailAtual(), em: agora() } }, { merge: true });
    },
  };

  /* ---------------- Contratos.gov.br (v6.40) ----------------
   * contratosgov/{ug}: { ug, linhas: [texto] (modelo/contratosgov.js · cgCompactar), total, arquivo, mes, chave, enviadoPor, enviadoEm }
   *   + envios/{auto}: registro de cada envio (quem, quando, arquivo, contagens) — a autoria das importações;
   * contratosgov_meta/situacao: { ugs: [acompanhadas], porUg: { ug: { mes, em, por, total } } } — uma leitura no login
   *   de quem importa (aviso mensal). Grava a UG inteira de uma vez (substitui a anterior dela; as outras UGs não mudam). */
  const contratosGov = {
    async meta(){
      const d = await db().collection('contratosgov_meta').doc('situacao').get();
      if(!d.exists) return { ugs: [], porUg: {} };
      const x = d.data(), por = {};
      Object.entries(x.porUg || {}).forEach(([u, v]) => { por[u] = { ...v, em: quando(v.em) }; });
      return { ugs: x.ugs || [], porUg: por };
    },
    async daUg(ug){
      const d = await db().collection('contratosgov').doc(String(ug)).get();
      if(!d.exists) return null;
      const x = d.data();
      return { ...x, enviadoEm: quando(x.enviadoEm), contratos: (x.linhas || []).map(cgExpandir) };
    },
    async todas(ugs){ return (await Promise.all((ugs || []).map(u => contratosGov.daUg(u)))).filter(Boolean); },
    // grava as UGs do arquivo: cada uma substitui a sua; o envio fica registrado; o mês da importação vai para o meta
    async gravar(porUg, arquivo, mes, contagens){
      const lote = db().batch(), meta = db().collection('contratosgov_meta').doc('situacao');
      const porUgMeta = {};
      Object.entries(porUg).forEach(([ug, linhas]) => {
        const ref = db().collection('contratosgov').doc(ug);
        lote.set(ref, { ug, linhas, total: linhas.length, arquivo, mes, chave: cgChave(linhas), enviadoPor: emailAtual(), enviadoEm: agora() });
        lote.set(ref.collection('envios').doc(), { arquivo, mes, total: linhas.length, ...(contagens[ug] || {}), por: emailAtual(), em: agora() });
        porUgMeta[ug] = { mes, total: linhas.length, por: emailAtual(), em: agora() };
      });
      lote.set(meta, { porUg: porUgMeta }, { merge: true });
      await lote.commit();
    },
    async definirUgs(ugs){ await db().collection('contratosgov_meta').doc('situacao').set({ ugs }, { merge: true }); },
  };

  return {
    contratosGov,
    automatica, obras, pagamentos, pagDocs, compromissos, contratos, config, assistencia, emailAtual,
    pnp, usoLeituras, usuarios, unidades, ugrs, pecas, origens, acoes, ptres, posicoes, financiadores, transferencias, despesas, historico,
    aplicarDadosBasicos, ID_REGEX, ID_LEGADO_REGEX, montarIdBase, idCompleto, codificarBeneficiarias,
    decodificarBeneficiarias, precisaTransferencia, statusTransferencia, TIPOS_TRANSF, integracoes,
  };
})();
