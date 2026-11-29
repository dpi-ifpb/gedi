# Atualização v6.3 · Integrações com o Tesouro Gerencial (29/11/2026)

## 1 · Firebase (faça primeiro)
As **regras mudaram** (novas coleções `tg_lotes`, `partes` e `ugrs`; novos campos nas unidades). Em Console do Firebase → Firestore Database → **Regras**, substitua todo o conteúdo pelo arquivo `firebase/firestore.rules` deste zip e clique em **Publicar**. Nenhuma coleção precisa ser criada à mão: a primeira importação cria tudo.

## 2 · GitHub (dpi-ifpb/gedi)
Em Add file → Upload files, arraste o CONTEÚDO da pasta `gedi` deste zip (inclui as novas pastas `dados/base/` e `assets/js/modulos/integracoes/`, o arquivo `assets/css/integracoes.css` e `assets/js/modulos/administracao/dados-basicos.js`) e faça o Commit. Nada precisa ser apagado. A página recarrega sozinha na versão 6.3.

## 3 · Cadastro: dados básicos (logo após subir os arquivos)
Entre como administrador e abra **Administração → Cadastros**. No alto aparece o aviso dos **dados básicos** (pasta `dados/base` do repositório). Clique em **Conferir dados básicos**:
- **Novos**: unidades que ainda não estão no cadastro (ex.: Cajazeiras CZ, Alagoa Grande AG, Mamanguape, Queimadas, Sapé). Marque para criar.
- **Diferenças**: UG, tipo, vigência e unidade executora das unidades que já existem (ex.: Sousa passa a valer até 2026). Marque para aplicar; o arquivo prevalece.
Nada é apagado e tudo vai para o histórico. Para mudar os dados básicos depois (ex.: incluir as UGRs), edite os arquivos em `dados/base` no GitHub, publique e confira de novo.

## 4 · Primeiro envio
Em **Integrações → Tesouro Gerencial → Enviar arquivo**, envie os CSVs de **Dotação** e de **Notas de crédito** exportados do Tesouro Gerencial. Quem envia: administrador ou gestor de orçamento com **todas as unidades**. Os demais perfis com acesso ao orçamento consultam.

## O que mudou
- **Novo módulo Integrações**, com a tela **Tesouro Gerencial** e as abas:
  - **Importações**: situação de cada relatório (dados até que dia, em dia ou atrasado) e histórico de envios, com remoção mediante motivo.
  - **Enviar arquivo**: o GEDI reconhece o relatório pelas colunas, confere a estrutura e mostra novas, alteradas, que saíram e iguais antes de gravar. Arquivo idêntico ao vigente é recusado.
  - **Dotação**: dotação por ação, PO e resultado primário (inicial, suplementar, cancelada e remanejada, atualizada, indisponível por tipo), descentralizado pela Reitoria e saldo na setorial, mais a linha do tempo dos movimentos.
  - **Notas de crédito**: crédito líquido por UG (provisão e destaque, recebido e concedido) e a lista de documentos de cada UG.
  - **Como funciona**: colunas esperadas, regras de leitura, eventos do SIAFI e as fórmulas que levam do arquivo às análises.
- **Unidades com vigência por exercício** (“No IFPB”), tipo e unidade executora para as que não têm UG. As 7 unidades do IF Sertão-PB valem até 2026; as 4 em implantação, desde 2027. Uma demanda não pode ser registrada para uma unidade fora da vigência do ano.
- **UGRs** (nova aba em Cadastros): unidade administrada, setor gestor (ex.: Extensão) ou outro. A coluna **UG Responsável** é lida dos relatórios quando existir.
- **Pendências de cadastro nas importações**: UG ou UGR sem cadastro, ou unidade fora da vigência, aparecem como aviso com o cadastro já preenchido.
- **Dados básicos versionados** (pasta `dados/base`) e o botão **Conferir dados básicos**, no lugar de “Carregar valores padrão”.
- **Perguntas frequentes**: novas seções sobre as integrações e o cadastro.
- Pessoal e benefícios (RP 0 e 1) ficam guardados, mas fora das análises por padrão.

---

# Atualização v6.2 · perguntas frequentes e regra do "Editar" (22/11/2026)

## 1 · GitHub (dpi-ifpb/gedi)
Em Add file → Upload files, arraste o CONTEÚDO da pasta `gedi` deste zip (inclui a nova pasta `assets/js/modulos/ajuda/`) e faça o Commit. Nada precisa ser apagado. A página recarrega sozinha na versão 6.2.

## 2 · Firebase
Se a v6.1 já foi implantada, nada muda. Se ainda não, publique antes as regras deste zip (`firebase/firestore.rules`), como descrito na v6.1 abaixo.

## O que mudou
- **Perguntas frequentes**: nova tela no menu, logo abaixo de Início, para todos os perfis. As perguntas ficam organizadas por seção/módulo, com busca por palavra (ignora acentos e destaca o termo) e filtro por seção. Cada pessoa vê só as seções das telas que acessa.
- **Editar só para quem registrou**: em análise ou em ajuste, o botão **Editar** aparece só para quem registrou a demanda (o demandante da unidade, ou o gestor que registrou a própria demanda). O gestor de planejamento que analisa não edita: usa **Devolver para ajuste**. Depois de priorizada, ele pode corrigir a priorização.
- **Botões mais curtos** no detalhe da demanda: **Analisar**, **Editar** e **Cancelar** (o botão de sair passou a ser **Voltar**).

---

# Atualização v6.1 · fluxo das demandas revisado (20/11/2026 · revisão 6.1.1)

## 1 · Firebase (faça primeiro)
As **regras mudaram**. Em Console do Firebase → Firestore Database → **Regras**, substitua todo o conteúdo pelo arquivo `firebase/firestore.rules` deste zip e clique em **Publicar**.
Nenhuma coleção precisa ser apagada: as demandas existentes continuam válidas (em análise, priorizadas, não priorizadas). As que estavam **inativadas** passam a aparecer como **Canceladas**.

## 2 · GitHub (dpi-ifpb/gedi)
Em Add file → Upload files, arraste o CONTEÚDO da pasta `gedi` deste zip e faça o Commit. Nada precisa ser apagado. A página recarrega sozinha na versão 6.1.1.
> Se você já tinha publicado a 6.1: as regras do Firebase não mudaram na 6.1.1; basta subir os arquivos.

## O que mudou
- **"Despesas" agora é "Demandas"** (menu, tela e botão **+ Nova demanda**).
- **Abas**: Todas · **Minhas pendências** · Em análise, no estilo segmentado. As demais situações ficam no filtro **Situação** (ao escolher uma situação, nenhuma aba fica marcada; clicar numa aba limpa o filtro). O contador do menu passa a ser o de **Minhas pendências** de cada pessoa.
- **Situação e próximo passo** em cada linha: Em análise, Em ajuste, Priorizada, Em execução, Concluída, Não priorizada, Cancelada.
- **Devolver para ajuste**: na análise, o gestor de planejamento pode devolver a demanda com o motivo. O demandante vê o motivo, ajusta e **reenvia para análise**.
- **Execução com o gestor de orçamento**: empenhos, pagamentos e evolução física passam a ser lançados pelo **gestor de orçamento da unidade executora** (antes: gestor de planejamento).
- **Empenho só com recurso**: quando a fonte é outra unidade (ex.: Reitoria), o empenho só é liberado depois que a transferência estiver *realizada* (NC lançada). A regra vale também no servidor.
- **Cancelar demanda** (substitui *Inativar*): só **antes do 1º empenho**, com motivo. A tela avisa que **o setor de orçamento pode já ter iniciado o processo de geração do empenho** e pede a confirmação de que isso foi verificado. Se a transferência já tiver NC, é preciso anular a NC antes.
- **Tesouro Gerencial**: empenhos e pagamentos serão importados diretamente do Tesouro Gerencial. Até lá, o lançamento manual continua na tela Execução, com aviso de que é provisório.
- A seta das caixas de seleção ficou mais afastada da borda direita.

## Atenção para os perfis
Quem lançava empenhos e pagamentos como **gestor de planejamento** precisa agora do perfil **gestor de orçamento** nas unidades executoras (Administração → Usuários).

---

# Atualização v6.0 · nova interface e projeto organizado por módulos (05/11/2026)

## 1 · GitHub (dpi-ifpb/gedi)
Esta versão **muda arquivos de lugar**: os scripts agora ficam em pastas por módulo. Por isso, faça assim:
1. No repositório, **apague** estes itens da versão anterior:
   - a pasta `assets/js/pages/` (abra a pasta e use ⋯ → Delete directory, ou apague arquivo por arquivo);
   - os arquivos `assets/js/app.js`, `assets/js/auth.js`, `assets/js/config.js` e `assets/js/utils.js` (agora em `assets/js/nucleo/`).
   Eles deixaram de ser usados; se ficarem, não quebram nada, mas confundem.
2. Em Add file → Upload files, arraste o CONTEÚDO da pasta `gedi` deste zip (inclui `versao.json` e as novas pastas `assets/js/nucleo/` e `assets/js/modulos/`) e faça o Commit.
3. Aguarde alguns minutos. A página recarrega sozinha na versão 6.0.

## 2 · Firebase
Nada muda: as regras são as mesmas da v5.6 e nenhuma coleção precisa ser apagada.

## O que mudou
- **Entrada (login)**: ilustração à esquerda e formulário branco à direita.
- **Menu lateral por módulos**: cada pessoa vê só os módulos que os seus perfis liberam. A tela atual tem uma linha na borda esquerda e o nome em negrito; o fundo claro aparece ao passar o mouse. O menu abre e fecha pelo botão no topo.
- **Faixa do topo**: módulo e tela atuais, escopo de unidades e o usuário, com o botão **Sair**.
- **Formulários dentro da área principal**: abrem no lugar da lista, com "Voltar" e os botões no rodapé. Não há mais painel lateral.
- **Nova despesa em duas etapas**: botões **Salvar** (aguarda priorização) e, para o gestor de planejamento, **Salvar e priorizar**, que grava a demanda e abre a priorização.
- **Projeto organizado por módulos**: `assets/js/nucleo/` (base comum) e `assets/js/modulos/<módulo>/`. O registro `MODULOS` (em `nucleo/config.js`) define menu e permissões.
