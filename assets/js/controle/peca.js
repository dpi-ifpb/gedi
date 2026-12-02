/* ================= Controle · Peça Orçamentária =================
 * Estado da tela (exercício, versão escolhida, edição em andamento), carga da dotação e respostas
 * aos cliques. Regras em modelo/peca.js; HTML em visao/peca.js; gravação por Repo.pecas.
 */
const PECA = { ano: null, sel: null, novo: null, edicao: null, dot: null, dotLote: null, carregando: false, aviso: '' };

// a dotação é só da visão sistêmica; os demais veem a peça sem a conferência
async function pecaCarregarDotacao(ano){
  if(!podeVerDotacao()){ PECA.dot = []; PECA.dotLote = ''; return; }
  if(!IG.lotes){ await carregarLotesTG(); }
  const v = loteVigente('dotacao', ano);
  if(!v){ PECA.dot = []; PECA.dotLote = null; return; }
  if(PECA.dotLote === v.id && PECA.dot) return;
  PECA.dot = await linhasDoLote(v); PECA.dotLote = v.id;
}

/* ---------------- tela ---------------- */
async function renderPeca(){
  const el = document.getElementById('contentPeca');
  if(!el || !podeVerPagina('peca')) return;
  if(!TABELAS_CARREGADAS.pecas || !TABELAS_CARREGADAS.unidades){ el.innerHTML = estadoCarregando('Carregando a peça orçamentária…'); return; }
  if(PECA.ano === null) PECA.ano = pecaAnoPadrao();
  const ano = PECA.ano;
  if(PECA.dotLote === null || PECA.dot === null){
    if(PECA.carregando) return;
    PECA.carregando = true; el.innerHTML = estadoCarregando('Lendo o crédito do exercício…');
    try { await pecaCarregarDotacao(ano); } catch(e){ console.error(e); PECA.dot = []; }
    PECA.carregando = false;
    if(paginaAtual !== 'peca') return;
  }
  const versoes = pecaVersoes(ano), vig = pecaVigente(ano);
  // a versão recém-criada pode ainda não ter chegado pela assinatura: mantém a seleção
  if(!PECA.sel || (!versoes.some(p => p.id === PECA.sel) && PECA.sel !== PECA.novo)) PECA.sel = (vig || versoes[0] || {}).id || null;
  const p = versoes.find(x => x.id === PECA.sel) || null;
  if(PECA.edicao && (!p || PECA.edicao.id !== p.id)) PECA.edicao = null;
  el.innerHTML = htmlPeca({ ano, anos: pecaAnos(ano), versoes, sel: PECA.sel, edita: podeEditarPeca(), aviso: PECA.aviso,
    verDotacao: podeVerDotacao(), versao: p ? modeloVersaoPeca(p, vig, ano, PECA.dot, PECA.edicao) : null });
  if(PECA.edicao) atualizarTotaisEdicaoPeca();
}
function pecaMudarAno(v){ PECA.ano = parseInt(v, 10); PECA.sel = null; PECA.edicao = null; PECA.dotLote = null; PECA.dot = null; renderPeca(); }
function pecaSelecionar(id){ PECA.sel = id; PECA.edicao = null; renderPeca(); }
function pecaSairEdicao(){ PECA.edicao = null; renderPeca(); }

/* ---------------- edição ---------------- */
function editarPeca(id){
  const p = TABELAS.pecas.find(x => x.id === id);
  if(!p) return;
  PECA.edicao = { id, sujo: false, colunas: colunasDaPeca(p, PECA.dot), valores: new Map(pecaTotais(p).cel) };
  renderPeca();
}
// lê os campos da grade para o estado (antes de redesenhar ou salvar); devolve o que não é número
function lerGradePeca(){
  if(!PECA.edicao) return [];
  const erros = [];
  document.querySelectorAll('.pc-in').forEach(i => {
    const k = `${i.dataset.un}|${i.dataset.col}`;
    const v = i.value.trim() ? pecaNumero(i.value) : 0;
    if(Number.isNaN(v)){ erros.push(i.value); i.classList.add('erro'); return; }
    i.classList.remove('erro');
    if(Math.abs(v) >= 0.005) PECA.edicao.valores.set(k, Math.round(v * 100) / 100); else PECA.edicao.valores.delete(k);
  });
  return erros;
}
function pecaCelulaAlterada(){ if(PECA.edicao){ PECA.edicao.sujo = true; atualizarTotaisEdicaoPeca(); } }
function atualizarTotaisEdicaoPeca(){
  if(!PECA.edicao) return;
  lerGradePeca();
  const vig = pecaVigente(PECA.ano);
  mostrarTotaisGradePeca(totaisDeValoresPeca(PECA.edicao.valores), vig && vig.id !== PECA.edicao.id ? pecaTotais(vig) : null);
}
function adicionarColunaPeca(){
  lerGradePeca();
  const c = { acao: document.getElementById('pcAcao').value, gnd: document.getElementById('pcGnd').value, rp: document.getElementById('pcRp').value };
  if(PECA.edicao.colunas.some(x => pecaChave(x) === pecaChave(c))){ mostrarToast('Essa coluna já está na grade.', true); return; }
  PECA.edicao.colunas.push(c); PECA.edicao.colunas.sort(ordemColunasPeca);
  renderPeca();
}
function retirarColunaPeca(k){
  lerGradePeca();
  if([...PECA.edicao.valores.keys()].some(x => x.endsWith('|' + k))){ mostrarToast('Apague os valores da coluna antes de retirá-la.', true); return; }
  PECA.edicao.colunas = PECA.edicao.colunas.filter(c => pecaChave(c) !== k);
  renderPeca();
}
const linhasDaEdicaoPeca = () => linhasDeValoresPeca(PECA.edicao.valores);
async function salvarEdicaoPeca(silencioso){
  const erros = lerGradePeca();
  if(erros.length){ mostrarToast(`Valor que não é número: ${erros.slice(0, 3).join(', ')}.`, true); return false; }
  const btn = document.getElementById('pcSalvar'); if(btn){ btn.disabled = true; btn.textContent = 'Salvando…'; }
  try {
    await Repo.pecas.salvarRascunho(PECA.edicao.id, { linhas: linhasDaEdicaoPeca() });
    PECA.edicao.sujo = false;
    if(!silencioso) mostrarToast('Rascunho salvo.');
    return true;
  } catch(e){ console.error(e); mostrarToast(`Não foi possível salvar: ${traduzirErro(e)}`, true); return false; }
  finally { if(btn){ btn.disabled = false; btn.textContent = 'Salvar rascunho'; } }
}

/* ---------------- nova versão, publicar, descartar ---------------- */
function abrirNovaVersaoPeca(){
  const ano = PECA.ano, vig = pecaVigente(ano);
  abrirFormModal({
    titulo: `Nova versão da peça ${ano}`,
    corpo: htmlFormNovaVersaoPeca({ ano, vig, outrosAnos: pecaOutrosAnos(ano), tipoPadrao: pecaVersoes(ano).length ? 'Ajuste' : 'LOA', acoes: pecaAcoesDaFormacao(PECA.dot) }),
    textoSalvar: 'Criar rascunho',
    aoSalvar: async () => {
      const tipo = document.getElementById('pcNTipo').value;
      const nome = document.getElementById('pcNNome').value.trim() || `${tipo} ${ano}`;
      const motivo = document.getElementById('pcNMotivo').value.trim();
      if(tipo === 'Ajuste' && motivo.length < 5) throw new Error('Escreva o motivo do ajuste (pelo menos 5 caracteres).');
      const origem = (document.querySelector('input[name="pcNOrigem"]:checked') || {}).value || 'branco';
      let linhas = [], base = '';
      PECA.aviso = '';
      if(origem === 'copia' && vig){ linhas = vig.linhas.slice(); base = vig.id; }
      else if(origem === 'ano'){
        const a = parseInt(document.getElementById('pcNAno').value, 10);
        const v = pecaVigente(a);
        if(v){ linhas = v.linhas.slice(); base = v.id; }
      } else if(origem === 'formacao'){
        let dados = typeof FORMACAO_DATA !== 'undefined' ? FORMACAO_DATA : [];
        if(!dados.length && typeof loadFormacaoData === 'function'){ try { dados = await loadFormacaoData(); } catch(e){ throw new Error('Não foi possível ler a planilha da Formação do Orçamento: ' + traduzirErro(e)); } }
        if(!dados.length) throw new Error('A planilha da Formação do Orçamento não trouxe nenhuma unidade.');
        const col = [document.getElementById('pcNAcao').value, document.getElementById('pcNGnd').value, document.getElementById('pcNRp').value];
        const r = linhasDaFormacaoPeca(dados, pecaUnidades(ano), col);
        linhas = r.linhas;
        PECA.aviso = textoAvisoFormacaoPeca(r, col, ano);
      }
      const numero = proximoNumeroPeca(ano), id = `${ano}_${numero}`;
      await Repo.pecas.criar(id, { ano, numero, tipo, nome, motivo, origem, base, linhas: linhas.sort() });
      fecharFormModal();
      PECA.sel = id; PECA.novo = id; PECA.edicao = null;
      mostrarToast('Rascunho criado.');
      renderPeca();
    },
  });
  // o destino da Formação só aparece quando essa origem está marcada
  const atual = () => { const o = (document.querySelector('input[name="pcNOrigem"]:checked') || {}).value; const cl = document.querySelector('.pc-formacao-cl'); if(cl) cl.style.display = o === 'formacao' ? '' : 'none'; };
  document.querySelectorAll('input[name="pcNOrigem"]').forEach(r => r.addEventListener('change', atual)); atual();
}
async function publicarPeca(id){
  if(PECA.edicao && PECA.edicao.id === id && PECA.edicao.sujo){ const ok = await salvarEdicaoPeca(true); if(!ok) return; }
  const p = TABELAS.pecas.find(x => x.id === id); if(!p) return;
  const vig = pecaVigente(p.ano);
  // o que está na grade (acabou de ser salvo; a assinatura pode ainda não ter trazido)
  const conf = conferirPeca(PECA.edicao && PECA.edicao.id === id ? { ...p, linhas: linhasDaEdicaoPeca() } : p, PECA.dot);
  abrirFormModal({
    titulo: `Publicar ${p.nome}`,
    corpo: htmlFormPublicarPeca(p, vig, conf.filter(c => c.situacao !== 'ok' && c.situacao !== 'semref')),
    textoSalvar: 'Publicar',
    aoSalvar: async () => {
      await Repo.pecas.publicar(id, vig ? vig.id : null);
      fecharFormModal(); PECA.edicao = null; PECA.aviso = '';
      mostrarToast('Versão publicada: agora é a peça vigente.');
      renderPeca();
    },
  });
}
function descartarPeca(id){
  const p = TABELAS.pecas.find(x => x.id === id); if(!p) return;
  abrirFormModal({
    titulo: `Descartar ${p.nome}`,
    corpo: '<p class="form-nota">O rascunho sai da lista, mas continua no histórico.</p>',
    textoSalvar: 'Descartar',
    aoSalvar: async () => { await Repo.pecas.descartar(id); fecharFormModal(); PECA.edicao = null; PECA.sel = null; mostrarToast('Rascunho descartado.'); renderPeca(); },
  });
}
aoMudarDadosRegistrar(['pecas', 'unidades', 'acoes'], () => {
  if(typeof paginaAtual !== 'undefined' && paginaAtual === 'peca' && !(typeof formularioAberto === 'function' && formularioAberto()) && !(PECA.edicao && PECA.edicao.sujo)) renderPeca();
});
