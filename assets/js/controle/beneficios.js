/* ================= Controle · Detalhamento de Benefícios ================= */
const BF = { f: { situacao: 'pendentes', unidade: '' } };
// demandas do exercício com mais de uma beneficiada, no escopo de quem vê
function demandasComVariasBeneficiadas(ano){
  const vis = unidadesVisiveisOrc();
  return TABELAS.despesas.filter(d => d.ativo !== false && d.status === 'deferida' && Number(d.ano) === ano && precisaDetalharBeneficio(d)
    && (vis === null || vis.includes(d.unidade) || d.beneficiarias.some(u => vis.includes(u))));
}
const podeDetalharBeneficio = d => temPerfil(P_ADMIN) || podeEm('gestor_planejamento', d.unidade) || podeEm('gestor_orcamento', d.unidade);
function renderBeneficios(){
  const el = document.getElementById('contentBeneficios');
  if(!el || paginaAtual !== 'beneficios') return;
  if(!TABELAS_CARREGADAS.despesas){ el.innerHTML = estadoCarregando('Carregando as demandas…'); return; }
  const ano = EXERCICIO.ano, todas = demandasComVariasBeneficiadas(ano);
  const lista = todas
    .map(d => ({ d, detalhado: beneficioDetalhado(d), podeEditar: podeDetalharBeneficio(d) }))
    .filter(x => BF.f.situacao === 'todas' || (BF.f.situacao === 'pendentes' ? !x.detalhado : x.detalhado))
    .filter(x => !BF.f.unidade || x.d.unidade === BF.f.unidade)
    .sort((a, b) => String(a.d.id || '').localeCompare(String(b.d.id || '')));
  el.innerHTML = htmlBeneficios({ lista, f: BF.f, ano, unidades: [...new Set(todas.map(d => d.unidade))].sort((a, b) => nomeUnidade(a).localeCompare(nomeUnidade(b), 'pt-BR')),
    total: todas.length, pendentes: todas.filter(d => !beneficioDetalhado(d)).length });
}
function bfFiltro(campo, valor){ BF.f[campo] = valor; renderBeneficios(); }
function bfLimpar(){ BF.f = { situacao: 'pendentes', unidade: '' }; renderBeneficios(); }
const bfNumero = t => { const s = String(t || '').replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.'); const n = Number(s); return isFinite(n) ? n : NaN; };
function bfValores(docId){
  const v = {};
  document.querySelectorAll(`#bf_${docId} input[data-un]`).forEach(i => { v[i.dataset.un] = i.value.trim() ? bfNumero(i.value) : 0; });
  return v;
}
function bfSomar(docId){
  const d = TABELAS.despesas.find(x => x.docId === docId), el = document.getElementById(`bf_${docId}_soma`);
  if(!d || !el) return;
  const v = bfValores(docId);
  if(Object.values(v).some(x => isNaN(x) || x < 0)){ el.textContent = 'Valor inválido: use números como 120.000,00'; return; }
  const soma = Object.values(v).reduce((s, x) => s + x, 0);
  el.textContent = soma ? `Soma: ${fmtBRL(soma)}${Math.abs(soma - d.valor) >= 0.005 ? ` · ${soma > d.valor ? 'acima' : 'abaixo'} do valor da demanda em ${fmtBRL(Math.abs(soma - d.valor))} (vale a proporção)` : ' · igual ao valor da demanda'}` : 'Sem valores: a execução fica com a executora';
}
async function bfSalvar(docId){
  const v = bfValores(docId);
  if(Object.values(v).some(x => isNaN(x) || x < 0)){ mostrarToast('Há um valor inválido. Use números como 120.000,00.', true); return; }
  try { await Repo.despesas.detalharBeneficio(docId, v); mostrarToast('Detalhamento do benefício salvo.'); }
  catch(e){ mostrarToast(traduzirErro(e), true); }
}
// contador no menu: detalhamentos pendentes no exercício
function atualizarContadorBeneficios(){
  const badge = document.getElementById('navBeneficiosBadge');
  if(!badge || !TABELAS_CARREGADAS.despesas) return;
  const n = demandasComVariasBeneficiadas(EXERCICIO.ano).filter(d => !beneficioDetalhado(d)).length;
  badge.textContent = n; badge.style.display = n ? '' : 'none';
}
aoMudarDadosRegistrar(['despesas'], () => { atualizarContadorBeneficios(); if(paginaAtual === 'beneficios' && !(typeof formularioAberto === 'function' && formularioAberto())) renderBeneficios(); });
