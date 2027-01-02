/* ================= Navegação =================
 * As telas e o menu lateral vêm do registro de módulos (MODULOS, em config.js).
 */
const PAGES = MODULOS.flatMap(m => m.telas.map(t => t.pagina));
const idNav = p => 'nav' + p.charAt(0).toUpperCase() + p.slice(1);
let paginaAtual = 'sobre';

// monta o menu com os módulos e telas que os perfis do usuário liberam
// Todo agrupador minimiza (esconde as telas do módulo) e expande pela seta. Por padrão, com mais de dois módulos
// no menu, eles vêm fechados; com até dois, abertos. O que a pessoa abre ou fecha fica neste navegador.
// Fechado, o módulo ainda mostra a tela aberta, se ela for dele, e um ponto quando alguma tela tem aviso.
const CHAVE_MENU_MIN = 'gedi.menuModulos';
function escolhasDoMenu(){ try { return JSON.parse(localStorage.getItem(CHAVE_MENU_MIN) || '{}') || {}; } catch(e){ return {}; } }
let MENU_FECHADO_PADRAO = false;
const moduloFechado = id => { const c = escolhasDoMenu(); return id in c ? c[id] === 'fechado' : MENU_FECHADO_PADRAO; };
function alternarModulo(id){
  const fechar = !moduloFechado(id), c = escolhasDoMenu();
  c[id] = fechar ? 'fechado' : 'aberto';
  try { localStorage.setItem(CHAVE_MENU_MIN, JSON.stringify(c)); } catch(e){}
  const el = document.querySelector(`.nav-modulo[data-modulo="${id}"]`);
  if(el){ el.classList.toggle('min', fechar); const b = el.querySelector('.nav-section-toggle'); if(b) b.setAttribute('aria-expanded', String(!fechar)); }
}
const ICONE_SETA_MENU = '<svg class="nav-seta" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
function montarMenu(){
  const nav = document.getElementById('railNav');
  if(!nav) return;
  const visiveis = MODULOS.map(m => ({ m, telas: m.telas.filter(t => !t.oculta && podeVerPagina(t.pagina)) })).filter(x => x.telas.length);
  MENU_FECHADO_PADRAO = visiveis.filter(x => x.m.titulo).length > 2;
  nav.innerHTML = visiveis.map(({ m, telas }) => {
    const pode = !!m.titulo, fechado = pode && moduloFechado(m.id);
    return `<div class="nav-modulo${fechado ? ' min' : ''}" data-modulo="${m.id}">
      ${!m.titulo ? '' : pode
        ? `<button type="button" class="nav-section-label nav-section-toggle" aria-expanded="${!fechado}" onclick="alternarModulo('${m.id}')" title="Minimizar ou expandir ${escapeAttr(m.titulo)}"><span>${m.titulo}</span><i class="nav-alerta" title="Há avisos neste módulo"></i>${ICONE_SETA_MENU}</button>`
        : `<div class="nav-section-label">${m.titulo}</div>`}
      ${telas.map(t => `<button type="button" class="nav-item" id="${idNav(t.pagina)}" onclick="switchPage('${t.pagina}')" title="${t.nome}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONES_MENU[t.icone] || ''}"/></svg>
        <span class="nav-label">${t.nome}</span>
        ${t.contador ? `<span class="nav-badge" id="${t.contador}" style="display:none;"></span>` : ''}
      </button>`).join('')}
    </div>`;
  }).join('');
  marcarMenuAtivo();
  // o menu novo nasce com os contadores ocultos: refaz o de Demandas (e o ponto do módulo minimizado)
  if(typeof atualizarContadorPendencias === 'function'){ try { atualizarContadorPendencias(); } catch(e){} }
  ligarSetaRolar(nav, document.getElementById('setaMenu'));
}

/* seta "rolar para baixo": aparece enquanto houver conteúdo abaixo na área que rola.
 * area = elemento que rola (ou null para a página); alvo(): elemento a mostrar ao clicar (opcional);
 * falta(): diz se ainda há o que ver abaixo (padrão: fim da rolagem da área) */
function ligarSetaRolar(area, botao, opcoes){
  if(!area || !botao || botao.dataset.ligada) return;
  botao.dataset.ligada = '1';
  const o = opcoes || {};
  const falta = o.falta || (() => area.scrollTop + area.clientHeight < area.scrollHeight - 8);
  const atualizar = () => { botao.hidden = !falta(); };
  area.addEventListener('scroll', atualizar, { passive: true });
  window.addEventListener('resize', atualizar);
  if(typeof ResizeObserver === 'function') new ResizeObserver(atualizar).observe(area);
  if(typeof MutationObserver === 'function') new MutationObserver(atualizar).observe(area, { childList: true, subtree: true });
  botao.addEventListener('click', () => {
    if(o.alvo){ const a = o.alvo(); if(a) a.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else area.scrollBy({ top: Math.max(120, area.clientHeight * 0.7), behavior: 'smooth' });
  });
  atualizar();
  setTimeout(atualizar, 400);
}
// na entrada em pé, a seta leva ao login enquanto ele estiver abaixo da tela
(function(){
  const gate = document.getElementById('authGate'), seta = document.getElementById('setaEntrada');
  const botao = gate && gate.querySelector('.auth-google-btn');
  if(gate && seta && botao) ligarSetaRolar(gate, seta, {
    alvo: () => gate.querySelector('.entrada-forma'),
    falta: () => botao.getBoundingClientRect().bottom > window.innerHeight - 8,
  });
})();
function marcarMenuAtivo(){
  // v6.50: um detalhe aberto a partir de outra tela (ex.: empenho de um contrato) mantém marcada a tela de origem
  const ativa = typeof menuDeOrigem === 'function' ? (menuDeOrigem() || paginaAtual) : paginaAtual;
  PAGES.forEach(p => { const n = document.getElementById(idNav(p)); if(n) n.classList.toggle('active', p === ativa); });
}
// altura da faixa do topo (fixa): a barra da trilha fica presa logo abaixo dela
function alturaDaFaixa(){
  const f = document.querySelector('.faixa');
  if(f) document.documentElement.style.setProperty('--faixa-altura', f.offsetHeight + 'px');
}
window.addEventListener('resize', () => alturaDaFaixa());
// trilha (breadcrumb) acima do título da tela: módulo › tela › … Só aparece quando há itens além da tela
// (a tela de entrada do módulo não precisa). raizOnclick: código do clique que volta à tela.
// prefixo (v6.50): a trilha da tela de origem, quando o item foi aberto a partir dela (substitui módulo › tela)
function definirTrilha(pagina, raizOnclick, itens, prefixo){
  const pg = document.getElementById(`page-${pagina}`), esq = pg && pg.querySelector('.topbar-left');
  if(!esq) return;
  // v6.53: a trilha é uma barra própria, antes do .topbar, que fica presa logo abaixo da faixa do topo ao rolar
  let nav = pg.querySelector('.trilha');
  if(!nav){ nav = document.createElement('nav'); nav.className = 'trilha'; nav.setAttribute('aria-label', 'Você está em'); }
  const topo = esq.closest('.topbar');
  if(nav.nextElementSibling !== topo) topo.parentNode.insertBefore(nav, topo);
  alturaDaFaixa();
  const m = MODULO_DA_PAGINA[pagina], t = TELA_DA_PAGINA[pagina];
  const tem = itens && itens.length;
  nav.hidden = !tem;
  nav.innerHTML = tem ? htmlTrilha([...(prefixo && prefixo.length ? prefixo : [...(m && m.titulo ? [{ rotulo: m.titulo }] : []), { rotulo: t ? t.nome : pagina, onclick: raizOnclick }]), ...itens]) : '';
  // v6.41: no detalhe, o título é o do item aberto (ex.: "Empenho 2026NE000043"); ao voltar, o da tela
  const h1 = esq.querySelector('h1');
  if(h1){
    if(h1.dataset.titulo == null) h1.dataset.titulo = h1.textContent;
    const ult = tem ? itens[itens.length - 1] : null;
    h1.textContent = ult && ult.titulo ? ult.titulo : h1.dataset.titulo;
    // v6.41: link discreto logo após o título (ex.: "Portal da Transparência ↗" no detalhe do empenho)
    let ln = h1.nextElementSibling && h1.nextElementSibling.classList.contains('titulo-link') ? h1.nextElementSibling : null;
    const lk = ult && ult.link && ult.link.href ? ult.link : null;
    // v6.42.2: título e link na mesma linha (.titulo-linha), o link alinhado pela base do título
    if(lk){
      if(!h1.parentElement.classList.contains('titulo-linha')){ const w = document.createElement('div'); w.className = 'titulo-linha'; h1.insertAdjacentElement('beforebegin', w); w.appendChild(h1); }
      if(!ln){ ln = document.createElement('a'); ln.className = 'titulo-link'; ln.target = '_blank'; ln.rel = 'noopener'; h1.insertAdjacentElement('afterend', ln); }
      ln.href = lk.href; ln.textContent = lk.texto + ' ↗'; ln.title = lk.dica || '';
    } else if(ln) ln.remove();
  }
}
// faixa do topo: só o módulo (a tela já está no título)
function atualizarFaixa(){
  const pg = (typeof menuDeOrigem === 'function' && menuDeOrigem()) || paginaAtual;   // v6.50: o módulo da tela de origem
  const m = MODULO_DA_PAGINA[pg], t = TELA_DA_PAGINA[pg];
  const el = document.getElementById('faixaModulo');
  if(el) el.textContent = m && m.titulo ? m.titulo : (t ? t.nome : '');
  if(typeof desenharSeletorExercicio === 'function') desenharSeletorExercicio();
}

function switchPage(page){
  if(!podeVerPagina(page)) page = 'sobre';
  if(typeof fecharFormModal === 'function') fecharFormModal(true);   // um formulário aberto é descartado ao trocar de tela
  // ao sair da página de histórico, limpa o #auditoria do endereço (só se ela estava aberta)
  const audAberta = document.getElementById('page-auditoria') && document.getElementById('page-auditoria').style.display === 'block';
  PAGES.forEach(p => {
    const pg = document.getElementById('page-' + p);
    if(pg) pg.style.display = (p === page) ? 'block' : 'none';
  });
  if(typeof filtrosNovaTela === 'function') filtrosNovaTela(page);   // caixas de filtros voltam ao padrão
  if(typeof ordenacaoNovaTela === 'function') ordenacaoNovaTela(page);   // tabelas voltam à ordem padrão
  if(typeof vigiarCarregamento === 'function') setTimeout(vigiarCarregamento, 0);   // nenhuma tela presa em "Carregando…"
  paginaAtual = page;
  if(page === 'ajuda' && typeof renderAjuda === 'function') renderAjuda();
  if(page === 'integracoes' && typeof renderIntegracoes === 'function') renderIntegracoes();
  // telas de dados do Tesouro Gerencial; Empenhos sempre começa na lista (o detalhe de um empenho é uma tela à parte)
  if(['dotacoes', 'creditos', 'execucoes', 'empenhos', 'balanco'].includes(page) && typeof renderTelaTG === 'function'){ if(page === 'empenhos' && typeof IG !== 'undefined'){ if(!IG.ex && typeof EX_PADRAO === 'function'){ IG.ex = EX_PADRAO(); IG.exAno = IG.ano; } if(IG.ex) IG.ex.ne = IG.abrirNE || ''; if(!IG.abrirNE) IG.origemNE = null; IG.abrirNE = ''; } renderTelaTG(); }
  if(page === 'panorama' && typeof renderPanorama === 'function'){ if(typeof PAN !== 'undefined') PAN.tela = 'resumo'; renderPanorama(); }
  if(page === 'peca' && typeof renderPeca === 'function') renderPeca();
  if(page === 'pagamentos' && typeof renderPagamentos === 'function') renderPagamentos();
  if(page === 'contratos' && typeof renderContratos === 'function') renderContratos();
  if(page === 'compromissos' && typeof renderCompromissos === 'function') renderCompromissos();
  if(typeof avisoFaltaTG === 'function') avisoFaltaTG(page);   // v6.52: relatório do Tesouro Gerencial que falta para a tela
  if(page === 'assistPanorama' && typeof renderAssistPanorama === 'function') renderAssistPanorama();
  if(page === 'panoramaFin' && typeof renderPanoramaFin === 'function') renderPanoramaFin();
  if(page === 'beneficios' && typeof renderBeneficios === 'function') renderBeneficios();
  if(page === 'configuracoes' && typeof renderConfiguracoes === 'function') renderConfiguracoes();
  if(page === 'leituras' && typeof renderLeituras === 'function') renderLeituras(true);
  if(page === 'pnp' && typeof renderPnp === 'function') renderPnp();
  if(page === 'basePnp' && typeof renderBasePnp === 'function') renderBasePnp();
  if(page === 'panoramaPnp' && typeof renderPanoramaPnp === 'function'){ if(typeof PNP !== 'undefined' && PNP.pan) PNP.pan.vista = 'resumo'; renderPanoramaPnp(); }
  if(page === 'obras' && typeof renderObras === 'function') renderObras();
  if(page === 'obrasgov' && typeof renderObrasGov === 'function') renderObrasGov();
  if(page === 'contratosgov' && typeof renderContratosGov === 'function') renderContratosGov();
  if(page === 'sobre' && typeof renderInicio === 'function') renderInicio();
  marcarMenuAtivo();
  atualizarFaixa();
  if(page !== 'auditoria' && audAberta && location.hash === '#auditoria') history.replaceState(null, '', location.pathname + location.search);
  const main = document.querySelector('.main'); if(main) main.scrollTop = 0;
  window.scrollTo(0, 0);
  // no celular, o menu fecha ao escolher uma tela
  if(window.innerWidth <= 768){ document.getElementById('sidebar').classList.add('collapsed'); if(typeof updateCollapseIcon === 'function') updateCollapseIcon(); }
}

document.getElementById('collapseBtn').addEventListener('click', ()=>{
  document.getElementById('sidebar').classList.toggle('collapsed');
});
// no computador o menu começa aberto; no celular, fechado
if(window.innerWidth > 768) document.getElementById('sidebar').classList.remove('collapsed');

/* Ícone do botão de abrir/fechar o menu */
const ICON_SIDEBAR_COLLAPSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="10" y1="4" x2="10" y2="20"/><path d="M7 9l-2 3 2 3"/></svg>';
const ICON_SIDEBAR_EXPAND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="10" y1="4" x2="10" y2="20"/><path d="M6.5 9l2 3-2 3"/></svg>';
function updateCollapseIcon(){
  const collapsed = document.getElementById('sidebar').classList.contains('collapsed');
  const b = document.getElementById('collapseBtn');
  b.innerHTML = collapsed ? ICON_SIDEBAR_EXPAND : ICON_SIDEBAR_COLLAPSE;
  b.setAttribute('aria-label', collapsed ? 'Abrir o menu' : 'Fechar o menu');
}
document.getElementById('collapseBtn').addEventListener('click', updateCollapseIcon);
updateCollapseIcon();

/* ================= Modal reutilizável de notas explicativas ================= */
const NOTES_CONTENT = {
  extra: {
    titulo: 'Sobre as colunas',
    corpo: `
    <dl class="notes-dl">
      <dt>2026 - 2024</dt>
      <dd>Diferença entre o orçamento previsto para 2026 e o de 2024. Valores definidos pelo governo federal: desde 2025 a distribuição orçamentária da Rede Federal usa a Matriz de Distribuição Orçamentária da SETEC/MEC — metodologia já vigente desde a Portaria MEC nº 646/2022, atualizada pela Portaria MEC nº 243, de 10/03/2026.</dd>
      <dt>DIST. EM JANEIRO</dt>
      <dd>Recursos distribuídos de forma extraorçamentária, a partir de recursos recebidos via índices de qualidade.</dd>
      <dt>UNIDADES DE RECOMP.</dt>
      <dd>Reforço Orçamentário em análise pela Reitoria, da ordem de R$ 1.000.000,00, para as unidades que tiveram redução orçamentária em relação a 2024 — baseada na matriz orçamentária, cujo principal parâmetro é a quantidade de matrículas da unidade.</dd>
      <dt>TODAS AS UNIDADES</dt>
      <dd>Reforço Orçamentário em análise pela Reitoria, no valor total de R$ 800.000,00, distribuída a todas as unidades (não só as com déficit orçamentário).</dd>
    </dl>
  `},
  formacao: {
    titulo: 'Sobre esta tela',
    corpo: `
    <p>O orçamento do ano de uma unidade é a soma de todas as colunas da planilha de origem, com exceção da PLOA (que é só uma referência interna de projeção, não compõe o valor final e por isso não aparece nesta tela).</p>
    <dl class="notes-dl">
      <dt>LOA</dt>
      <dd>Recursos destinados com base na Matriz de Distribuição Orçamentária — correspondem ao Bloco de Funcionamento (80%) e ao Bloco de Reitorias (10%) do orçamento distribuído pela Matriz.</dd>
      <dt>Eficiência e Qualidade</dt>
      <dd>Recursos destinados às unidades a partir dos critérios de distribuição definidos institucionalmente de forma colegiada — correspondem ao Bloco Qualidade e Eficiência (10%) do orçamento distribuído pela Matriz.</dd>
      <dt>Reforços do Ano</dt>
      <dd>Recursos adicionais destinados às unidades ao longo do exercício, resultantes de decisões institucionais específicas, conforme necessidades e prioridades identificadas. O valor apresentado corresponde à soma dos reforços realizados de janeiro a dezembro e não decorre de fórmula fixa da Matriz de Distribuição Orçamentária.</dd>
    </dl>
  `},
  funcoes: {
    titulo: 'Tipologia de referência',
    corpo: () => `
    <p>Cada unidade tem uma tipologia associada, definida pela Portaria MEC nº 327, de 15 de abril de 2026 (Anexos I e II), que estabelece quantos cargos de direção (CD) e funções gratificadas (FG) a unidade pode ter.</p>
    <div class="panel" style="margin-top:14px; overflow-x:auto;">
      <table>
        <thead><tr>
          <th style="top:0">Tipologia</th>
          <th class="num th-center" style="top:0">CD1</th>
          <th class="num th-center" style="top:0">CD2</th>
          <th class="num th-center" style="top:0">CD3</th>
          <th class="num th-center" style="top:0">CD4</th>
          <th class="num th-center" style="top:0">FG1</th>
          <th class="num th-center" style="top:0">FG2</th>
        </tr></thead>
        <tbody>
          ${TIPOLOGIA_DATA.tipologias.map(t => `<tr>
            <td>${t.tipologia}</td>
            <td class="num">${t.cd1}</td><td class="num">${t.cd2}</td><td class="num">${t.cd3}</td><td class="num">${t.cd4}</td>
            <td class="num">${t.fg1}</td><td class="num">${t.fg2}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  `},
};
function openNotesModal(key){
  const item = NOTES_CONTENT[key];
  const corpo = item ? (typeof item.corpo === 'function' ? item.corpo() : item.corpo) : '';
  document.getElementById('notesModalTitle').textContent = item ? item.titulo : '';
  document.getElementById('notesModalBody').innerHTML = corpo;
  document.getElementById('notesModal').classList.remove('hidden');
}
function closeNotesModal(){
  document.getElementById('notesModal').classList.add('hidden');
}

/* ================= Inicialização ================= */
// Despesas chegam em tempo real do Firestore (assinaturas.js), depois do login.
// As duas planilhas restantes continuam com leitura periódica.
refreshExtraData();
refreshFormacaoData();
setInterval(() => { refreshExtraData(); refreshFormacaoData(); }, AUTO_REFRESH_MS);
switchPage('sobre');

// As telas abaixo dependem dos dados do Firestore (Estrutura, Funções, Base,
// simuladores) — só rodam depois do login + carregamento,
// chamadas por showApp() em auth.js. Antes disso, essas variáveis estão vazias.
function iniciarPainelComDados(){
  // cada tela isolada: se uma base estática faltar, as outras continuam funcionando
  [buildParesScreen, buildSimuladorScreen,
   buildSimuladorFScreen, renderEstruturaOrganizacional, renderFuncoesGratificadas].forEach(fn => {
    try{ fn(); } catch(e){ console.warn(`Tela não montada (${fn.name}): base de dados ausente ou incompleta.`, e); }
  });
}

// o escopo mostrado na faixa usa os nomes das unidades, que chegam depois do login
aoMudarDadosRegistrar(['unidades'], () => {
  const esc = document.getElementById('faixaEscopo');
  if(esc && typeof textoEscopoUsuario === 'function') esc.textContent = textoEscopoUsuario();
});
