/* ================= Configuração da fonte de dados ================= */
const SHEET_ID = '1kWa9nu__ZMcGHEsvW0SjCSqIx67lVmSma8IbRqt3J3g';
const GID = '0';
const EXTRA_SHEET_ID = '1glxot4hifQGyDytwTmxaN1_vdZNEUdEynS0Gkok2FPo'; // "Distribuição de recursos"
const EXTRA_GID = '0';
const FORMACAO_SHEET_ID = '1N9FVrxMAOvcjGSCgzPiyi6-DNMRPudBZK091gX8XQvQ'; // "Bases e reforços orçamentários"
const FORMACAO_GID = '814128660';
const FORMACAO_HEAD_ROW_H = 36; // px — altura fixa do cabeçalho da tabela de Formação do Orçamento
const AUTO_REFRESH_MS = 5 * 60 * 1000; // 5 minutos
const PIVOT_HEAD_ROW_H = 36; // px — altura fixa de cada linha do cabeçalho da tabela pivô (ver .pivot-th no CSS)
const EXTRA_HEAD_ROW_H = 40; // px — altura fixa de cada linha do cabeçalho da tabela de Extraorçamentário
const RFEPCT_HEAD_ROW_H = 38; // px — altura fixa de cada linha do cabeçalho da tabela de Indicadores
// Origens de recurso válidas, na ordem da validação da planilha — usado na tela de Totais
// para mostrar toda Origem possível (mesmo sem nenhuma despesa lançada ainda).
const ORIGENS_VALIDAS = ['EFQ', 'LOA', 'PAC', 'RP2', 'RP6', 'RP7', 'RTC']; // EFQ adicionada em ordem alfabética — confirmar posição real na validação, se diferente


/* ================= Perfis de acesso e cadastros =================
 * Perfis são acumuláveis: um usuário pode ter vários (ex.: gestor_planejamento
 * + leitor_recursos_humanos). O cadastro de usuários fica na coleção "usuarios"
 * do Firestore (id do documento = e-mail em minúsculas, campo "perfis").
 */
const PERFIS = {
  administrador: 'Administrador',
  gestor_planejamento: 'Gestor de Planejamento',
  gestor_orcamento: 'Gestor de Orçamento',
  registrador_despesas: 'Demandante de Despesas',
  leitor_orcamentario_financeiro: 'Leitor Orçamentário-Financeiro',
  leitor_recursos_humanos: 'Leitor de Recursos Humanos',
  leitor_obras: 'Leitor do Panorama de Obras',
  assistencia_estudantil: 'Gestor da Assistência Estudantil',
  exporta_pagamentos: 'Exportação de pagamentos',    // permissão: soma-se a quem vê Financeiro → Pagamentos
  exporta_mec: 'Exportação para o MEC',               // permissão: soma-se a quem vê Assistência Estudantil
  importa_contratosgov: 'Importação do ContratosGov',   // v6.40: permissão: vê só a tela de importação do ContratosGov
  importador_automatico: 'Importador automático (conta do GEDI)',
};

// Compatibilidade com o cadastro antigo (campo "grupo"), até cada usuário ser
// salvo de novo pela tela de Usuários — mesma regra aplicada em firestore.rules.
const PERFIS_LEGADO = {
  completo: ['leitor_orcamentario_financeiro', 'leitor_recursos_humanos'],
  limitado: ['leitor_orcamentario_financeiro'],
};

// Perfis ligados a unidades: cada um tem o seu escopo (unidades marcadas ou "todas as unidades")
// Alcance sistêmico (v6.20): enquanto o projeto amadurece, todo perfil vale para todas as unidades — cada pessoa
// pode filtrar uma unidade nas telas, mas não fica restrita a ela. O cadastro de unidades por perfil (escopos)
// continua no modelo de dados, guardado, para quando houver perfis com olhar de uma unidade só. A mesma chave
// está em firestore.rules (função escopo) e no Codigo.js do Apps Script (EXPORTA).
const ALCANCE_SISTEMICO = true;
const PERFIS_POR_UNIDADE = ['gestor_planejamento', 'gestor_orcamento', 'registrador_despesas', 'leitor_orcamentario_financeiro', 'assistencia_estudantil'];
const PERFIS_COM_UNIDADES = ALCANCE_SISTEMICO ? [] : PERFIS_POR_UNIDADE;
// Usuários: os perfis aparecem agrupados pelo módulo a que dão acesso; as permissões de exportação somam-se a um perfil
const GRUPOS_PERFIS = [
  { titulo: 'Administração', perfis: ['administrador', 'importador_automatico'] },
  { titulo: 'Integrações', perfis: ['importa_contratosgov'] },   // v6.40
  { titulo: 'Planejamento', perfis: ['gestor_planejamento', 'registrador_despesas'] },
  { titulo: 'Orçamento e Financeiro', perfis: ['gestor_orcamento', 'leitor_orcamentario_financeiro', 'exporta_pagamentos'] },
  { titulo: 'Assistência Estudantil', perfis: ['assistencia_estudantil', 'exporta_mec'] },
  { titulo: 'Panoramas', perfis: ['leitor_obras'] },   // v6.36: leitores só de panoramas
  { titulo: 'Organização e Pessoal', perfis: ['leitor_recursos_humanos'] },
];
const PERMISSOES_EXPORTACAO = ['exporta_pagamentos', 'exporta_mec'];
const P_ORC = ['administrador', 'gestor_planejamento', 'gestor_orcamento', 'leitor_orcamentario_financeiro'];
const P_RH = ['administrador', 'leitor_recursos_humanos'];
const P_OBRAS = [...P_ORC, 'leitor_obras'];   // obras: quem lê o orçamento herda; o Leitor de Obras vê só as obras (IFPB inteiro)
// Indicadores: todos os perfis de pessoas, menos o Leitor de Obras (que só tem o agrupador Obras)
const P_INDICADORES = null;   // v6.35: o módulo Indicadores é visível para qualquer usuário cadastrado, de qualquer perfil
const P_GESTAO = ['administrador', 'gestor_planejamento', 'gestor_orcamento']; // gestores (histórico, IDs, contadores)
const P_REGISTRO = ['administrador', 'gestor_planejamento', 'registrador_despesas']; // registram despesas
const P_ADMIN = ['administrador'];
const P_PNP = ['administrador', 'gestor_planejamento'];
// v6.40 · ContratosGov (contratos.gov.br): importa a exportação mensal (situação dos contratos). Quem só tem a permissão vê só essa tela de
// Integrações (nada do Tesouro Gerencial); recebe o aviso mensal no login e por e-mail (Codigo.js)
const P_CTGOV = ['administrador', 'gestor_planejamento', 'importa_contratosgov'];   // v6.32: importam os arquivos da PNP e registram a RAPP
// Financeiro (Execuções e Pagamentos): quem lê o orçamento. Pagamentos mostra o CPF mascarado; exportar (com o CPF
// completo, por código enviado por e-mail) só com a permissão "Exportação de pagamentos"
const P_FIN = P_ORC;
const P_EXPORTA_PAGAMENTOS = ['exporta_pagamentos'];
// Assistência Estudantil: o gestor da assistência (por unidade) e o administrador; o arquivo do MEC só com a permissão
const P_ASSIST = ['administrador', 'assistencia_estudantil'];
const P_EXPORTA_MEC = ['exporta_mec'];
// endereço do serviço de exportação (Apps Script publicado como aplicativo web); vazio = ainda não implantado
const SERVICO_EXPORTACAO_URL = '';

/* ================= MÓDULOS =================
 * O GEDI é organizado em módulos. Cada módulo agrupa telas; cada tela diz quais perfis a veem.
 * O menu lateral, as permissões de tela (PAGINAS_PERFIS) e a lista de telas (PAGES) saem daqui:
 * um usuário vê só os módulos que os seus perfis liberam (com vários perfis, a soma deles).
 *   pagina: id usado em switchPage (div #page-<pagina> no index.html e item #nav<Pagina> no menu)
 *   perfis: lista de perfis que veem a tela (null = qualquer usuário cadastrado)
 *   oculta: true = tela existente que não aparece no menu (aberta por outro caminho ou desativada)
 * O código de cada módulo fica em assets/js/modulos/<id>/.
 */
const MODULOS = [
  { id: 'inicio', titulo: null, telas: [
    { pagina: 'sobre', nome: 'Início', icone: 'inicio', perfis: null },
    { pagina: 'ajuda', nome: 'Perguntas frequentes', icone: 'ajuda', perfis: null },
  ] },
  // v6.36 · Panoramas: todos os panoramas num agrupador só, logo abaixo de Início; os módulos ficam com as telas de trabalho.
  // Cada panorama mantém os perfis de antes (quem lê o módulo vê o panorama dele); o Leitor de Obras vê o de Obras;
  // o PNP é de todos. Os leitores dos panoramas de Orçamento e da Assistência virão com os resumos pré-calculados.
  { id: 'panoramas', titulo: 'Panoramas', telas: [
    { pagina: 'panorama', nome: 'Orçamento', icone: 'panorama', perfis: P_ORC },   // título: "Panorama Orçamentário" (v6.47; antes, "Orçamentário e Financeiro")
    { pagina: 'panoramaFin', nome: 'Financeiro', icone: 'financeiro', perfis: P_ORC },   // v6.47; título: "Panorama Financeiro" (restos a pagar e contratos)
    { pagina: 'assistPanorama', nome: 'Assistência Estudantil', icone: 'beneficios', perfis: P_ASSIST },
    { pagina: 'obras', nome: 'Obras', icone: 'obras', perfis: P_OBRAS },   // título: "Panorama das Obras"
    { pagina: 'panoramaPnp', nome: 'PNP', icone: 'base', perfis: P_INDICADORES },   // v6.34; título: "Panorama da Plataforma Nilo Peçanha"
  ] },
  // Dentro de cada agrupamento, as telas em ordem alfabética.
  { id: 'planejamento', titulo: 'Planejamento', telas: [
    { pagina: 'lista', nome: 'Demandas', icone: 'despesas', perfis: [...P_ORC, 'registrador_despesas'], contador: 'navListaBadge' },
    { pagina: 'formacao', nome: 'Formação do Orçamento', icone: 'formacao', perfis: P_ORC },
    { pagina: 'transferencias', nome: 'Transferências', icone: 'transferencias', perfis: P_ORC },
  ] },
  { id: 'orcamento', titulo: 'Orçamento', telas: [
    { pagina: 'balanco', nome: 'Balanço', icone: 'balanco', perfis: P_ORC },
    // dados do Tesouro Gerencial (importados em Integrações → Tesouro Gerencial); a dotação só na visão sistêmica
    { pagina: 'creditos', nome: 'Créditos', icone: 'creditos', perfis: P_ORC },
    { pagina: 'dotacoes', nome: 'Dotações', icone: 'dotacoes', perfis: P_ORC, visaoSistemica: true },
    { pagina: 'empenhos', nome: 'Empenhos', icone: 'empenhos', perfis: P_ORC },
    { pagina: 'peca', nome: 'Peça Orçamentária', icone: 'peca', perfis: P_ORC },
    { pagina: 'totais', nome: 'Totais (antigo)', perfis: P_ORC, oculta: true },
    { pagina: 'detalhe', nome: 'Detalhamento', perfis: P_ORC, oculta: true },
    { pagina: 'extra', nome: 'Nova Distribuição de Custeio', perfis: P_ORC, oculta: true },
  ] },
  { id: 'financeiro', titulo: 'Financeiro', telas: [
    { pagina: 'compromissos', nome: 'Compromissos a pagar', icone: 'compromissos', perfis: P_FIN },   // v6.51
    { pagina: 'contratos', nome: 'Contratos', icone: 'contratos', perfis: P_FIN },
    { pagina: 'execucoes', nome: 'Execuções', icone: 'execucoes', perfis: P_FIN },
    { pagina: 'pagamentos', nome: 'Pagamentos', icone: 'pagamentos', perfis: P_FIN },
  ]},
  { id: 'assistencia', titulo: 'Assistência Estudantil', telas: [
    { pagina: 'beneficios', nome: 'Benefícios', icone: 'beneficios', perfis: P_ASSIST },
  ]},
  { id: 'integracoes', titulo: 'Integrações', telas: [
    { pagina: 'contratosgov', nome: 'ContratosGov', icone: 'contratos', perfis: P_CTGOV },   // v6.40
    { pagina: 'obrasgov', nome: 'ObrasGov', icone: 'obrasgov', perfis: P_ORC },
    { pagina: 'integracoes', nome: 'Tesouro Gerencial', icone: 'integracoes', perfis: P_ORC },
    { pagina: 'pnp', nome: 'Plataforma Nilo Peçanha', icone: 'pnp', perfis: P_PNP },   // v6.42.1: ícone próprio (o do TG era o mesmo)   // v6.32
  ] },
  { id: 'pessoal', titulo: 'Organização e Pessoal', telas: [
    { pagina: 'estrutura', nome: 'Estrutura Organizacional', icone: 'estrutura', perfis: P_RH },
    { pagina: 'funcoes', nome: 'Funções Gratificadas', icone: 'funcoes', perfis: P_RH },
  ] },
  { id: 'indicadores', titulo: 'Indicadores', telas: [
    { pagina: 'basePnp', nome: 'Base MDO', icone: 'base', perfis: P_INDICADORES },   // v6.32; v6.34: Base da Matriz de Distribuição Orçamentária
  ] },
  { id: 'analises', titulo: 'Análises Estratégicas', telas: [
    { pagina: 'pares', nome: 'Análise dos Pares', icone: 'pares', perfis: P_ORC, oculta: true },
    { pagina: 'simulador', nome: 'Simulador QE', icone: 'simulador', perfis: P_ORC, oculta: true },
    { pagina: 'simuladorF', nome: 'Simulador Funcionamento', icone: 'simuladorF', perfis: P_ORC, oculta: true },
  ] },
  { id: 'administracao', titulo: 'Administração', telas: [
    { pagina: 'tabelas', nome: 'Cadastros', icone: 'cadastros', perfis: P_ADMIN },
    { pagina: 'usuarios', nome: 'Usuários', icone: 'usuarios', perfis: P_ADMIN },
    { pagina: 'configuracoes', nome: 'Configurações', icone: 'configuracoes', perfis: P_ADMIN },
    { pagina: 'leituras', nome: 'Leituras do banco', icone: 'leituras', perfis: P_ADMIN },   // v6.31
    { pagina: 'auditoria', nome: 'Histórico de alterações', perfis: P_GESTAO, oculta: true },   // só pela URL (#auditoria)
  ] },
];

// Ícones do menu (traço SVG, 24×24)
const ICONES_MENU = {
  inicio: 'M3 11.5 12 4l9 7.5M5.5 10v9a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-9M10 20v-6h4v6',
  ajuda: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.6M12 16.8v.2',
  painel: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  receitas: 'M3 4h18v17H3zM3 9h18M8 2v4M16 2v4M8 14h3M8 17h6',
  despesas: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5ZM14 3v5h5M12 11v6M9 14h6',
  transferencias: 'M4 8h13M14 5l3 3-3 3M20 16H7M10 13l-3 3 3 3',
  formacao: 'M12 3v18M5 8c0-2 2-3 4-2s2 4 0 4-4-1-4-3M15 15c0 2 2 3 4 2s2-4 0-4-4 1-4 3',
  estrutura: 'M6 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4M6 7v10a2 2 0 0 0 2 2h8M6 12h10M18 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4M18 17a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
  funcoes: 'M12 2 3 7v6c0 5 4 8 9 9 5-1 9-4 9-9V7l-9-5ZM9 12.5l2 2 4-4.5',
  base: 'M19 5 5 19M6.5 4a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M17.5 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5',
  serie: 'M3 3v18h18M7 14l4-5 3 3 5-7',
  pares: 'M9 4a3.2 3.2 0 1 0 0 6.4A3.2 3.2 0 1 0 9 4M17 4a3.2 3.2 0 1 0 0 6.4A3.2 3.2 0 1 0 17 4M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M13 14c.6-.3 1.3-.5 2-.5 3.3 0 6 2.7 6 6',
  simulador: 'M9 3h6v4H9zM4 7h16v14H4zM8 12h8M8 16h5',
  cadastros: 'M4 6h16M4 12h16M4 18h10M18 16a2 2 0 1 0 0 4 2 2 0 1 0 0-4',
  panorama: 'M3 12s3.5-6.5 9-6.5 9 6.5 9 6.5-3.5 6.5-9 6.5S3 12 3 12zM12 9.25a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5z',
  financeiro: 'M4 7.5h16v10H4zM4 11h16M7.5 14.5h3M15.5 7.5V5.5h-7v2',   // v6.47: carteira (Panorama Financeiro)
  peca: 'M4 5h16v14H4zM4 10h16M10 10v9M15 10v9',
  dotacoes: 'M5 3h14v18H5zM9 7h6M9 11h6M9 15h4',
  balanco: 'M12 3v18M5 21h14M4 8h16M7 8l-3 7h6zM17 8l-3 7h6z',
  creditos: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 8v8M8 12h8',
  execucoes: 'M3 21h18M6 17v-5M11 17V7M16 17v-8M21 17V4',
  empenhos: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5ZM14 3v5h5M9 14l2 2 4-4',
  pagamentos: 'M3 7h18v10H3zM3 11h18M7 15h3',
  contratos: 'M7 3h7l5 5v13H7zM14 3v5h5M10 12h6M10 16h6',
  compromissos: 'M4 5h16v14H4zM4 9h16M8 3v4M16 3v4M8 13h3M8 16h5M15 14l1.5 1.5L19 13',
  beneficios: 'M12 3 2 8l10 5 10-5-10-5ZM6 10.5V16c2 2 10 2 12 0v-5.5M22 8v6',
  leituras: 'M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3ZM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  configuracoes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  pnp: 'M12 3v11M7.5 9.5 12 14l4.5-4.5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4',   // v6.42.1: importação da PNP (baixar dados)
  simuladorF: 'M4 6h9M17 6h3M13 4v4M4 12h3M11 12h9M7 10v4M4 18h11M19 18h1M15 16v4',
  integracoes: 'M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5',
  obras: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6M9 11h.01M15 11h.01',
  obrasgov: 'M12 3v4M5 7h14l-1.5 13h-11zM9 11v5M15 11v5M12 11v5',
  usuarios: 'M12 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7M5 20c0-3.6 3.1-6.5 7-6.5s7 2.9 7 6.5',
};

// v6.42.1: no mesmo agrupador do menu, cada tela tem um ícone diferente (aviso no console se repetir)
MODULOS.forEach(m => { const vistos = new Set(); m.telas.forEach(t => { if(vistos.has(t.icone)) console.warn(`Menu: ícone "${t.icone}" repetido em "${m.titulo || m.id}"`); vistos.add(t.icone); }); });

// derivados do registro de módulos
const PAGINAS_PERFIS = {};
const MODULO_DA_PAGINA = {};
const TELA_DA_PAGINA = {};
MODULOS.forEach(m => m.telas.forEach(t => { PAGINAS_PERFIS[t.pagina] = t.perfis; MODULO_DA_PAGINA[t.pagina] = m; TELA_DA_PAGINA[t.pagina] = t; }));

// Listas fixas do registro de despesas (momento de planejamento).
const NATUREZAS = ['Custeio', 'Investimento'];
const RESULTADOS_ANALISE = { deferida: 'Priorizada', indeferida: 'Não priorizada', pendente: 'Aguardando priorização' };
const FINANCIADOR_NENHUM = '000';

// Os valores iniciais de unidades, UGRs, ações e origens ficam na pasta dados/base do repositório
// (arquivos JSON versionados). O administrador os aplica em Administração → Cadastros → Conferir dados básicos.

const ROTULO_STATUS_TRANSF = { prevista: 'Prevista', parcial: 'Parcial', realizada: 'Realizada', cancelada: 'Cancelada' };
const ROTULO_TIPO_TRANSF = { despesa: 'Automática (despesa)', repasse: 'Repasse', troca: 'Troca orçamentária' };
