# Requisitos a implementar (fila)

Itens pedidos e ainda não implementados, na ordem combinada. Ao implementar um item, ele sai daqui e vai para o IMPLANTACAO.md da versão.

## 1 · Valor dos contratos das obras (próximo)
**Necessidade:** saber o valor contratado de cada obra, com aditivos e apostilas, para comparar com o que foi empenhado, liquidado e pago.

**Situação:** nenhum relatório importado hoje traz o contrato. "Contrato" aparece só em textos livres, na descrição de alguns empenhos e na observação de notas de crédito. O valor empenhado não substitui o valor do contrato.

**Fontes, pela ordem a verificar:**
1. **ObrasGov** (`/contrato`, já importado toda semana). Conferir se traz o valor. Se trouxer, basta passar a guardá-lo.
2. **Dados abertos de compras / Contratos.gov.br.** Valor global, inicial e aditivos por contrato.
3. **Novo relatório do Tesouro Gerencial** com as contas de controle de contratos (classe 8 do PCASP, 8.1.2.3.1… "em execução"):
   - linhas: UG executora, conta contábil e conta corrente (identifica o contrato);
   - coluna: saldo.

   Antes, confirmar com a contabilidade do IFPB se os contratos de obra (e os aditivos) são registrados nessas contas, e qual é a conta de obras.

**Ligação:** contrato ↔ obra (processo ou CNPJ) ↔ empenhos (processo e favorecido).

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
