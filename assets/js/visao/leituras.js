/* =====================================================================
 * Leituras do banco (v6.31) — visão
 * ===================================================================== */
// nome de uma tela do menu pelo id da página
function nomeTelaLeituras(id){
  if(id === 'importacao_automatica') return 'Importação automática (Apps Script)';
  for(const m of (typeof MODULOS !== 'undefined' ? MODULOS : [])) for(const t of (m.telas || [])) if(t.pagina === id) return `${t.nome} · ${m.titulo}`;
  return { sobre: 'Início', inicio: 'Início', ajuda: 'Perguntas frequentes' }[id] || id;
}
// vm = { r (resumoLeituras), periodo, por ('col' | 'tela' | 'pessoa'), sessao, pendente }
// uma tabela só, no cartão com filtro: Período (hoje por padrão) e Ver por (coleção, tela ou pessoa); linha de total no fim
const LEIT_POR = { col: ['Coleção', nomeColecao], tela: ['Tela', k => nomeTelaLeituras(k)], pessoa: ['Pessoa', k => k] };
function htmlLeituras(vm){
  const { r, periodo, por } = vm;
  const opPer = [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['7dias', 'Últimos 7 dias']]
    .map(([k, t]) => `<option value="${k}"${periodo === k ? ' selected' : ''}>${t}</option>`).join('');
  const opPor = [['col', 'Coleção'], ['tela', 'Tela'], ['pessoa', 'Pessoa']]
    .map(([k, t]) => `<option value="${k}"${por === k ? ' selected' : ''}>${t}</option>`).join('');
  const n = v => Number(v || 0).toLocaleString('pt-BR');
  const pct = v => `${(v * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  const [cab, nome] = LEIT_POR[por] || LEIT_POR.col;
  const itens = r[por] || [];
  const periodoTxt = r.de === r.ate ? igDataLeit(r.de) : `${igDataLeit(r.de)} a ${igDataLeit(r.ate)}`;
  return `
    <div class="filter-bar">
      <div class="filter-field"><label for="leitPer">Período</label><select id="leitPer" onchange="leitPeriodo(this.value)">${opPer}</select></div>
      <div class="filter-field"><label for="leitPor">Ver por</label><select id="leitPor" onchange="leitPor(this.value)">${opPor}</select></div>
    </div>
    <div class="result-count">${n(r.total)} leitura(s) em ${periodoTxt}${periodo === 'hoje' ? ` · ${pct(r.pctHoje)} do limite diário de ${n(LIMITE_LEITURAS_DIA)}` : ''}</div>
    <div class="panel"><table class="ig-docs leit-tab sem-paginacao">
      <thead><tr><th>${cab}</th><th class="num th-center">Leituras</th><th class="num th-center">% do período</th></tr></thead>
      <tbody>${itens.map(x => `<tr><td>${escapeHtml(nome(x.k))}</td><td class="num">${n(x.n)}</td><td class="num">${pct(x.pct)}</td></tr>`).join('')
        || '<tr><td colspan="3" class="muted" style="padding:20px 26px;">Nenhuma leitura registrada no período.</td></tr>'}</tbody>
      <tfoot><tr><td><b>Total</b></td><td class="num"><b>${n(r.total)}</b></td><td class="num"><b>${r.total ? '100%' : '—'}</b></td></tr></tfoot>
    </table></div>
    <p class="form-nota ig-nota">Cada navegador conta os documentos que lê (consulta: os devolvidos, no mínimo 1; escuta: a primeira resposta e depois as mudanças) e envia a soma a cada 5 minutos e ao sair da aba; a importação automática registra as dela a cada execução. O painel do Firebase conta também as leituras que as regras de acesso fazem e as de quem ainda não enviou; por isso tende a mostrar um pouco mais. Este navegador: ${n(vm.sessao)} leitura(s) desde que a página abriu, ${n(vm.pendente)} ainda a enviar. <a href="#" onclick="leitAtualizar(); return false;">Atualizar</a></p>`;
}
const igDataLeit = iso => iso ? iso.split('-').reverse().join('/') : '';
