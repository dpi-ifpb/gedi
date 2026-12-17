/* =====================================================================
 * Plataforma Nilo Peçanha (v6.32) — controle (estado e eventos)
 * ===================================================================== */
const PNP = { indice: null, rapps: null, previa: null, lendo: false, ano: null, anoCache: {}, colada: null };
const pnpPodeEditar = () => podeVerPagina('pnp');   // a tela só abre para quem importa e registra (P_PNP)
// "2.858,76" | "2858.76" | "2858,76" → 2858.76
function pnpLerDecimal(s){
  let t = String(s || '').trim();
  if(!t) return null;
  if(t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}
async function pnpCarregarIndice(forcar){
  if(!PNP.indice || forcar) PNP.indice = await Repo.pnp.indice();
  return PNP.indice;
}

/* ---------- Integrações › Plataforma Nilo Peçanha ---------- */
async function renderPnp(){
  const el = document.getElementById('contentPnp');
  if(!el || !podeVerPagina('pnp')) return;
  if(!PNP.indice) el.innerHTML = estadoCarregando('Lendo as importações da PNP…');
  try {
    const indice = await pnpCarregarIndice();
    // registros de RAPP de cada ano importado (poucos documentos; guardados pela versão do índice)
    if(!PNP.rapps) PNP.rapps = indice ? await Repo.pnp.rapps(indice.versao) : {};
  } catch(e){ el.innerHTML = estadoErro(e); return; }
  el.innerHTML = htmlPnpIntegracao({ indice: PNP.indice, rapps: PNP.rapps || {}, previa: PNP.previa, lendo: PNP.lendo, podeEditar: pnpPodeEditar(),
    colada: PNP.colada });
}
// lê os CSVs no navegador e mostra o que foi reconhecido (nada é gravado ainda)
async function pnpLerArquivos(lista){
  const arquivos = [...(lista || [])];
  if(!arquivos.length) return;
  PNP.lendo = true; PNP.previa = null; renderPnp();
  try {
    const lidos = [];
    for(const f of arquivos){
      const texto = await f.text();
      const { cab, linhas } = pnpLerCsv(texto);
      lidos.push({ arquivo: f.name, ...pnpAgregar(cab, linhas) });
    }
    const vistos = {}, repetidos = [];
    lidos.forEach(a => { if(a.tipo){ if(vistos[a.tipo]) repetidos.push(a.nome); vistos[a.tipo] = a; } });
    const kb = Object.values(vistos).reduce((s, a) => s + JSON.stringify(a.anos).length, 0) / 1024;
    PNP.previa = { arquivos: lidos, usar: Object.values(vistos), repetidos, kb };
  } catch(e){ mostrarToast('Não foi possível ler os arquivos: ' + (e.message || e), true); }
  PNP.lendo = false; renderPnp();
}
function pnpCancelarPrevia(){ PNP.previa = null; renderPnp(); }
async function pnpImportar(){
  const pv = PNP.previa;
  if(!pv || !pv.usar.length) return;
  try {
    await Repo.pnp.importar(pv.usar.map(a => ({ tipo: a.tipo, nome: a.nome, arquivo: a.arquivo, anos: a.anos, linhas: a.linhas, linhasIfpb: a.linhasIfpb })));
    mostrarToast(`${pv.usar.length} arquivo(s) da PNP importado(s).`);
    PNP.previa = null; PNP.rapps = null; PNP.anoCache = {};
    await pnpCarregarIndice(true);
  } catch(e){ mostrarToast(traduzirErro(e), true); }
  renderPnp();
}
// dados de um ano (agregados + RAPP), uma vez por versão do índice; unidades pelo nome de hoje
async function pnpDadosDoAno(ano, versao){
  const k = `${ano}:${versao}`;
  if(!PNP.anoCache[k]){ const { doc, rapp } = await Repo.pnp.ano(ano, versao); PNP.anoCache[k] = { doc: pnpDocAtual(doc), rapp: pnpRappAtual(rapp) }; }
  return PNP.anoCache[k];
}

/* ---------- RAPP do painel em CSV (v6.33): vários anos de uma vez ---------- */
function pnpCancelarColada(){ PNP.colada = null; renderPnp(); }
// lê o CSV no navegador e mostra a conferência (nada é gravado ainda)
async function pnpLerRappArquivo(lista){
  const f = (lista || [])[0];
  if(!f) return;
  const r = pnpLerRappCsv(await f.text());
  if(r.faltamColunas.length){ mostrarToast(`O arquivo não tem as colunas: ${r.faltamColunas.join(', ')}.`, true); return; }
  const importados = new Set(((PNP.indice && PNP.indice.anos) || []).map(String));
  const anos = [...new Set([...Object.keys(r.anos), ...Object.keys(r.rede)])].sort();
  if(!anos.length){ mostrarToast('Nenhuma linha do IFPB ou da RFEPCT no arquivo.', true); return; }
  PNP.colada = { ...r, arquivo: f.name, todos: anos, usar: anos.filter(a => importados.has(a)), semDados: anos.filter(a => !importados.has(a)),
    substituir: anos.filter(a => importados.has(a) && (PNP.rapps || {})[a]) };
  renderPnp();
}
async function pnpGravarColada(){
  const c = PNP.colada;
  if(!c || !c.usar.length) return;
  const btn = document.getElementById('pnpGravarColada'); if(btn){ btn.disabled = true; btn.textContent = 'Gravando…'; }
  try {
    for(const ano of c.usar){
      const anterior = (PNP.rapps || {})[ano] || null;
      // a Rede vem do arquivo; sem ela, fica a que já estava registrada (ou vazia, para registrar depois no formulário)
      const rede = c.rede[ano] != null ? c.rede[ano] : anterior && anterior.rede != null ? anterior.rede : null;
      await Repo.pnp.salvarRapp(ano, { unidades: c.anos[ano] || (anterior && anterior.unidades) || {}, rede }, anterior);
    }
    mostrarToast(`RAPP de ${c.usar.length} ano(s) registrada (${c.usar.join(', ')}).`);
    PNP.colada = null; PNP.rapps = null; PNP.anoCache = {};
    await pnpCarregarIndice(true);
  } catch(e){ mostrarToast(traduzirErro(e), true); }
  renderPnp();
}
// formulário da RAPP de um ano
async function pnpAbrirRapp(ano){
  const indice = await pnpCarregarIndice();
  const { doc, rapp } = await pnpDadosDoAno(ano, indice.versao);
  const rap = (doc && doc.rap && doc.rap.unidades) || {};
  const campi = [...new Set([...Object.keys(rap), ...Object.keys((doc && doc.percentuais && doc.percentuais.unidades) || {}),
    ...Object.keys((doc && doc.iea && doc.iea.unidades) || {})])].sort((a, b) => pnpNomeCampus(a).localeCompare(pnpNomeCampus(b), 'pt-BR'));
  const rapGeral = Object.fromEntries(campi.map(c => [c, rap[c] ? rap[c].rap : null]));
  abrirFormModal({
    titulo: `RAPP ${ano}`, trilha: `RAPP ${ano}`, largo: true, textoSalvar: rapp ? 'Salvar alterações' : 'Registrar',
    antes: `<div class="caixa as-resumo"><div class="form-grid as-resumo-grade">
      <div class="form-field"><label>Ano base</label><span class="as-val">${escapeHtml(ano)}</span></div>
      <div class="form-field"><label>Campi</label><span class="as-val">${campi.length}</span></div>
      <div class="form-field"><label>Cadastrado por</label><span class="as-val">${rapp ? `${escapeHtml(rapp.criadoPor)} <span class="muted">${pnpQuando(rapp.criadoEm)}</span>` : '—'}</span></div>
      <div class="form-field"><label>Editado por</label><span class="as-val">${rapp ? `${escapeHtml(rapp.editadoPor)} <span class="muted">${pnpQuando(rapp.editadoEm)}</span>` : '—'}</span></div>
    </div></div>`,
    corpo: htmlPnpRappForm({ campi, valores: (rapp && rapp.unidades) || {}, rede: rapp ? rapp.rede : null, rapGeral }),
    aoSalvar: async () => {
      // campo vazio = o painel não traz o valor ("Vide"); a RAPP do campus fica sem cálculo
      const unidades = {}, ruins = [];
      document.querySelectorAll('#pnpRappTab tbody tr').forEach(tr => {
        const c = tr.dataset.campus;
        const mat = pnpLerDecimal(tr.querySelector('[data-k=mat]').value), prof = pnpLerDecimal(tr.querySelector('[data-k=prof]').value);
        if(Number.isNaN(mat) || Number.isNaN(prof) || mat < 0 || prof < 0) ruins.push(pnpNomeCampus(c));
        else if(mat != null || prof != null) unidades[c] = { mat, prof };
      });
      const rede = pnpLerDecimal(document.getElementById('pnpRede').value);
      if(ruins.length) throw new Error(`Valor inválido em: ${ruins.join(', ')}. Use números (ex.: 2.858,76) ou deixe vazio.`);
      if(!Object.values(unidades).some(x => x.mat > 0 && x.prof > 0)) throw new Error('Preencha as matrículas e o professor equivalente de ao menos um campus.');
      if(Number.isNaN(rede) || (rede != null && !(rede > 0))) throw new Error('A RAPP da Rede deve ser um número maior que zero (ou fique vazia).');
      await Repo.pnp.salvarRapp(ano, { unidades, rede }, rapp);
      mostrarToast(`RAPP de ${ano} ${rapp ? 'atualizada' : 'registrada'}.`);
      PNP.rapps = null; PNP.anoCache = {}; await pnpCarregarIndice(true);
      fecharFormModal(); renderPnp();
    },
  });
  pnpConferirForm();
}
// conferência ao vivo: RAPP de cada campus e do IFPB
function pnpConferirForm(){
  const valores = {};
  document.querySelectorAll('#pnpRappTab tbody tr').forEach(tr => {
    const mat = pnpLerDecimal(tr.querySelector('[data-k=mat]').value), prof = pnpLerDecimal(tr.querySelector('[data-k=prof]').value);
    valores[tr.dataset.campus] = { mat, prof };
    const r = mat > 0 && prof > 0 ? mat / prof : null;
    tr.querySelector('[data-rapp]').textContent = r == null ? '' : pnpDec(r);
  });
  const c = pnpConferirRapp(valores);
  const set = (id, t) => { const e = document.getElementById(id); if(e) e.textContent = t; };
  set('pnpTotMat', c.total.mat ? pnpDec(c.total.mat) : ''); set('pnpTotProf', c.total.prof ? pnpDec(c.total.prof) : '');
  set('pnpTotRapp', c.total.rapp != null ? pnpDec(c.total.rapp) : '');
}

/* ---------- Indicadores › PNP ---------- */
async function renderBasePnp(){
  const el = document.getElementById('contentBasePnp');
  if(!el || !podeVerPagina('basePnp')) return;
  el.innerHTML = estadoCarregando('Lendo os indicadores da PNP…');
  try {
    const indice = await pnpCarregarIndice(true);   // 1 leitura: a versão diz se o ano guardado ainda vale
    const anos = ((indice && indice.anos) || []).slice().sort();
    if(!anos.length){ el.innerHTML = htmlBasePnp({ anos: [] }); return; }
    if(!PNP.ano || !anos.includes(PNP.ano)) PNP.ano = anos[anos.length - 1];
    const { doc, rapp } = await pnpDadosDoAno(PNP.ano, indice.versao);
    el.innerHTML = htmlBasePnp({ anos, ano: PNP.ano, r: pnpLinhasDoAno(doc, rapp) });
  } catch(e){ el.innerHTML = estadoErro(e); }
}
function pnpEscolherAno(a){ PNP.ano = a; renderBasePnp(); }

/* ---------- Indicadores › Panorama PNP (v6.34) ---------- */
PNP.pan = { vista: 'resumo', ano: null, campus: '', tipos: null, modalidade: '', medida: 'matr' };
async function renderPanoramaPnp(){
  const el = document.getElementById('contentPanoramaPnp');
  if(!el || !podeVerPagina('panoramaPnp')) return;
  if(!el.querySelector('.pnp-panorama')) el.innerHTML = estadoCarregando('Lendo os dados da PNP…');
  try {
    const indice = await pnpCarregarIndice(true);   // 1 leitura; os anos ficam guardados pela versão do índice
    const anos = ((indice && indice.anos) || []).slice().sort();
    const docs = {};
    for(const a of anos){ docs[a] = (await pnpDadosDoAno(a, indice.versao)).doc; }
    if(paginaAtual !== 'panoramaPnp') return;
    if(PNP_MEDIDA_NOME[PNP.pan.vista]) PNP.pan.medida = PNP.pan.vista;   // o perfil acompanha a medida do cartão clicado
    const vm = { p: pnpPanorama(docs, PNP.pan), f: PNP.pan };
    PNP.pan.ano = vm.p.ano; PNP.pan.tipos = vm.p.tipos;
    el.innerHTML = htmlPanoramaPnp(vm);
    const nomeVista = PNP_MEDIDA_NOME[PNP.pan.vista];
    definirTrilha('panoramaPnp', "ppIr('resumo')", nomeVista ? [{ rotulo: nomeVista[0].toUpperCase() + nomeVista.slice(1) }] : []);
    desenharPanoramaPnp(vm);
  } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); }
}
function ppFiltro(k, v){ PNP.pan[k] = v; renderPanoramaPnp(); }
// tipos de curso: caixas de marcar (ao menos um fica marcado)
function ppTipo(cx){
  const marcados = [...document.querySelectorAll('.pnp-checks input:checked')].map(x => x.value);
  if(!marcados.length){ cx.checked = true; mostrarToast('Deixe ao menos um tipo de curso marcado.'); return; }
  PNP.pan.tipos = marcados; renderPanoramaPnp();
}
function ppIr(vista){
  PNP.pan.vista = vista; renderPanoramaPnp();
  const main = document.querySelector('.main'); if(main) main.scrollTop = 0;
  window.scrollTo(0, 0);
}
