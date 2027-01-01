# Requisitos a implementar (fila)

Itens pedidos e ainda não implementados, na ordem combinada. Ao implementar um item, ele sai daqui e vai para o IMPLANTACAO.md da versão.

## 1 · Contratos: o que ficou para depois da v6.37
- **ContratosGov dos campi** (v6.40 entrega a Reitoria): incluir as UGs dos campi na lista de acompanhadas quando houver exportação delas (ou um arquivo único do órgão); tela para o administrador manter a lista.
- **Classificação pelos empenhos, sem palavras-chave** (princípio da v6.39: correlações diretas): classificar os contratos pela tabela de naturezas dos Empenhos do exercício (`EMP_NATUREZAS`), usando a natureza dos empenhos e dos pagamentos ao mesmo CNPJ + UG. Fornecedor com mais de uma natureza: a que mais se aproxima do valor do contrato. Sem correlação (contratado sem CNPJ, sem empenho nem pagamento): **sugestão a confirmar** pelo usuário, não palavras no objeto. Medir quanto do valor hoje sai das palavras.
- **Alimentação de restaurante fora das ações da assistência:** só com uma correlação direta (PI próprio, a combinar com os campi) ela passa a contar como Assistência estudantil.
- **"Natureza" nas Demandas** (Custeio/Investimento): conceito diferente da natureza da despesa (código). Renomear o rótulo para "Tipo de despesa" ou "Custeio/Investimento" (só o rótulo; dados como estão) — aguardando decisão.
- **Panorama Orçamentário no padrão v6.47**: tirar os títulos de nível 2 e, se precisar, abas na caixa à direita com a aba Principal; títulos próprios nos desdobramentos (Crédito sem direcionamento, Execução por unidade, Créditos de outros órgãos, Empenhos do exercício) — a decidir.
- **RAP Parados**: marcar um caso como justificado (com nota), saindo da contagem; PDF da lista.
- **Seleção múltipla antiga** (`renderMultiSelect`, em três telas): trocar pelo `htmlSelecaoMultipla` da v6.43, para padronizar.
- **TED nos empenhos**: ligar o empenho à nota de crédito (relatório Créditos) para mostrar a UG que enviou o crédito e, se a observação da NC trouxer, o número do TED. Hoje a origem é só pela UO.
- **Ações das tabelas da Administração**: tabelas com vários botões por linha podem adotar o ícone ⋯ da v6.42.1 (não pedido ainda).
- **Caixa de dados das Demandas**: converter para `htmlCaixaDados` (acordeão e rótulo suave), hoje dentro do formulário de análise.
- **Empenhos × contratos** (v6.41 entrega a ligação por UG + favorecido + processo e as decisões): com o ContratosGov de todas as UGs, o processo resolve boa parte das sugestões. Na execução de 2026, 745 empenhos ficaram com ligação direta e 635 com sugestão a confirmar (quase todos fornecedores com mais de um contrato na mesma UG). Avaliar confirmação em lote por contrato, se o volume continuar alto.
- **Pagamentos por documento** (v6.50 entrega o Panorama e o contrato): levar o pago ao contratado à lista de Contratos; conferir os R$ 23,8 mi pagos a "outros favorecidos" em empenhos cujo favorecido é uma UG (descentralizações?) e as OB Judicial pagas ao CNPJ do próprio contratado (hoje contam como líquido).
- **Compromissos a pagar** (v6.51): vencimento das retenções e encargos (o relatório não traz; hoje "a recolher"); data contábil e data de emissão da nota fiscal (fora do relatório); pendências de 2013–2015 ligadas a empenhos sem saldo na execução (regularização no SIAFI?); a fotografia do ano anterior fica ativa quando vira o ano — descartar a antiga ao chegar a do novo ano.
- **Catálogo de elementos gráficos** (v6.50): aplicar aos demais panoramas (Orçamentário, Assistência, PNP, Obras), variando cor e formato dos cartões.
- **Executado acumulado das obras:** importar os relatórios "Contratos" de 2022 a 2025 (um por ano) quando o Tesouro Gerencial voltar; o cálculo já os usa.
- **Início:** os cartões de obras da tela inicial ainda usam a execução física do ObrasGov; alinhar com o Panorama das Obras (execução financeira e atualização devida).
- **Prazo de atualização do ObrasGov:** confirmar o prazo da norma e trocar o limite de 45 dias, se for o caso.

## Panoramas: leitores e acesso externo (registrado em 18/12/2026)
- **Feito na v6.36:** agrupador **Panoramas** no menu.
- **Próximo: resumos pré-calculados por panorama** (`panoramas/{panorama}_{ano}`), refeitos a cada importação e edição. Permitem:
  - leitores de panorama sem acesso às coleções de trabalho;
  - 1 leitura por panorama.
- **Próximo: leitores do Panorama de Orçamento e Finanças e do Panorama da Assistência Estudantil**, que dependem dos resumos.
- **Depois: acesso externo, sem login, um panorama por vez.**
  - Formato: instantâneo estático (JSON) publicado no GitHub Pages ao fim da importação diária, com zero leitura do Firestore por visita.
  - Ordem: começar pelo PNP e depois Obras.
  - Assistência: só agregados, com supressão de recortes pequenos.
