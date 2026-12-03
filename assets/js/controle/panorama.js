/* ================= Controle · Panorama do Orçamento =================
 * Escolhe o exercício e a tela (resumo ou um detalhe), carrega as importações vigentes (pelo
 * controle de Integrações), pede os números ao modelo (montarPanorama, caminhoDoCredito) e entrega
 * à visão. Os números ficam guardados enquanto nada muda, para ir e voltar entre as telas sem recalcular.
 */
const PAN_ORIGEM_CHAVE = 'gedi.panorama.origem', PAN_EMENDA_CHAVE = 'gedi.panorama.emenda';
const PAN = { semdirSemReitoria: false, semdirUG: '', bruto: null, emenda: (() => { try { return localStorage.getItem(PAN_EMENDA_CHAVE) || ''; } catch(e){ return ''; } })(), origem: (() => { try { const v = localStorage.getItem(PAN_ORIGEM_CHAVE); if(['todos', 'proprio', 'descentralizado'].includes(v)) return v; } catch(e){} return 'todos'; })(), ano: null, carregando: false, tela: 'resumo', ug: null, versao: 0, calc: null, focoAntes: null, outrosVer: 'ug', outrosBusca: '', semdirAcao: '' };
const PAN_TELAS = ['resumo', 'semdir', 'semdirug', 'execucao', 'outros', 'caminho'];


async function renderPanorama(){
  const el = document.getElementById('contentPanorama');
  if(!el || !podeVerPagina('panorama')) return;
  if(!IG.lotes){
    el.innerHTML = estadoCarregando('Carregando os dados integrados…');
    if(!PAN.carregando){ PAN.carregando = true; await carregarLotesTG(); PAN.carregando = false; }
    if(!IG.lotes) return;
  }
  PAN.ano = EXERCICIO.ano;   // o exercício vem da faixa do topo
  const ano = PAN.ano, escopo = unidadesPanorama();
  const v = { dot: loteVigente('dotacao', ano), nc: loteVigente('nc', ano), ex: loteVigente('execucao', ano) };
  const base = [ano, PAN.versao, JSON.stringify(escopo), ...['dot', 'nc', 'ex'].map(k => v[k] ? v[k].id : '')].join('|');
  if(!PAN.bruto || PAN.bruto.chave !== base){
    const l = { dot: [], nc: [], ex: [] };
    try {
      el.innerHTML = estadoCarregando('Calculando o panorama…');
      for(const k of ['dot', 'nc', 'ex']) l[k] = v[k] ? await linhasDoLote(v[k]) : [];
    } catch(e){ el.innerHTML = estadoErro(traduzirErro(e)); return; }
    if(paginaAtual !== 'panorama' || ano !== PAN.ano) return;
    PAN.bruto = { chave: base, l, emendas: emendasDoExercicio(l) };
    PAN.calc = null;
  }
  // emendas: só as modalidades que o IFPB teve no ano; o filtro escolhido vale para todos os números
  const emendas = PAN.bruto.emendas;
  if(!emendas.length || (PAN.emenda && PAN.emenda !== 'emendas' && !emendas.includes(PAN.emenda))) PAN.emenda = '';
  const chave = base + '|' + PAN.emenda;
  if(!PAN.calc || PAN.calc.chave !== chave){
    const lf = filtrarEmendas(PAN.bruto.l, PAN.emenda);
    const vm = montarPanorama(lf, v, ano, escopo, pecaVigente(ano));
    vm.emendas = emendas; vm.emenda = PAN.emenda;
    PAN.calc = { chave, l: lf, vm };
  }
  const { vm, l } = PAN.calc;
  if(PAN.tela === 'caminho' && !PAN.ug) PAN.tela = 'outros';
  if(PAN.tela === 'semdirug' && !PAN.ug) PAN.tela = 'semdir';
  if(PAN.semdirAcao && !acoesComSaldoPorUG(vm.P, PAN.origem).includes(PAN.semdirAcao)) PAN.semdirAcao = '';
  // a origem do crédito escolhida acompanha o usuário nas telas de detalhe
  if(PAN.semdirUG && !vm.P.ugs.some(u => u.ug === PAN.semdirUG)) PAN.semdirUG = '';
  const html = PAN.tela === 'semdir' ? htmlPanSemDir(vm, PAN.semdirAcao, PAN.origem, PAN.semdirUG, PAN.semdirSemReitoria)
    : PAN.tela === 'semdirug' ? htmlPanSemDirUG(vm, PAN.ug, PAN.origem)
    : PAN.tela === 'execucao' ? htmlPanExecucao(vm, PAN.origem)
    : PAN.tela === 'outros' ? htmlPanOutros(vm, PAN.outrosVer, PAN.outrosBusca)
    : PAN.tela === 'caminho' ? htmlPanCaminho(vm, caminhoDoCredito(PAN.ug, l.nc, l.ex))
    : htmlPanorama(vm, PAN.origem);
  el.innerHTML = `${html}<div id="panPopup"></div>`;
  desenharTrilhaPanorama(vm);
  if(PAN.tela === 'outros' && PAN.outrosBusca) panOutrosBuscar(PAN.outrosBusca);
  if(PAN.tela === 'resumo'){
    const o = vm.origens[PAN.origem] || vm.origens.todos;
    desenharGraficoPanorama(o, vm.sistemico, o.chave === 'descentralizado' ? 'Crédito recebido dos outros órgãos (acumulado)' : null);
  }
}
// vai para uma tela do Panorama (e para o topo dela)
function panIr(tela, ug){
  PAN.tela = PAN_TELAS.includes(tela) ? tela : 'resumo';
  if(ug !== undefined) PAN.ug = ug;
  renderPanorama();
  // volta ao topo (a trilha fica logo abaixo da faixa do topo, que é fixa)
  const main = document.querySelector('.main'); if(main) main.scrollTop = 0;
  window.scrollTo(0, 0);
}
// trilha acima do título (só nas telas de detalhe): parte sempre do módulo › Panorama
function desenharTrilhaPanorama(vm){
  const nomes = { semdir: 'Crédito sem direcionamento', execucao: 'Execução por unidade', outros: 'Créditos de outros órgãos' };
  const ug = () => { const u = vm.P.ugs.find(x => x.ug === PAN.ug); return u ? panNomeUG(u) : `UG ${PAN.ug}`; };
  const itens = PAN.tela === 'semdirug' ? [{ rotulo: nomes.semdir, onclick: "panIr('semdir')" }, { rotulo: ug() }]
    : PAN.tela === 'caminho' ? [{ rotulo: nomes.outros, onclick: "panIr('outros')" }, { rotulo: `Caminho do crédito · ${ug()}` }]
    : nomes[PAN.tela] ? [{ rotulo: nomes[PAN.tela] }] : [];
  definirTrilha('panorama', "panIr('resumo')", itens);
}

// origem do crédito (todos, orçamento próprio ou créditos descentralizados): reorganiza a tela principal
function panOrigem(v){
  PAN.origem = ['proprio', 'descentralizado'].includes(v) ? v : 'todos';
  try { localStorage.setItem(PAN_ORIGEM_CHAVE, PAN.origem); } catch(e){}
  renderPanorama();
}
// alerta da barra de títulos → resumo dos arquivos importados (Integrações · Tesouro Gerencial)
function panVerImportacoes(){
  if(typeof IG !== 'undefined') IG.aba = 'importacoes';
  switchPage('integracoes');
}
// emendas parlamentares (camada sobre a origem): '' = todos os créditos, 'emendas' ou uma modalidade
function panEmenda(v){
  PAN.emenda = v || '';
  try { localStorage.setItem(PAN_EMENDA_CHAVE, PAN.emenda); } catch(e){}
  renderPanorama();
}
function panSemDirReitoria(tirar){ PAN.semdirSemReitoria = !!tirar; renderPanorama(); }
// unidade escolhida no treemap ou na busca (pelo nome); '' = todas
function panSemDirFiltroUG(ug){ PAN.semdirUG = ug || ''; if(ug) PAN.ug = ug; renderPanorama(); }
function panSemDirUGBusca(texto){
  const t = normalizarTexto(String(texto || '').trim());
  if(!t){ panSemDirFiltroUG(''); return; }
  const vm = PAN.calc && PAN.calc.vm; if(!vm) return;
  const ugs = vm.P.ugs;
  const exata = ugs.find(u => normalizarTexto(panNomeUG(u)) === t || u.ug === t);
  const achadas = exata ? [exata] : ugs.filter(u => normalizarTexto(panNomeUG(u)).includes(t));
  if(achadas.length === 1){ panSemDirFiltroUG(achadas[0].ug); return; }
  mostrarToast(achadas.length ? 'Mais de uma unidade com esse nome: escolha uma da lista.' : 'Nenhuma unidade com esse nome.', true);
}
// ação do orçamento escolhida na busca (pelo código ou por um trecho do nome)
function panSemDirAcaoBusca(texto){
  const t = String(texto || '').trim();
  if(!t){ panSemDirAcao(''); return; }
  const vm = PAN.calc && PAN.calc.vm; if(!vm) return;
  const acoes = acoesComSaldoPorUG(vm.P, PAN.origem);
  const cod = t.split(/\s*·\s*|\s+/)[0].toUpperCase();
  if(acoes.includes(cod)){ panSemDirAcao(cod); return; }
  const n = normalizarTexto(t);
  const achadas = acoes.filter(a => normalizarTexto(descricaoAcao(a)).includes(n));
  if(achadas.length === 1){ panSemDirAcao(achadas[0]); return; }
  mostrarToast(achadas.length ? 'Mais de uma ação com esse nome: escolha uma da lista.' : 'Nenhuma ação com esse código ou nome nestes filtros.', true);
}
// sem direcionamento: uma ação em todas as UGs
function panSemDirAcao(v){ PAN.semdirAcao = v || ''; renderPanorama(); }
// créditos de outros órgãos: detalhar por UG ou por órgão de origem, com busca na tabela
function panOutrosVer(v){ PAN.outrosVer = v === 'uo' ? 'uo' : 'ug'; renderPanorama(); }
function panOutrosBuscar(termo){
  PAN.outrosBusca = termo;
  const t = normalizarTexto(termo || '');
  let n = 0;
  document.querySelectorAll('#panOutrosTabela tbody tr[data-busca]').forEach(tr => { const ok = !t || tr.dataset.busca.includes(t); tr.hidden = !ok; if(ok) n++; });
  const c = document.getElementById('panOutrosConta'); if(c) c.textContent = `${n} linha(s)`;
}

/* ---------------- popup da ação ---------------- */
function panAbrirAcao(cod){
  const caixa = document.getElementById('panPopup');
  const vmA = PAN.calc && PAN.calc.vm, o = vmA && (vmA.origens[PAN.origem] || vmA.origens.todos);
  const g = o && (o.porAcao.find(x => x.acao === cod) || vmA.P.porAcao.find(x => x.acao === cod));
  if(!caixa || !g) return;
  PAN.focoAntes = document.activeElement;
  caixa.innerHTML = htmlPopupAcao(g, PAN.calc.vm.priorPorAcao.get(cod));
  const b = caixa.querySelector('.pan-pop-fechar'); if(b) b.focus();
  document.addEventListener('keydown', panTeclaPopup);
}
function panFecharAcao(){
  const caixa = document.getElementById('panPopup');
  if(caixa) caixa.innerHTML = '';
  document.removeEventListener('keydown', panTeclaPopup);
  if(PAN.focoAntes && PAN.focoAntes.focus) PAN.focoAntes.focus();
  PAN.focoAntes = null;
}
function panTeclaPopup(e){ if(e.key === 'Escape') panFecharAcao(); }

aoMudarDadosRegistrar(['despesas', 'unidades', 'ugrs', 'pecas', 'acoes'], () => {
  PAN.versao++;
  if(typeof paginaAtual !== 'undefined' && paginaAtual === 'panorama' && IG.lotes) renderPanorama();
});
