/* =====================================================================
 * Leituras do banco (v6.31) — visão
 * ===================================================================== */
// nome de uma tela do menu pelo id da página
function nomeTelaLeituras(id){
  if(id === 'importacao_automatica') return 'Importação automática (Apps Script)';
  for(const m of (typeof MODULOS !== 'undefined' ? MODULOS : [])) for(const t of (m.telas || [])) if(t.pagina === id) return `${t.nome} · ${m.titulo}`;
  return { sobre: 'Início', inicio: 'Início', ajuda: 'Perguntas frequentes' }[id] || id;
}
// vm = { r (resumoLeituras), periodo, sessao (deste navegador), pendente, carregando, erro }
function htmlLeituras(vm){
  const { r, periodo } = vm;
  const opPer = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['7dias', 'Últimos 7 dias']]
    .map(([k, t]) => `<option value="${k}"${periodo === k ? ' selected' : ''}>${t}</option>`).join('');
  const n = v => Number(v || 0).toLocaleString('pt-BR');
  const pct = v => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  const tabela = (titulo, cab, itens, nome) => `
    <h2 class="titulo-n2">${titulo}</h2>
    <div class="panel"><table class="ig-docs leit-tab">
      <thead><tr><th>${cab}</th><th class="num th-center">Leituras</th><th class="num th-center">% do período</th></tr></thead>
      <tbody>${itens.map(x => `<tr><td>${escapeHtml(nome(x.k))}</td><td class="num">${n(x.n)}</td><td class="num">${pct(x.pct)}</td></tr>`).join('')
        || '<tr><td colspan="3" class="muted" style="padding:20px 26px;">Nenhuma leitura registrada no período.</td></tr>'}</tbody>
    </table></div>`;
  const maior = r.col[0];
  return `
    <div class="filter-bar filtro-fixo leit-filtros">
      <div class="filter-field"><label for="leitPer">Período</label><select id="leitPer" onchange="leitPeriodo(this.value)">${opPer}</select></div>
      <button type="button" class="acao-btn secundario" onclick="leitAtualizar()">Atualizar</button>
    </div>
    <div class="kpi-row pan-kpis">
      <div class="kpi-card"><div class="kpi-label">Leituras no período</div><div class="kpi-value">${n(r.total)}</div><div class="kpi-sub">${r.de === r.ate ? igDataLeit(r.de) : `${igDataLeit(r.de)} a ${igDataLeit(r.ate)}`}</div></div>
      <div class="kpi-card"><div class="kpi-label">Hoje, do limite diário</div><div class="kpi-value">${pct(r.pctHoje)}</div><div class="kpi-sub">${n(r.hoje)} de ${n(LIMITE_LEITURAS_DIA)}</div></div>
      <div class="kpi-card"><div class="kpi-label">O que mais leu</div><div class="kpi-value leit-maior">${maior ? escapeHtml(nomeColecao(maior.k)) : '—'}</div><div class="kpi-sub">${maior ? `${n(maior.n)} · ${pct(maior.pct)}` : ''}</div></div>
    </div>
    ${tabela('Por coleção', 'Coleção', r.col, nomeColecao)}
    ${tabela('Por tela', 'Tela', r.tela, nomeTelaLeituras)}
    ${tabela('Por pessoa', 'Pessoa', r.pessoa, k => k)}
    <p class="form-nota ig-nota">Cada navegador conta os documentos que lê (consulta: os devolvidos, no mínimo 1; escuta: a primeira resposta e depois as mudanças) e envia a soma a cada 5 minutos e ao sair da aba; a importação automática registra as dela a cada execução. O painel do Firebase conta também as leituras que as regras de acesso fazem (conferir o cadastro de quem lê) e as de quem ainda não enviou; por isso tende a mostrar um pouco mais. Este navegador: ${n(vm.sessao)} leitura(s) desde que a página abriu, ${n(vm.pendente)} ainda a enviar.</p>`;
}
const igDataLeit = iso => iso ? iso.split('-').reverse().join('/') : '';
