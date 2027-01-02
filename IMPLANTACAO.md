# Atualização v6.53.0 · Ordenação e unidades em Compromissos a pagar; trilha em barra sempre visível (02/01/2027)

## O que muda
**Compromissos a pagar**
- **Ordenação pelas colunas.** Clique no título de qualquer coluna:
  - o primeiro clique ordena em ordem crescente, o segundo em decrescente e o terceiro volta à ordem padrão (vencidos primeiro);
  - "Valor" começa do maior;
  - a ordem vale para toda a lista filtrada, não só para a página que está na tela;
  - o PDF sai na mesma ordem da tela.
- **Unidades atendidas pela Reitoria.** A unidade do compromisso passa a vir do empenho, pela UG e pela UGR registradas na execução. Assim, um compromisso emitido pela Reitoria para Pedras de Fogo, por exemplo, passa a contar como Pedras de Fogo, e essas unidades aparecem no filtro. Se o empenho não estiver na execução importada, vale a UG emitente.
- **Filtro "Documento hábil" retirado.** As siglas não têm uma correspondência oficial direta que permita dar nome a todas.

**Trilha (em todas as telas que têm trilha)**
- A trilha passa a ser uma barra própria no alto da área de conteúdo, com 7 px acima e abaixo do texto.
- Ao rolar a tela, a barra continua visível, presa logo abaixo da faixa do topo.
- O título fica 18 px abaixo da barra.
- O espaço entre o título e o conteúdo diminuiu 3 px em todas as telas.

## Implantação
Só o site. Faça o merge e confira se o `versao.json` mostra **6.53.0**.

---


# Atualização v6.52.2 · Mesmo tamanho de fonte em todas as tabelas (01/01/2027)

## O que muda
Todas as tabelas passam a usar o tamanho da tabela de Compromissos a pagar:
- **13,5 px no texto das células.** Antes, a maioria das tabelas usava 15,5 px, e algumas tinham de 14 a 14,5 px.
- **12,5 px nos códigos em fonte de código**, como empenho e CNPJ.
- **12,5 px na segunda linha das células.**
- **12 px nos selos e nos títulos das colunas.**

O empenho passa a aparecer em fonte de código em todas as tabelas, como já aparecia em Empenhos.

## Implantação
Só o site. Faça o merge e confira se o `versao.json` mostra **6.52.2**.

---


# Atualização v6.52.1 · Ajuste da tela de entrada (01/01/2027)

## O que muda
- A coluna branca fica mais larga, com 480 px em vez de 400 px.
- A logo e o título ficaram menores, na mesma proporção.
- O conjunto da logo com o título fica centralizado, com o mesmo espaço até as duas bordas, e a logo fica mais afastada do título (24 px de cada lado do fio).

## Implantação
Só o site. Faça o merge e confira se o `versao.json` mostra **6.52.1**.

---


# Atualização v6.52.0 · Tela de entrada, fonte do texto e aviso de importação que falta (01/01/2027)

## O que muda
- **Tela de entrada**: a área colorida fica só com a ilustração, menor (640 px), no canto de baixo à esquerda. Na coluna branca, no alto, a logo do IFPB e o título "Gestão Estratégica e Desenvolvimento Institucional" lado a lado, no estilo do título das telas (Oswald, caixa alta, preto). A logo usa uma versão recortada, sem margem própria, e o título ocupa toda a largura que sobra. O aviso de acesso, o botão do Google e o contato ficam no pé. Sem o subtítulo.
- **Fonte do texto**: Source Sans 3, mais leve, no texto corrido, nas tabelas e nos campos. Os títulos seguem em Plus Jakarta Sans e Oswald. Os rótulos das fichas, como "EMPENHO · UG EXECUTORA", deixam a fonte de código e passam à do texto, em seminegrito. Os textos auxiliares pequenos ganham 1 px.
- **Importação que falta**: nas telas que dependem do Tesouro Gerencial, uma faixa padrão logo abaixo do título diz qual relatório falta no exercício escolhido (por exemplo, "Execuções de 2027"), com o link para as importações. No início do ano, lembra de trocar o ano nos relatórios agendados. Telas: Panoramas Orçamento, Financeiro e Assistência Estudantil; Balanço, Créditos, Dotações, Empenhos, Execuções e Peça; Contratos, Pagamentos, Benefícios e Compromissos a pagar.
- **Arquivo que não carregou**: se a página abrir durante a publicação de uma versão nova e algum arquivo do GEDI não carregar, aparece "Parte do GEDI não carregou… Recarregar", em vez de erros como "TG is not defined".

## Implantação
Só o site. Faça o merge e confira se o `versao.json` mostra **6.52.0**. Recarregue a página com Ctrl+Shift+R (Cmd+Shift+R no Mac) para pegar a fonte nova.

## Conferência
- Sair e ver a tela de entrada (computador e celular).
- Trocar o exercício para 2027: a faixa aparece em Empenhos, Panoramas etc.
- Abrir um empenho: a ficha com a fonte nova e os rótulos sem a fonte de código.

---


# Atualização v6.51.2 · Correção da leitura das Execuções e cores dos avisos (01/01/2027)

## O que muda
- **Correção urgente**: desde a v6.51.0, a leitura do relatório de **Execuções** parava com o erro "lista is not defined" (uma linha da contagem de pessoas físicas dos Compromissos a pagar ficou, por engano, na leitura da execução). As Execuções não entravam, nem no envio manual nem na importação automática. A linha volta para o lugar certo; os demais relatórios não foram afetados.
- **Integrações → Enviar arquivo**: o arquivo idêntico ao da importação vigente aparece numa caixa **verde**, "Já importado: nada a atualizar", e não mais em vermelho, como se fosse um erro. Os avisos informativos (por exemplo, "pagamentos a pessoas físicas entram somados…") passam a uma caixa neutra, "Para saber". Os erros que impedem a importação continuam em laranja.
- Nenhuma regra muda: o arquivo idêntico continua sem ser importado de novo, e a importação vigente fica registrada como conferida.

## Implantação
Só o site. Faça o merge e confira se o `versao.json` mostra **6.51.2**. Depois, **reenvie o relatório de Execuções** (ou aguarde o próximo e-mail), porque os de hoje não entraram.

---


# Atualização v6.51.1 · Lembrete do ano nos relatórios do Tesouro Gerencial (01/01/2027)

## O que muda
- **Virada do ano**: quem importa vê, ao entrar, uma janela "Atualize o ano dos relatórios" com os relatórios do Tesouro Gerencial filtrados pelo ano que ainda trazem o ano anterior (Dotações, Créditos, Execuções, Execuções – eventos, Ordens bancárias, Pagamentos por documento, Contratos; e Contratos e identificações, que pedem o ano novo na lista de anos). O aviso volta a cada acesso até chegar a primeira importação do ano novo de cada relatório; se houver também o aviso do ContratosGov, aparece depois dele.
- **Integrações → Tesouro Gerencial → Importações**: a mesma lista numa faixa no alto, enquanto houver pendência.
- Compromissos a pagar não entram (não têm filtro de ano).

## Implantação
Só o site; sem mudança de dados, regras ou Apps Script. Faça o merge e confira se o `versao.json` mostra **6.51.1**.

## Conferência
- Entrar como quem importa: a janela lista os relatórios ainda em 2026. Depois de importar um relatório de 2027, ele sai da lista.

---


# Atualização v6.51.0 · Compromissos a pagar (01/01/2027)

## O que muda
- **Financeiro → Compromissos a pagar** (tela nova): o que foi liquidado e ainda não foi pago ou recolhido, do relatório "Compromissos a pagar" do Tesouro Gerencial. Cartões de vencidos (com faixas de atraso), vencem no dia, próximos 7 dias e retenções e encargos a recolher; alerta de juros de mora; grupos (fornecedores, pessoas físicas, retenções, folha, regularizações, pendências de anos anteriores); **busca pela nota fiscal**, documento hábil, processo, empenho ou credor; empenho e contrato ligados; PDF; conferência com o liquidado a pagar das Execuções.
- **Panorama Financeiro → Principal**: cartões "Compromissos vencidos" e "Vencem em até 7 dias".
- **Integrações**: o relatório é reconhecido no envio manual e na importação automática (corrige o erro "Não encontrei o cabeçalho…" do e-mail de hoje). As linhas repetidas por nota fiscal contam uma vez; pessoa física só com CPF mascarado, sem nome nem nota.

## Implantação
1. **Regras do Firestore**: publique `firebase/firestore.rules` (o tipo `compromissos` em `tg_lotes` e nas partes). Sem isso, a importação é recusada.
2. Faça o merge e confira se o `versao.json` mostra **6.51.0**. O Apps Script não muda (lê o modelo do site).
3. **Tesouro Gerencial**: mantenha o relatório "Compromissos a pagar" como está (estrutura no README, 6.4B), agendado por e-mail todo dia.
4. Reenvie o e-mail de hoje ou importe o arquivo manualmente (Integrações → Enviar arquivo).

## Conferência
- Integrações: a prévia mostra ~2.400 compromissos em aberto e o total sem repetições (31/12/2026: R$ 126.688.277,26; o arquivo soma R$ 126.904.994,76).
- Financeiro → Compromissos a pagar: cartões, busca por uma nota fiscal conhecida e a conferência com as Execuções no fim da tela.
- Panoramas → Financeiro → Principal: os dois cartões novos.

---


# Atualização v6.50.2 · Contador padrão nos panoramas (31/12/2026)

## O que muda
- **Panorama Financeiro**: "Chegou líquido às empresas" (aba Pagamentos) e o resumo de Pagamentos (aba Principal) usam o mesmo contador de "RAP pagos" e da Assistência — 17 blocos arredondados, os preenchidos em tons crescentes da cor. Esse passa a ser o contador padrão do GEDI (README · Catálogo de elementos gráficos).

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.50.2**.

## Conferência
- Panoramas → Financeiro → Pagamentos: o contador de "Chegou líquido às empresas" igual ao de "RAP pagos".

---


# Atualização v6.50.1 · Correção: segundo envio do "Pagamentos por documento" (31/12/2026)

## O que muda
- **Integrações → Enviar arquivo**: o "Pagamentos por documento" voltou a ser aceito quando já há um lote do relatório no exercício. A conferência com o lote vigente (novas, alteradas, que saíram) não conhecia o campo de valor do tipo novo e parava com "Cannot read properties of undefined (reading 'map')". O primeiro envio do ano não passava por essa conferência, por isso o erro só apareceu no segundo.

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge, confira se o `versao.json` mostra **6.50.1** e envie de novo o arquivo (Ctrl+Shift+R no navegador, se ainda aparecer a versão anterior).

## Conferência
- Enviar arquivo → "Pagamentos por documento" com o OB – Tipo: a prévia compara com o lote de hoje e importa.

---


# Atualização v6.50.0 · Panorama Financeiro: Pagamentos; bruto e líquido nos contratos; trilha pelo caminho (31/12/2026)

## O que muda
- **Panorama Financeiro → aba Pagamentos** (do relatório "Pagamentos por documento"): para onde foi o pago (fluxo), quanto chegou líquido às empresas, o que não chegou ao fornecedor, retenções por guia, retido por natureza, pago por mês e por unidade. Na **Principal**, o resumo e o alerta **Pagamentos sem documento** (pago na execução diferente da soma dos documentos).
- **Cores e formatos novos** nos cartões de todas as abas (degradês suaves e tons claros) e um **catálogo de elementos gráficos** reutilizável (README).
- **Contrato**: cartões **Pago (bruto)**, **Pago ao contratado (líquido)** e **Retido e pago a terceiros**; na tabela de empenhos, colunas **Pago (bruto)** e **Líquido** (sem a coluna do Portal, que fica no detalhe do empenho).
- **Pago aos bancos** pelo **OB – Tipo**: OB Fatura conta como pago ao fornecedor; OB Judicial, como conta vinculada ou depósito judicial.
- **Trilha pelo caminho usado**: o empenho aberto de um contrato mostra "Financeiro › Contratos › contrato › Empenho"; de um desdobramento do Panorama, a trilha dele. Da lista de empenhos, continua "Orçamento › Empenhos".

## Implantação
1. Faça o merge e confira se o `versao.json` mostra **6.50.0**. Sem mudança nas regras do Firestore nem no Apps Script.
2. **Tesouro Gerencial**: acrescente a coluna **OB – Tipo** ao relatório "Pagamentos por documento" (se ainda não estiver no relatório agendado). Sem ela, o pago aos bancos é lido pela natureza do empenho.

## Conferência
- Panoramas → Financeiro → Pagamentos: o fluxo soma o total do relatório; a Principal mostra "Pagamentos sem documento".
- Um contrato com empenhos associados: os três cartões e as colunas Pago (bruto) e Líquido.
- Abra um empenho a partir do contrato: a trilha começa em "Financeiro › Contratos".

---


# Atualização v6.49.1 · Motivo da remoção sem quebrar a tabela de Importações (31/12/2026)

## O que muda
- **Integrações → Tesouro Gerencial → Importações**: o motivo da remoção, os motivos de revisão e o aviso de linhas descartadas quebram dentro da coluna do arquivo, sem invadir as outras colunas, e não ficam riscados (só o nome do arquivo removido fica riscado).

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.49.1**.

## Conferência
- Importações: a linha removida de "Pagamentos por documento" mostra o motivo em várias linhas, dentro da coluna.

---


# Atualização v6.49.0 · Pagamentos por documento: líquido, retenções e documentos (30/12/2026)

## O que muda
- **Integrações → Tesouro Gerencial**: novo relatório **Pagamentos por documento** (cartão próprio nas Importações; descrição, filtros e colunas na aba "Como funciona"). Entra por e-mail, como os demais, ou pelo envio manual.
- **Financeiro → Contratos → contrato**: bloco **Pagamentos em 2026**, pelos empenhos associados: executado (bruto), pago (bruto) e **pago ao contratado (líquido)** numa barra aninhada, e as **retenções** por guia (DARF, DAR, GRU) e o pago a outros favorecidos (conta vinculada, ISS…).
- **Orçamento → Empenhos → empenho**: linha **Pagamentos por documento** na caixa de dados e, na **linha do tempo**, os documentos de cada pagamento (OB, NS, DARF, DAR, GRU) — um documento na própria linha; vários, recolhidos em "N documentos ▸", que abre na tabela. Ligação exata pelo empenho e pelo dia do lançamento, com a soma conferida com a execução.
- Pessoa física: nem CPF nem nome são gravados.

## Implantação
1. **Regras do Firestore**: publique `firebase/firestore.rules` (o tipo `documentos` em `tg_lotes`, para quem lê o orçamento).
2. Faça o merge e confira se o `versao.json` mostra **6.49.0**. O Apps Script carrega o modelo do site publicado: o `Codigo.js` não muda.
3. **Tesouro Gerencial**: o relatório "Pagamentos por documento" com **Ano Lançamento** = 2026, **Órgão UGE = 26417**, **Item Informação 34, 38 e 46**, **Dia Lançamento** e **Documento** nas linhas e a métrica **Movim. Líquido – Moeda Origem (Item Informação)**. Inclua-o no e-mail da importação automática.

## Conferência
- Integrações → Importações: o cartão "Pagamentos por documento" com a data dos dados.
- Um contrato com empenhos associados: o bloco de pagamentos; a soma do pago (bruto) igual ao pago dos empenhos.
- O empenho 2026NE000026 (UG 158469): todos os pagamentos com documentos, sem ⚠.

---


# Atualização v6.48.0 · Empenhos de mais de uma unidade (28/12/2026)

## O que muda
- **Orçamento → Empenhos e Execuções**: o filtro **Unidade ou setor** aceita mais de uma unidade (etiquetas com o nome curto). A lista, o total e o PDF consideram todas as escolhidas; no PDF, o filtro lista as unidades.
- Nas **Execuções**, clicar numa linha da tabela acrescenta a unidade ao filtro; clicar de novo tira.

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.48.0**.

## Conferência
- Empenhos → Filtro → Unidade ou setor: escolha duas unidades; o total de empenhos é a soma das duas.

---


# Atualização v6.47.0 · Panorama Financeiro e RAP Parados (28/12/2026)

## O que muda
- **Panoramas**: o "Orçamento e Finanças" vira **Panorama Orçamentário** (menu: Orçamento). Novo **Panorama Financeiro** (menu: Financeiro), com os **restos a pagar** e os **contratos** — os cartões de contratos saíram do Orçamentário.
- **Abas numa caixa à direita**: Principal (alertas e um resumo de cada tema), Restos a Pagar e Contratos. Padrão dos panoramas daqui em diante (README).
- **Abas das telas** (seletor segmentado, em todo o GEDI) e as dos panoramas: mais baixas, arredondadas, com fundo creme e uma linha fina entre os itens.
- **RAP Parados**: restos a pagar sem nenhuma liquidação no ano, enquanto um empenho do ano do **mesmo processo** (mesmo favorecido, UG, natureza e ação) já está sendo liquidado. Cartão na Principal e desdobramento com a lista por processo.
- Desdobramentos com título próprio: "RAP Parados", "Contratos".

## Implantação
Só o site; sem mudança de dados ou regras. Os perfis que veem o Panorama Orçamentário veem o Financeiro. Faça o merge e confira se o `versao.json` mostra **6.47.0**.

## Conferência
- Panoramas → Financeiro: abas à direita; RAP Parados abre a lista dos pares.
- Panoramas → Orçamento: sem os cartões de contratos.

---


# Atualização v6.46.0 · Unidade na lista de Empenhos e dicas no padrão do GEDI (28/12/2026)

## O que muda
- **Orçamento → Empenhos**: nova coluna **Unidade**, após Ação: o código da UGR (sem UGR, o da UG), com o nome na dica. No PDF, "código - nome"; Unidade também entra na ordem dos registros.
- **Dicas**: em todo o GEDI, a caixinha cinza do navegador vira a dica do GEDI — grafite, texto branco, com seta — e nunca sai da tela (perto da borda, vai para o centro). Em celulares não há dica.
- Tabela de Empenhos um pouco mais compacta (espaçamento e números) para as dez colunas caberem.

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.46.0**.

## Conferência
- Empenhos: passe o mouse no código da Unidade (nome na dica) e no ícone de filtro, no canto direito (a dica inteira na tela).

---


# Atualização v6.45.0 · Ordem dos registros no PDF (27/12/2026)

## O que muda
- **Orçamento → Empenhos → impressora**: antes de gerar o PDF, o diálogo **Ordem dos registros** deixa escolher até 4 critérios em cascata (ex.: Ação crescente, Saldo decrescente, Favorecido crescente). Sem critério, sai na ordem da tela.
- A última ordem volta preenchida na impressão seguinte e pode ser mudada a cada impressão; o cabeçalho do PDF diz a ordem usada.

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.45.0**.

## Conferência
- Empenhos → impressora → acrescente Ação e Saldo → Gerar PDF: as ações em ordem alfabética e, dentro de cada uma, o maior saldo primeiro.

---


# Atualização v6.44.0 · Empenhos: total, PDF e ícones de demanda (27/12/2026)

## O que muda
- **Orçamento → Empenhos**:
  - **PDF**: novo ícone de impressora (entre Visualizar e Filtro). Gera para download um PDF com a logo do IFPB, os filtros usados e **todos** os empenhos dos filtros (não só os 200 da tela), com a linha de total.
  - **Linha de total** no fim da tabela: soma de todos os empenhos dos filtros.
  - Valores sem "R$"; saíram as marcas "restos a pagar" e "inscrito" das linhas e o texto explicativo abaixo da tabela.
  - Ano do empenho com a largura de Unidade; Origem do crédito só com IFPB, Emendas e Outros órgãos.
- **Ícones da demanda** (em todas as listas de empenhos): sem demanda = **corrente partida** (antes, círculo vazio); processo de mais de uma demanda = **?** laranja (antes, "!"). O "?" não é ligação: o GEDI não sabe qual das demandas é.

## Implantação
Só o site; sem mudança de dados ou regras. O gerador de PDF vem do jsDelivr (o mesmo dos gráficos), na primeira impressão. Faça o merge e confira se o `versao.json` mostra **6.44.0**.

## Conferência
- Empenhos → filtre e clique na impressora: o PDF deve ter o mesmo número de empenhos do resumo e o mesmo total da tabela.

---


# Atualização v6.43.0 · Filtros dos Empenhos por pergunta e seleção múltipla com caixas de marcar (27/12/2026)

## O que muda
- **Orçamento → Empenhos**: o seletor "Empenhos" e a caixa "Incluir RP 0 e RP 1" viram filtros combináveis:
  - linha 1: **Ano do empenho** (exercício e cada ano de restos a pagar), **Buscar**, **Ação**;
  - linha 2: **Unidade ou setor**, **Movimento** (último dia, últimos 7 dias), **Origem do crédito**, **Resultado primário**;
  - linha 3: **Saldo** (a liquidar, a pagar, um dos dois, sem saldo), **Demanda no GEDI**.
  - Ex.: restos a pagar com saldo a liquidar = Ano "Restos a pagar" + Saldo "Com saldo a liquidar".
- **Correção**: a antiga opção "Com saldo a pagar" filtrava o saldo a liquidar. Agora são duas opções, e a tabela ganhou a coluna **A pagar**.
- **Origem do crédito**: TED e destaques de outros órgãos pela UO da classificação do crédito (campo padronizado do relatório Execuções), inclusive por órgão. Também nas **Execuções**.
- Créditos de outros órgãos entram com qualquer resultado primário (como no Panorama): a lista padrão passa a incluir os de RP 0 e 1.
- **Novo componente**: seleção múltipla com caixas de marcar, com a aparência das caixas de seleção (Ano do empenho, Origem do crédito, Resultado primário).

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.43.0**.

## Conferência
- Empenhos: Ano "Restos a pagar" + Saldo "Com saldo a liquidar" — os maiores saldos primeiro.
- Origem do crédito "Outros órgãos (TED e destaques)": os empenhos com crédito de outros órgãos.

---


# Atualização v6.42.2 · Caixas de dados em duas colunas e título mais alto (27/12/2026)

## O que muda
- **Caixas de dados em duas colunas**: os pares rótulo/valor se alinham — o segundo par de todas as linhas começa no mesmo ponto — e vêm primeiro na caixa; os campos de linha inteira vêm depois. No celular, uma coluna.
  - **Contrato**: ContratosGov | Unidade executora; Contrato · Código no SIAFI | Tipo; Categoria · Natureza da despesa | Execução no SIAFI; depois Contratado e Observação. Unidade executora e Tipo viraram campos separados.
  - **Empenho**: Favorecido desce para depois dos pares do topo. **Obra**: o nome desce para depois dos pares. **Benefícios**: Ação | Pago entre; Pagamentos marcados | Estudantes; Valor marcado. **RAPP**: Ano base | Campi.
- **Título de nível 1** 8 px mais alto; a trilha fica onde estava.
- **Detalhe do empenho**: o link "Portal da Transparência ↗" vai para o lado direito do título, sem negrito.
- **Empenhos do contrato**: botões da coluna Ações centralizados.

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.42.2**.

## Conferência
- Abra um contrato e um empenho: o segundo par de cada linha alinhado; o link do Portal ao lado do título.

---


# Atualização v6.42.1 · Popups de confirmação, ações nas tabelas e caixas lado a lado (27/12/2026)

## O que muda
- **Confirmação em toda ação que grava** fora de um formulário: confirmar, descartar ou desfazer ligação de empenho, escolher o contrato no detalhe do empenho, reativar demanda, ativar/desativar cadastros, remover usuário, excluir lançamento, cancelar transferência. Os avisos do navegador foram trocados pelo popup do GEDI.
- **Popups**: botões lado a lado (Cancelar/Fechar e a ação principal por último), dados com rótulo acima do valor, e layout próprio para celular em pé.
- **Ações nas tabelas**: coluna com título "Ações". Com mais de uma ação, o ícone ⋯ abre um popup com as ações em texto (empenhos a confirmar do contrato e lista de Demandas). Nos empenhos do contrato, a coluna Ações é a primeira.
- **Contrato**: saíram os textos "Provável…/A confirmar…" e a nota abaixo da tabela; fica só a legenda. Ícones de RAP novos: seta para baixo em azul (exercício) e seta circular em laranja (restos a pagar).
- **Caixas de dados**: pares rótulo/valor lado a lado (contrato, fornecedor, empenho, obra, benefícios, PNP), sem invadir a coluna da seta do acordeão.
- **Menu**: ícones únicos por agrupador (Plataforma Nilo Peçanha e Simulador Funcionamento ganharam ícones próprios).

## Implantação
Só o site; sem mudança de dados ou regras. Faça o merge e confira se o `versao.json` mostra **6.42.1**.

## Conferência
- Abra um contrato com empenhos a confirmar: clique no ⋯, confira as ações em texto e que **Fechar** não grava nada.
- Em Demandas, abra o ⋯ de uma linha; no celular, confira o popup preso embaixo com os botões na largura toda.

---


# Atualização v6.42.0 · Empenhos a associar, caixas de dados e padronizações (27/12/2026)

## O que muda
- **Financeiro → Contratos → Empenhos a associar** (nova tela; entrada abaixo dos alertas da lista de contratos):
  - **A associar**: uma associação por fornecedor e UG (25 por página). Em **Associar**, o formulário mostra a caixa do fornecedor e todos os empenhos.
  - Em cada empenho, escolha o contrato. Quando há um só contrato conhecido, ele já vem escolhido. Deixe em "Decidir depois" para manter na fila, ou marque "Nenhum destes".
  - **Sem contrato**: empenhos de mão de obra, TIC, serviços e obras cujo CNPJ não tem contrato registrado na UG. A tela só aponta esses casos.
- **Ligação empenho × contrato em três níveis**:
  - **Direta**: o processo do empenho é o do contrato no ContratosGov.
  - **Provável**: o único contrato conhecido do fornecedor na UG. Antes isso era ligação direta; agora pede confirmação.
  - **A confirmar**: mais de um contrato possível.
  - Período e, com o ContratosGov, vigência. Ligação direta pode ser desfeita ("Não é deste contrato").
- **Detalhe do empenho**:
  - Dropdown para escolher o contrato.
  - Execução em **barra aninhada** (empenhado ⊃ liquidado ⊃ pago).
  - Data dos dados do Tesouro Gerencial.
  - Linha do tempo fora da caixa.
- **Contrato**: seção Empenhos sem caixa, com a coluna **RAP** em ícones.
- **Caixas de dados** (contrato, empenho, fornecedor, pagamentos em Benefícios, obra, RAPP):
  - Layout das Demandas ("RÓTULO: valor"), com o rótulo em magenta suave e fonte de 15,5px, a mesma das tabelas.
  - **Acordeão**: a seta recolhe a caixa e mostra só o título.
- **Natureza da despesa**: o nome e o código com pontos (3.3.90.39.41) em todo o GEDI.
- **Títulos de nível 2**: o fio fino no magenta suave.

## Implantação
Só o site. As decisões continuam em `contratos_vinculos` (regras da v6.41, sem mudança). Faça o merge e confira se o `versao.json` mostra **6.42.0**.

## Conferência
- Contratos → "Empenhos a associar" → **Associar** num fornecedor: escolha os contratos, salve e veja a associação sair da fila. Se algum empenho ficou em "Decidir depois", ela continua na fila.
- Abra um empenho: confira a barra, a natureza com pontos e o acordeão da caixa.

---


# Atualização v6.41.0 · Empenhos dos contratos, Portal da Transparência e saldo do empenho (26/12/2026)

## O que muda
- **Financeiro → Contratos → contrato**: nova seção **Empenhos**, com os seletores **Associados** e **A confirmar**.
  - A ligação usa campos padronizados: mesma UG emitente, mesmo favorecido (CNPJ) e, quando há o ContratosGov, o mesmo processo. A descrição da NE nunca é usada.
  - Quando o contratado tem mais de um contrato na UG e nenhum campo desempata, o empenho fica **a confirmar**. Administrador, gestor de planejamento ou de orçamento confirmam (✓) ou descartam (✕), e a decisão fica gravada com autor e hora.
  - Cada linha traz o link do Portal da Transparência e abre o detalhe do empenho.
- **Orçamento → Empenhos → empenho**:
  - O título passa a ser "Empenho 2026NE0000XX", com o link **Ver no Portal da Transparência ↗** logo abaixo.
  - CNPJ em campo próprio; sem documento a mostrar (pessoa física), o campo não aparece.
  - Natureza como "44905191 - Obras em Andamento".
  - Novo campo **Contrato**.
  - **Linha do tempo** do mais recente para o mais antigo.
- **Saldo do empenho**, com a mesma regra para todo empenho, como no SIAFI: valor − cancelado − liquidado. Novo campo **A pagar** (liquidado − pago) no detalhe. Vale no detalhe, na lista de Empenhos e no contrato. Nos restos a pagar, o saldo deixa de ser "falta pagar" (inscrito − cancelado − pago).
- O detalhe do contrato também ganha o título "Contrato 28/2023".

## Implantação
1. **Regras do Firestore** (nova coleção `contratos_vinculos`): publicar `firebase/firestore.rules` no console (Firestore → Regras) ou com `firebase deploy --only firestore:rules`.
2. Site: merge e conferir `versao.json` (**6.41.0**).
3. A importação automática não muda de comportamento; os campos novos do resumo dos empenhos são calculados na tela.

## Conferência
- Abrir um contrato da Reitoria com empenhos e conferir **Associados** e **A confirmar**. Confirmar uma sugestão: ela passa para Associados como "Confirmado".
- Abrir um empenho: o link do Portal abre o documento (empenhos recentes podem ainda não estar lá).

---


# Atualização v6.40.1 · Respiro e largura das caixas de envio (24/12/2026)

## O que muda
- **Integrações → ContratosGov**: 18px entre as abas e o conteúdo (Enviar arquivo, Importações, Como funciona), como no Tesouro Gerencial.
- **Integrações → Tesouro Gerencial**: a caixa "Escolha ou arraste os arquivos" estava 18px recuada de cada lado (o espaçamento interno do painel que a envolve); passa a ocupar toda a largura, como as demais caixas.

## Implantação
Só o site: merge e conferir `versao.json` (**6.40.1**).

---


# Atualização v6.40.0 · ContratosGov: situação dos contratos (24/12/2026)

## O que muda
- **Situação contratual pelo ContratosGov (contratos.gov.br).** A API aberta do ContratosGov está fora do ar desde 09/12/2026; a situação (vigência, encerramento) passa a vir da **exportação CSV mensal** da lista de contratos, importada no GEDI. Os valores e a execução continuam vindo do SIAFI/Tesouro Gerencial.
- **Financeiro → Contratos**: embaixo do número de cada contrato, a situação no ContratosGov (vigente, a vencer em até 90 dias, vencido sem encerramento, encerrado, não encontrado). Faixa de **alertas** clicável (filtra a lista) e filtro "ContratosGov":
  - vencidos sem encerramento; a vencer em até 90 dias;
  - encerrados no ContratosGov com saldo a executar no SIAFI; sem saldo no SIAFI e ativos no ContratosGov;
  - não encontrados no ContratosGov; só no ContratosGov (sem registro no TG).
  - No detalhe do contrato, o campo "ContratosGov" (situação e vigência). O antigo "Situação" vira **"Execução no SIAFI"**, e "Concluído (sem saldo a executar)" passa a **"Executado (sem saldo a executar)"** — "concluído" é registro do ContratosGov.
- **Vínculo sem palavras-chave**: UG + CNPJ do fornecedor + número do contrato (o código do TG traz o número: ICRE02823 = 28/2023). Calculado na tela: tanto faz se o TG ou o ContratosGov foi importado primeiro.
- **Integrações → ContratosGov** (tela nova): Enviar arquivo (prévia por UG: novos, alterados, saem), Importações e Como funciona. Cada UG substitui só a sua importação; a autoria fica registrada.
- **Nova permissão "Importação do ContratosGov"** (Administração → Usuários). Importam: administrador, gestor de planejamento e quem tem a permissão. Quem só tem a permissão vê apenas essa tela.
- **Aviso mensal**: a cada acesso de quem importa, uma janela (fechável) lembra a importação do mês enquanto ela não for feita; no começo do mês, e-mail pela conta do GEDI.
- **Dados pessoais**: fornecedor pessoa física só com o CPF mascarado (como nos pagamentos), sem nome; a coluna com o nome do responsável pelo encerramento é descartada na leitura.

## Implantação
1. Faça o merge e confira `versao.json` (**6.40.0**).
2. **Regras do Firestore**: publique `firebase/firestore.rules` (novas coleções `contratosgov` e `contratosgov_meta` e a permissão `importa_contratosgov`).
3. **Apps Script** (conta do GEDI): substitua o `Codigo.js` pelo novo e salve (aviso mensal por e-mail). Gatilhos e propriedades não mudam.
4. Se quiser, dê a permissão "Importação do ContratosGov" a quem fará a exportação (Administração → Usuários).
5. No ContratosGov, exporte a lista de contratos da UG 158138 em CSV (ativos e inativos; sem a coluna "Nome Responável Encerramento") e envie em **Integrações → ContratosGov → Enviar arquivo**.

## Como conferir
- Depois da importação, **Financeiro → Contratos** mostra a faixa de alertas e a situação embaixo de cada contrato da Reitoria; os dos campi ficam sem situação até as UGs deles serem importadas.
- Saia e entre de novo: o aviso mensal não aparece mais neste mês.

---


# Atualização v6.39.4 · Medidor da Assistência Estudantil no celular (21/12/2026)

## O que muda
- **Panorama da Assistência Estudantil › Execução do crédito:** no celular (tela vertical), os blocos do medidor apareciam esticados e sobrepostos. Os blocos usavam a mesma classe (`seg`) do seletor segmentado, que no celular recebe largura de 100%. O medidor passou a usar uma classe própria (`md-seg`) e volta a mostrar os 17 blocos em meia-volta.

## Implantação
Só o site: merge e conferir `versao.json` (**6.39.4**).

---


# Atualização v6.39.3 · Ação cumulativa em Execuções e Empenhos (21/12/2026)

## O que muda
- **Orçamento › Execuções e Empenhos:** o filtro **Ação** passa a aceitar várias ações ao mesmo tempo (digite e escolha uma por uma; cada ação vira um chip). A tabela de unidades, os cartões e a lista de empenhos somam as ações escolhidas. Sem nenhuma, valem todas.
- A barra de filtros dessas telas passa a alinhar os campos pelo topo, como as demais.

## Implantação
Só o site: merge e conferir `versao.json` (**6.39.3**).

---


# Atualização v6.39.2 · Lista dos filtros digitáveis inteira (21/12/2026)

## O que muda
- A lista de opções dos filtros digitáveis (Unidades, Ações, Origens, Categorias e Grupos de despesa, em Empenhos do exercício; Categorias, em Contratos) era cortada pela borda do cartão dos filtros. Agora, enquanto a lista está aberta, ela aparece inteira por cima do conteúdo de baixo; fechada, o cartão volta ao normal.

## Implantação
Só o site: merge e conferir `versao.json` (**6.39.2**).

---


# Atualização v6.39.1 · Ajustes dos Empenhos do exercício (21/12/2026)

## O que muda
- **Filtros cumulativos e digitáveis** na tela Empenhos do exercício (unidades, ações, origens, categorias e grupos de despesa), em duas linhas. Uma unidade escolhida → visão mês a mês; várias → comparação entre elas.
- **Barras de filtro alinhadas pelo topo** em todo o GEDI (duas linhas de campos).
- **Tabelas: valores ou percentuais**, nunca os dois na mesma célula. Ícone **%** (sem borda) ao lado de Gráfico | Tabela, só no modo tabela; os títulos das colunas dizem a base do percentual. Percentuais centralizados.
- **Sem marcadores de cor nas tabelas** (ficam só nas legendas dos gráficos).
- **Coluna Unidade fixa:** o título da coluna agora também fica fixo ao rolar para o lado.
- **Cartão Empenhos do exercício:** a barra segue a da tela de detalhe (empenhado ⊃ liquidado ⊃ pago, sem bordas internas).
- **Configurações › Ações da assistência:** sem ações salvas, a tela mostra as padrão (21IH, 21IV, 2994), que são as que os módulos usam, com um aviso para salvá-las. A tabela de categorias passa a mostrar as mesmas.

## Implantação
1. Faça o merge e confira `versao.json` (**6.39.1**).
2. Em **Administração › Configurações**, se aparecer o aviso "Nenhuma ação está salva", confira as ações e clique em **Salvar ações**.

---


# Atualização v6.39.0 · Empenhos do exercício e Panorama de Orçamento no padrão dos panoramas (20/12/2026)

## O que muda
- **Panorama de Orçamento e Finanças no padrão dos panoramas:** todos os cartões (resumo, contratos e telas de detalhe) seguem o padrão do PNP e da Assistência.
- **Novo cartão Empenhos do exercício** (no lugar de "Apropriado (liquidado)" e "Pago"): empenhado, com o liquidado e o pago numa barra aninhada.
- **Nova tela Empenhos do exercício:** só os empenhos emitidos no ano (restos a pagar de anos anteriores não entram).
  - filtros de unidade, ação, origem do recurso (orçamento do IFPB, emendas RP 6 a 9, outros órgãos), categoria e grupo de despesa (custeio ou investimento);
  - por unidade: barras aninhadas no padrão do PNP ou tabela; com uma unidade, linhas mês a mês;
  - categorias: tabela unidade × categoria e gráfico de linhas, uma por categoria.
- **Tela da unidade** (clique no nome): abas **Empenhos** e **Ordens bancárias**, com a diferença entre o pago e as OBs (retenções e outros documentos).
- **Categorias de despesa:** as dos contratos mais Assistência estudantil (pelas ações da assistência das Configurações), Diárias e Demais despesas. Só pela ação e pela natureza da despesa, sem palavras-chave. A relação fica em **Administração › Configurações › Categorias de despesa**.
- **Princípio registrado no README:** correlações diretas, sem palavras-chave; o que for aproximado vira sugestão a confirmar.

## Implantação
Só o site: faça o merge do pull request e confira `versao.json` (**6.39.0**). Não há mudança nas regras do Firestore nem no Apps Script.

## Como conferir
1. Panoramas › Orçamento e Finanças: o cartão **Empenhos do exercício** mostra o mesmo empenhado, liquidado e pago que o Panorama mostrava antes.
2. Clique no cartão: o total da linha de resultado é igual ao do cartão. Troque Gráfico/Tabela e escolha uma unidade (linhas mês a mês).
3. Clique numa unidade na tabela: a aba Ordens bancárias pede o lote de pagamentos do ano (Integrações) e mostra a diferença para o pago.
4. Administração › Configurações › Categorias de despesa: confira as naturezas de cada categoria e as ações da assistência.

---


# Atualização v6.38.0 · Ajustes de contratos, trilha acima do título, barra de integrações e 25 por página (20/12/2026)

## O que muda
- **Trilha acima do título** em todas as telas e formulários: o título não muda de lugar.
- **25 registros por página** em todas as tabelas do GEDI.
- **Barra de integrações nas telas de lista:** as tags das fontes ficam numa barra logo abaixo do título, com cor própria e tags sem borda. A faixa "Contas de controle de contratos do Tesouro Gerencial…" saiu.
- **Financeiro → Contratos:**
  - a lista começa nos contratos **em execução**;
  - nova situação **Concluído (sem saldo a executar)**;
  - o filtro Tipo saiu;
  - **Categorias** foi para a segunda linha dos filtros;
  - a coluna passou a se chamar **Unidade executora**;
  - o CNPJ saiu da lista;
  - o resumo da lista mostra só o executado no exercício.
- **Detalhe do contrato:**
  - trilha só com o número do contrato;
  - CNPJ, natureza da despesa e situação em campos próprios;
  - sem o título "Mês a mês";
  - legenda embaixo, à esquerda (também no mês a mês do Panorama).

## Implantação
Só o site: faça o merge do pull request e confira `versao.json` (**6.38.0**). Não há mudança nas regras do Firestore nem no Apps Script.

---


# Atualização v6.37.0 · Contratos pelo Tesouro Gerencial, obras pela execução, resumo por e-mail e sem popups (19/12/2026)

## O que muda
- **Financeiro → Contratos** (perfis do Financeiro):
  - a tela é a lista: filtros (busca, unidade, **várias categorias**, tipo, situação) e tabela, sem títulos de nível 2;
  - o % executado vai como barra na célula do executado;
  - ao clicar no contrato, o **detalhe** abre em tela própria (Financeiro › Contratos › Contrato): caixa de dados, três cartões coloridos e o mês a mês.
- **Panorama de Orçamento e Finanças:** cartões de contratos (a executar, executado no ano, parados há 3 meses, sem execução no ano) e a tela **Contratos**, por categoria e mês a mês.
- **Panorama das Obras:**
  - a execução vem dos contratos no Tesouro Gerencial (mapa, cartão e coluna "Execução financeira");
  - o ObrasGov aparece como cadastro a manter em dia: coluna "Atualização no ObrasGov", cartões e telas **Atualização devida no ObrasGov** e **Contratos de obra fora do ObrasGov**;
  - a obra abre em **tela própria**, no lugar do popup.
- **Sem popups:** a ação do orçamento no Panorama também virou tela própria. A regra está no README (projeto gráfico).
- **Integrações → Tesouro Gerencial:** dois relatórios novos, **Contratos** e **Contratos e identificações**, no envio manual e na importação automática. Cartões na aba Importações; colunas e regras em "Como funciona".
- **Resumo por e-mail:** a cada verificação da caixa, os administradores recebem o que foi importado, o que ficou em revisão, os erros e os relatórios que não chegaram.
- **Privacidade:** contratado pessoa física não tem CPF, nome nem observação guardados.

## 1 · Regras do Firestore (primeiro)
Firebase → Firestore → **Regras**: cole o conteúdo de `firebase/firestore.rules` e **Publicar**. Mudanças:
- `tg_lotes`: aceitam os tipos `contratos` e `contratosId`;
- `contratos_base` e `contratos_obras`: leitura por quem lê o orçamento (e o Leitor do Panorama de Obras, nas obras); gravação só pela conta do GEDI;
- `usuarios`: a conta do GEDI pode listar os usuários (para achar os administradores do e-mail).

A isenção de índice das subcoleções `partes` (campo `linhas`, feita na v6.35.2) já vale para as novas bases. Não há índice novo.

## 2 · GitHub
Faça o merge do pull request e espere o GitHub Pages publicar, cerca de 1 minuto. Confira em `https://dpi-ifpb.github.io/gedi/versao.json` se aparece **6.37.0**. O Apps Script carrega o modelo do site publicado, por isso o site vem antes.

## 3 · Apps Script
1. Substitua o `Codigo.js` pelo do repositório (`automacao/importacao-automatica/Codigo.js`) e salve.
2. Rode a função `testar` uma vez pelo editor. O Google pode pedir de novo a autorização para **enviar e-mail como você**; o escopo `script.send_mail` já estava no `appsscript.json`. Aceite.
3. Não há propriedade nova. O acionador de 15 minutos continua o mesmo.

## 4 · Carga inicial dos contratos (envio manual)
Integrações → Tesouro Gerencial → **Enviar arquivo**. Pode enviar os quatro de uma vez:

| Arquivo | Origem | Para quê |
|---|---|---|
| `Contratos_2026.csv` | enviado nesta conversa: o seu "Contratos.csv" sem as linhas da conta 71231, como sai com o filtro só de 81231 | saldos mensais de 2026 |
| `Contratos e identificações.csv` | o seu, o primeiro (só 2026), sem mudança | identificação dos contratos registrados em 2026 |
| `Contratos e identificações_1.csv` | o seu, 2022 a 2026, sem mudança | identificação dos contratos firmados de 2022 a 2025 que ainda têm saldo em 2026 |
| `Contratos e identificações_2.csv` | o seu, 2018 a 2021, sem mudança | identificação dos contratos firmados de 2018 a 2021 que ainda têm saldo em 2026 |

- **Os dois arquivos de vários anos:** o relatório de identificações não tem coluna de ano, então não dá para separá-los por ano. O GEDI aceita como estão: cada um vale pelo primeiro ano do filtro (2018 e 2022). Com eles, 99% do valor dos contratos de 2026 fica identificado; só com o de 2026, cerca de 80%.
- **Depois do envio:** a importação de 2018–2021 **não** troca o exercício da tela. Em até 15 minutos, a conta do GEDI monta a base. Confira em Financeiro → Contratos (839 contratos) e no Panorama das Obras.
- **Depois da carga:** apague as cópias locais que não forem mais necessárias. Os arquivos de identificação trazem CPF de favorecidos pessoa física, que o GEDI não guarda.

## 5 · Tesouro Gerencial (quando voltar)
- **Agendamento:** os dois relatórios, com o mesmo destino e o mesmo formato (zip) das outras submissões ao e-mail do GEDI, **uma vez por semana**:
  - "Contratos" com **Ano Lançamento = ano corrente**;
  - "Contratos e identificações" com **Ano Lançamento = ano corrente**.

  A importação automática continua diária. O que não estiver na caixa não é importado, e o e-mail do dia avisa.
- **Opcional, uma vez:** "Contratos" de 2022, 2023, 2024 e 2025, um arquivo por ano, para o executado acumulado das obras com contrato anterior a 2026.

---


# Atualização v6.36.0 · Agrupador Panoramas no menu (18/12/2026)

## O que muda
- **Menu:** novo agrupador **Panoramas**, logo abaixo de Início, com:
  - Orçamento e Finanças;
  - Assistência Estudantil;
  - Obras;
  - PNP (título da tela: "Panorama da Plataforma Nilo Peçanha").
- **Módulos:** ficam com as telas de trabalho. O módulo Obras, que só tinha o panorama, deixa de aparecer.
- **Quem vê cada panorama:** não muda.
  - Orçamento e Finanças: quem lê o orçamento.
  - Assistência Estudantil: a gestão da assistência.
  - Obras: quem lê o orçamento e o **Leitor do Panorama de Obras** (o antigo "Leitor de Obras", agora no grupo "Panoramas" da tela de Usuários).
  - PNP: todos.
- **REQUISITOS.md:** registra os próximos passos:
  - resumos pré-calculados dos panoramas;
  - leitores dos panoramas de Orçamento e da Assistência;
  - acesso externo, um panorama por vez, por instantâneo estático.

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firestore nem no Apps Script.

---


# Atualização v6.35.2 · Ordens bancárias: "Transaction too big" na gravação (17/12/2026)

## O que muda
- **O problema:** a importação automática das Ordens bancárias voltou a falhar em 12, 15 e 17/12 com "Firestore respondeu HTTP 400 em :commit (Transaction too big)". O arquivo do ano cresce a cada dia e os grupos de até 1,5 MB passaram do limite do Firestore. O limite conta também os índices que o Firestore cria para cada parte gravada.
- **No Apps Script e no envio manual:**
  - cada gravação passa a ter no máximo ~700 KB;
  - se o Firestore ainda recusar por tamanho, o grupo se divide ao meio e cada metade é gravada em seguida, até caber;
  - os CPFs das ordens bancárias (`pag_privado`) também passam a ser agrupados pelo tamanho.
- **Isenção de índice:** as partes dos arquivos (`linhas`, `texto`, `obras` nas subcoleções `partes`) deixam de ser indexadas. Nenhuma consulta filtra por esses campos. Isso reduz o tamanho de cada gravação, o custo de escrita e o espaço ocupado. Fica registrado em `firebase/firestore.indexes.json`.

- **Selos dentro de cartões** (ex.: "Atrasado: 2 dias úteis sem dados novos" nos cartões do Tesouro Gerencial): quebram em mais de uma linha em vez de passar da borda. Vale para todos os cartões do GEDI; nas tabelas, os selos continuam numa linha só.
- **Botão de recolher/expandir o menu lateral:** fica sem borda, como os ícones das tabelas.

## 1 · Isenções de índice (primeiro)
Opcional, mas recomendado: a correção do código já resolve o erro sozinha. Firebase → Firestore → **Índices** → no alto, à direita, troque de **Manual** para **Automático** (índices de campo único) → **Adicionar isenção**, três vezes:

| ID da coleção | Campo | Escopo |
|---|---|---|
| `partes` | `linhas` | marque **Coleção** e **Grupo de coleções**; desative todos os índices (crescente, decrescente, matriz) |
| `partes` | `texto` | idem |
| `partes` | `obras` | idem |

A criação leva alguns minutos e não interrompe o uso.

## 2 · Apps Script
Abra o projeto da importação automática, substitua o conteúdo de `Codigo.js` pelo de `automacao/importacao-automatica/Codigo.js` e salve. Não há mudança nas propriedades nem nos acionadores.

## 3 · GitHub
Faça o merge do pull request.

## 4 · Conferir
A próxima execução da agenda deve importar as Ordens bancárias sem erro. O arquivo de cada dia traz o ano inteiro, então o de amanhã cobre o que falhou hoje. Se quiser antes disso, envie o arquivo de hoje em Integrações → Tesouro Gerencial (envio manual), que também já se divide sozinho.

---


# Atualização v6.35.1 · Panorama PNP no celular e cartões fora do alcance dos filtros (17/12/2026)

## O que muda
- **Celular em pé:** Oferta e procura, Concluintes por ano e tipo de curso, Faixa etária e Atendimento aos marcos legais rolam na horizontal dentro do cartão. A página não rola para o lado.
- **Cartões que o filtro não alcança:** ficam esmaecidos e levam o selo "IFPB inteiro · sem filtro". A explicação fica na dica do selo, e o cartão volta ao normal ao passar o mouse. São eles:
  - perfil dos estudantes;
  - pessoal;
  - marcos legais, quando há filtro de tipo de curso ou modalidade.
- **Mantido de propósito:** as telas ocultas (Análise dos Pares, Simulador QE e Simulador Funcionamento) e os documentos que elas leem em `dados_estaticos` (`indicadores_base`, `rede_referencia`, `matricula_pares`, `funcionamento_simulador`) continuam, para que possam ser retomadas.

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firestore nem no Apps Script.

---


# Atualização v6.35.0 · Série Histórica removida, Indicadores para todos e ajustes do Panorama PNP (17/12/2026)

## O que muda
- **Indicadores:** a tela **Série Histórica** sai do menu. O módulo fica com **Panorama PNP** e **Base MDO**.
- **Código removido:**
  - `modulos/indicadores/` (`indicadores.js`, da antiga tela Base, e `indicadores-historico.js`);
  - o modal de gráfico de indicadores;
  - as notas explicativas dessas telas.
- **Uma leitura a menos por login:** o GEDI deixa de ler `dados_estaticos/indicadores_historico`.
- **O que fica:** `dados_estaticos/indicadores_base` continua sendo lido, porque a análise dos pares e o simulador de funcionamento usam esses dados.
- **Indicadores para qualquer usuário:** Panorama PNP e Base MDO aparecem para qualquer usuário cadastrado, de qualquer perfil.
- **Panorama PNP:**
  - **Concluintes por ano e tipo de curso:** as barras seguem o formato dos marcos legais (segmentos colados, pontas arredondadas, números dentro) e continuam verticais.
  - **Filtros:** os tipos de curso passam para uma segunda linha da barra.
  - **Detalhe (matrículas, ingressantes, concluintes):** com uma unidade no filtro, o cartão por unidade e a tabela ao longo dos anos mostram só essa unidade.
  - **Avisos:** o perfil dos estudantes e o pessoal avisam "IFPB inteiro" quando há filtro, porque a PNP só os entrega por instituição. Os marcos legais avisam que são calculados sobre todos os cursos e modalidades.

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firestore nem no Apps Script.

## 2 · Opcional
O documento `dados_estaticos/indicadores_historico` não é mais usado. Se quiser, apague-o no console do Firebase (Firestore → `dados_estaticos`).

---


# Atualização v6.34.0 · Panorama PNP e Base MDO (16/12/2026)

## O que muda
- **Indicadores → Panorama PNP** (nova tela).
  - **Cartões:**
    - Matrículas, Ingressantes e Concluintes: cada um abre o detalhe da medida, com trilha;
    - Inscritos por vaga.
  - **Blocos, nesta ordem:**
    - Oferta e procura;
    - Atendimento aos marcos legais por unidade: técnico, PROEJA, formação de professores e outros, com mínimos de 50%, 20% e 10%;
    - Concluintes por ano e tipo de curso;
    - Inscritos por vaga, por unidade;
    - Pessoal: docentes, ITCD, dedicação exclusiva, técnicos-administrativos e titulação.
  - **Detalhe de cada medida:**
    - perfil dos estudantes (sexo, cor/raça, renda e faixa etária, IFPB × Institutos Federais);
    - a medida por unidade e tipo de curso;
    - a medida por unidade ao longo dos anos.
  - **Filtros:** ano, unidade, modalidade e tipos de curso (caixas de marcar).
- **Indicadores → PNP** passa a se chamar **Base MDO** (Matriz de Distribuição Orçamentária).
- **Importação da PNP:** passa a reconhecer, além dos 4 arquivos de antes:
  - Classificação Racial, Renda e Sexo;
  - Titulação Docente;
  - Técnico-Administrativo por Nível;
  - Professores por Instituição.

  Esses arquivos são só por instituição: o GEDI guarda apenas as somas do IFPB e dos Institutos Federais, sem dado de pessoa.

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firestore nem no Apps Script.

## 2 · Importar os arquivos novos
1. Recarregue o GEDI (Ctrl+Shift+R) e abra **Integrações → Plataforma Nilo Peçanha**.
2. Envie de uma vez os 8 arquivos do Extrator:
   - os 4 de antes;
   - Classificação Racial, Renda e Sexo;
   - Titulação Docente;
   - Técnico-Administrativo por Nível;
   - Professores por Instituição.
3. Confira a prévia e clique em **Importar**. O arquivo de perfil tem cerca de 32 MB, e a leitura no navegador leva alguns segundos.
4. Abra **Indicadores → Panorama PNP** e confira 2025:
   - 37.541 matrículas, 12.767 ingressantes, 7.912 concluintes;
   - 1.593 docentes e ITCD 4,4.

---


# Atualização v6.33.1 · Cores da tela PNP pela posição da faixa (16/12/2026)

## O que muda
- **Indicadores → PNP:** a cor de cada célula mostra a posição da faixa no indicador:
  - verde é a melhor faixa, a que traz mais recurso ao Instituto;
  - vermelho é a pior;
  - entre elas, laranja, amarelo e azul, com o azul logo abaixo da melhor.
  - 3 faixas (Técnico): vermelho · azul · verde.
  - 4 faixas (RAPP, Formação, EJA): vermelho · amarelo · azul · verde.
  - 5 faixas (IEA): vermelho · laranja · amarelo · azul · verde.
- **Faixas que mudam de cor:**
  - RAPP 18–20: de azul para amarelo;
  - RAPP 20–22: de verde para azul;
  - Formação 10–15%: de vermelho para amarelo.
- **Dica da célula:** mostra também a posição (ex.: "2ª de 4").

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firestore nem no Apps Script.

---


# Atualização v6.33.0 · RAPP de vários anos por CSV, tela PNP e IEA da Rede como na Matriz (16/12/2026)

## O que muda
- **Integrações → Plataforma Nilo Peçanha → RAPP:** botão **"Importar RAPP de vários anos (CSV)"**:
  - o arquivo traz os valores do painel da PNP (Educação Presencial) e a RAPP da Rede (linha "RFEPCT");
  - a conferência mostra campus × ano antes de gravar.
- **Nomes de hoje:**
  - "Avançado João Pessoa Mangabeira" passa a ser **João Pessoa Zona Sul**;
  - "Centro de Referência X" passa a ser o **campus X** (valores somados);
  - vale para o CSV e para os arquivos do Extrator já importados.
- **RAPP no Editar:** a RAPP da Rede e os campi "(Vide)" podem ficar vazios.
- **Indicadores:**
  - a antiga tela **Base** saiu;
  - "Base PNP" passa a se chamar **PNP** no menu, com o título **Indicadores PNP**.
- **IEA da Rede:** sem as Escolas Técnicas Vinculadas, como na Matriz (Portaria MEC nº 243/2026). Os cursos de qualificação continuam, porque o arquivo do Extrator não os separa.

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firestore nem no Apps Script.

## 2 · Importar a RAPP (uma vez)
1. Recarregue o GEDI (Ctrl+Shift+R) e abra **Integrações → Plataforma Nilo Peçanha**.
2. Em **RAPP · registro manual**, clique em **Importar RAPP de vários anos (CSV)** e escolha `rapp-pnp-presencial-2017-2025.csv`.
3. Confira a tabela e clique em **Registrar RAPP de 9 ano(s)**.
4. Abra **Indicadores → PNP** e confira 2025: RFEPCT com RAPP 20,83 e IEA 77,90%; IFPB com RAPP 24,49.

---


# Atualização v6.32.1 · Índices centralizados na Base PNP (16/12/2026)

## O que muda
- **Base PNP e RAPP:** índices e percentuais (RAPP, IEA, Técnico, Formação, EJA e a RAP do Extrator) ficam centralizados; valores em reais e quantidades continuam à direita.
- **Seleção da linha:** ao passar o mouse numa linha da Base PNP, as células coloridas pelas faixas mantêm a cor.

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firestore nem no Apps Script.

---


# Atualização v6.32.0 · Plataforma Nilo Peçanha, Base PNP e novo padrão das tabelas (16/12/2026)

## O que muda
- **Integrações → Plataforma Nilo Peçanha** (administrador e gestor de planejamento):
  - importação manual dos arquivos do Extrator da PNP: Percentuais Legais, Eficiência Acadêmica, Relação Aluno/Professor e Dados Gerais;
  - só os campi do IFPB e as somas por instituição são guardados;
  - registro manual da **RAPP** (RAP presencial da Matriz) por campus e por ano, editável, com quem cadastrou e quem editou.
- **Indicadores → Base PNP:** RAPP, IEA, Técnico, Formação de professores e EJA por campus, IFPB e Rede, com as faixas da Portaria nas cores. Sem RAPP registrada, mostra a RAP geral do Extrator, tachada.
- **Padrão das tabelas** em todo o GEDI:
  - barra de ícones e de filtros em lavanda, ícones sem borda;
  - cabeçalho roxo-noite;
  - linha de destaque índigo;
  - zebrado bege;
  - linha selecionada lavanda;
  - total lavanda;
  - links azul-marinho sem sublinhado.
- **Títulos de nível 1** em preto.
- **REQUISITOS.md:** fila de requisitos; o próximo é o valor dos contratos das obras.

## 1 · Regras do Firestore (primeiro)
Firebase → Firestore → **Regras**: cole o conteúdo de `firebase/firestore.rules` e clique em **Publicar**. Isso cria as permissões de `pnp`, `pnp_anos` e `pnp_rapp`.

## 2 · GitHub
Faça o merge do pull request. Não há mudança no Apps Script.

## 3 · Conferir
- Em **Integrações → Plataforma Nilo Peçanha**, envie os quatro arquivos do Extrator de uma vez, confira a prévia e clique em **Importar**.
- Registre a RAPP do ano mais recente e abra **Indicadores → Base PNP**.

---


# Atualização v6.31.0 · Menos leituras do Firebase, tela "Leituras do banco" e margens do menu (15/12/2026)

## O que muda
- **Administração → Leituras do banco** (só administrador): mostra quanto foi lido do banco hoje, ontem ou nos últimos 7 dias, por coleção, por tela e por pessoa, incluindo a importação automática.
- **Lista das importações guardada no navegador:** passa a ser relida só quando muda alguma importação.
- **Importação automática:** o resumo financeiro das obras, que roda a cada 15 minutos, deixa de listar todas as importações a cada vez. É provavelmente o maior gasto fixo do dia.
- **Menu lateral:**
  - o espaço entre os módulos é o mesmo, abertos ou fechados;
  - há uma folga depois do último item.

## 1 · Regras do Firestore (primeiro)
Firebase → Firestore → **Regras**: cole o conteúdo de `firebase/firestore.rules` e clique em **Publicar**. Isso cria as permissões de `tg_meta/lotes` e `uso_leituras`.

## 2 · Apps Script
Cole o `automacao/importacao-automatica/Codigo.js` novo e salve. Depois: **Implantar → Gerenciar implantações → Editar → Versão: Nova versão → Implantar**.

## 3 · GitHub
Faça o merge do pull request.

## 4 · Conferir
- O marcador `tg_meta/lotes` nasce na primeira gravação de importação, seja a automática de amanhã cedo, seja um envio manual. Até lá, a lista é lida como antes.
- No dia seguinte, abra **Administração → Leituras do banco** com o período **Hoje** ou **Ontem** e veja o que mais leu.

---


# Atualização v6.30.2 · Importação das Ordens bancárias: "Transaction too big" (15/12/2026)

**O problema:** desde 12/12, a importação automática das Ordens bancárias falha com "Firestore respondeu HTTP 400 em :commit (Transaction too big)". O arquivo do ano inteiro, com as observações longas, ficou grande demais para o envio de 8 partes de uma vez. Os outros relatórios foram importados normalmente.

**A correção:** as partes passam a ser gravadas em grupos de até 8 partes **e** até ~1,5 MB de texto por envio. Vale para a importação automática e para o envio manual.

## 1 · Apps Script
Cole o `automacao/importacao-automatica/Codigo.js` novo e salve. Depois: **Implantar → Gerenciar implantações → Editar → Versão: Nova versão → Implantar**.

## 2 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase.

## 3 · Ordens bancárias de hoje
O e-mail de hoje já foi lido, por isso a importação automática não volta a ele. Há dois caminhos:
- esperar a importação de amanhã, que traz o arquivo com o ano inteiro;
- ou, depois do merge, enviar hoje o arquivo "Ordens bancárias" em **Integrações → Tesouro Gerencial → Enviar arquivo**.

---


# Atualização v6.30.1 · Cabeçalho das tabelas sem a descrição dos filtros e padrão da caixa de dados (15/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- O cabeçalho das tabelas com filtro deixa de descrever os filtros em uso (por exemplo, "Empenhos: Movimentados no último dia · Ação: 2994 …"), que apertava o layout.
- Fica só o número no botão Filtro; ao passar o mouse sobre ele, a dica lista os filtros em uso.
- Vale para todas as tabelas com cartão de filtros.
- **Associar pagamentos ao benefício:** o rótulo **Pagamentos** passa a vir antes da lista no formulário.
- **Caixa de dados** (detalhe do empenho e resumo da associação de benefícios): rótulos de 12,5px na cor dos rótulos dos formulários e valores de 16,5px, como padrão do GEDI.

---


# Atualização v6.30.0 · Empenhos: movimentos por dia, filtros novos e detalhe do empenho (15/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- **Empenhos › movimentos por dia:**
  - o campo **Empenhos** ganha **Movimentados no último dia** e **Movimentados nos últimos 7 dias**;
  - mostram o que mudou no empenhado (emissões, reforços, anulações), para achar o empenho que fez o saldo a empenhar mudar;
  - o **olho**, ao lado do filtro, abre o resumo: variação do empenhado, contagens e, nos 7 dias, um card por dia.
- **Filtros de Empenhos e Execuções:**
  - em duas linhas: Buscar e Empenhos; Unidade ou setor e Ação, agora digitáveis; Incluir RP 0 e RP 1; Limpar filtros;
  - começam em **Do exercício**.
- **Lista de empenhos:**
  - só Empenho, Favorecido, Ação, Empenhado, Liquidado, Pago, Saldo e o ícone da demanda;
  - o número do empenho abre o detalhe.
- **Detalhe do empenho:** caixa de dados no formato da associação de benefícios e, abaixo, a **Linha do tempo**.
- **Todas as tabelas zebradas**, também dentro dos cartões.
- **Menos leituras do Firebase:** as linhas das importações do Tesouro Gerencial (que nunca mudam) ficam guardadas no navegador durante a sessão e são apagadas pelas regras de sempre. Reabrir as telas não lê de novo; no teste, de 81 leituras para 0. O relatório de ordens bancárias fica de fora, porque tem nomes de pessoas.

---


# Atualização v6.29.0 · Benefício direto e indireto e Pago / Unidade (15/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- **Benefício direto e indireto:**
  - "Não é benefício" passa a se chamar **Benefício indireto**, no botão do formulário de associação, no filtro da aba Pagamentos e nos avisos;
  - o que é associado a um benefício é o **benefício direto**;
  - as associações já feitas continuam valendo, sem conversão;
  - a exportação ao MEC continua só com o benefício direto.
- **Panorama da Assistência:**
  - **Benefício direto e indireto:** bloco novo com o que foi pago por CPF dividido em direto, indireto e a associar;
  - **Pago / Unidade:** novo nome do bloco "Unidades";
    - fundo branco, com cada unidade na cor viva da sua faixa, em leve degradê, sem a barrinha;
    - mostra só as unidades do IFPB no exercício;
    - a Reitoria aparece num só bloco, sem o "+5".

---


# Atualização v6.28.0 · Associações em blocos (economia da cota do Firebase) e sessão de 30 minutos (14/12/2026)

Faça na ordem abaixo, num momento em que a cota do dia esteja livre: ela volta à meia-noite do horário do Pacífico, por volta das **5h em Fortaleza**. A conversão (passo 2) lê as ~15 mil associações uma única vez. Antes do merge, faça o merge da v6.27.1 (#46).

## 1 · Firebase (regras)
Publique o `firebase/firestore.rules` novo:
- passa a existir `assist_assoc` (índice e blocos), que o gestor da assistência e o administrador leem e gravam;
- `assist_associacoes`, o formato antigo, fica só para leitura.

## 2 · Conversão das associações (Cloud Shell)
**Por quê:** hoje cada associação é um documento separado, e a versão nova lê as associações em blocos. As 14.930 já feitas precisam ser copiadas uma vez para os blocos; os originais ficam onde estão.

1. Abra o **Cloud Shell**, o terminal do Google dentro do projeto: https://console.cloud.google.com/?project=gedi-351e0 → ícone `>_` (Ativar o Cloud Shell), no alto à direita.
2. No menu ⋮ do Cloud Shell, escolha **Fazer upload** e envie o arquivo `ferramentas/converter-associacoes-blocos.js`, baixado do GitHub.
3. Rode, um por vez:
   ```
   npm install firebase-admin
   node converter-associacoes-blocos.js seu.email@ifpb.edu.br --conferir
   node converter-associacoes-blocos.js seu.email@ifpb.edu.br
   ```
   - O comando com `--conferir` não grava nada. Ele só mostra o que faria, por exemplo "14930 associação(ões) a levar". É uma precaução e pode ser pulado.
   - O comando sem `--conferir` faz a cópia. No fim, ele deve mostrar "agora há 14930 associação(ões) nos blocos".

## 3 · Apps Script
Cole o `automacao/importacao-automatica/Codigo.js` novo e salve. Em **Implantar → Gerenciar implantações → Editar → Versão: Nova versão → Implantar**. A exportação de pagamentos passa a ler os blocos.

## 4 · GitHub
Faça o merge do pull request. Depois, abra **Assistência Estudantil → Benefícios** e confira os números de Pagamentos (14.930) e A associar.

## 5 · Faxina opcional (pode ser deixada de lado)
Depois da cópia, os 14.930 documentos antigos continuam no banco. O GEDI não os lê mais, então eles não gastam cota de leitura.

Para apagá-los, rode no Cloud Shell, num outro dia:
```
node converter-associacoes-blocos.js seu.email@ifpb.edu.br --apagar-antigo
```
O script só apaga o que já está nos blocos. Cada exclusão conta na cota de gravações do dia (~15 mil de 20 mil).

## O que mudou
- **Leituras:**
  - abrir o Panorama ou os Benefícios da Assistência passa de ~15 mil leituras para ~50 a 100 na primeira abertura da sessão e **1** nas seguintes;
  - associar um grupo grava só os blocos tocados mais o índice, em vez de um documento por pagamento.
- **Dados no navegador:** os blocos ficam guardados no navegador durante a sessão e são apagados ao sair, ao fim da sessão, quando outra conta entra e quando o GEDI abre sem sessão.
- **Sessão:** termina depois de **30 minutos** sem uso; antes eram 15. O limite de 8 horas continua.

---


# Atualização v6.27.1 · Foco nos campos dos filtros (14/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- Os campos dos filtros das tabelas (busca, seleções e caixas com etiquetas) ganham, no foco, a mesma borda magenta dos formulários.

---


# Atualização v6.27.0 · Benefícios, ícone de filtro, paginação de 50 e espaço antes do título (14/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- **Benefícios:**
  - saiu a mensagem "Pagamentos a estudantes (CPF) nas ações…";
  - as tabelas são zebradas;
  - **Desfazer** no mesmo formato do botão Associar.
- **Associar pagamentos:**
  - resumo do grupo numa caixa bege acima do formulário, com os números acompanhando as marcas;
  - o campo "Estes pagamentos são" virou o botão **Não é benefício**;
  - marcar todos na linha de títulos da tabela;
  - a lista tem borda e rolagem sempre visível.
- **Filtro:** novo ícone (três trilhos com botões deslizantes) em todos os cartões de tabela.
- **Paginação:** 50 linhas por página em todo o GEDI. As tabelas longas sem paginação própria passam a ser paginadas sozinhas. Tabelas em formulários não são paginadas.
- **Menu recolhido:** os fios entre os módulos com o mesmo espaço.
- **Título de nível 1:** mais espaço acima (48 px; 32 px no celular).

---


# Atualização v6.26.2 · Em que se gasta em magenta sólido (14/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- **Panorama da Assistência → Em que se gasta:** fundo em magenta sólido da marca (#8E1774), no lugar do degradê magenta → coral. As barras continuam em tons de branco.

---


# Atualização v6.26.1 · Cores do Panorama da Assistência e menu recolhido (14/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- **Panorama da Assistência:** **Em que se gasta** passou para o degradê magenta → coral, com as barras em tons de branco; **Estudantes atendidos** ficou em azul.
- **Menu recolhido (só ícones):** os módulos voltam a ser um fio fino entre os grupos de ícones (antes apareciam como pílulas com a seta e o ponto cortados).

---


# Atualização v6.26.0 · Panorama com blocos em cor, menu por módulos e contas @academico.ifpb.edu.br (14/12/2026)

## 1 · Firebase (regras)
Publique o `firebase/firestore.rules` novo. As regras passam a aceitar o login de contas **@academico.ifpb.edu.br** (e o cadastro delas em Usuários). Continua valendo: sem cadastro, nenhuma leitura.

## 2 · Apps Script
Cole o `automacao/importacao-automatica/Codigo.js` novo e salve; em **Implantar → Gerenciar implantações → Editar → Versão: Nova versão → Implantar** (o endereço `/exec` não muda). O serviço de exportação passa a aceitar contas @academico.ifpb.edu.br (com a permissão de exportação, como as demais).

## 3 · GitHub
Faça o merge do pull request.

## O que mudou
- **Contas @academico.ifpb.edu.br:** podem entrar no GEDI e ser cadastradas em Usuários. Entrar não dá acesso a nada; só quem a DPI cadastra vê as telas do seu perfil. Como costumam ser contas de estudantes, atenção aos perfis que mostram CPF ou valores. Contas de outros domínios continuam recusadas.
- **Menu:** cada módulo abre e fecha pela seta ao lado do nome. Com mais de dois módulos, vêm fechados por padrão, mostrando só a tela aberta e um **ponto coral** quando alguma tela do módulo tem aviso (ex.: pendências em Demandas). O que a pessoa abre ou fecha fica guardado no navegador.
- **Panorama da Assistência:**
  - os blocos ficam direto no fundo branco, sem a caixa bege, com sombra;
  - **Execução do crédito** muda de cor pela faixa do % empenhado (laranja, amarelo, verde-claro, verde), com o medidor em tons de branco;
  - **Estudantes atendidos** (magenta → coral) e **Associado a benefício** (coral suave) em cor;
  - **Em que se gasta** em vinho (#6a040f).

---


# Atualização v6.25.0 · Panorama da Assistência em painel único de blocos (14/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script (as regras da 6.24.0 já dão ao gestor da assistência a leitura de dotação, créditos e execuções).

## O que mudou
- **Assistência Estudantil → Panorama:** virou um painel único de blocos, só com gráficos:
  - execução do crédito (medidor com o % empenhado, crédito, empenhado, saldo, liquidado e pago);
  - composição por ação;
  - pago do crédito (anel);
  - execução acumulada no ano;
  - unidades (% do crédito pago, nas cores da escala de faixas);
  - em que se gasta (naturezas);
  - estudantes atendidos, associado a benefício, pago a estudantes por mês e benefícios.
- **Escala de faixas:** laranja abaixo de 50%, amarelo de 50% a 75%, verde-claro de 75% a 90%, verde de 90% em diante.
- **Celular:** os blocos ficam em uma coluna, sem rolagem para o lado; em telas médias, em duas.
- A tela **Execução** da assistência saiu: o Panorama traz tudo.
- Totais das tabelas alinhados à direita em todo o GEDI.

---


# Atualização v6.24.0 · Panorama e Execução da assistência, Benefícios, "Não é benefício" e caixas de conteúdo (14/12/2026)

## 1 · Firebase (regras)
Publique o `firebase/firestore.rules` novo. O gestor da assistência passa a ler dotação, créditos e execuções (Panorama e Execução da assistência usam esses relatórios).

## 2 · Apps Script
Cole o `automacao/importacao-automatica/Codigo.js` novo e salve; em **Implantar → Gerenciar implantações → Editar → Versão: Nova versão → Implantar** (o endereço `/exec` não muda). A exportação passa a deixar de fora os pagamentos marcados como "Não é benefício".

## 3 · GitHub
Faça o merge do pull request.

## O que mudou
- **Layout de todo o GEDI:** a área principal ficou **branca**; o bege passou a ser o fundo das **caixas de conteúdo**, sem borda. Os títulos continuam como antes, e o conteúdo de cada título de nível 2 ou 3 fica numa caixa logo abaixo dele (montada sozinha em todas as telas). Notas ao pé ficam fora.
- **Assistência Estudantil → Panorama:** só o essencial — cartões de crédito, empenhado, liquidado e pago; **composição do crédito por estágio de execução** (uma barra por ação e no total); **execução acumulada no ano**. Gráficos no estilo arredondado, com as novas cores dos estágios; cada indicador com **Gráfico** e **Tabela**.
- **Assistência Estudantil → Execução** (tela nova): abas **Acumulado no ano · Por unidade · Por ação · Por natureza**. Por unidade, a Reitoria traz junto a execução das unidades que ela executa (Cabedelo Centro, Pedras de Fogo, Areia, João Pessoa Zona Sul, Soledade). A aba fica no endereço (`#assistExecucao/unidade`).
- **Pagamento de Benefícios** passou a se chamar **Benefícios**.
- **Não é benefício:** no formulário de associação, "Estes pagamentos são: Benefício estudantil | Não é benefício". Os marcados saem de "A associar", dos indicadores e da exportação; para conferir ou desfazer, aba Pagamentos, filtro Benefício → Não é benefício.

---


# Atualização v6.23.0 · Busca na faixa de filtros, Exportar pagamentos e formulário de associação (13/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## O que mudou
- **Busca:** saiu do cabeçalho do cartão e passou a ser o primeiro campo da faixa de filtros, em todas as listas. Em Pagamento de Benefícios ela procura no estudante, CPF (dígitos visíveis), unidade, benefício, mês de referência, OB e observação, e filtra enquanto se digita. Nas telas sem busca própria, o campo "Buscar" procura em todas as colunas da tabela.
- **Pagamento de Benefícios:** o botão passou a se chamar **Exportar pagamentos** e aparece só na aba **Pagamentos** (só o que está associado é exportado; "A associar" não tem o que exportar). O arquivo continua no layout do MEC, com o código por e-mail.
- **Associar pagamentos ao benefício:** o título fica na mesma altura das outras telas; o **Benefício** é um campo com busca (código, nome ou programa); o **Mês de referência** virou dois campos — mês por extenso e ano —, sugeridos pela observação.

---


# Atualização v6.22.0 · Nomes e textos importados com inicial maiúscula (11/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase, no Apps Script nem nos dados.

## O que mudou
- **Dados das integrações na tela** (Tesouro Gerencial e ObrasGov): nomes e textos que chegam em CAIXA ALTA aparecem com inicial maiúscula em cada palavra, ligações em minúsculas (de, da, do, e…), siglas mantidas (IFPB, LTDA, PRAE…) e os acentos mais comuns devolvidos (Educação, João Pessoa, Serviços). Vale para favorecido, ação, UG, natureza, fonte, plano orçamentário, observação da OB e da NC, descrição do empenho, nome, endereço e município das obras e fornecedores dos contratos.
- **Só a exibição muda:** o que fica gravado, a conferência da importação e as exportações (planilha de pagamentos, arquivo do MEC) continuam com o texto como veio da origem. A prévia de um arquivo enviado também mostra o arquivo como ele é.

---


# Atualização v6.21.0 · Cartão das tabelas, programas da assistência e espaçamento dos títulos (11/12/2026)

## 1 · GitHub
Faça o merge do pull request. Não há mudança nas regras do Firebase nem no Apps Script.

## 2 · GEDI (administrador)
1. Atualize a página (Ctrl+Shift+R) e confira a versão 6.21.0 no rodapé.
2. Administração → **Configurações**: clique em **Carregar os Benefícios do PNAES 2026**. Entram os 9 programas e os 25 benefícios diretos do manual do PNAES; os benefícios já cadastrados ficam como estão. Depois, se quiser, indique em cada benefício as ações em que ocorre (vazio = qualquer ação da assistência) e desative os que o IFPB não usa.

## O que mudou
- **Cartão das tabelas (todas as listas):** a tabela, os filtros e a paginação ficam num só cartão. No cabeçalho, o resumo do conteúdo (ex.: "25 grupos de observação · 924 pagamentos a associar") e os botões **Filtro** e **Busca**; a faixa de filtros abre e fecha pelo botão, com os campos no estilo dos formulários ocupando a largura toda; a linha de títulos continua a mesma; linhas separadas por traço fino; paginação no rodapé ("1 – 100 de 924 ‹ ›"). A **Busca** abre um campo no cabeçalho que procura em todas as colunas; nas telas que já tinham campo de busca (Demandas, Execuções, Pagamentos, Pagamento de Benefícios, Usuários…), ele passou para o cabeçalho e busca em todos os dados.
- **Pagamentos (Financeiro):** os campos CPF ou CNPJ e Favorecido viraram a busca do cabeçalho, que procura também na OB e na observação.
- **Programas:** cada benefício pertence a um programa (PAE, PASES, PEM, PATE, INCLUIR, PROPEPE, PAS, PROMISAES, BPES). Configurações ganhou o cadastro de programas; o de benefícios pede o programa, e o código do benefício começa pelo do programa (PAE_01). Programa inativo esconde os seus benefícios nas novas associações.
- **Associar pagamentos:** a lista de benefícios vem agrupada por programa; o formulário ocupa a largura toda; a tabela de pagamentos ordena pelo título das colunas (a marcação acompanha a linha).
- **Pagamento de Benefícios:** seletor no padrão da tela de Demandas, com **Pagamentos** (os já associados a um benefício) primeiro e **A associar** depois, cada um com a contagem; a nota do topo ficou só com as ações e a data.
- **Panorama da assistência:** a tabela por benefício mostra o programa.
- **Todas as telas:** espaço maior entre o título (ou a trilha, quando há) e o primeiro componente; textos que descrevem o conteúdo da tabela (contagens, totais) na cor do título.

---


# Atualização v6.20.1 · Ordens bancárias: erro "too many index entries" ao importar (11/12/2026)

O CPF completo de cada OB era gravado como uma lista de 20 mil itens por documento. O Firestore indexa cada item de uma lista e aceita no máximo 40 mil entradas de índice por documento, por isso recusou a gravação. Agora cada documento guarda um texto só (uma linha "OB → CPF" por OB, 15 mil por documento), que conta como uma entrada. A tentativa que falhou foi desfeita automaticamente: a importação ficou como removida e nenhum CPF foi gravado.

## 1 · Firebase (regras)
Publique o `firebase/firestore.rules` novo (Firestore Database → Regras → colar → Publicar). Muda só a regra de `pag_privado` (texto em vez de lista).

## 2 · Apps Script
Cole o `automacao/importacao-automatica/Codigo.js` novo e salve. Não precisa autorizar de novo. Em **Implantar → Gerenciar implantações → Editar (lápis) → Versão: Nova versão → Implantar**, para o serviço de exportação usar o código novo; o endereço `/exec` não muda.

## 3 · GitHub
Faça o merge do pull request.

## 4 · GEDI
Atualize a página (Ctrl+Shift+R), confira a versão 6.20.1 no rodapé e envie de novo o CSV das ordens bancárias em Integrações → Tesouro Gerencial → Enviar arquivo.

---


# Atualização v6.20.0 · Financeiro, Assistência Estudantil, ordens bancárias e alcance sistêmico (11/12/2026)

Siga a ordem. O e-mail "Ordens bancárias" já chega com o zip. Enquanto o passo 3 não for feito, a importação automática não reconhece esse relatório: registra um erro no log da verificação e não grava nada (nenhum CPF vai para o banco). As outras importações seguem normais.

## 1 · Firebase (regras)
Publique o `firebase/firestore.rules` novo (Console do Firebase → Firestore Database → Regras → colar → Publicar). Elas trazem:
- os perfis **Gestor da Assistência Estudantil**, **Exportação de pagamentos** e **Exportação para o MEC**;
- o **alcance sistêmico**: todo perfil vale para todas as unidades;
- o relatório **Ordens bancárias** (`tg_lotes` tipo `pagamentos`), lido por quem lê o orçamento e pelo gestor da assistência; envio manual só do administrador;
- `pag_privado` (CPF completo das OBs): **nenhum navegador lê**; só a conta do GEDI;
- `assist_associacoes`, `config` e `exportacoes`;
- `receitas` passa a só leitura.

## 2 · Apps Script (conta do GEDI) — antes do merge
1. Cole o `automacao/importacao-automatica/Codigo.js` e o `appsscript.json` novos (do pull request) e salve.
2. Execute `testar` e autorize a nova permissão (enviar e-mail, para o código de confirmação).
3. Em **Propriedades do script**, confira `ASSUNTO`. Se estiver vazio, nada a fazer. Se estiver preenchido, ele precisa aceitar os cinco assuntos que chegam (Ordens bancárias, Dotações, Créditos, Execuções e eventos, Execuções). Use: `"Ordens bancárias" OR Dotações OR Créditos OR Execuções`.
4. Publique o serviço de exportação: **Implantar → Nova implantação → App da Web**, *Executar como: Eu*, *Quem pode acessar: Qualquer pessoa*. O script é que confere login, perfil, permissão e código. Detalhes na seção 5 do `LEIA-ME.md` da pasta.
5. Copie o URL terminado em `/exec`.

O `Codigo.js` novo funciona com o site antigo: até o merge, ele só não reconhece as ordens bancárias.

## 3 · GitHub
Faça o merge do pull request do alcance sistêmico (ele entra no ramo da v6.20) e, em seguida, o merge do pull request da v6.20. A partir daí a importação automática reconhece as ordens bancárias.

## 4 · GEDI (administrador)
1. Atualize a página (Ctrl+Shift+R) e confira a versão 6.20.0 no rodapé.
2. Administração → **Configurações → Serviços**: cole o URL e **Salvar endereço**.
3. Administração → **Configurações → Assistência Estudantil**: confira as ações (21IH, 21IV, 2994) e cadastre os **benefícios** com os códigos do MEC (ex.: PAE_01).
4. Administração → **Usuários**: dê o perfil **Gestor da Assistência Estudantil** a quem associa os pagamentos; **Exportação para o MEC** a quem gera o arquivo (soma-se ao perfil da assistência); **Exportação de pagamentos** a quem exporta a planilha de pagamentos com CPF (soma-se a um perfil que lê o orçamento).

## 5 · Ordens bancárias
1. Primeira carga: Integrações → Tesouro Gerencial → **Enviar arquivo**, com o CSV de dentro do zip "Ordens bancárias" (só o administrador envia este relatório à mão). Ou espere a próxima verificação automática.
2. Confira em Financeiro → **Pagamentos** (CPF mascarado) e em Assistência Estudantil → **Pagamento de Benefícios**.
3. Teste a exportação com um usuário que tenha a permissão: o código chega ao e-mail do login e a planilha baixa com o CPF completo.

## O que mudou
- **Módulos.** Orçamento: Panorama, Balanço, Créditos, Dotações, Empenhos e Peça. **Financeiro** (mesmos perfis do Orçamento): Execuções e **Pagamentos**. **Assistência Estudantil**: Panorama e **Pagamento de Benefícios**. **Painel do Orçamento** e **Receitas** saíram.
- **Pagamentos:** as ordens bancárias do exercício, com o CPF mascarado (***.456.789-**). Exportar planilha (XLSX simples, sem estilo, com o CPF completo) só com a permissão e depois do código de 6 dígitos enviado ao e-mail do login.
- **Pagamento de Benefícios:** OBs a estudantes nas ações da assistência, agrupadas pela mesma observação; o gestor associa o grupo inteiro (ou desmarca OBs) a um benefício e a um mês de referência, e pode desfazer. **Exportar para o MEC** no layout do modelo (CPF, Nome, Código Benefício, Ação orçamentária, R$ Pago, Mês|Ano), com o mesmo código por e-mail.
- **Usuários:** perfis agrupados por módulo; as permissões de exportação ficam sob o perfil a que se somam.
- **Alcance sistêmico:** todo perfil vale para todas as unidades (cada pessoa pode filtrar uma unidade nas telas). O formulário de usuários não pede mais as unidades; as já gravadas ficam guardadas para quando houver perfis de uma unidade só.
- **Configurações** (nova tela da Administração): ações e benefícios da assistência e o endereço do serviço de exportação. Só o administrador altera.
- **Segurança:** o CPF completo nunca chega ao navegador: fica em `pag_privado` e só o serviço de exportação (conta do GEDI) o lê, depois de conferir de novo login, perfil, permissão e código (10 minutos, 5 tentativas, uso único). Cada exportação fica registrada em `exportacoes/`, sem CPF. Só a importação vigente e a anterior das ordens bancárias guardam linhas e CPF.

---


# Atualização v6.19.2 · Filtros alinhados pelo topo (09/12/2026)

## 1 · GitHub
Faça o Merge do pull request. Não há mudança nas regras do Firebase, no Apps Script nem nos dados.

## O que mudou
- **Caixa de filtros com campo de etiquetas** (ex.: Ações do orçamento no Balanço): os campos alinham pelo topo, e "Limpar filtros" fica na altura da primeira linha. O campo de etiquetas pode crescer na vertical sem desalinhar os outros.

---


# Atualização v6.19.1 · Importação automática: erro 403 em arquivos idênticos (09/12/2026)

## 1 · Apps Script (obrigatório)
Cole o `automacao/importacao-automatica/Codigo.js` novo no projeto da importação automática e salve. É ele que corrige o erro.

## 2 · GitHub
Faça o Merge do pull request. Não há mudança nas regras do Firebase nem nos dados.

## O que mudou
- **Arquivo idêntico ao vigente** (ex.: a Dotação que chega todo dia sem mudança): o carimbo de "conferido" passa a ser gravado como uma escrita só de transformação, que não toca em nenhum outro campo. A forma anterior (atualização com a lista de campos vazia) podia ser tratada pelo Firestore como substituição do documento inteiro, que as regras recusam ("Firestore respondeu HTTP 403 em :commit").
- Se o carimbo ainda falhar, vira **aviso no log** do Apps Script (com o lote, o tipo e o status), não erro: o e-mail é dado como processado e não volta nas próximas verificações. O arquivo é idêntico ao que já vale, então nenhum dado deixa de entrar.
- As mensagens de erro do Firestore passam a trazer o motivo informado pelo banco.

---


# Atualização v6.19.0 · Padrão das tabelas, filtros como link e Balanço (09/12/2026)

## 1 · GitHub
Faça o Merge do pull request. Não há mudança nas regras do Firebase, no Apps Script nem nos dados.

## O que mudou (vale para todo o GEDI)
- **Telas sem descrição** depois do título.
- **Filtros de tabela:** botão redondo só com o ícone, à direita, logo antes da tabela, com a contagem/fonte dos dados na mesma linha, à esquerda; **Limpar filtros** vira link, ao lado do último campo.
- **Tabelas:** células em 15,5px (2px a mais) em todas; sem bordas, e sem a fresta clara entre as colunas do cabeçalho.
- **Nome das unidades:** o nome curto do cadastro em todas as tabelas ("Areia", não "Campus Areia"), também nos nomes de UG/UGR dos relatórios do Tesouro Gerencial e das planilhas.

## Balanço
- A fonte dos dados ("Sem peça orçamentária publicada… · créditos até … · valores em R$") vira aviso no topo, no estilo do aviso de Cadastros.
- Filtro **Ações do orçamento** como as unidades beneficiadas: busca por código ou nome e inclui várias, em etiquetas.
- Sem os detalhes embaixo dos valores ("sem UG · executada por…", "executado por outras", "sem demanda"): as notas ao pé explicam as colunas.

---


# Atualização v6.18.1 · Importação automática do Tesouro Gerencial em branco (09/12/2026)

## 1 · GitHub
Faça o Merge do pull request. Não há mudança nas regras do Firebase, no Apps Script nem nos dados.

## O que mudou
- **Integrações → Tesouro Gerencial → Importação automática** voltava em branco depois de passar pelo Início: o Início lia a agenda sem montar a cópia usada na edição, e a aba quebrava ao abrir. O Início agora usa a mesma carga da aba, e a aba monta a cópia se faltar.

---


# Atualização v6.18.0 · Balanço, distribuição por unidade beneficiada, Demandas × empenhos e execução só do Tesouro Gerencial (09/12/2026)

## 1 · Firebase
Publique as regras novas (`firebase/firestore.rules`):
- demandas: registrar, priorizar, alterar e cancelar só o **administrador** e o **gestor de planejamento sistêmico**;
- campos novos da demanda: `distribuicao` (por unidade beneficiada), `nes` (empenhos associados) e `nesRejeitadas`;
- cancelar só sem empenho associado;
- sai a permissão do gestor de orçamento de lançar empenhos, pagamentos e evolução física na demanda (a execução vem só do Tesouro Gerencial).

Não há índices novos, nem mudança no Apps Script ou na importação automática, nem migração de dados.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Demandas só no sistêmico:** demandante e gestor de planejamento de unidade passam a consultar.
- **Execução só do Tesouro Gerencial:** sai a tela manual de Execução da demanda (empenhos, pagamentos e evolução física). À mão, só o registro da demanda, a associação de um empenho importado a uma demanda (já cadastrada ou a cadastrar) e a importação dos relatórios. A situação, o empenhado e o pago da demanda vêm dos empenhos ligados a ela; o próximo passo deixa de ser "Empenhar"/"Pagar" e passa a "Aguardando empenho/pagamento · Tesouro Gerencial" (ou "Revisar a associação com o empenho", com o sistêmico).
- **Detalhe do empenho sem demanda** (Orçamento → Empenhos): **Associar** a uma demanda priorizada ainda sem empenho, ou **Cadastrar demanda a partir deste empenho** (formulário preenchido; ao priorizar, o empenho fica associado).
- **Detalhe da demanda:** sem a caixa interna — o conteúdo fica direto na caixa branca; mostra a execução no Tesouro Gerencial (empenhado, pago e cada empenho, confirmado ou aguardando revisão).
- **Distribuição por unidade beneficiada** (na priorização da demanda): com mais de uma beneficiada, quanto é de cada uma, em R$. Antes de empenho associado, a soma não passa do valor da demanda.
- **Integrações → Tesouro Gerencial → Demandas × empenhos** (nova aba, só sistêmico):
  - **Associações encontradas para revisar**: empenhos encontrados para as demandas priorizadas (ID na descrição da NE ou mesmo processo) — **Confirmar** (guarda o valor do empenho) ou **Rejeitar** (não volta a ser sugerido);
  - **Demandas que precisam de ajuste**: empenho que mudou de valor desde a associação (com "conferido: aceitar o valor atual"), distribuição pendente ou diferente do empenhado, empenhado acima do valor da demanda — nada é bloqueado;
  - depois de importar a execução (manual), o GEDI abre a revisão se houver associações novas; com a importação automática, o aviso aparece em Importações.
- **Orçamento → Balanço** (nova): por unidade, previsto (LOA), recebido (notas de crédito e execução feita por outra unidade em benefício dela; na Reitoria, a dotação), saiu, líquido, diferença e executado em benefício; filtros de tipo de receita e ação. A execução segue a associação confirmada, a distribuição por unidade beneficiada e, sem demanda, a UGR.

---


# Atualização v6.17.1 · Nomes das ações nos filtros e telas que não carregam (07/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## 3 · Tesouro Gerencial (recomendado)
Inclua o atributo **Ação Governo** (código e nome) nos relatórios **Créditos** e **Execuções**. O GEDI passa a guardar o nome das ações que vêm de outros órgãos (destaques), que não aparecem na dotação do IFPB.

## O que mudou
- Os filtros de ação (Créditos, Execuções, Empenhos, Dotações) mostram o nome das ações da dotação mesmo sem abrir o Panorama antes.
- Créditos e Execuções guardam o nome da ação quando o relatório traz "Ação Governo".
- Ação sem nome no cadastro nem nos relatórios aparece como "sem nome nos relatórios importados", em vez de ficar em branco.
- **Nenhuma tela presa em "Carregando…":** se uma tela continua carregando depois de 20 s, ou se um erro interrompe o desenho, aparece uma mensagem com o botão **Tentar de novo** (e o detalhe do erro, quando houver).
- **Importação automática:** a aba desenha sempre no corpo atual da tela, mesmo que a tela tenha sido redesenhada durante a leitura.
- **Simuladores** (funcionamento e QE): os parâmetros ficam sempre visíveis (não são filtros recolhíveis).

---

# Atualização v6.17.0 · Créditos por unidade, resultado primário e mês; tabelas ordenáveis (07/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Orçamento → Créditos:**
  - filtros novos: **Resultado primário** (RP 2 · Discricionário, RP 6 · Emenda individual…) e **Mês**, além de Ação e Destaques; com **Limpar filtros**;
  - tabela nova **Crédito líquido por mês**: cada UG/unidade nas linhas e os meses nas colunas (pelo dia de emissão da NC), com o total do ano. Com o RP 2 escolhido, mostra o que cada unidade recebeu de RP 2 e quando.
- **Orçamento → Dotações:** nota com o link para Créditos (a dotação é do IFPB como um todo, sem divisão por unidade).
- **Créditos em ordem alfabética:** as duas tabelas (por UG e por mês) listam as unidades em ordem alfabética.
- **Tabelas ordenáveis em todo o GEDI:** clique no título de uma coluna para ordenar pelo conteúdo dela (1º clique: textos de A a Z, números do maior para o menor; 2º clique: ao contrário; 3º clique: volta à ordem original). A seta aparece na coluna ordenada; a linha de total fica no fim. A ordem continua ao trocar um filtro e volta ao padrão ao entrar de novo na tela. Ficam de fora tabelas com campos de edição ou linhas de detalhe.

---

# Atualização v6.16.1 · Tela de entrada e Início (07/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Tela de entrada:** sem o título GEDI e sem "DPI · Reitoria · IFPB"; a logo do IFPB e o login juntos, centralizados na vertical; o aviso de acesso restrito vem antes do botão **Entrar com o Google**; título do app num roxo mais escuro (#3D2463).
- **Início:** se o resumo não puder ser montado, a tela mostra a mensagem do erro em vez de ficar vazia; a carga dos relatórios pedida pelo Início não redesenha mais a tela de Integrações.

---

# Atualização v6.16.0 · Menu Planejamento, filtros recolhíveis e filtros reiniciados ao sair (07/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Novo agrupamento Planejamento**, antes de Orçamento: Painel do Orçamento, Demandas, Formação do Orçamento e Transferências.
- **Ordem do menu:** dentro de cada agrupamento, em ordem alfabética; Panorama e painéis vêm primeiro.
- **Caixas de filtros recolhíveis** em todas as telas: o botão **Filtros** (ícone de controles deslizantes) mostra ou oculta a caixa. Ela começa oculta, a menos que já tenha filtro em uso vindo da tela anterior; oculta, mostra o número e o resumo dos filtros em uso.
- **Panorama Orçamentário** (e as telas de detalhe): os filtros na caixa padrão, com **Limpar filtros**; no crédito sem direcionamento, unidade e ação na mesma caixa.
- **Filtros reiniciados ao sair:** o exercício e os filtros guardados valem só durante a sessão; ao sair ou trocar de usuário, voltam ao padrão (ano corrente, sem filtros).
- **Menu lateral:** enquanto a seta de rolar aparece, o menu termina acima dela, sem que a seta cubra itens.

---

# Atualização v6.15.0 · Telas de Dotações, Créditos, Execuções e Empenhos no Orçamento (07/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Dados do Tesouro Gerencial no módulo Orçamento**, cada um numa tela do menu:
  - **Dotações** (só para quem tem a visão sistêmica, como antes);
  - **Créditos**;
  - **Execuções**: cards, conferência com os eventos e a tabela por unidade ou setor, com o link "Ver os empenhos destes filtros";
  - **Empenhos**: a lista de empenhos, com os mesmos filtros das Execuções. O clique num empenho abre o **detalhe em tela nova** (Orçamento › Empenhos › Empenho …), como o "sem direcionamento" no Panorama; a trilha volta à lista.
- **Integrações → Tesouro Gerencial** fica só com a importação: Importações, Enviar arquivo, Importação automática e Como funciona.
- **Panorama das Obras:** os cards ficam sob o título de nível 2 **Resumo**; "Situação das obras" passa a se chamar **Situação**.
- **Panorama Orçamentário:** "Composição e Execução Orçamentária" passa a se chamar **Composição e Execução**.
- **Menu lateral:** a seta de rolar tem fundo branco com 50% de transparência.
- **Tela de entrada:** título um pouco menor, na cor dos cabelos das personagens da ilustração (roxo médio), e ilustração com 855 px de largura (10% menor) e altura proporcional.

---

# Atualização v6.14.3 · Zoom no mapa das obras, etiquetas das integrações e cartão do usuário (07/12/2026)

## 1 · Firebase
Publique as regras novas (`firebase/firestore.rules`) no Console do Firebase → Firestore → Regras: elas permitem marcar uma importação vigente como **conferida** (`conferidoEm`) quando chega um arquivo idêntico (Tesouro Gerencial) ou uma consulta sem mudanças (ObrasGov).

## 2 · Apps Script
Cole o `automacao/importacao-automatica/Codigo.js` novo no projeto da importação automática e salve. Sem ele, as etiquetas continuam funcionando, mas só ficam verdes no dia de uma importação nova.

## 3 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Zoom no mapa do Panorama das Obras** (até 16×):
  - botões **+**, **−** e **⤢** (ver o estado inteiro) no canto do mapa;
  - duplo clique aproxima no ponto clicado (com Shift, afasta);
  - **Ctrl + rolagem** aproxima onde está o cursor; a rolagem sozinha continua rolando a página;
  - no celular, com dois dedos;
  - com o mapa aproximado, arrastar move o mapa (arrastar não abre a obra).
- **Os círculos mantêm o tamanho na tela** ao aproximar; assim, obras próximas se afastam umas das outras.
- **Obras sobrepostas ficam lado a lado:** quando os círculos se cobririam, as obras são postas em roda em volta do ponto comum, sem sobreposição; ao aproximar, cada uma volta ao seu lugar. Obras com as mesmas coordenadas (o mesmo campus) ficam sempre em roda.
- O zoom é mantido ao trocar o filtro (Em execução, Paralisadas…).
- **Etiquetas das integrações com a mesma regra em todas as telas** (Panorama Orçamentário, Panorama das Obras e Início):
  - **verde** = fonte conferida hoje: importação nova **ou** arquivo recebido idêntico ao vigente (consulta ao ObrasGov sem mudanças);
  - **laranja** = conferida em outro dia, ou sem importação; **lilás** = informação neutra (a Peça);
  - arquivo idêntico: a data da etiqueta avança para o dia em que chegou (nada mudou até ele) e, ao passar o mouse, aparece "conferido em …, sem mudanças". Vale para a importação automática e para o envio manual de um arquivo idêntico;
  - no ObrasGov, a consulta sem mudanças também atualiza a data de atualização do ObrasGov mostrada na etiqueta.
- **Panorama Orçamentário e Financeiro:** a seção **Integrações** passa para o fim da tela (como no Panorama das Obras), também no detalhe do crédito sem direcionamento.
- **Verificações da importação automática:** quando todos os arquivos recebidos são idênticos aos já importados, a verificação mostra "todas idêntica(s), ignorada(s)" (com a quantidade); quando não chegou nenhum e-mail novo, mostra "nenhum e-mail novo" (antes, "nada novo").
- **Cartão do usuário** (clique nas iniciais) no padrão dos popups: cabeçalho com o nome, E-mail, Perfis e Versão em chave/valor e o botão **Sair** à direita.

---

# Atualização v6.14.2 · Panorama das Obras: ordem, tabela, atraso (07/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Ordem da tela:** primeiro os cards, sem título; depois **Situação das obras**, com o filtro, o mapa e a tabela; por último **Integrações**.
- **O filtro** (Em execução, que já vem marcado, Paralisadas, Concluídas, Todas) vale para o mapa e para a tabela.
- **Situação na tabela:** passa a ser uma etiqueta de uma letra, numa coluna sem título antes do nome da obra:
  - E = em execução, P = paralisada, C = cadastrada, ✓ = concluída;
  - o nome completo aparece ao passar o mouse, e a legenda fica abaixo da tabela.
- **Empenhado e Pago na tabela:**
  - são a soma dos empenhos de cada obra, com a quantidade de empenhos quando há mais de um;
  - abaixo do pago aparece o percentual do empenhado.
- **Card "Obras em atraso":** conta as obras com previsão de término vencida que não foram concluídas e informa quantas deveriam ser entregues no ano corrente, e quantas destas já foram concluídas. Cada obra atrasada mostra há quantos dias, na tabela e no popup.
- **Popup da obra:**
  - mais largo em telas grandes, em três colunas;
  - os empenhos aparecem numa tabela com o empenhado e o pago de cada um, mais o total;
  - antes do cálculo do empenhado e do pago, mostra "ainda não calculados", em vez de R$ 0,00.

---

# Atualização v6.14.1 · Segurança da sessão (05/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Correção de segurança.** Ao sair e entrar com outra conta no mesmo navegador, a tela aberta pelo usuário anterior continuava à mostra para o novo usuário, com os dados que já estavam carregados. Num dos casos, a tela de Usuários do administrador apareceu para um Leitor de Obras. O servidor não entregou esses dados ao novo usuário, porque as regras do Firebase continuam negando o acesso: eles já estavam na memória da página.
  - Agora, ao sair, a página é recarregada do zero e nada da sessão anterior fica na memória. O mesmo acontece se outra conta entrar, por exemplo em outra aba.
  - Toda sessão começa no **Início**, que só mostra o que o perfil permite. A conferência de acesso continua a cada troca de tela: uma tela sem permissão leva ao Início.
- **Regras da sessão:**
  - **O login vale só enquanto o navegador estiver aberto.** Antes, quem fechasse o navegador sem clicar em Sair continuava conectado, e a próxima pessoa entrava direto.
  - **15 minutos sem uso encerram a sessão** (antes eram 30). A contagem é a mesma em todas as abas, e é conferida também ao recarregar a página, antes de qualquer tela aparecer.
  - **8 horas de sessão pedem login de novo**, mesmo com uso contínuo.
  - **Aviso antes de desconectar:** 2 minutos antes de encerrar por falta de uso aparece o botão **Continuar**; 5 minutos antes do limite de 8 horas aparece um aviso para salvar o trabalho.
  - Ao entrar de novo, a tela de login diz por que a sessão terminou.
  - Cada aba nova pede login, o que no Google costuma ser um clique.

---

# Atualização v6.14.0 · Perfil Leitor de Obras e Panorama das Obras (04/12/2026)

## 1 · Firebase
Publique o arquivo `firebase/firestore.rules` desta versão: Console do Firebase → Firestore Database → Regras → colar → **Publicar**. Ele traz o perfil novo e o resumo financeiro das obras (`obras_financeiro`).

## 2 · GitHub
Faça o Merge do pull request.

## 3 · Apps Script (conta do GEDI)
Cole de novo o `automacao/importacao-automatica/Codigo.js` desta versão em `Código.gs` e salve. Não é preciso autorizar de novo. Em até 15 minutos o script grava o primeiro resumo financeiro das obras; até lá, o Panorama das Obras mostra a obra sem empenhado e pago.

## 4 · Usuários
Em Administração → Usuários, marque o perfil **Leitor de Obras** para quem deve acompanhar só as obras. Quem já lê o orçamento não precisa dele.

## O que mudou
- **Perfil Leitor de Obras**, com acesso ao IFPB inteiro:
  - vê o Panorama das Obras completo e a seção Obras do Início, com as etiquetas das importações, que para ele não são clicáveis;
  - no menu, só tem o agrupador Obras: não vê o orçamento, as Integrações nem os Indicadores.
- **Empenhado e pago das obras** passam a vir de um resumo calculado pela conta do GEDI:
  - o resumo é refeito quando muda a importação das obras ou alguma de execuções;
  - ele só tem os empenhos das obras, e as regras do Firebase impedem o Leitor de Obras de ler os relatórios do Tesouro Gerencial;
  - todos os perfis usam o mesmo resumo, e a tela abre mais rápido porque não baixa a execução inteira.
- **Nomes:**
  - no menu, os dois itens se chamam **Panorama**, e o agrupador (Orçamento ou Obras) distingue;
  - os títulos das telas são **Panorama Orçamentário e Financeiro** e **Panorama das Obras**.
- **Início:** para quem não vê o orçamento, o seletor de exercício fica desabilitado.

---

# Atualização v6.13.2 · Obras: pago de empenhos antigos (04/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## 3 · Recomendado
Envie, pela aba Tesouro Gerencial → **Enviar arquivo**, os relatórios dos anos anteriores: dotações, créditos, execuções e execuções e eventos. Mande um arquivo por relatório e por ano; o GEDI reconhece o ano pelo próprio arquivo. Para as obras, bastam os de **execuções**, do ano do empenho mais antigo até o atual.

## O que mudou
- **Obras · pago de empenhos antigos.** O cruzamento passa a ler os relatórios de execuções de todos os anos, do empenho mais antigo das obras até o atual. Antes lia só os anos de emissão e perdia os restos a pagar pagos nos anos seguintes: um empenho de 2023 pago em 2024 e 2025 aparecia com o pago incompleto.
- O aviso "Faltam os relatórios de execuções de…" passa a listar também os anos intermediários que faltam.

---

# Atualização v6.13.1 · CNPJ na configuração da importação das obras (03/12/2026)

## 1 · Firebase
Publique o arquivo `firebase/firestore.rules` desta versão (a configuração das obras passa a aceitar o CNPJ): Console do Firebase → Firestore Database → Regras → colar → **Publicar**.

## 2 · GitHub
Faça o Merge do pull request.

## 3 · Apps Script (conta do GEDI)
Cole de novo o `automacao/importacao-automatica/Codigo.js` desta versão em `Código.gs` e salve. Não é preciso autorizar de novo.

## O que mudou
- **CNPJ consultado** na configuração da importação das obras (Integrações → ObrasGov → Importação automática). Vem preenchido com o do IFPB; só o administrador altera. O GEDI confere os dígitos verificadores antes de salvar, e a mudança fica no histórico.
- Cada importação grava o CNPJ usado, que aparece em **Importações**. Trocar de CNPJ sempre cria uma nova versão, mesmo que as obras sejam iguais.
- Se o CNPJ não tiver obras no ObrasGov, a consulta fica registrada como falha e nada é gravado.

---

# Atualização v6.13.0 · Obras (ObrasGov) e nova tela inicial (03/12/2026)

## 1 · Firebase
Publique o arquivo `firebase/firestore.rules` desta versão: Console do Firebase → Firestore Database → Regras → colar → **Publicar**. As regras novas são as das obras (`obras_lotes` e `obras_automatica`).

## 2 · GitHub
Faça o Merge do pull request.

## 3 · Apps Script (conta do GEDI)
1. Abra o projeto **GEDI · Importação automática**, apague o conteúdo de `Código.gs` e cole o `automacao/importacao-automatica/Codigo.js` desta versão. Salve. O `appsscript.json` não muda e não é preciso autorizar de novo.
2. Execute `testar`. O registro passa a mostrar também quantas obras do IFPB o ObrasGov tem.

## 4 · GEDI (administrador)
Em Integrações → **ObrasGov** → **Importação automática**: ligue, escolha o dia e o horário (por exemplo, domingo às 07:00), salve e clique em **Importar agora** para a primeira carga. Em até 15 minutos as obras aparecem.

## 5 · Recomendado
O empenhado e o pago das obras vêm dos relatórios de **execuções** do Tesouro Gerencial do ano de emissão de cada empenho. Para obras com empenhos de 2023, 2024 ou 2025, importe também os relatórios de execuções desses anos (Tesouro Gerencial → Enviar arquivo, escolhendo o exercício). A tela de Obras avisa quais anos faltam.

## O que mudou
- **Tela inicial nova.** No lugar do texto de apresentação, cards com os cenários de cada módulo que a pessoa acessa: **Orçamento** (do exercício escolhido no topo), **Obras** e, por último, **Integrações** (uma linha por integração, com as etiquetas de cada fonte de dados).
- **Módulo Obras.** Cards (investido em obras em execução, execução física em valores, obras sem atualização há mais de 45 dias, pago), mapa da Paraíba com as obras coloridas pela execução física, filtro por situação e tabela com investimento previsto, pago, execução física e pagamento.
- **Integrações → ObrasGov.** Histórico das importações, agenda da importação automática, **Importar agora** e as obras importadas, para conferência.
- **Perguntas frequentes.** Seção nova sobre obras e a pergunta sobre a tela inicial.

---

# Atualização v6.12.4 · Página sem faixa vazia abaixo do menu (03/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Rolagem da página:** a tabela para leitores de tela do treemap ficava presa à página inteira e a esticava. Aparecia uma faixa vazia abaixo do menu e do conteúdo, e o treemap era cortado. Agora o conteúdo contém esses elementos e só ele rola, com o menu em toda a altura.

---

# Atualização v6.12.3 · Escopo do Panorama, treemap e faixa do topo (03/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **O que o Panorama analisa:** ficam fora, em qualquer origem, Pessoal e Encargos Sociais (GND 1) e a dívida (GND 2 e 6). Antes só o filtro de RP do orçamento próprio tirava a folha; agora um TED ou destaque de pessoal também fica de fora. Com os relatórios atuais, nenhum número muda.
- **Treemap:** os blocos pequenos não passam mais da borda do gráfico.
- **Faixa do topo:** os rótulos Exercício, Módulo e Escopo na mesma linha, e os valores alinhados ao seletor do ano.

---

# Atualização v6.12.2 · Ações do orçamento no crédito sem direcionamento (03/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## 3 · Cadastros (recomendado)
Em Administração → Cadastros → **Ações**, inclua a descrição das ações que aparecem como "sem descrição no cadastro de ações". Os relatórios de créditos e de execução não trazem o nome da ação, e o de dotações o corta em 60 caracteres.

## O que mudou
- **Crédito sem direcionamento, seleção Ação do Orçamento:**
  - lista só as ações com crédito sem direcionamento, conforme a origem, as emendas e a unidade escolhidas;
  - se a unidade escolhida não tem crédito sem direcionamento na ação selecionada, a seleção volta para todas as ações;
  - cada ação vem com o nome do cadastro; na falta dele, com o nome do relatório de dotações, terminado em "…" quando vem cortado.
- **Gráfico:** sai a caixa "Incluir a Reitoria no gráfico".
- **Nomes das ações:** mais acentos e siglas corrigidos (Exigência, Específica, Deficiência, Extensão, RFEPCT…).
- **Celular:** a tela não rola mais para o lado.

---

# Atualização v6.12.1 · Ajustes (03/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Crédito sem direcionamento:**
  - Ficam só dois cards: **Sem direcionamento**, com a Reitoria e os campi no texto, e **Parado há mais de 90 dias**.
  - Unidade e Ação do Orçamento voltam a ser seleções.
  - Saem a descrição e o título da seção: o treemap vem logo depois dos cards.
- **Seletores de origem e de emendas** sem o texto de orientação ao lado.
- **Trilha (breadcrumb)** logo abaixo do título da tela, também nos formulários.
- **Tela de entrada:** ilustração menor, com até 950 px de largura.

---

# Atualização v6.12 · Emendas, treemap e paleta dos gráficos (03/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Emendas parlamentares:** novo filtro ao lado de Origem do crédito.
  - Opções: todos os créditos, só emendas ou uma modalidade (RP 6 a 9). Só aparecem as que o IFPB teve no exercício; sem emendas, o filtro fica desabilitado.
  - Combina com qualquer origem e vale para todos os números do Panorama e das telas de detalhe.
- **Crédito sem direcionamento:**
  - treemap por unidade ou, com a unidade escolhida, por ação;
  - busca por **Unidade** e por **Ação do Orçamento**, que podem ser usadas juntas;
  - o clique num bloco aplica o filtro;
  - opção de tirar a Reitoria do gráfico;
  - card de detalhe da unidade.
- **Popup da ação:** título "Ação do orçamento · código", e o nome da ação passa a ser a primeira chave/valor. Rótulos na cor dos títulos e valores na cor do texto básico (padrão de todos os popups).
- **Nomes das ações** só com as iniciais em maiúscula, com acentos comuns devolvidos.
- **Paleta dos gráficos**, mescla de verdes, amarelo, roxo e rosa, aplicada a:
  - treemap;
  - composição do crédito;
  - gráfico "Ao longo do ano": crédito em amarelo, direcionado em verde;
  - barras de idade, de direcionamento (verde = direcionado, amarelo = sem direcionamento), de recebido × previsto e de empenho e pagamento.

---

# Atualização v6.11 · Panorama reorganizado (03/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Panorama** em duas seções de nível 2:
  - **Integrações:** as tags dos relatórios. Substitui a barra abaixo da faixa do topo.
  - **Composição e Execução Orçamentária:** começa pelo seletor **Origem do crédito**, seguido dos sete cards e dos dois gráficos, sem subseções.
- **Por Ação do Orçamento:** colunas Crédito previsto, Disponível, **Direcionamento** (barra), A apropriar, **Priorizado** e **Indisponível** (a última). Saem Direcionado e Sem direcionamento; os valores aparecem ao passar o mouse na barra.
- **A origem do crédito acompanha o usuário** nas telas de detalhe:
  - **Crédito sem direcionamento** (novo nome), que também ganhou a seção Integrações e o filtro **Ação do Orçamento**;
  - sem direcionamento por ação de cada UG;
  - execução por unidade.

  Em créditos de outros órgãos, sem as colunas de idade do saldo e com o card **De onde veio**.
- **Textos clicáveis nas tabelas:** na cor dos títulos, em negrito e sublinhados, também depois de clicados.
- **Tela de entrada:** a marca GEDI fica no lugar de "Entrar", com mais espaço antes do botão do Google. O título sobe na coluna da esquerda.

---

# Atualização v6.10.2 · Importação automática: leitura do Gmail (03/12/2026)

## 1 · GitHub
Faça o Merge do pull request.

## 2 · Apps Script (na conta do GEDI)
Substitua os dois arquivos do projeto pelos desta versão:
- `automacao/importacao-automatica/appsscript.json`;
- `automacao/importacao-automatica/Codigo.js`, colado em `Código.gs`.

Depois execute `testar` e autorize, se o Google pedir.

## O que mudou
- O script passa a ler o e-mail pelo serviço **Gmail API** do Apps Script, declarado no manifesto. A versão anterior chamava a API diretamente, e a API do Gmail não estava habilitada no projeto do script: daí o `Gmail respondeu HTTP 403`. O acesso continua só leitura.
- As mensagens de erro do Gmail agora trazem o motivo informado pelo Google.

---

# Atualização v6.10.1 · Ajustes (03/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Listas de marcar** (ex.: perfis no cadastro de usuário): caixas alinhadas à esquerda e textos alinhados ao lado. A caixa ocupava a largura inteira do campo.
- Panorama: a origem **Créditos descentralizados** passa a se chamar **Créditos de outros órgãos**.

---

# Atualização v6.10 · Importação automática (03/12/2026)

## 1 · Firebase
- **Publique as regras** (`firebase/firestore.rules`): novo perfil **Importador automático**, importações automáticas, revisão e agenda.
- Depois do merge, siga `automacao/importacao-automatica/LEIA-ME.md`:
  - cadastre a conta do GEDI no perfil **Importador automático**;
  - instale o script na conta do GEDI;
  - permita o cliente OAuth do script em Authentication → Google.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Importação automática** das submissões do Tesouro Gerencial que chegam ao e-mail do GEDI (zip com o CSV).
  - Na aba **Importação automática**, o administrador liga ou desliga, escolhe dias e horários e pode pedir **Verificar agora**.
  - A aba mostra a próxima verificação e o resultado das últimas.
- **O mesmo código nos dois caminhos.** `modelo/importacao.js` faz, para o envio manual e para a automática:
  - abrir o zip;
  - ler o CSV;
  - conferir com a importação vigente;
  - montar o plano de gravação.

  A leitura de texto e a digital (SHA-256) passaram a ser em JavaScript puro, com resultado idêntico ao de antes. Teste de comparação em `ferramentas/teste-importacao-automatica/`.
- **Autoria sempre gravada:** o e-mail de quem envia ou **Importação automática**, com a conta e o e-mail de origem. A lista mostra a origem.
- **Revisão:** uma importação automática com diferença forte fica **aguardando revisão**. Diferença forte é qualquer um destes casos:
  - mais de 2% das linhas a menos;
  - total mais de 5% menor;
  - dados mais antigos que os da vigente.

  Aprovar põe a importação em vigor; descartar pede motivo.
- **Envio manual aceita o zip da submissão.**
- **Formulários no formato novo:** trilha a partir do módulo e título no padrão das telas.

---

# Atualização v6.9.4 · Origem do crédito e projeto gráfico (02/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Panorama:** seletor **Origem do crédito** (Todos, Orçamento próprio, Créditos descentralizados) que organiza cards, composição, gráfico e tabela por ação. Sete cards em **Composição do crédito** (crédito previsto, indisponível, disponível, sem direcionamento) e **Execução** (apropriado, pago, restos a pagar pagos). Restos a pagar não pagos de anos anteriores divididos em **a pagar** (já liquidados) e **a liquidar**. Sem a descrição sob o título e sem a caixa de aviso de datas diferentes.
- **Barra Integrações** logo abaixo da faixa do topo, presa na rolagem: tag verde quando o relatório foi importado hoje, laranja quando não (clique leva às importações); a peça em lilás.
- **Títulos** N1 (Oswald, caixa alta), N2 (caixa alta com fio magenta) e N3 (fio coral), com novos espaçamentos, em todas as telas.
- **Faixa do topo:** o módulo sem o nome da tela; o usuário só pelas iniciais, com cartão de nome, perfis e Sair.
- **Selects** com a mesma seta e a mesma margem direita em toda a ferramenta. **Tags** sem marcador, em tons suaves. **Menu** com mais espaço entre agrupadores e menos entre itens.

---

# Atualização v6.9.3 · Tabelas retas, fundo mais claro e trilha (02/12/2026)

## 1 · Firebase
Nada a fazer.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- Tabelas com cantos retos (os demais blocos continuam arredondados).
- Fundo da área de conteúdo mais claro.
- Trilha (breadcrumb) em letra menor, sempre a partir do módulo (Orçamento › Panorama › …), só nas telas de detalhe: a tela de entrada do módulo, como o Panorama, não tem trilha. Com a trilha, ela fica perto da faixa do topo, e dela até o título fica o mesmo espaço que a faixa tem do título nas telas sem trilha. A trilha passa a ser uma peça comum (`definirTrilha`), pronta para as demais telas.

---

# Atualização v6.9.2 · Sem direcionamento por ação e a pagar (02/12/2026)

## 1 · Firebase
Nada a fazer: as regras são as mesmas da 6.8.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Onde está o crédito sem direcionamento:** filtro **Ação**, que mostra a ação escolhida em cada UG (crédito disponível, pré-empenhado, empenhado, sem direcionamento, a apropriar, a pagar e pago). Clicando numa UG, abre o **sem direcionamento por ação** dessa UG, com todas as ações. A soma das ações fecha com o total da UG.
- **Execução por unidade:** **A pagar** (liquidado − pago) nas duas fontes; cada fonte com empenhado, a apropriar, a pagar e pago.
- **Créditos de outros órgãos:** card **Apropriado (liquidado)**, e o apropriado a pagar no card Pago.

---

# Atualização v6.9.1 · Exercício no topo, trilha, títulos, entrada e menu (02/12/2026)

## 1 · Firebase
Nada a fazer: as regras são as mesmas da 6.8.

## 2 · GitHub
Faça o Merge do pull request.

## O que mudou
- **Exercício na faixa do topo**, antes do módulo, valendo para Panorama, Peça, Tesouro Gerencial, Painel do Orçamento e Demandas. Os seletores de ano dessas telas saíram. Em telas sem ano, o seletor fica desabilitado.
- **Trilha (breadcrumb)** acima do título nas telas de detalhe do Panorama (Orçamento › Panorama do Orçamento › …), substituindo o link "Voltar ao Panorama".
- **Hierarquia de títulos:** subtela com cor de destaque, seções com marca coral, descrições na largura do conteúdo; links dos cards em itálico.
- **Créditos de outros órgãos:** um seletor "Detalhar por" (UG ou órgão de origem) e busca na tabela.
- **Tela de entrada:** ilustração recortada no desenho e maior (sem cobrir o texto); título e descrição mais largos e mais abaixo; logo menor; sem a frase "Use a sua conta Google institucional"; "Entrar" menor; o login desce para o pé da coluna. Em pé: o login numa faixa branca de borda a borda, reta e sem linha, e uma seta que leva até ele quando estiver abaixo da tela.
- **Menu lateral:** itens em 14 px e mais próximos; a marca fica fixa no alto e a lista rola, com uma seta que aparece quando há mais itens abaixo. Corrige a marca espremida no alto.

---

# Atualização v6.9 · Panorama reorganizado e créditos de outros órgãos (02/12/2026)

## 1 · Firebase
Nada a fazer: as regras são as mesmas da 6.8.

## 2 · GitHub
Faça o Merge do pull request (ele inclui a correção da 6.8.1). Não é preciso importar os relatórios de novo.

## O que mudou
- **Panorama mais limpo:** a tela principal traz o resumo em cards, a composição do crédito, o gráfico ao longo do ano, a tabela por ação e a peça. Os títulos das seções ganharam espaço acima.
- **Telas de detalhe**, abertas pelos cards, com o link discreto **Voltar ao Panorama**: onde está o crédito sem direcionamento (card do disponível sem direcionamento), execução por unidade (cards de execução) e créditos de outros órgãos.
- **Créditos de outros órgãos (TED e destaques)**, antes da execução e com o mesmo peso: recebido, empenhado, pago e sem direcionamento, e a linha **Nas duas fontes**, que soma o orçamento do IFPB e os outros órgãos. No detalhe: por UG (recebido do órgão, recebido de outra UG, repassado, empenhado, pago) e por órgão de origem. Valem todos os resultados primários (o filtro de RP é da peça do IFPB).
- **Caminho do crédito** de cada UG: linha do tempo com a origem (o destaque que chegou à Reitoria, por exemplo), as provisões recebidas ou repassadas e os empenhos, com o saldo depois de cada movimento.
- **Execução por unidade** com as duas fontes lado a lado.
- **Por ação:** só o código na tabela; a descrição abre num popup, no desenho da tela de entrada (fecha com Esc).

---

# Atualização v6.8.1 · Créditos de outros órgãos separados pela UO (02/12/2026)

## 1 · Firebase
Nada a fazer: as regras são as mesmas da 6.8.

## 2 · GitHub
Faça o Merge do pull request. Não é preciso importar os relatórios de novo: o cálculo é refeito na tela.

## O que mudou
- **Correção no Panorama:** o crédito de outro órgão que a Reitoria repassa aos campi (por exemplo, o do FNDE para a alimentação escolar, ação 00PI) chega ao campus como provisão. O GEDI separava os créditos pela conta da nota de crédito e somava esse valor ao crédito do IFPB no campus (e tirava da Reitoria), enquanto o empenho ia para destaques. Agora a separação é pela unidade orçamentária: tudo fora da UO 26417 é crédito de outro órgão. O total do IFPB não muda; muda a divisão entre Reitoria e campi do disponível sem direcionamento (nos relatórios de 30/11, cerca de R$ 3,8 milhões voltam à Reitoria).
- Pelo mesmo critério: o filtro “Só o orçamento do IFPB” da aba Créditos, o descentralizado pela setorial da aba Dotações e o recebido por unidade na peça.

---

# Atualização v6.8 · Organização em camadas (MVC) (02/12/2026)

## 1 · Firebase
Nada a fazer: as regras são as mesmas da 6.7.1. (Se a 6.7.1 ainda não foi publicada, publique antes o `firebase/firestore.rules` deste zip.)

## 2 · GitHub
1. Apague do repositório a pasta `assets/js/modulos/integracoes/` e os arquivos `assets/js/modulos/orcamento/panorama.js` e `assets/js/modulos/orcamento/peca.js` (o código foi para as novas pastas).
2. Arraste o CONTEÚDO da pasta `gedi` deste zip para o GitHub e faça o Commit. Entram as pastas novas `assets/js/modelo/`, `assets/js/visao/` e `assets/js/controle/`.

## O que mudou
- Nada muda para quem usa: telas, números e permissões são os mesmos.
- Integrações (Tesouro Gerencial), Panorama e Peça Orçamentária passam a seguir a arquitetura MVC: **modelo** (regras e cálculos, sem tela), **visão** (HTML) e **controle** (estado da tela e cliques). A regra está no README, seção 9, e vale para todo código novo. As demais telas migram nas próximas versões.

---

# Atualização v6.7.1 · Leitor por unidade, dotação só na visão sistêmica e Excel do Tesouro Gerencial (02/12/2026)

## 1 · Firebase (faça primeiro)
As **regras mudaram** (a dotação passa a ser lida só pela visão sistêmica). Em Console do Firebase → Firestore Database → **Regras**, substitua todo o conteúdo pelo arquivo `firebase/firestore.rules` deste zip e clique em **Publicar**.

## 2 · GitHub
Arraste o CONTEÚDO da pasta `gedi` deste zip para o GitHub e faça o Commit.

## O que mudou
- **Leitor Orçamentário-Financeiro por unidade**: em Administração → Usuários, o perfil passa a ter a escolha de unidades. Com unidades indicadas, a pessoa consulta só elas: demandas, receitas, transferências, Panorama, Peça e, no Tesouro Gerencial, Créditos e Execuções. Com **Todas as unidades**, é o leitor sistêmico (IFPB inteiro). Quem já era leitor continua com todas as unidades até o cadastro ser alterado. A aba Dotações continua mostrando o IFPB inteiro (é o orçamento da instituição, sem divisão por unidade).
- **Dotação só na visão sistêmica**: a aba Dotações do Tesouro Gerencial, a conferência da peça com o crédito do exercício e os números de dotação do Panorama aparecem só para o administrador e para gestor de orçamento, gestor de planejamento ou leitor orçamentário com **todas as unidades**. A restrição também está nas regras do Firebase: para os demais, os dados da dotação nem são enviados ao navegador.
- **Planilha Excel (.xlsx)** aceita no envio do Tesouro Gerencial (o relatório de execuções às vezes só sai em Excel). As células mescladas são preenchidas na leitura; o leitor de Excel é carregado só quando um .xlsx é escolhido.
- Separador dos CSV reconhecido respeitando as aspas (tabulação, ponto e vírgula ou vírgula; recomendado: tabulação) e observações em Windows-1252 sem o "ŽŽ" no fim (6.6.1 e 6.6.2).

---

# Atualização v6.6.2 · Peça Orçamentária (01/12/2026)

## 1 · Firebase (faça primeiro)
As **regras mudaram** (nova coleção `pecas`). Em Console do Firebase → Firestore Database → **Regras**, substitua todo o conteúdo pelo arquivo `firebase/firestore.rules` deste zip e clique em **Publicar**.

## 2 · GitHub (dpi-ifpb/gedi)
Arraste o CONTEÚDO da pasta `gedi` deste zip (Add file → Upload files) e faça o Commit (inclui o novo `assets/js/modulos/orcamento/peca.js`). A página recarrega sozinha na versão 6.6.

## 3 · Primeira versão
Em **Orçamento → Peça Orçamentária**, como administrador ou gestor de orçamento com todas as unidades: **Nova versão** → tipo **Aprovada (LOA)** → começar a partir da **Formação do Orçamento** (o total de cada unidade vai para a ação, o grupo de despesa e o RP escolhidos; o padrão é 20RL · custeio · RP 2). Depois, **Editar valores** para acrescentar as outras ações (assistência estudantil, investimento, emendas…), conferir com o crédito do exercício e **Publicar**.

## O que mudou
- **Peça Orçamentária** (nova tela no módulo Orçamento): versões PLOA, LOA e Ajuste; rascunho editável numa grade unidade × ação · GND · RP, com totais e diferença para a vigente; publicar (a anterior fica substituída) e descartar rascunho; tudo no histórico.
- **Conferência com o crédito do exercício** por ação · GND · RP: confere, falta distribuir, distribuído acima do disponível ou **restrição a revisar** (contingenciamento ou bloqueio ainda não refletido nas unidades: o setor de orçamento define o impacto e publica um ajuste com motivo).
- **Panorama**: previsto na peça × recebido × a receber por unidade, e aviso das restrições ainda não revistas.
- Perguntas frequentes: nova seção sobre a peça.
- Leitura dos arquivos do Tesouro Gerencial: o separador passa a ser reconhecido respeitando as aspas, de modo que tabulação, ponto e vírgula e vírgula funcionam (recomendado: tabulação). Observações exportadas em Windows-1252 deixam de terminar em "ŽŽ".

---

# Atualização v6.5.1 · Panorama: crédito, direcionamento e apropriação (01/12/2026)

## Instalação
Só arquivos: arraste o CONTEÚDO da pasta `gedi` deste zip para o GitHub (Add file → Upload files) e faça o Commit. As regras do Firebase não mudaram desde a 6.4. Se a 6.4 ainda não foi instalada, siga primeiro os passos dela (abaixo) e use este zip.

## O que mudou
- **Panorama reorganizado** em crédito e execução:
  - **Crédito do exercício** (dotação atualizada) = **indisponível** (restrições externas: contingenciado e bloqueado) + **disponível**.
  - **Disponível** = **direcionado** (pré-empenhado + empenhado) + **sem direcionamento**. O pré-empenho deixa de contar como indisponível: é crédito reservado pelo IFPB para um destino conhecido (6.5.1).
  - **Disponível sem direcionamento**, com quanto está na Reitoria e nos campi e há quanto tempo está parado, em média.
  - **Execução**: direcionado (empenhado e pré-empenhado), **apropriado** (liquidado, como no SIAFI) e a apropriar, pago e a pagar, restos a pagar.
  - Barra **para onde foi o crédito** e gráfico **ao longo do ano** (crédito disponível × empenhado acumulados, mês a mês).
  - **Onde está o crédito sem direcionamento**: por UG, crédito disponível, empenhado, sem direcionamento, **há quanto tempo está parado** (até 30, 31–90, mais de 90 dias) e **tempo médio até o destino**.
  - **Por ação**: crédito, indisponível, disponível, empenhado, sem direcionamento, a apropriar e priorizado.
  - **Execução por unidade** (pela UGR) e **destaques de outros órgãos**, separados do crédito do IFPB.
  - Aviso quando dotações, créditos e execuções estão em datas diferentes.
- O descentralizado aos campi passa a ser líquido das devoluções.

---

# Atualização v6.4 · Execução do SIAFI (30/11/2026)

## 1 · Firebase (faça primeiro)
As **regras mudaram** (novos tipos de importação `execucao` e `eventos`; até 120 partes por importação). Em Console do Firebase → Firestore Database → **Regras**, substitua todo o conteúdo pelo arquivo `firebase/firestore.rules` deste zip e clique em **Publicar**.

## 2 · GitHub (dpi-ifpb/gedi)
Arraste o CONTEÚDO da pasta `gedi` deste zip (Add file → Upload files) e faça o Commit. A página recarrega sozinha na versão 6.4.

## 3 · Cadastro: UGRs
Em **Administração → Cadastros**, clique em **Conferir dados básicos** e marque as **85 UGRs novas** (arquivo `dados/base/ugrs.json`, levantado do relatório de execução de 2026). Com elas, Pedras de Fogo, Areia, João Pessoa Zona Sul, Cabedelo Centro e Soledade passam a ter os valores próprios, e Projetos de Extensão e de Pesquisa aparecem como setores.

## 4 · Primeiro envio da execução
Em **Integrações → Tesouro Gerencial → Enviar arquivo**, escolha **os dois arquivos de uma vez**: **Execuções** e **Execuções – eventos** (do mesmo dia). O GEDI mostra a prévia de cada um, na ordem, e confere os dois entre si. O arquivo de execuções tem cerca de 20 MB: a leitura leva alguns segundos e a gravação, cerca de meio minuto.

## Os dois relatórios no Tesouro Gerencial
- **Execuções** · filtros: Ano Lançamento = exercício; Órgão UGE = 26417. Linhas: Dia Lançamento, NE CCor, NE CCor - Descrição, NE CCor - Núm. Processo, NE CCor - Favorecido, UG Executora, UG Responsável (sem prefixo), Natureza Despesa Detalhada, PI, Fonte SOF, Resultado Primário Lei, Plano Orçamentário. Colunas: Item Informação 29, 31, 34, 35, 36, 37, 38, 40, 41, 42, 44 e 46, métrica Movim. Líquido - Moeda Origem (Item Informação). Sem Evento e sem Documento Origem.
- **Execuções – eventos** · mesmos filtros. Linhas: Dia Lançamento, NE CCor e Evento. Colunas: itens 29, 37 e 42, mesma métrica.

## O que mudou
- **Integrações → Execuções** (nova aba): empenhado, liquidado, pago e restos a pagar por unidade e setor; lista de empenhos com busca (NE, processo, favorecido, descrição) e filtros; ao clicar num empenho, a **linha do tempo**: emissão, reforços, anulações, liquidações e pagamentos, com o saldo a liquidar e a pagar a cada passo.
- **Envio de vários arquivos de uma vez**, conferidos e importados em sequência; **conferência cruzada** entre execuções e eventos; aviso quando estão em datas diferentes.
- **Panorama**: empenhado, liquidado, pago e restos a pagar; empenhado por ação; empenhado e pago por unidade e setor; empenhado nas demandas pelas NEs ligadas a elas.
- **Vínculo NE → demanda**: pelo ID do GEDI escrito na **descrição da NE** (ex.: #AR.0001.2.000) ou, sem ele, pelo mesmo processo (quando o processo é de uma só demanda).
- **Privacidade**: de empenhos a pessoa física, o GEDI não guarda CPF, nome nem o texto da descrição; CPF e matrícula escritos em outras descrições são omitidos.
- **UGRs**: 85 UGRs nos dados básicos; UGR com o mesmo código da UG de uma unidade vai para essa unidade sem cadastro.
- **Como funciona** e **Perguntas frequentes** atualizados com os dois relatórios.

---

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
Em **Integrações → Tesouro Gerencial → Enviar arquivo**, envie os CSVs de **Dotações** e de **Créditos** exportados do Tesouro Gerencial. Quem envia: administrador ou gestor de orçamento com **todas as unidades**. Os demais perfis com acesso ao orçamento consultam.

## O que mudou
- **Panorama** (primeira tela do módulo Orçamento): o que os dados importados já mostram do exercício. Para perfis sistêmicos: dotação atualizada, indisponível, descentralizado aos campi e demandas priorizadas, por ação e por unidade. Para quem tem escopo de unidades: crédito recebido, créditos de outros órgãos, priorizado e empenhado das suas unidades. Peça orçamentária e execução do SIAFI entram nas próximas etapas.
- **Novo módulo Integrações**, com a tela **Tesouro Gerencial** e as abas:
  - **Importações**: situação de cada relatório (dados até que dia, em dia ou atrasado) e histórico de envios, com remoção mediante motivo.
  - **Enviar arquivo**: o GEDI reconhece o relatório pelas colunas, confere a estrutura e mostra novas, alteradas, que saíram e iguais antes de gravar. Arquivo idêntico ao vigente é recusado.
  - **Dotações**: dotação por ação, PO e resultado primário (inicial, suplementar, cancelada e remanejada, atualizada, indisponível por tipo), descentralizado pela Reitoria e saldo na setorial, mais a linha do tempo dos movimentos.
  - **Créditos**: crédito líquido por UG (provisão e destaque, recebido e concedido) e a lista de documentos de cada UG.
  - **Como funciona**: colunas esperadas, regras de leitura, eventos do SIAFI e as fórmulas que levam do arquivo às análises.
- **Unidades com vigência por exercício** (“No IFPB”), tipo e unidade executora para as que não têm UG. As 7 unidades do IF Sertão-PB valem até 2026; as 4 em implantação, desde 2027. Uma demanda não pode ser registrada para uma unidade fora da vigência do ano.
- **UGRs** (nova aba em Cadastros): unidade administrada, setor gestor (ex.: Extensão) ou outro. A coluna **UG Responsável** é lida dos relatórios quando existir.
- **Pendências de cadastro nas importações**: UG ou UGR sem cadastro, ou unidade fora da vigência, aparecem como aviso com o cadastro já preenchido.
- **Dados básicos versionados** (pasta `dados/base`) e o botão **Conferir dados básicos**, no lugar de “Carregar valores padrão”.
- **Perguntas frequentes**: novas seções sobre as integrações e o cadastro.
- **Tela de entrada**: logo do IFPB centralizada e maior, título “Entrar” menor, novo texto de apresentação (sem “Planejamento e orçamento”) e ilustração que não se sobrepõe ao texto; em telas menores ou na vertical (celular, tablet em pé) a ilustração sai e o formulário sobe, num cartão.
- Pessoal e benefícios (RP 0 e 1) ficam guardados, mas fora das análises por padrão.
- **Menu lateral**: os títulos dos grupos ficaram com o mesmo espaço acima e abaixo.
- Os relatórios passaram a se chamar **Dotações** e **Créditos**, como no Tesouro Gerencial.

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
