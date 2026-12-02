/* ================= Visão · formatação comum =================
 * Funções que só transformam valores em texto ou HTML (datas, números, moeda, percentuais).
 */
const igData = iso => iso ? iso.split('-').reverse().join('/') : '—';
const igDataHora = d => d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const igNum = v => (Number(v) || 0).toLocaleString('pt-BR');
const igBRL = v => fmtBRL(Number(v) || 0);
const igCel = v => Math.abs(Number(v) || 0) < 0.005 ? '<span class="muted">—</span>' : fmtBRLCell(v);
const igPct = (a, b) => b > 0 ? `${(a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—';
const igDias = d => d == null ? '—' : `${Math.round(d)} ${Math.round(d) === 1 ? 'dia' : 'dias'}`;
// argumento seguro para um onclick com aspas simples
const jsArg = o => JSON.stringify(o).replace(/'/g, '\\u0027').replace(/</g, '\\u003c');
// opções de um <select> de ações
const opcoesAcoes = (acoes, sel) => acoes.map(a => `<option value="${a}"${a === sel ? ' selected' : ''}>${a} · ${escapeHtml((nomeAcao(a) || '').slice(0, 60))}</option>`).join('');
// trilha (breadcrumb): itens = [{ rotulo, onclick? }]; o último é a tela atual
const htmlTrilha = itens => itens.map((it, i) => {
  const ultimo = i === itens.length - 1;
  const el = ultimo ? `<span aria-current="page">${escapeHtml(it.rotulo)}</span>`
    : it.onclick ? `<a href="#" onclick="${it.onclick}; return false;">${escapeHtml(it.rotulo)}</a>` : `<span>${escapeHtml(it.rotulo)}</span>`;
  return el + (ultimo ? '' : '<span class="sep" aria-hidden="true">›</span>');
}).join('');
