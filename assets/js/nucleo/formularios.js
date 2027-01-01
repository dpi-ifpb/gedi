/* ================= Utilidades compartilhadas pelas telas de cadastro ================= */

/* ---------- formulário de cadastro, aberto DENTRO da área principal ----------
 * Um só formulário, reaproveitado por todas as telas: ao abrir, a tela atual some e o formulário
 * ocupa o conteúdo (com "Voltar"); ao fechar, a tela volta como estava.
 * opcoes: { titulo, corpo (html), textoSalvar, aoSalvar: async () => {},
 *           secundarios: [{ texto, fn: async () => {} }]   (botões ao lado do Salvar, ex.: "Salvar"),
 *           acaoExtra: { texto, perigo, fn }                 (botão à esquerda, ex.: "Não priorizar"),
 *           textoCancelar: texto do botão de sair (padrão: Cancelar ou Voltar),
 *           descricao: texto curto abaixo do título }
 */
let formModalAoSalvar = null;
let formModalExtra = null;
let formModalSec = [];
let formModalPagina = null;   // tela escondida enquanto o formulário está aberto

function abrirFormModal(opcoes){
  formModalAoSalvar = opcoes.aoSalvar || null;
  formModalExtra = opcoes.acaoExtra || null;
  formModalSec = opcoes.secundarios || [];
  const extra = document.getElementById('formModalExtra');
  extra.style.display = formModalExtra ? '' : 'none';
  extra.textContent = formModalExtra ? formModalExtra.texto : '';
  extra.classList.toggle('perigo', !!(formModalExtra && formModalExtra.perigo));
  extra.classList.toggle('secundario', !!(formModalExtra && formModalExtra.secundario));
  extra.disabled = false;
  document.getElementById('formModalSec').innerHTML = formModalSec.map((b, i) =>
    `<button type="button" class="acao-btn secundario" onclick="executarSecundarioModal(${i}, this)">${escapeHtml(b.texto)}</button>`).join('');
  document.getElementById('formModalTitle').textContent = opcoes.titulo || '';
  const desc = document.getElementById('formModalDesc');
  desc.textContent = opcoes.descricao || ''; desc.style.display = opcoes.descricao ? '' : 'none';
  // trilha: módulo › tela de onde o formulário foi aberto
  const pag = typeof paginaAtual !== 'undefined' ? paginaAtual : null;
  const m = pag && MODULO_DA_PAGINA[pag], t = pag && TELA_DA_PAGINA[pag];
  // trilha no padrão das telas: módulo › tela (o clique na tela volta para ela)
  document.getElementById('formModalTrilha').innerHTML = htmlTrilha([...(m && m.titulo ? [{ rotulo: m.titulo }] : []), { rotulo: t ? t.nome : 'Voltar', onclick: 'fecharFormModal()' }, { rotulo: opcoes.trilha || opcoes.titulo || 'Formulário' }]);
  // caixa opcional acima do cartão do formulário (ex.: o resumo do que está sendo associado)
  const antes = document.getElementById('formModalAntes'); if(antes){ antes.innerHTML = opcoes.antes || ''; antes.hidden = !opcoes.antes; }
  document.getElementById('formModalBody').innerHTML = opcoes.corpo || '';
  iniciarCombos(document.getElementById('formModalBody'));
  // formulário com tabela larga (ex.: associar pagamentos): o cartão ocupa a largura toda
  document.getElementById('formModal').classList.toggle('form-largo', !!opcoes.largo);
  if(typeof prepararTabelas === 'function') prepararTabelas(document.getElementById('formModalBody'));   // títulos das colunas ordenam
  const salvar = document.getElementById('formModalSalvar');
  salvar.textContent = opcoes.textoSalvar || 'Salvar';
  salvar.style.display = opcoes.aoSalvar ? '' : 'none';
  document.getElementById('formModalCancelar').textContent = opcoes.textoCancelar || (opcoes.aoSalvar || formModalSec.length ? 'Cancelar' : 'Voltar');
  salvar.disabled = false;
  esconderErroForm();
  // esconde a tela atual e mostra o formulário no lugar dela
  if(!formModalPagina){
    const visivel = [...document.querySelectorAll('.main > [id^="page-"]')].find(el => el.style.display !== 'none');
    formModalPagina = visivel || null;
  }
  if(formModalPagina) formModalPagina.style.display = 'none';
  document.getElementById('formModal').classList.remove('hidden');
  const main = document.querySelector('.main'); if(main) main.scrollTop = 0;
  window.scrollTo(0, 0);
  const primeiro = document.querySelector('#formModalBody input:not([disabled]):not(.combo-input):not([type=checkbox]), #formModalBody select:not([disabled]), #formModalBody textarea');
  if(primeiro) setTimeout(() => primeiro.focus({ preventScroll: true }), 30);
}
// descartar = true: só esconde (a troca de tela cuida do resto)
function fecharFormModal(descartar){
  const form = document.getElementById('formModal');
  if(!form || form.classList.contains('hidden')) return;
  form.classList.add('hidden');
  if(formModalPagina && !descartar) formModalPagina.style.display = 'block';
  formModalPagina = null;
  formModalAoSalvar = null;
  formModalExtra = null;
  formModalSec = [];
}
const formularioAberto = () => !document.getElementById('formModal').classList.contains('hidden');
async function executarSecundarioModal(i, btn){
  const b = formModalSec[i];
  if(!b) return;
  btn.disabled = true;
  esconderErroForm();
  try{ await b.fn(); }
  catch(e){ console.error(e); mostrarErroForm(traduzirErro(e)); }
  finally{ btn.disabled = false; }
}
async function executarAcaoExtraModal(){
  if(!formModalExtra) return;
  const btn = document.getElementById('formModalExtra');
  btn.disabled = true;
  esconderErroForm();
  try{ await formModalExtra.fn(); }
  catch(e){ console.error(e); mostrarErroForm(traduzirErro(e)); }
  finally{ btn.disabled = false; }
}
async function salvarFormModal(){
  if(!formModalAoSalvar) return;
  const btn = document.getElementById('formModalSalvar');
  btn.disabled = true;
  esconderErroForm();
  try{
    await formModalAoSalvar();
  } catch(e){
    console.error(e);
    mostrarErroForm(traduzirErro(e));
  } finally {
    btn.disabled = false;
  }
}
function mostrarErroForm(msg){
  const el = document.getElementById('formModalErro');
  el.textContent = msg;
  el.classList.add('visivel');
  el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
function esconderErroForm(){
  const el = document.getElementById('formModalErro');
  if(el){ el.textContent = ''; el.classList.remove('visivel'); }
}
document.addEventListener('keydown', (e) => {
  if(e.key === 'Escape' && formularioAberto() && !document.querySelector('.combo-lista:not([hidden])')) fecharFormModal();
});

function traduzirErro(e){
  const code = e && e.code;
  if(code === 'permission-denied') return 'Seu perfil não tem permissão para esta operação (ou algum campo não passou na validação do servidor).';
  if(code === 'unavailable') return 'Sem conexão com o banco de dados. Verifique sua internet e tente novamente.';
  // v6.52: parte do código não carregou (em geral, a página abriu durante a publicação de uma versão nova)
  if(e && e.name === 'ReferenceError' && / is not defined$/.test(e.message || '')) return 'Parte do GEDI não carregou, provavelmente durante uma atualização. Recarregue a página (Ctrl+Shift+R ou Cmd+Shift+R).';
  return (e && e.message) || 'Erro inesperado.';
}

/* ---------- aviso rápido ---------- */
let toastTimer = null;
function mostrarToast(msg, erro){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.toggle('erro', !!erro);
  el.classList.add('visivel');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('visivel'), 3800);
}

/* ---------- valores em reais ---------- */
// Aceita "1.234,56", "1234,56", "1234.56", "R$ 1.234,56", "48543,13", "1.500"
function parseValorBR(txt){
  let s = String(txt || '').replace(/R\$|\s/g, '').trim();
  if(!s) return NaN;
  if(s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if(/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if(!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100) / 100;
}
function fmtValorInput(v){
  return Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDataHora(d){
  if(!d) return '—';
  return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

// Comparação sem acento/caixa (usada para casar nomes de unidade na importação)
function normalizarTexto(s){
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function opcoesSelect(lista, selecionado, rotulo){
  return lista.map(item => {
    const valor = typeof item === 'string' ? item : item.valor;
    const texto = typeof item === 'string' ? item : item.texto;
    return `<option value="${escapeAttr(valor)}"${valor === selecionado ? ' selected' : ''}>${escapeHtml(texto)}</option>`;
  }).join('');
}

function marcarInvalido(id, invalido){
  const el = document.getElementById(id);
  if(el && el.closest('.form-field')) el.closest('.form-field').classList.toggle('invalido', !!invalido);
}

function estadoCarregando(texto){
  return `<div class="state-box"><div class="spinner"></div><h3>${texto || 'Carregando…'}</h3></div>`;
}
function estadoErro(msg){
  return `<div class="state-box"><h3>Não foi possível carregar os dados</h3><p>${escapeHtml(msg)}</p></div>`;
}

/* ---------- histórico de alterações (gestor e administrador) ---------- */
const ROTULOS_CAMPOS = {
  ano: 'Ano', unidade: 'Unidade', fonte: 'Fonte', descricao: 'Descrição', valor: 'Valor', natureza: 'Natureza',
  processo: 'Processo', linkSuap: 'Link SUAP', percentual: 'Acompanhar em %', status: 'Situação', id: 'ID', idBase: 'Base do ID',
  origem: 'Origem', acao: 'Ação', financiador: 'Financiador', beneficiarias: 'Beneficiárias', ativo: 'Ativo',
  analise: 'Análise', empenhos: 'Empenhos', pagamentos: 'Pagamentos', execucao: 'Evolução física', transferencia: 'Transferência',
  nome: 'Nome', codigo: 'Código', perfis: 'Perfis', unidades: 'Unidades', previsao: 'Previsão', data: 'Data',
  documento: 'Documento', observacao: 'Observação', de: 'De', para: 'Para', justificativa: 'Justificativa',
  dataRealizacao: 'Data da NC', automatica: 'Automática', despesa: 'Despesa', situacaoLegado: 'Situação (planilha)', importado: 'Importada',
};
// O histórico não aparece nos painéis: fica na página de histórico, acessível só pela URL (index.html#auditoria).
function blocoHistorico(){ return ''; }
function resumoValor(v){
  if(v === null || v === undefined || v === '') return '—';
  if(typeof v === 'boolean') return v ? 'sim' : 'não';
  if(Array.isArray(v)) return v.length && typeof v[0] === 'object' ? `${v.length} lançamento(s)` : (v.join(', ') || '—');
  if(typeof v === 'object'){
    if(v.unidade) return `${v.unidade}/${v.origem || ''}/${v.acao || ''}/${v.natureza || ''}`;
    if('resultado' in v) return `${v.resultado || ''}${v.observacao ? ': ' + v.observacao : ''}`;
    if(v._d || v.seconds) return 'data/hora';
    return '…';
  }
  const t = String(v);
  return t.length > 80 ? t.slice(0, 77) + '…' : t;
}
async function carregarHistorico(entidade, docId){
  const el = document.getElementById(`hist_${docId}`);
  if(!el) return;
  try{
    const itens = await Repo.historico.listar(entidade, docId);
    if(!document.getElementById(`hist_${docId}`)) return;
    el.classList.remove('muted');
    el.innerHTML = itens.length ? `<ul class="historico-lista">${itens.map(h => {
      const alts = h.versao === 1 ? [] : Object.entries(h.alteracoes || {}).filter(([k]) => k !== '_documento')
        .map(([k, v]) => `${ROTULOS_CAMPOS[k] || k}: ${escapeHtml(resumoValor(v.de))} → ${escapeHtml(resumoValor(v.para))}`);
      return `<li><span class="h-cab">${fmtDataHora(h.em)} · ${escapeHtml(h.por)}</span><br><span class="h-acao">${escapeHtml(h.acao)}${h.versao === 1 ? ' (criação)' : ''}</span>
        ${alts.length ? `<div class="h-alt">${alts.join('<br>')}</div>` : ''}</li>`;
    }).join('')}</ul>` : '<span class="muted">Sem registros.</span>';
  } catch(e){ el.textContent = 'Não foi possível carregar o histórico.'; }
}

/* ---------- tabelas em cartões no celular: copia o título da coluna para cada célula ---------- */
function rotularTabelasCartoes(){
  document.querySelectorAll('table.tabela-cartoes').forEach(t => {
    const ths = [...t.querySelectorAll('thead tr:last-child th')].map(th => th.textContent.trim());
    if(!ths.length) return;
    t.querySelectorAll('tbody tr').forEach(tr => {
      [...tr.children].forEach((td, i) => { if(!td.hasAttribute('data-label')) td.setAttribute('data-label', td.colSpan > 1 ? '' : (ths[i] || '')); });
    });
  });
}
let rotularPendente = false;
new MutationObserver(() => {
  if(rotularPendente) return;
  rotularPendente = true;
  requestAnimationFrame(() => { rotularPendente = false; rotularTabelasCartoes(); });
}).observe(document.documentElement, { childList: true, subtree: true });

// acrescenta o bloco de histórico ao painel lateral já aberto
function anexarHistorico(){}

/* ---------- caixa de busca digitável (uma opção ou várias) ----------
 * htmlCombo({ id, opcoes: [{valor, texto}], valor: 'X' | ['X','Y'], multiplo, placeholder, aoMudar: 'nomeDaFuncao' })
 * valorCombo(id) → 'X' (uma) ou ['X','Y'] (várias) · definirCombo(id, valor)
 */
const COMBOS = {};
function htmlCombo(o){
  const valores = (Array.isArray(o.valor) ? o.valor : (o.valor ? [o.valor] : [])).filter(v => o.opcoes.some(x => x.valor === v));
  COMBOS[o.id] = { opcoes: o.opcoes, valores, multiplo: !!o.multiplo, aoMudar: o.aoMudar || null, ativo: -1, desabilitado: !!o.desabilitado };
  return `<div class="combo${o.multiplo ? ' combo-multi' : ''}${o.desabilitado ? ' combo-off' : ''}" id="${escapeAttr(o.id)}">
    <div class="combo-caixa"><span class="combo-chips"></span>
      <input type="text" class="combo-input" autocomplete="off" spellcheck="false" ${o.desabilitado ? 'disabled' : ''}
        placeholder="${escapeAttr(o.placeholder || (o.multiplo ? 'Digite para buscar e incluir…' : 'Digite para buscar…'))}"
        aria-label="${escapeAttr(o.placeholder || 'Buscar')}" role="combobox" aria-expanded="false"></div>
    <div class="combo-lista" role="listbox" hidden></div></div>`;
}
function textoOpcaoCombo(c, v){ const x = c.opcoes.find(o => o.valor === v); return x ? x.texto : v; }
// v6.43: a opção pode ter um texto curto para o chip (chip), além do texto da lista
function textoChipCombo(c, v){ const x = c.opcoes.find(o => o.valor === v); return x ? (x.chip || x.texto) : v; }
function pintarCombo(id){
  const el = document.getElementById(id), c = COMBOS[id];
  if(!el || !c) return;
  const inp = el.querySelector('.combo-input');
  if(c.multiplo){
    el.querySelector('.combo-chips').innerHTML = c.valores.map(v => `<span class="combo-chip" title="${escapeAttr(textoOpcaoCombo(c, v))}">${escapeHtml(textoChipCombo(c, v))}${c.desabilitado ? '' :
      `<button type="button" tabindex="-1" aria-label="Remover" data-remover="${escapeAttr(v)}">×</button>`}</span>`).join('');
    if(document.activeElement !== inp) inp.value = '';
  } else if(document.activeElement !== inp){
    inp.value = c.valores[0] ? textoOpcaoCombo(c, c.valores[0]) : '';
  }
}
function valorCombo(id){
  const c = COMBOS[id];
  if(!c) return null;
  return c.multiplo ? c.valores.slice() : (c.valores[0] || '');
}
function definirCombo(id, valor){
  const c = COMBOS[id];
  if(!c) return;
  c.valores = (Array.isArray(valor) ? valor : (valor ? [valor] : [])).filter(v => c.opcoes.some(x => x.valor === v));
  pintarCombo(id);
  if(c.aoMudar && typeof window[c.aoMudar] === 'function') window[c.aoMudar](id);
}
function filtrarCombo(id, abrir){
  const el = document.getElementById(id), c = COMBOS[id];
  if(!el || !c || c.desabilitado) return;
  const inp = el.querySelector('.combo-input'), lista = el.querySelector('.combo-lista');
  const termo = normalizarTexto(c.multiplo || inp.dataset.digitou ? inp.value : '');
  const itens = c.opcoes.filter(o => !(c.multiplo && c.valores.includes(o.valor))
    && (!termo || normalizarTexto(o.texto + ' ' + o.valor).includes(termo))).slice(0, 80);
  c.visiveis = itens;
  if(c.ativo >= itens.length) c.ativo = itens.length - 1;
  lista.innerHTML = itens.map((o, i) => `<div class="combo-op${i === c.ativo ? ' ativa' : ''}${!c.multiplo && c.valores[0] === o.valor ? ' escolhida' : ''}" role="option" data-valor="${escapeAttr(o.valor)}">${escapeHtml(o.texto)}</div>`).join('')
    || '<div class="combo-vazio">Nada encontrado</div>';
  if(abrir !== false){ lista.hidden = false; inp.setAttribute('aria-expanded', 'true'); }
}
function fecharCombo(id){
  const el = document.getElementById(id), c = COMBOS[id];
  if(!el || !c) return;
  el.querySelector('.combo-lista').hidden = true;
  const inp = el.querySelector('.combo-input');
  inp.setAttribute('aria-expanded', 'false'); delete inp.dataset.digitou; c.ativo = -1;
  pintarCombo(id);
}
function escolherCombo(id, valor){
  const c = COMBOS[id];
  if(!c) return;
  const inp = document.getElementById(id).querySelector('.combo-input');
  if(c.multiplo){ if(!c.valores.includes(valor)) c.valores.push(valor); inp.value = ''; delete inp.dataset.digitou; c.ativo = -1; filtrarCombo(id); pintarCombo(id); }
  else { c.valores = [valor]; delete inp.dataset.digitou; inp.value = textoOpcaoCombo(c, valor); fecharCombo(id); }
  marcarInvalido(id, false);
  if(c.aoMudar && typeof window[c.aoMudar] === 'function') window[c.aoMudar](id);
}
(function(){
  const comboDe = e => { const el = e.target.closest && e.target.closest('.combo'); return el && COMBOS[el.id] ? el : null; };
  document.addEventListener('focusin', e => {
    const el = comboDe(e); if(!el || !e.target.classList.contains('combo-input')) return;
    if(!COMBOS[el.id].multiplo) e.target.select();
    filtrarCombo(el.id);
  });
  document.addEventListener('input', e => {
    const el = comboDe(e); if(!el) return;
    e.target.dataset.digitou = '1'; COMBOS[el.id].ativo = 0; filtrarCombo(el.id);
  });
  document.addEventListener('mousedown', e => {
    const el = comboDe(e);
    document.querySelectorAll('.combo').forEach(x => { if(x !== el && COMBOS[x.id] && !x.querySelector('.combo-lista').hidden) fecharCombo(x.id); });
    if(!el) return;
    const op = e.target.closest('.combo-op'), rem = e.target.closest('[data-remover]');
    if(op){ e.preventDefault(); escolherCombo(el.id, op.dataset.valor); }
    else if(rem){
      e.preventDefault(); const c = COMBOS[el.id]; c.valores = c.valores.filter(v => v !== rem.dataset.remover); pintarCombo(el.id);
      if(c.aoMudar && typeof window[c.aoMudar] === 'function') window[c.aoMudar](el.id);
    } else if(e.target.closest('.combo-caixa') && !COMBOS[el.id].desabilitado){
      const inp = el.querySelector('.combo-input'); if(e.target !== inp){ e.preventDefault(); inp.focus(); }
    }
  });
  document.addEventListener('focusout', e => {
    const el = comboDe(e); if(!el) return;
    setTimeout(() => { if(!el.contains(document.activeElement)) fecharCombo(el.id); }, 120);
  });
  document.addEventListener('keydown', e => {
    const el = comboDe(e); if(!el || !e.target.classList.contains('combo-input')) return;
    const c = COMBOS[el.id], n = (c.visiveis || []).length;
    if(e.key === 'ArrowDown'){ e.preventDefault(); c.ativo = Math.min(n - 1, c.ativo + 1); filtrarCombo(el.id); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); c.ativo = Math.max(0, c.ativo - 1); filtrarCombo(el.id); }
    else if(e.key === 'Enter'){
      if(el.querySelector('.combo-lista').hidden) return;
      e.preventDefault();
      const alvo = (c.visiveis || [])[c.ativo >= 0 ? c.ativo : 0];
      if(alvo) escolherCombo(el.id, alvo.valor);
    } else if(e.key === 'Escape'){
      if(!el.querySelector('.combo-lista').hidden){ e.stopPropagation(); fecharCombo(el.id); }
    } else if(e.key === 'Backspace' && c.multiplo && !e.target.value && c.valores.length){
      c.valores.pop(); pintarCombo(el.id); filtrarCombo(el.id);
      if(c.aoMudar && typeof window[c.aoMudar] === 'function') window[c.aoMudar](el.id);
    }
  }, true);
})();
// depois de pôr o HTML na tela, desenha os valores iniciais de todos os combos
function iniciarCombos(raiz){ (raiz || document).querySelectorAll('.combo').forEach(el => pintarCombo(el.id)); }

/* ================= Seleção múltipla com caixas de marcar (v6.43) =================
 * Fechada, é igual a uma caixa de seleção comum (mesma altura, borda e seta) e mostra o que foi escolhido em texto
 * curto ("2, 3, 6, 7, 8"); nada marcado = o texto de "vazio" (ex.: "Todos"). Aberta, lista as opções com caixas de
 * marcar e os atalhos Marcar todos · Desmarcar todos. A escolha vale ao fechar (clique fora, Esc ou a própria caixa):
 * aoMudar(id) é chamado uma vez, se algo mudou. Para listas curtas; listas longas com busca continuam no htmlCombo.
 * htmlSelecaoMultipla({ id, opcoes: [{ valor, texto, chip? }], valor: [], aoMudar: 'nomeDaFuncao', vazio, rotulo, padrao: [] })
 * padrao: a escolha que não conta como filtro em uso no botão Filtro (ex.: o exercício em Ano do empenho). */
const SELMUL = {};
function htmlSelecaoMultipla(o){
  const valores = (o.valor || []).filter(v => o.opcoes.some(x => x.valor === v));
  SELMUL[o.id] = { opcoes: o.opcoes, valores, inicial: valores.slice(), aoMudar: o.aoMudar || null, vazio: o.vazio || 'Todos', padrao: (o.padrao || []).filter(v => o.opcoes.some(x => x.valor === v)) };
  const ops = o.opcoes.map(x => `<label class="checkbox-item smul-op"><input type="checkbox" value="${escapeAttr(x.valor)}"${valores.includes(x.valor) ? ' checked' : ''}> <span>${escapeHtml(x.texto)}</span></label>`).join('');
  return `<div class="smul" id="${escapeAttr(o.id)}">
    <button type="button" class="smul-btn" aria-haspopup="listbox" aria-expanded="false"${o.rotulo ? ` aria-label="${escapeAttr(o.rotulo)}"` : ''}><span class="smul-txt">${escapeHtml(textoSelecaoMultipla(o.id))}</span></button>
    <div class="smul-lista" role="listbox" aria-multiselectable="true" hidden>
      <div class="smul-atalhos"><button type="button" data-smul="todos">Marcar todos</button><span aria-hidden="true">·</span><button type="button" data-smul="nenhum">Desmarcar todos</button></div>
      ${ops}</div></div>`;
}
function textoSelecaoMultipla(id){
  const c = SELMUL[id]; if(!c) return '';
  if(!c.valores.length) return c.vazio;
  return c.opcoes.filter(x => c.valores.includes(x.valor)).map(x => x.chip || x.texto).join(', ');
}
const valorSelecaoMultipla = id => SELMUL[id] ? SELMUL[id].valores.slice() : [];
function fecharSelecaoMultipla(el){
  const lista = el.querySelector('.smul-lista'); if(!lista || lista.hidden) return;
  lista.hidden = true; el.classList.remove('aberta'); el.querySelector('.smul-btn').setAttribute('aria-expanded', 'false');
  const c = SELMUL[el.id];
  if(c && c.aoMudar && (c.valores.length !== c.inicial.length || c.valores.some(v => !c.inicial.includes(v)))){
    c.inicial = c.valores.slice();
    if(typeof window[c.aoMudar] === 'function') window[c.aoMudar](el.id);
  }
}
(function(){
  if(typeof document === 'undefined') return;
  const pintar = el => { const c = SELMUL[el.id]; el.querySelector('.smul-txt').textContent = textoSelecaoMultipla(el.id);
    el.querySelectorAll('.smul-op input').forEach(i => { i.checked = c.valores.includes(i.value); }); };
  document.addEventListener('click', e => {
    const el = e.target.closest('.smul');
    document.querySelectorAll('.smul.aberta').forEach(x => { if(x !== el) fecharSelecaoMultipla(x); });
    if(!el) return;
    const c = SELMUL[el.id]; if(!c) return;
    if(e.target.closest('.smul-btn')){
      const lista = el.querySelector('.smul-lista');
      if(lista.hidden){ lista.hidden = false; el.classList.add('aberta'); el.querySelector('.smul-btn').setAttribute('aria-expanded', 'true'); }
      else fecharSelecaoMultipla(el);
      return;
    }
    const at = e.target.closest('[data-smul]');
    if(at){ c.valores = at.dataset.smul === 'todos' ? c.opcoes.map(x => x.valor) : []; pintar(el); }
  });
  document.addEventListener('change', e => {
    const i = e.target.closest('.smul-op input'); if(!i) return;
    const el = i.closest('.smul'), c = SELMUL[el.id]; if(!c) return;
    c.valores = c.opcoes.map(x => x.valor).filter(v => v === i.value ? i.checked : c.valores.includes(v));
    pintar(el);
  });
  document.addEventListener('keydown', e => {
    if(e.key !== 'Escape') return;
    const el = document.querySelector('.smul.aberta'); if(!el) return;
    fecharSelecaoMultipla(el); el.querySelector('.smul-btn').focus(); e.stopPropagation();
  }, true);
})();
