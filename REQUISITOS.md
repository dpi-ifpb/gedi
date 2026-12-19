# Requisitos a implementar (fila)

Itens pedidos e ainda não implementados, na ordem combinada. Ao implementar um item, ele sai daqui e vai para o IMPLANTACAO.md da versão.

## 1 · Contratos: o que ficou para depois da v6.37
- **Classificação pelos empenhos:** usar também a natureza dos empenhos (Execuções, favorecido da NE) para os contratos que ainda não tiveram pagamento no exercício e caem em "Outros serviços".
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
