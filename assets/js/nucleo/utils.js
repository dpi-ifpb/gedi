/* ================= Utilidades ================= */
function fmtBRL(v){
  return v.toLocaleString('pt-BR', {style:'currency', currency:'BRL'});
}

/* Para células de tabela: símbolo R$ à esquerda, valor alinhado à direita */
function fmtBRLCell(v){
  const num = v.toLocaleString('pt-BR', {minimumFractionDigits:2, maximumFractionDigits:2});
  return `<span class="cur-cell"><span class="cur-sym">R$</span><span class="cur-val">${num}</span></span>`;
}

/*
 * O export CSV/gviz do Google Sheets não envia cabeçalho CORS, então fetch()
 * é bloqueado pelo navegador. A saída é carregar a resposta via <script> (JSONP),
 * que não passa pela checagem de CORS — é a forma padrão de ler uma planilha
 * pública direto do navegador sem backend.
 */
function fetchGvizTable(sheetId, gid, headersCount){
  headersCount = headersCount === undefined ? 1 : headersCount;
  return new Promise((resolve, reject) => {
    const cbName = 'gvizCb_' + Math.random().toString(36).slice(2);
    const timeoutId = setTimeout(() => {
      cleanup();
      reject(new Error('Tempo esgotado ao contatar a planilha. Verifique sua conexão e tente novamente.'));
    }, 15000);

    function cleanup(){
      clearTimeout(timeoutId);
      delete window[cbName];
      if(script.parentNode) script.parentNode.removeChild(script);
    }

    window[cbName] = function(resp){
      cleanup();
      if(!resp || !resp.table) { reject(new Error('A planilha respondeu, mas em um formato inesperado.')); return; }
      resolve(resp.table);
    };

    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?gid=${gid}&headers=${headersCount}&tqx=out:json;responseHandler:${cbName}`;
    const script = document.createElement('script');
    script.src = url;
    script.onerror = () => { cleanup(); reject(new Error('Não foi possível carregar os dados da planilha. Confirme se ela está compartilhada como "Qualquer pessoa com o link pode visualizar".')); };
    document.body.appendChild(script);
  });
}

function cellText(row, i){
  if(i < 0 || !row.c || !row.c[i]) return '';
  const c = row.c[i];
  if(c.f !== undefined && c.f !== null) return String(c.f).trim();
  if(c.v !== undefined && c.v !== null) return String(c.v).trim();
  return '';
}

function cellNumber(row, i){
  if(i < 0 || !row.c || !row.c[i]) return 0;
  const c = row.c[i];
  const n = typeof c.v === 'number' ? c.v : parseFloat(c.v);
  return isNaN(n) ? 0 : n;
}

function toTitleCasePt(s){
  // remove o prefixo "Avançado" (não usado nas demais telas — padroniza a nomenclatura)
  const semPrefixo = s.trim().replace(/^avan[çc]ado\s+/i, '');
  const minusculas = ['de','da','do','das','dos','e'];
  const siglas = ['jp']; // mantém sigla em maiúsculas (ex.: "JP" em "JP Zona Sul")
  const titulo = semPrefixo.toLowerCase().split(' ').map((w,i) => {
    if(siglas.includes(w)) return w.toUpperCase();
    if(i > 0 && minusculas.includes(w)) return w;
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join(' ');
  return normalizeUnitName(titulo);
}

// Padroniza variações de nome para a grafia única usada em todo o painel.
function normalizeUnitName(nome){
  if(/^jp\s+zona\s+sul$/i.test(nome) || /^jo[aã]o\s+pessoa\s+zona\s+sul$/i.test(nome)){
    return 'João Pessoa ZS';
  }
  return nome;
}

async function refreshExtraData(){
  const btn = document.getElementById('refreshBtnExtra');
  if(btn) btn.classList.add('spinning');
  try{
    EXTRA_ORC_DATA = await loadExtraData();
    extraLastError = null;
  } catch(e){
    extraLastError = e.message || 'Erro ao carregar a planilha.';
  }
  if(btn) btn.classList.remove('spinning');
  updateExtraPill();
  if(extraLastError){
    document.getElementById('contentExtra').innerHTML = `
      <div class="state-box">
        <h3>Não foi possível carregar os dados</h3>
        <p>${extraLastError}</p>
        <p style="margin-top:14px;">Confirme se a planilha está compartilhada como "Qualquer pessoa com o link pode visualizar" e clique em Atualizar.</p>
      </div>`;
  } else {
    renderExtraTable();
  }
}

function uniqueSorted(itens, keyFn){
  const set = new Set(itens.map(keyFn).map(v => (v||'').trim()).filter(v => v!==''));
  return [...set].sort((a,b) => a.localeCompare(b,'pt-BR'));
}

// "- Institucional -" deve sempre aparecer primeiro nas listas de Unidade (não uma unidade de
// campus como as demais). Usar depois de uniqueSorted() para as listas de unidade especificamente.
const UNIDADE_INSTITUCIONAL = '- Institucional -';
function sortUnidadesList(list){
  if(!list.includes(UNIDADE_INSTITUCIONAL)) return list;
  return [UNIDADE_INSTITUCIONAL, ...list.filter(u => u !== UNIDADE_INSTITUCIONAL)];
}

function escapeAttr(s){
  return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;');
}
function escapeHtml(s){
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

const INDICATOR_KEYS = ['rap', 'iea', 'tecnico', 'formacao', 'eja'];
const INDICATOR_LABELS = ['RAP', 'IEA', 'Técnico', 'Formação', 'EJA'];

function parseIndicatorValue(vStr){
  if(vStr === undefined || vStr === null) return 0;
  const n = parseFloat(String(vStr).replace('%','').replace(',','.'));
  return isNaN(n) ? 0 : n;
}

const fmtInt = v => Math.round(v).toLocaleString('pt-BR');
const fmtMoneyShort = v => v.toLocaleString('pt-BR', {style:'currency', currency:'BRL', maximumFractionDigits:0});

/* ================= Nome das unidades (projeto gráfico) =================
   Em todas as tabelas, a unidade aparece pelo nome curto do cadastro: "Areia", não "Campus Areia" nem
   "Campus Avançado Areia" (nem "IFPB - …", "UGR - Campus …"). Para nomes vindos de planilhas, do SUAP e de outras fontes. */
function nomeUnidadeCurto(nome){
  return String(nome == null ? '' : nome).trim()
    .replace(/^(UGR\s*-\s*)?(IFPB\s*[-–·]\s*)?(Campus\s+(Avan[çc]ado\s+)?)?/i, '').trim() || String(nome || '');
}

/* ================= Componente: dropdown de múltipla seleção =================
   Usado por várias telas (Funções Gratificadas, Série Histórica, Formação do
   Orçamento) — fica aqui em utils.js por ser um componente de UI genérico, sem
   relação com nenhuma tela específica. Fica fechado como um <select> comum;
   ao clicar, abre um painel com checkboxes permitindo marcar vários itens
   ao mesmo tempo. */
function renderMultiSelect(idPrefix, options, selecionados, onChangeFnName){
  const labelsSelecionados = options.filter(o => selecionados.includes(o.value)).map(o => o.label);
  const textoTrigger = selecionados.length === 0
    ? 'Todas'
    : (selecionados.length === 1 ? labelsSelecionados[0] : `${selecionados.length} selecionadas`);
  const itens = options.map(o => {
    const checked = selecionados.includes(o.value) ? 'checked' : '';
    return `<label class="checkbox-item"><input type="checkbox" value="${String(o.value).replace(/"/g,'&quot;')}" ${checked} onchange="${onChangeFnName}(this)"> ${o.label}</label>`;
  }).join('');
  return `
    <div class="multiselect" id="${idPrefix}Wrap">
      <button type="button" class="multiselect-trigger" onclick="toggleMultiselect('${idPrefix}Wrap', event)">
        <span id="${idPrefix}TriggerText">${textoTrigger}</span><span class="multiselect-arrow">▾</span>
      </button>
      <div class="multiselect-panel" onclick="event.stopPropagation()">${itens}</div>
    </div>`;
}

function toggleMultiselect(wrapId, evt){
  if(evt) evt.stopPropagation();
  document.querySelectorAll('.multiselect.open').forEach(w => { if(w.id !== wrapId) w.classList.remove('open'); });
  document.getElementById(wrapId).classList.toggle('open');
}
if(typeof window !== 'undefined'){
  document.addEventListener('click', () => {
    document.querySelectorAll('.multiselect.open').forEach(w => w.classList.remove('open'));
  });
}

function atualizarTriggerMultiselect(idPrefix, options, selecionados){
  const labelsSelecionados = options.filter(o => selecionados.includes(o.value)).map(o => o.label);
  const texto = selecionados.length === 0
    ? 'Todas'
    : (selecionados.length === 1 ? labelsSelecionados[0] : `${selecionados.length} selecionadas`);
  const el = document.getElementById(idPrefix + 'TriggerText');
  if(el) el.textContent = texto;
}


/* baixa um arquivo gerado na página (ex.: exportação em CSV) */
function baixarArquivo(nome, conteudo, tipo){
  // conteúdo em base64 (planilhas do serviço de exportação): { base64 }
  if(conteudo && typeof conteudo === 'object' && typeof conteudo.base64 === 'string'){
    const bin = atob(conteudo.base64), bytes = new Uint8Array(bin.length);
    for(let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    conteudo = new Blob([bytes], { type: tipo || 'application/octet-stream' });
  }
  const blob = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo || 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------- capitalização dos textos importados (v6.22) ----------
 * Os sistemas de origem (Tesouro Gerencial, ObrasGov) mandam nomes e descrições em CAIXA ALTA e sem acentos. Na tela,
 * o GEDI mostra cada palavra com inicial maiúscula, menos as ligações (de, da, do, e…), com siglas mantidas e os
 * acentos mais comuns devolvidos (capitalizarNome, em visao/comum.js) — nos nomes (favorecido, ação, UG, natureza,
 * fonte, plano orçamentário…) e nos textos (observação da OB, descrição do empenho, observação da NC). Texto que já
 * tem minúsculas fica como está. Só a exibição muda: o que fica gravado, o que é conferido na importação e o que é
 * exportado continua como veio. */
const emCaixaAlta = s => typeof s === 'string' && /[A-ZÀ-Þ]/.test(s) && !/[a-zß-ÿ]/.test(s);
const capitalizarImportado = s => emCaixaAlta(s) ? capitalizarNome(s) : s;
const CAMPOS_TEXTO_TG = new Set(['favorecido', 'obs', 'observacao', 'descricao']);
// linhas do Tesouro Gerencial na tela (altera as linhas recebidas e as devolve)
function capitalizarLinhasTG(linhas){
  (linhas || []).forEach(l => {
    for(const k in l) if((CAMPOS_TEXTO_TG.has(k) || k.endsWith('Nome')) && emCaixaAlta(l[k])) l[k] = capitalizarNome(l[k]);
  });
  return linhas;
}
// obras do ObrasGov na tela
function capitalizarObra(o){
  if(!o) return o;
  ['nome', 'descricao', 'endereco', 'municipio', 'natureza', 'especie'].forEach(k => { o[k] = capitalizarImportado(o[k]); });
  (o.contratos || []).forEach(c => { c.fornecedor = capitalizarImportado(c.fornecedor); });
  (o.fontes || []).forEach(f => { f.fonte = capitalizarImportado(f.fonte); });
  return o;
}
