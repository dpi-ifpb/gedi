/* ================= ContratosGov (contratos.gov.br; v6.40) — controle =================
 * Estado da tela Integrações → ContratosGov, a importação (prévia → gravar) e o aviso mensal no login.
 * Leituras: contratosgov_meta/situacao (1) + contratosgov/{ug} das UGs acompanhadas (1 por UG); a base do Tesouro
 * Gerencial (para o vínculo) só para quem vê o Financeiro, e só quando a aba Situação é aberta.
 */
const CG = { aba: 'enviar', meta: null, docs: null, previa: null, gravando: false, f: { busca: '', ug: '', sit: '' }, carregando: false };
const cgHoje = () => new Date().toISOString().slice(0, 10);
const cgMesAtual = () => cgHoje().slice(0, 7);
const cgMesNome = () => { const d = new Date(); return `${MESES_NOMES[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`; };
const cgPodeImportar = () => (PERFIS_ATUAIS || []).some(p => P_CTGOV.includes(p));

async function cgCarregar(forcar){
  if(CG.carregando) return;
  if(CG.docs && !forcar) return;
  CG.carregando = true;
  try{
    CG.meta = await Repo.contratosGov.meta();
    const ugs = [...new Set([...(CG.meta.ugs.length ? CG.meta.ugs : CG_UGS_PADRAO), ...Object.keys(CG.meta.porUg)])];
    CG.docs = await Repo.contratosGov.todas(ugs);
    if(podeVerPagina('contratos')){   // vínculo com o TG: só quem lê o Financeiro; a mesma leitura da tela Contratos
      try { await carregarContratos(EXERCICIO.ano); } catch(e){}
    }
  } finally { CG.carregando = false; }
}
function cgVM(){
  const hoje = cgHoje(), meta = CG.meta || { ugs: [], porUg: {} };
  const ugsAcomp = meta.ugs.length ? meta.ugs : CG_UGS_PADRAO;
  const todos = (CG.docs || []).flatMap(d => d.contratos);
  const veTG = podeVerPagina('contratos');
  const com = (veTG ? cgVincular(todos, (CTS.base && CTS.base.contratos) || []) : todos).map(c => ({ ...c, s: cgSituacao(c, hoje) }));
  const contagem = { vigente: 0, avencer: 0, vencido: 0, encerrado: 0, receita: 0 };
  com.forEach(c => { contagem[c.s]++; });
  const f = CG.f, b = normalizarTexto(f.busca || '');
  const lista = com.filter(c => (!f.ug || c.ug === f.ug) && (!f.sit || c.s === f.sit)
    && (!b || normalizarTexto([c.num, c.nome, c.doc, c.proc, c.obj, c.req].join(' ')).includes(b)))
    .sort((x, y) => (x.s === 'vencido' ? 0 : 1) - (y.s === 'vencido' ? 0 : 1) || String(x.vf).localeCompare(String(y.vf)));
  return { aba: CG.aba, f, lista, contratos: com, contagem, veTG, ugs: [...new Set([...ugsAcomp, ...com.map(c => c.ug)])].sort(),
    veLista: podeVerPagina('contratos'), pendentes: cgPendentes(meta, cgMesAtual()), mesNome: cgMesNome(), podeImportar: cgPodeImportar(), previa: CG.previa, gravando: CG.gravando,
    importacoes: CG.docs || [] };
}
async function renderContratosGov(){
  const el = document.getElementById('contentContratosGov');
  if(!el || !podeVerPagina('contratosgov')) return;
  if(!CG.docs){ el.innerHTML = estadoCarregando('Carregando os contratos…'); try { await cgCarregar(); } catch(e){ console.error(e); el.innerHTML = `<div class="state-box"><h3>Não foi possível ler os contratos</h3><p>${escapeHtml(e.message || String(e))}</p></div>`; return; } if(paginaAtual !== 'contratosgov') return; }
  el.innerHTML = htmlContratosGov(cgVM());
  definirTrilha('contratosgov', []);
}
function cgAba(a){ CG.aba = a; renderContratosGov(); }

// importação: lê no navegador, compara com o gravado de cada UG e mostra a prévia
function cgLerArquivo(inp){
  const arq = inp.files && inp.files[0]; if(!arq) return;
  const r = new FileReader();
  r.onload = () => {
    const lido = cgLerExportacao(String(r.result || ''));
    const hoje = cgHoje(), ugsAcomp = (CG.meta && CG.meta.ugs.length) ? CG.meta.ugs : CG_UGS_PADRAO;
    const porUg = lido.ugs.map(ug => {
      const novos = lido.contratos.filter(c => c.ug === ug), antes = ((CG.docs || []).find(d => d.ug === ug) || { contratos: [] }).contratos;
      const mapaAntes = new Map(antes.map(c => [c.id, cgCompactar(c)]));
      const porSit = { vigente: 0, avencer: 0, vencido: 0, encerrado: 0, receita: 0 };
      novos.forEach(c => { porSit[cgSituacao(c, hoje)]++; });
      const ids = new Set(novos.map(c => c.id));
      return { ug, total: novos.length, novos: novos.filter(c => !mapaAntes.has(c.id)).length,
        alterados: novos.filter(c => mapaAntes.has(c.id) && mapaAntes.get(c.id) !== cgCompactar(c)).length,
        saem: antes.filter(c => !ids.has(c.id)).length, porSit, acompanhada: ugsAcomp.includes(ug) };
    });
    CG.previa = { ...lido, arquivo: arq.name, porUg, contratos: lido.contratos.map(c => ({ ...c, s: cgSituacao(c, hoje) })) };
    renderContratosGov();
  };
  r.readAsText(arq, 'utf-8');
}
function cgDescartar(){ CG.previa = null; renderContratosGov(); }
async function cgGravar(){
  const p = CG.previa; if(!p || !p.contratos.length || CG.gravando) return;
  CG.gravando = true; renderContratosGov();
  try{
    const porUg = {}, cont = {};
    p.ugs.forEach(ug => { porUg[ug] = p.contratos.filter(c => c.ug === ug).map(c => { const { s, ...resto } = c; return cgCompactar(resto); }); });
    p.porUg.forEach(u => { cont[u.ug] = { novos: u.novos, alterados: u.alterados, saem: u.saem }; });
    await Repo.contratosGov.gravar(porUg, p.arquivo, cgMesAtual(), cont);
    CG.previa = null; CG.aba = 'importacoes'; CG.docs = null;
    mostrarToast(`Importação gravada: ${igNum(p.contratos.length)} contrato(s) de ${p.ugs.length} UG(s).`);
    await cgCarregar(true);
  } catch(e){
    console.error(e); mostrarToast('Não foi possível gravar: ' + traduzirErro(e), true);
  } finally { CG.gravando = false; renderContratosGov(); }
}

// aviso mensal: no login de quem importa, se falta a importação do mês de alguma UG acompanhada; fechável; volta a
// cada acesso (nova sessão) até a importação do mês ser gravada
const CG_AVISO_VISTO = 'gedi.cgAvisoVisto';
async function cgAvisoMensal(){
  if(!cgPodeImportar()) return;
  try { if(sessionStorage.getItem(CG_AVISO_VISTO) === cgMesAtual()) return; } catch(e){}
  let meta; try { meta = await Repo.contratosGov.meta(); } catch(e){ return; }
  CG.meta = meta;
  const pend = cgPendentes(meta, cgMesAtual());
  if(!pend.length || document.getElementById('cgAviso')) return;
  document.body.insertAdjacentHTML('beforeend', htmlCgAvisoMensal(pend, cgMesNome()));
  const b = document.querySelector('#cgAviso .acao-btn'); if(b) b.focus();
  document.addEventListener('keydown', cgAvisoEsc);
}
function cgAvisoEsc(e){ if(e.key === 'Escape') cgFecharAviso(false); }
function cgFecharAviso(importar){
  const el = document.getElementById('cgAviso'); if(el) el.remove();
  document.removeEventListener('keydown', cgAvisoEsc);
  try { sessionStorage.setItem(CG_AVISO_VISTO, cgMesAtual()); } catch(e){}
  if(importar){ CG.aba = 'enviar'; switchPage('contratosgov'); }
  else if(typeof tgAvisoAnoNovo === 'function' && tgAvisoAnoNovo.depois){ tgAvisoAnoNovo.depois = false; tgAvisoAnoNovo(); }   // v6.51.1
}
