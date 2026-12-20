/* ================= Pagamentos (ordens bancárias por favorecido) — regras puras =================
 * Fonte: relatório "Ordens bancárias" do Tesouro Gerencial (uma linha por OB × fonte/natureza).
 * Proteção dos dados pessoais:
 *   - na tela, o CPF aparece só mascarado (***.456.789-**), como no Portal da Transparência; o CNPJ, completo;
 *   - o CPF completo não fica onde um navegador lê: só a exportação (perfil "Exportação de Pagamentos", com
 *     código enviado por e-mail) o devolve, pelo serviço do GEDI no Apps Script.
 * Linha guardada para a tela: { dia: 'AAAA-MM-DD', ug, ugr, ugrNome, tipoDoc: 'CPF'|'CNPJ'|'OUTRO', doc (CPF já
 *   mascarado), favorecido, item: 'exercicio'|'rp', rp, acao, fonte, natureza, naturezaNome, ne, ob, obs, valor }
 */

// colunas da tabela e da exportação (a exportação escolhe quais usar)
const PAG_COLUNAS = [
  { id: 'dia',        titulo: 'Dia do saque' },
  { id: 'unidade',    titulo: 'Unidade' },
  { id: 'ug',         titulo: 'UG executora' },
  { id: 'ugr',        titulo: 'UG responsável' },
  { id: 'doc',        titulo: 'CPF/CNPJ', sensivel: true },
  { id: 'favorecido', titulo: 'Favorecido' },
  { id: 'item',       titulo: 'Exercício ou restos a pagar' },
  { id: 'rp',         titulo: 'Resultado primário' },
  { id: 'acao',       titulo: 'Ação' },
  { id: 'fonte',      titulo: 'Fonte' },
  { id: 'natureza',   titulo: 'Natureza da despesa' },
  { id: 'ne',         titulo: 'Empenho' },
  { id: 'ob',         titulo: 'OB' },
  { id: 'obs',        titulo: 'Observação' },
  { id: 'valor',      titulo: 'Valor (R$)' },
];
const PAG_ITENS = { exercicio: 'Exercício', rp: 'Restos a pagar' };
const PAG_POR_PAGINA = 25;   // padrão de paginação de todo o GEDI (25 por página desde a v6.38); ver nucleo/paginacao.js

const pagDigitos = s => String(s || '').replace(/\D/g, '');
// ***.456.789-** : ficam à vista os dígitos 4 a 9
function mascararCPF(cpf){
  const d = pagDigitos(cpf);
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : '';
}
// formatarCNPJ: em modelo/obras.js
const docNaTela = l => l.tipoDoc === 'CNPJ' ? formatarCNPJ(l.doc) : (l.doc || '');

// a busca por CPF/CNPJ: CPF completo (11 dígitos) compara os 6 dígitos visíveis; CNPJ, inteiro; menos dígitos, trecho
function casaDocumento(l, busca){
  const q = pagDigitos(busca);
  if(!q) return true;
  const visiveis = pagDigitos(l.doc);
  if(q.length === 11) return l.tipoDoc === 'CPF' && visiveis === q.slice(3, 9);
  if(q.length === 14) return l.tipoDoc === 'CNPJ' && visiveis === q;
  return visiveis.includes(q);
}

// f = { acoes: [], mes: '' | 1..12, unidade: '', item: '', doc: '', nome: '' }; unidadeDe(l) → código da unidade
// busca (o campo do cabeçalho da tabela): favorecido, documento (os dígitos visíveis), OB ou observação
function casaBusca(l, busca){
  const t = normalizarTexto(busca || '').trim();
  if(!t) return true;
  if(normalizarTexto(l.favorecido).includes(t) || normalizarTexto(l.obs || '').includes(t) || normalizarTexto(l.ob).includes(t)) return true;
  return /^[\d.\-\/\s]+$/.test(busca) && pagDigitos(busca).length >= 3 && casaDocumento(l, busca);
}
function filtrarPagamentos(linhas, f, unidadeDe){
  const acoes = new Set(f.acoes || []), nome = normalizarTexto(f.nome || '');
  return linhas.filter(l =>
    (!acoes.size || acoes.has(l.acao))
    && (!f.mes || Number(l.dia.slice(5, 7)) === Number(f.mes))
    && (!f.unidade || unidadeDe(l) === f.unidade)
    && (!f.item || l.item === f.item)
    && casaDocumento(l, f.doc)
    && (!nome || normalizarTexto(l.favorecido).includes(nome))
    && casaBusca(l, f.busca));
}

// resumo do que está filtrado: total, pagamentos (OBs), favorecidos, e as quebras por mês e por ação
function resumoPagamentos(linhas){
  const obs = new Set(), fav = new Set(), meses = new Map(), acoes = new Map();
  let total = 0;
  linhas.forEach(l => {
    total += l.valor; obs.add(l.ob); fav.add(l.tipoDoc + l.doc + '|' + l.favorecido);
    const m = Number(l.dia.slice(5, 7));
    if(!meses.has(m)) meses.set(m, { mes: m, obs: new Set(), fav: new Set(), valor: 0 });
    const x = meses.get(m); x.obs.add(l.ob); x.fav.add(l.tipoDoc + l.doc + '|' + l.favorecido); x.valor += l.valor;
    if(!acoes.has(l.acao)) acoes.set(l.acao, { acao: l.acao, obs: new Set(), valor: 0 });
    const a = acoes.get(l.acao); a.obs.add(l.ob); a.valor += l.valor;
  });
  return {
    total, pagamentos: obs.size, favorecidos: fav.size,
    porMes: [...meses.values()].sort((a, b) => a.mes - b.mes).map(x => ({ mes: x.mes, pagamentos: x.obs.size, favorecidos: x.fav.size, valor: x.valor })),
    porAcao: [...acoes.values()].sort((a, b) => b.valor - a.valor).map(x => ({ acao: x.acao, pagamentos: x.obs.size, valor: x.valor })),
  };
}

// ordem da tabela: o saque mais recente primeiro
const ordemPagamentos = (a, b) => b.dia.localeCompare(a.dia) || a.ob.localeCompare(b.ob);
