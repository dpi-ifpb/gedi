/* ================= Dados básicos (pasta dados/base do repositório) =================
 * Unidades, UGRs, ações e origens ficam em arquivos JSON versionados no GitHub.
 * O administrador confere o arquivo com o cadastro e aplica o que quiser: novos registros
 * e/ou diferenças. Nada é apagado; cada gravação vai para o histórico.
 * No primeiro acesso de um administrador com o cadastro vazio, os registros novos são
 * criados automaticamente (instalação nova).
 */
const DADOS_BASE_ARQS = {
  unidades: { arquivo: 'unidades.json', lista: 'unidades', chave: 'codigo', rotulo: 'Unidades', campos: ['nome', 'tipo', 'ug', 'administradaPor', 'vigencia'] },
  ugrs:     { arquivo: 'ugrs.json',     lista: 'ugrs',     chave: 'codigo', rotulo: 'UGRs',     campos: ['nome', 'tipo', 'ug', 'unidade', 'vigencia'] },
  acoes:    { arquivo: 'acoes.json',    lista: 'acoes',    chave: 'codigo', rotulo: 'Ações do orçamento', campos: ['descricao'] },
  origens:  { arquivo: 'origens.json',  lista: 'origens',  chave: 'sigla',  rotulo: 'Origens',  campos: ['codigo'], soCriar: true },
};
let DADOS_BASE = null;       // { versao, unidades:[], ugrs:[], acoes:[], origens:[] } ou { erro }
let dadosBaseCarregando = false;

async function carregarDadosBasicos(){
  if(DADOS_BASE || dadosBaseCarregando) return;
  dadosBaseCarregando = true;
  try {
    const v = window.GEDI_VERSAO || Date.now();
    const out = { versao: '' };
    for(const [col, d] of Object.entries(DADOS_BASE_ARQS)){
      const r = await fetch(`dados/base/${d.arquivo}?v=${v}`, { cache: 'no-store' });
      if(!r.ok) throw new Error(`${d.arquivo} (${r.status})`);
      const j = await r.json();
      out[col] = Array.isArray(j[d.lista]) ? j[d.lista] : [];
      if(j.versao && j.versao > out.versao) out.versao = j.versao;
    }
    DADOS_BASE = out;
  } catch(e){ console.warn('Dados básicos:', e); DADOS_BASE = { erro: e.message || String(e) }; }
  dadosBaseCarregando = false;
  if(typeof renderTabelasApoio === 'function') renderTabelasApoio();
  instalarDadosBasicosSeVazio();
}

const normVig = v => (Array.isArray(v) ? v : []).map(p => ({ de: Number.isInteger(p && p.de) ? p.de : null, ate: Number.isInteger(p && p.ate) ? p.ate : null }));
const valorCampo = (campo, v) => campo === 'vigencia' ? JSON.stringify(normVig(v)) : String(v == null ? '' : v);
const textoCampo = (campo, v) => campo === 'vigencia' ? textoVigencia(normVig(v)) : (v === '' || v == null ? '—' : String(v));

// compara arquivo × cadastro: { col: { novos:[], diferentes:[{id, reg, campos:[{campo, de, para}]}], soNoBanco:[] } }
function compararDadosBasicos(){
  if(!DADOS_BASE || DADOS_BASE.erro) return null;
  const r = {};
  for(const [col, d] of Object.entries(DADOS_BASE_ARQS)){
    const banco = TABELAS[col] || [];
    const porId = new Map(banco.map(x => [x[d.chave], x]));
    const noArquivo = new Set();
    const res = { novos: [], diferentes: [], soNoBanco: [] };
    DADOS_BASE[col].forEach(reg => {
      const id = reg[d.chave]; noArquivo.add(id);
      const atual = porId.get(id);
      if(!atual){ res.novos.push(reg); return; }
      if(d.soCriar) return;
      const campos = d.campos.filter(c => c in reg && valorCampo(c, reg[c]) !== valorCampo(c, atual[c]))
        .map(c => ({ campo: c, de: atual[c], para: reg[c] }));
      if(campos.length) res.diferentes.push({ id, reg, campos });
    });
    banco.forEach(x => { if(!noArquivo.has(x[d.chave])) res.soNoBanco.push(x); });
    r[col] = res;
  }
  return r;
}
function resumoDadosBasicos(){
  if(!DADOS_BASE){ carregarDadosBasicos(); return null; }
  if(DADOS_BASE.erro) return { erro: DADOS_BASE.erro };
  const c = compararDadosBasicos(); if(!c) return null;
  const novos = Object.values(c).reduce((s, x) => s + x.novos.length, 0);
  const diferentes = Object.values(c).reduce((s, x) => s + x.diferentes.length, 0);
  return { versao: DADOS_BASE.versao, novos, diferentes, total: novos + diferentes };
}

// registro do arquivo → dados gravados no banco
function dadosDoRegistro(col, reg, novo){
  const d = DADOS_BASE_ARQS[col];
  const dados = {};
  d.campos.forEach(c => { if(c in reg) dados[c] = c === 'vigencia' ? normVig(reg[c]) : (reg[c] == null ? '' : reg[c]); });
  if(novo) dados.ativo = true;
  return dados;
}
function operacoesDadosBasicos(comp, incluirNovos, incluirDiferentes){
  const ops = [];
  // ordem: unidades antes das UGRs (UGR aponta para unidade)
  ['unidades', 'origens', 'acoes', 'ugrs'].forEach(col => {
    const c = comp[col], d = DADOS_BASE_ARQS[col];
    if(incluirNovos) c.novos.forEach(reg => ops.push({ colecao: col, id: reg[d.chave], dados: dadosDoRegistro(col, reg, true), novo: true }));
    if(incluirDiferentes) c.diferentes.forEach(x => {
      const dados = {}; x.campos.forEach(f => { dados[f.campo] = f.campo === 'vigencia' ? normVig(f.para) : (f.para == null ? '' : f.para); });
      ops.push({ colecao: col, id: x.id, dados, novo: false });
    });
  });
  return ops;
}

function abrirConferenciaDadosBasicos(){
  const comp = compararDadosBasicos();
  if(!comp){ mostrarToast('Os dados básicos ainda não foram lidos.', true); return; }
  const secao = (col) => {
    const d = DADOS_BASE_ARQS[col], c = comp[col];
    const nomeDe = reg => reg.nome || reg.descricao || reg.codigo || '';
    const novos = c.novos.map(reg => `<tr><td class="id-cell">${escapeHtml(reg[d.chave])}</td><td>${escapeHtml(nomeDe(reg))}</td><td>${d.campos.filter(f => f !== 'nome' && f !== 'descricao' && reg[f] !== undefined && reg[f] !== '').map(f => `${f === 'vigencia' ? 'no IFPB' : f}: ${escapeHtml(textoCampo(f, reg[f]))}`).join(' · ') || '—'}</td></tr>`).join('');
    const difs = c.diferentes.map(x => `<tr><td class="id-cell">${escapeHtml(x.id)}</td><td>${escapeHtml(nomeDe(x.reg))}</td><td>${x.campos.map(f => `<div><b>${f.campo === 'vigencia' ? 'no IFPB' : f.campo}</b>: ${escapeHtml(textoCampo(f.campo, f.de))} → ${escapeHtml(textoCampo(f.campo, f.para))}</div>`).join('')}</td></tr>`).join('');
    return `<div class="bloco-drawer"><h4>${d.rotulo}</h4>
      <p class="form-nota">${c.novos.length} novo(s) · ${c.diferentes.length} com diferença · ${c.soNoBanco.length} só no cadastro (não são alterados)${d.soCriar ? ' · origens só são criadas, nunca alteradas (o código faz parte dos IDs)' : ''}</p>
      ${novos ? `<div class="panel"><table class="tabela-cartoes"><thead><tr><th>Novo</th><th>Nome</th><th>Dados</th></tr></thead><tbody>${novos}</tbody></table></div>` : ''}
      ${difs ? `<div class="panel"><table class="tabela-cartoes"><thead><tr><th>Diferente</th><th>Nome</th><th>Cadastro → arquivo</th></tr></thead><tbody>${difs}</tbody></table></div>` : ''}
    </div>`;
  };
  const r = resumoDadosBasicos();
  abrirFormModal({
    titulo: 'Conferir dados básicos',
    descricao: `Arquivos da pasta dados/base do repositório · versão ${DADOS_BASE.versao}`,
    corpo: `
      <p class="form-nota">Compara os arquivos do repositório com o cadastro. Escolha o que aplicar: nada é apagado, e cada gravação fica no histórico. Para mudar os dados básicos, edite os arquivos no GitHub e publique; depois, volte aqui.</p>
      <div class="form-grid">
        <label class="checkbox-item"><input type="checkbox" id="dbNovos" ${r.novos ? 'checked' : 'disabled'}> Criar os ${r.novos} registro(s) novo(s)</label>
        <label class="checkbox-item"><input type="checkbox" id="dbDifs" ${r.diferentes ? '' : 'disabled'}> Aplicar as ${r.diferentes} diferença(s) (o arquivo prevalece sobre o cadastro)</label>
      </div>
      ${Object.keys(DADOS_BASE_ARQS).map(secao).join('')}`,
    textoSalvar: 'Aplicar',
    aoSalvar: r.total ? async () => {
      const ops = operacoesDadosBasicos(comp, document.getElementById('dbNovos').checked, document.getElementById('dbDifs').checked);
      if(!ops.length) throw new Error('Marque o que deve ser aplicado.');
      const f = await Repo.aplicarDadosBasicos(ops);
      if(f.erros.length) throw new Error(`Aplicado em parte (${f.criados} criados, ${f.alterados} alterados). Falharam: ${f.erros.join('; ')}`);
      fecharFormModal();
      mostrarToast(`Dados básicos aplicados: ${f.criados} criado(s), ${f.alterados} alterado(s).`);
    } : null,
  });
}

// instalação nova: cadastro vazio → cria tudo do arquivo, sem perguntar
let dadosBaseInstalados = false;
async function instalarDadosBasicosSeVazio(){
  if(dadosBaseInstalados || !temPerfil(P_ADMIN) || !DADOS_BASE || DADOS_BASE.erro) return;
  if(!['unidades', 'origens', 'acoes', 'ugrs'].every(c => TABELAS_CARREGADAS[c])) return;
  if(TABELAS.unidades.length || TABELAS.origens.length || TABELAS.acoes.length) { dadosBaseInstalados = true; return; }
  dadosBaseInstalados = true;
  const f = await Repo.aplicarDadosBasicos(operacoesDadosBasicos(compararDadosBasicos(), true, false));
  mostrarToast(`Cadastro inicial criado a partir dos dados básicos: ${f.criados} registro(s).`, !!f.erros.length);
}
aoMudarDadosRegistrar(['unidades', 'ugrs', 'origens', 'acoes'], () => { if(temPerfil(P_ADMIN)){ if(!DADOS_BASE) carregarDadosBasicos(); else instalarDadosBasicosSeVazio(); } });
