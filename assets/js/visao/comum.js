/* ================= Visão · formatação comum =================
 * Funções que só transformam valores em texto ou HTML (datas, números, moeda, percentuais).
 */
const igData = iso => iso ? iso.split('-').reverse().join('/') : '—';
const igDataHora = d => d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
// etiqueta de uma fonte importada, igual em todas as telas (Integrações dos Panoramas e do Início):
// verde = conferida hoje (importação nova ou arquivo sem mudanças); laranja = conferida em outro dia ou sem importação.
// s = situacaoDaFonte(...) (modelo/integracoes.js); texto: substitui o "Rótulo até dd/mm/aaaa" padrão.
function tagFonte(s, rotulo, texto){
  if(s.situacao === 'falta') return { rot: `${rotulo}: sem importação`, cls: 'pan-tag-falta', title: 'Sem importação' };
  const partes = [`Importado em ${igDataHora(s.importadaEm)}`];
  if(s.conferidaEm) partes.push(`conferido em ${igDataHora(s.conferidaEm)}, sem mudanças`);
  if(s.situacao !== 'hoje') partes.push('não conferido hoje');
  return { rot: texto || `${rotulo} até ${igData(s.ate)}`, cls: s.situacao === 'hoje' ? 'ok' : 'pan-tag-falta', title: partes.join(' · ') };
}
const htmlTagFonte = (t, onclick) => onclick
  ? `<button type="button" class="ig-chip pan-tag ${t.cls || ''}" onclick="${onclick}"${t.title ? ` title="${escapeAttr(t.title)}"` : ''}>${escapeHtml(t.rot)}</button>`
  : `<span class="ig-chip pan-tag ${t.cls || ''}"${t.title ? ` title="${escapeAttr(t.title)}"` : ''}>${escapeHtml(t.rot)}</span>`;
/* Barra de integrações das telas de lista (v6.38): logo abaixo do título, com as tags das fontes dos dados.
 * Fica na própria .topbar-left (perto do título); o espaço depois dela é o mesmo de uma tela sem barra.
 * Panoramas e as telas de Integrações não usam a barra (têm a sua seção de integrações). Sem tags, a barra some. */
function definirBarraIntegracoes(pagina, tags, onclick){
  const alvo = document.querySelector(`#page-${pagina} .topbar-left`);
  if(!alvo) return;
  let barra = alvo.querySelector(':scope > .barra-int');
  if(!barra){ barra = document.createElement('div'); barra.className = 'barra-int'; barra.setAttribute('role', 'group'); barra.setAttribute('aria-label', 'Dados importados'); alvo.appendChild(barra); }
  barra.innerHTML = (tags || []).map(t => htmlTagFonte(t, onclick)).join('');
  barra.hidden = !(tags || []).length;
}
const MESES_NOMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
// valor sem o símbolo da moeda, para tabelas largas (ex.: meses em colunas)
const igValor = v => (Math.abs(v) < 0.005 ? 0 : v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const igNum = v => (Number(v) || 0).toLocaleString('pt-BR');
const igBRL = v => fmtBRL(Number(v) || 0);
const igCel = v => Math.abs(Number(v) || 0) < 0.005 ? '<span class="muted">—</span>' : fmtBRLCell(v);
const igPct = (a, b) => b > 0 ? `${(a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—';
const igDias = d => d == null ? '—' : `${Math.round(d)} ${Math.round(d) === 1 ? 'dia' : 'dias'}`;
// argumento seguro para um onclick com aspas simples
const jsArg = o => JSON.stringify(o).replace(/'/g, '\\u0027').replace(/</g, '\\u003c');
// opções de um <select> de ações
// nomes em caixa alta (como vêm do SIAFI e do cadastro) → só a primeira letra das palavras em maiúscula,
// menos preposições, artigos e conjunções; siglas conhecidas e códigos com números ficam como estão
const PALAVRAS_MINUSCULAS = new Set(['a', 'à', 'ao', 'aos', 'as', 'às', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'nas', 'no', 'nos', 'o', 'os', 'ou', 'para', 'pela', 'pelas', 'pelo', 'pelos', 'por', 'sem', 'sob', 'um', 'uma']);
const SIGLAS = new Set(['IFPB', 'IF', 'IFS', 'IFPE', 'IFRN', 'UFPB', 'UFCG', 'UEPB', 'LTDA', 'EIRELI', 'EPP', 'ME', 'SA', 'CNPJ', 'CPF', 'NF', 'DG', 'DAEST', 'PAPE', 'PRAE', 'PRAF', 'PRE', 'DGTI', 'DGEP', 'CODIR', 'UGR', 'NE', 'OB', 'PI', 'EAD', 'PB', 'INSS', 'FGTS', 'SEBRAE', 'SENAI', 'CREA', 'EPT', 'MEC', 'SETEC', 'PNAE', 'PDDE', 'SUS', 'TED', 'UG', 'UO', 'PO', 'RP', 'EJA', 'PROEJA', 'PRONATEC', 'CNPQ', 'CAPES', 'FNDE', 'TI', 'TIC', 'II', 'III', 'IV', 'PAC', 'SIAFI', 'SIOP', 'LOA', 'PLOA', 'RFEPCT', 'EPCT', 'PNAES', 'ENEM', 'SISU', 'MCTI', 'COVID', 'ONU', 'ODS', 'PPA', 'GND']);
// o SIAFI grava sem acentos: devolve os mais comuns nos nomes de ações (terminações -ção/-ções/-são e palavras frequentes)
const ACENTOS = { joao: 'joão', comercio: 'comércio', industria: 'indústria', gracas: 'graças', oficio: 'ofício', auxilio: 'auxílio', patrimonio: 'patrimônio', energia: 'energia', agua: 'água', aguas: 'águas', maranhao: 'maranhão', paraiba: 'paraíba', sousa: 'sousa', esperanca: 'esperança', picui: 'picuí', catole: 'catolé', guarabira: 'guarabira', itabaiana: 'itabaiana', estudantil: 'estudantil', academica: 'acadêmica', tecnico: 'técnico', tecnica: 'técnica', tecnicos: 'técnicos', material: 'material', manutencao: 'manutenção', construcao: 'construção', instituicoes: 'instituições', educacao: 'educação', cientifica: 'científica', tecnologica: 'tecnológica', tecnologico: 'tecnológico', nao: 'não',
  assistencia: 'assistência', publica: 'pública', publico: 'público', publicos: 'públicos', publicas: 'públicas', servicos: 'serviços', saude: 'saúde', beneficios: 'benefícios', previdencia: 'previdência',
  uniao: 'união', tecnico: 'técnico', tecnica: 'técnica', basica: 'básica', ciencia: 'ciência', academica: 'acadêmica', medico: 'médico', odontologica: 'odontológica',
  auxilio: 'auxílio', credito: 'crédito', orcamento: 'orçamento', economico: 'econômico', agua: 'água', area: 'área', orgao: 'órgão', orgaos: 'órgãos',
  familia: 'família', politica: 'política', politicas: 'políticas', juridica: 'jurídica', fisica: 'física', obrigatoria: 'obrigatória', pre: 'pré', ambito: 'âmbito',
  emergencia: 'emergência', estrategica: 'estratégica', estrategico: 'estratégico', historico: 'histórico', patrimonio: 'patrimônio',
  exigencia: 'exigência', exigencias: 'exigências', especifica: 'específica', especifico: 'específico', especificas: 'específicas', deficiencia: 'deficiência', deficiencias: 'deficiências', extensao: 'extensão',
  inovacao: 'inovação', manutencao: 'manutenção', implantacao: 'implantação', reestruturacao: 'reestruturação', expansao: 'expansão', capacitacao: 'capacitação',
  qualificacao: 'qualificação', formacao: 'formação', alimentacao: 'alimentação', pensoes: 'pensões', remuneracao: 'remuneração', contribuicao: 'contribuição', beneficio: 'benefício', indigena: 'indígena', indigenas: 'indígenas',
  graduacao: 'graduação', pos: 'pós', permanencia: 'permanência', tecnicos: 'técnicos', tecnicas: 'técnicas',
  cientificas: 'científicas', cientifico: 'científico', academico: 'acadêmico', academicos: 'acadêmicos', instalacoes: 'instalações', laboratorios: 'laboratórios',
  laboratorio: 'laboratório', eletrica: 'elétrica', decorrencia: 'decorrência', sentencas: 'sentenças',
  precatorios: 'precatórios', indenizacoes: 'indenizações', restituicoes: 'restituições', medicos: 'médicos', odontologicos: 'odontológicos',
  periodo: 'período', eletronica: 'eletrônica', eletronico: 'eletrônico', informacao: 'informação', comunicacao: 'comunicação', difusao: 'difusão', avaliacao: 'avaliação',
  gestao: 'gestão', administracao: 'administração', basicas: 'básicas', ciencias: 'ciências', agricola: 'agrícola', agricolas: 'agrícolas', acoes: 'ações', acao: 'ação', orcamentaria: 'orçamentária', orcamentarias: 'orçamentárias', fisicas: 'físicas', socioeconomica: 'socioeconômica', socioeconomico: 'socioeconômico', inclusao: 'inclusão' };
const acentuar = p => ACENTOS[p] || p.replace(/coes$/, 'ções').replace(/cao$/, 'ção').replace(/soes$/, 'sões').replace(/(?<=[^s])sao$/, 'são');
function capitalizarNome(texto){
  return String(texto || '').toLowerCase().split(/(\s+|-|\/|\()/).map((p, i, arr) => {
    if(!p || /^\s+$|^[-/(]$/.test(p)) return p;
    const up = p.toUpperCase();
    if(SIGLAS.has(up.replace(/[^A-Z0-9]/g, '')) || /\d/.test(p)) return up;
    const primeira = arr.slice(0, i).every(x => !x || /^\s+$|^[-/(]$/.test(x));
    const fim = (p.match(/[,.;:…]+$/) || [''])[0], base = fim ? p.slice(0, -fim.length) : p;
    if(!primeira && PALAVRAS_MINUSCULAS.has(base)) return p;
    const q = acentuar(base) + fim;
    return q.charAt(0).toUpperCase() + q.slice(1);
  }).join('');
}
// descrição da ação (sem o código), capitalizada
// nomes das ações lidos nos relatórios do Tesouro Gerencial (o controle do Panorama preenche): reserva da tabela de ações
// nomes das ações vindos dos relatórios (dotação; créditos e execução quando trazem "Ação Governo"), de qualquer tela
let NOMES_ACOES_TG = new Map();
function juntarNomesAcoesTG(m){ m.forEach((nome, acao) => { if(nome && nome.length > (NOMES_ACOES_TG.get(acao) || '').length) NOMES_ACOES_TG.set(acao, nome); }); }
function descricaoAcao(codigo){
  const a = TABELAS.acoes.find(x => x.codigo === codigo);
  const nome = a && a.descricao ? a.descricao : NOMES_ACOES_TG.get(codigo);
  return nome ? capitalizarNome(nome) : '';
}
// ação sem nome no cadastro nem nos relatórios importados (em geral, crédito de outro órgão): diz isso, em vez de ficar em branco
const opcoesAcoes = (acoes, sel) => acoes.map(a => `<option value="${a}"${a === sel ? ' selected' : ''}>${a} · ${escapeHtml(descricaoAcao(a).slice(0, 70) || 'sem nome nos relatórios importados')}</option>`).join('');
// trilha (breadcrumb): itens = [{ rotulo, onclick? }]; o último é a tela atual
const htmlTrilha = itens => itens.map((it, i) => {
  const ultimo = i === itens.length - 1;
  const el = ultimo ? `<span aria-current="page">${escapeHtml(it.rotulo)}</span>`
    : it.onclick ? `<a href="#" onclick="${it.onclick}; return false;">${escapeHtml(it.rotulo)}</a>` : `<span>${escapeHtml(it.rotulo)}</span>`;
  return el + (ultimo ? '' : '<span class="sep" aria-hidden="true">›</span>');
}).join('');

/* ---------------- treemap (projeto gráfico) ----------------
 * Retângulos proporcionais aos valores (algoritmo "squarified": linhas e colunas o mais quadradas possível).
 * itens = [{ rotulo, valor, sub?, onclick?, titulo? }] (só positivos); cores da paleta dos gráficos, do maior
 * (mais escuro) para o menor. Inclui uma tabela só para leitores de tela com os mesmos números. */
function layoutTreemap(valores, W, H){
  const total = valores.reduce((s, v) => s + v, 0);
  if(!total) return [];
  const area = valores.map(v => v / total * W * H);
  const rects = new Array(valores.length);
  let x = 0, y = 0, w = W, h = H, i = 0;
  const pior = (linha, lado) => { const s = linha.reduce((a, b) => a + b, 0), mx = Math.max(...linha), mn = Math.min(...linha);
    return Math.max(lado * lado * mx / (s * s), (s * s) / (lado * lado * mn)); };
  while(i < area.length){
    const lado = Math.min(w, h), linha = [area[i]];
    let j = i + 1;
    while(j < area.length && pior([...linha, area[j]], lado) <= pior(linha, lado)){ linha.push(area[j]); j++; }
    const s = linha.reduce((a, b) => a + b, 0);
    if(w >= h){   // coluna à esquerda
      const cw = s / h; let yy = y;
      linha.forEach((a, k) => { const rh = a / cw; rects[i + k] = { x, y: yy, w: cw, h: rh }; yy += rh; });
      x += cw; w -= cw;
    } else {      // linha no topo
      const rh = s / w; let xx = x;
      linha.forEach((a, k) => { const rw = a / rh; rects[i + k] = { x: xx, y, w: rw, h: rh }; xx += rw; });
      y += rh; h -= rh;
    }
    i = j;
  }
  return rects;
}
function htmlTreemap(itens, opcoes){
  const o = opcoes || {}, W = 1000, H = o.altura || 440;
  const lista = itens.filter(x => x.valor >= 0.005).sort((a, b) => b.valor - a.valor);
  if(!lista.length) return `<p class="muted treemap-vazio">${o.vazio || 'Nada a mostrar.'}</p>`;
  const total = lista.reduce((s, x) => s + x.valor, 0);
  const rects = layoutTreemap(lista.map(x => x.valor), W, H);
  const pctTxt = v => `${(v / total * 100).toFixed(1).replace('.', ',')}%`;
  const blocos = lista.map((x, k) => {
    const r = rects[k], cor = Math.min(k, 7) + 1;
    const grande = r.w > 150 && r.h > 70, medio = !grande && r.w > 110 && r.h > 34;
    const rotulo = grande ? `<span class="tm-nome">${escapeHtml(x.rotulo)}</span><span class="tm-pct">${pctTxt(x.valor)}</span>${x.sub ? `<span class="tm-sub">${escapeHtml(x.sub)}</span>` : ''}`
      : medio ? `<span class="tm-nome">${escapeHtml(x.rotulo)} · ${pctTxt(x.valor)}</span>` : '';
    const tag = x.onclick ? 'button type="button"' : 'div';
    return `<${tag} class="tm-bloco tm-c${cor}" style="left:${(r.x / W * 100).toFixed(3)}%; top:${(r.y / H * 100).toFixed(3)}%; width:${(r.w / W * 100).toFixed(3)}%; height:${(r.h / H * 100).toFixed(3)}%;"
      ${x.onclick ? `onclick="${x.onclick}"` : ''} title="${escapeAttr(`${x.rotulo}: ${fmtBRL(x.valor)} (${pctTxt(x.valor)})${x.titulo ? ' · ' + x.titulo : ''}`)}" aria-label="${escapeAttr(`${x.rotulo}: ${fmtBRL(x.valor)}, ${pctTxt(x.valor)}`)}"><span class="tm-in">${rotulo}</span></${x.onclick ? 'button' : 'div'}>`;
  }).join('');
  return `<div class="treemap" style="aspect-ratio:${W} / ${H};" role="group" aria-label="${escapeAttr(o.rotulo || 'Distribuição dos valores')}">${blocos}</div>
    <div class="sr-only"><table><caption>${escapeHtml(o.rotulo || 'Distribuição dos valores')}</caption><tbody>${lista.map(x => `<tr><th scope="row">${escapeHtml(x.rotulo)}</th><td>${fmtBRL(x.valor)}</td><td>${pctTxt(x.valor)}</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- indicador com duas formas de ver: gráfico e tabela (v6.24) ----------
 * Cada indicador traz os dois: o gráfico (um <canvas> que a tela desenha depois) e a tabela com os mesmos números.
 * A escolha vale enquanto a pessoa estiver na tela (VIS_IND). */
const VIS_IND = {};
function htmlIndicador({ id, titulo, descricao, tabela, altura, grafico, nivel, acoesTabela }){   // grafico: HTML pronto no lugar do canvas; acoesTabela: botões ao lado do seletor, só no modo tabela
  // v6.24: o título (N2 ou N3, com o fio de sempre) fica fora; o conteúdo vai numa caixa de conteúdo (.caixa, fundo bege),
  // com a descrição e o seletor Gráfico | Tabela no alto. Nível 3 só dentro de um bloco de nível 2.
  const modo = VIS_IND[id] || 'grafico';
  const bt = (m, rot) => `<button type="button" role="tab" class="${modo === m ? 'on' : ''}" aria-selected="${modo === m}" onclick="visIndicador('${id}', '${m}')">${rot}</button>`;
  const tit = !titulo ? '' : nivel === 2 ? `<h2 class="titulo-n2">${titulo}</h2>` : `<h3 class="ig-h3 ind-h3">${titulo}</h3>`;   // sem título: só a caixa
  return `<section class="ind-bloco" id="ind-${id}">${tit}
    <div class="caixa ind">
      <div class="ind-cab"><p class="ind-desc">${descricao || ''}</p>${acoesTabela ? `<div class="ind-acoes"${modo === 'grafico' ? ' hidden' : ''}>${acoesTabela}</div>` : ''}<div class="ind-vis" role="tablist" aria-label="Forma de ver">${bt('grafico', 'Gráfico')}${bt('tabela', 'Tabela')}</div></div>
      <div class="ind-grafico"${modo === 'tabela' ? ' hidden' : ''}><div class="ind-painel">${grafico || `<div class="ind-canvas" style="height:${altura || 300}px"><canvas id="cv-${id}"></canvas></div>`}</div></div>
      <div class="ind-tabela"${modo === 'grafico' ? ' hidden' : ''}><div class="panel"><div class="tabela-wrap">${tabela}</div></div></div>
    </div>
  </section>`;
}
function visIndicador(id, modo){
  VIS_IND[id] = modo;
  const s = document.getElementById('ind-' + id);
  if(!s) return;
  s.querySelector('.ind-grafico').hidden = modo !== 'grafico';
  s.querySelector('.ind-tabela').hidden = modo !== 'tabela';
  const ac = s.querySelector('.ind-acoes'); if(ac) ac.hidden = modo !== 'tabela';
  s.querySelectorAll('.ind-vis button').forEach((b, i) => { const on = (i === 0) === (modo === 'grafico'); b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  const cv = document.getElementById('cv-' + id);
  if(modo === 'grafico' && cv && typeof Chart !== 'undefined' && Chart.getChart(cv)) Chart.getChart(cv).resize();
}
// cores dos gráficos (base.css, --gf1…--gf8) e um gráfico novo num canvas (o anterior, se houver, sai)
function corGrafico(n, padrao){ return (getComputedStyle(document.documentElement).getPropertyValue('--gf' + n) || padrao || '#442F73').trim(); }
function novoGrafico(id, config){
  const cv = document.getElementById('cv-' + id);
  if(!cv || typeof Chart === 'undefined') return null;
  const antes = Chart.getChart(cv); if(antes) antes.destroy();
  config.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: false }, config.options || {});
  return new Chart(cv.getContext('2d'), config);
}
const eixoMilhoes = v => Math.abs(v) >= 1e6 ? `${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi` : Math.abs(v) >= 1e3 ? `${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 0 })} mil` : String(v);

