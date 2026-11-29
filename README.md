# GEDI — Gestão Estratégica e Desenvolvimento Institucional

Ferramenta da Diretoria de Planejamento, Desenvolvimento Institucional e Interiorização (DPI/REITORIA) do **Instituto Federal da Paraíba (IFPB)** para planejar e acompanhar o orçamento: o que se pretende gastar, de onde vem o recurso, o que já foi formalizado e o que já foi executado.

🔗 **Site:** https://dpi-ifpb.github.io/gedi/ · **Integração prevista:** Tesouro Gerencial (dados do SIAFI)

---

## Sumário

1. [A ideia em uma página](#1-a-ideia-em-uma-página)
2. [Conceitos](#2-conceitos)
3. [Perfis de acesso](#3-perfis-de-acesso)
4. [Tutorial: o ciclo completo, passo a passo](#4-tutorial-o-ciclo-completo-passo-a-passo)
5. [Tela por tela](#5-tela-por-tela)
6. [Integração com o Tesouro Gerencial](#6-integração-com-o-tesouro-gerencial)
7. [Auditoria e histórico](#7-auditoria-e-histórico)
8. [Glossário](#8-glossário)
9. [Parte técnica](#9-parte-técnica)

---

## 1. A ideia em uma página

O GEDI é a **base do planejamento orçamentário**. Tudo o que a equipe de orçamento vai fazer no SIAFI deve nascer antes no GEDI. O SIAFI, lido pelo Tesouro Gerencial, confirma depois o que de fato aconteceu.

Cada valor é visto em dois momentos:

| | **Receita** (de onde vem o dinheiro) | **Despesa** (para onde vai) |
|---|---|---|
| **Planejado** | Previsão orçamentária (ex.: LOA de cada unidade) + transferências planejadas | Despesas priorizadas |
| **Formalizado / executado** | Receita que chegou + NCs efetivamente emitidas | Empenhos e pagamentos |

Os **saldos** respondem às perguntas do dia a dia:

- **Para planejar** = receita prevista − despesa priorizada → *quanto ainda posso comprometer?*
- **Para empenhar** = receita recebida − despesa empenhada → *quanto do que chegou ainda está livre?*
- **A pagar** = despesa empenhada − despesa paga → *quanto falta pagar do que já empenhei?*
- **A receber** = receita prevista − receita recebida → *quanto ainda falta chegar?*

---

## 2. Conceitos

### 2.1 Unidades e UG
Cada campus, a Reitoria e a pseudounidade **"- Institucional -"** (ações de alcance institucional) são **unidades**. Cada uma tem:
- **Sigla de 2 letras** (`AR` = Areia, `RE` = Reitoria), usada no ID das despesas;
- **UG** (código de 6 dígitos da unidade gestora no SIAFI), usada para cruzar os dados com o Tesouro Gerencial.

### 2.2 Origem do recurso
Indica **por onde o recurso veio**: `LOA`, `EFQ` (Eficiência e Qualidade), `RTC` (Reserva Técnica), `RP2`, `RP6` (emendas individuais), `RP7` (emendas de bancada), `PAC`…
- Cada origem tem um **código de 1 caractere** usado no ID (`LOA` → `L`, `EFQ` → `Q`, `RTC` → `R`, `RP2` → `2`, `PAC` → `P`).
- LOA, EFQ e RTC não se distinguem no SIAFI: **essa distinção existe só no GEDI** e serve para rastrear a procedência do recurso.

### 2.3 Ação do orçamento
- **Ação** (ex.: `20RL`, `2994`): a ação orçamentária do governo federal.
- Receitas, despesas e transferências são identificadas pela **ação**, que é estável de um ano para o outro.
- O **PTRES** (programa de trabalho resumido do SIAFI) **não é usado**, porque pode mudar a cada exercício. A origem, a natureza e a UG já distinguem o que importa (emenda ou discricionária, custeio ou investimento, unidade).

### 2.4 Natureza
**Custeio** (GND 3) ou **Investimento** (GND 4).

### 2.5 Financiador
Quem trouxe o recurso, quando for o caso: um parlamentar (emenda) ou uma empresa parceira. Código de **3 dígitos** (`001`…`999`); `000` = sem financiador.

### 2.6 Despesa: unidade executora, fonte e beneficiárias
- **Unidade executora**: quem **recebe e executa** o recurso. É a unidade informada no registro e a que aparece no ID.
- **Fonte do recurso**: de onde o dinheiro sai, definida na **priorização**: a própria unidade executora ou, se quem prioriza tiver a Reitoria no seu escopo, a **Reitoria** (padrão nesse caso).
- **Unidades beneficiadas**: quem **usufrui** da despesa. Areia pode executar uma compra que beneficia Areia, Esperança e Picuí. É informativo; o valor fica todo na executora.

### 2.7 Fluxo da demanda
```
                   ┌──► Devolver para ajuste ──► Em ajuste ──► (demandante ajusta e reenvia) ──┐
Nova demanda ──► Em análise ◄──────────────────────────────────────────────────────────────────┘
                   ├──► Não priorizar ──► Não priorizada (com justificativa; pode ser reavaliada)
                   └──► Priorizar ──► Priorizada (ganha o ID) ──► [NC da transferência] ──► Empenho ──► Pagamento ──► Concluída
                                                                         (se a fonte é outra unidade)    (Em execução)
Cancelar: até o 1º empenho (com NC lançada, anule a NC antes).
```
| Situação | O que significa | Próximo passo · com quem |
|---|---|---|
| **Em análise** | Registrada, aguardando o gestor de planejamento | Analisar · gestor de planejamento da unidade |
| **Em ajuste** | Devolvida com o motivo | Editar e reenviar · quem registrou |
| **Priorizada** | Tem ID e entra nos saldos | NC da transferência · gestor de orçamento da fonte; depois Empenhar · gestor de orçamento da executora |
| **Em execução** | Já tem empenho | Pagar · gestor de orçamento da executora |
| **Concluída** | Pagamento igual ao empenhado | — |
| **Não priorizada** | Com justificativa; pode ser reavaliada | — |
| **Cancelada** | Retirada antes do 1º empenho; sai dos saldos | — |

- **Demandar**: ano, unidade executora, descrição, valor, natureza, processo eletrônico e link do SUAP, e se a demanda é *acompanhada em percentual* (obras e serviços de engenharia).
- **Analisar** (gestor de planejamento): **Priorizar** (define origem, financiador, ação, unidades beneficiadas e fonte do recurso e gera o ID), **Devolver para ajuste** ou **Não priorizar**. Para devolver e para não priorizar, o motivo é obrigatório.
- **Duas etapas**: o formulário de *Nova demanda* tem **Salvar** (a demanda fica em análise) e, para o gestor de planejamento da unidade, **Salvar e priorizar**, que grava a demanda e abre a análise.
- **Editar**: em análise ou em ajuste, só **quem registrou** a demanda (o demandante da unidade, ou o gestor que registrou a própria demanda). Quem analisa não edita: se algo precisa mudar, usa **Devolver para ajuste**. Depois de priorizada, o gestor de planejamento pode corrigir a priorização (valor, fonte, beneficiárias).
- **Editar e reenviar** (demanda em ajuste): a tela mostra o motivo da devolução; **Reenviar para análise** devolve a demanda ao gestor (ou **Salvar sem reenviar**, para continuar depois).
- **Execução** (gestor de orçamento da unidade executora): empenhos (empenho, reforço, anulação), pagamentos parciais e, se for o caso, a evolução física de 0 a 100%. **Empenho só com recurso**: se a fonte é outra unidade, o empenho só é liberado depois que a transferência estiver *realizada* (NC lançada). O lançamento manual é **provisório**: empenhos e pagamentos passarão a ser importados diretamente do Tesouro Gerencial.
- **Cancelar**: só **antes do 1º empenho**, com motivo. Em análise ou em ajuste, o próprio demandante pode retirar a demanda; depois de priorizada, só o gestor de planejamento. **Atenção:** o setor de orçamento pode já ter iniciado o processo de geração do empenho; antes de cancelar uma demanda priorizada, confirme com o gestor de orçamento da unidade executora (a tela pede essa confirmação). Se a transferência já tiver NC, é preciso anulá-la antes.
- Ação do orçamento, unidades e financiador são escolhidos **digitando parte do código ou do nome**; nas unidades beneficiadas, dá para incluir várias.
- Demandas **não são excluídas**: canceladas, continuam no histórico e podem ser vistas pelo filtro de status.

### 2.8 O ID da despesa
Gerado **na priorização**:

```
#AR.0001.2.000.840100
 │   │   │  │    └── unidades beneficiadas (hexadecimal) — só quando não é apenas a executora
 │   │   │  └─────── financiador (000 = nenhum)
 │   │   └────────── código da origem (2 = RP2)
 │   └────────────── sequencial da unidade no ano (reinicia a cada ano)
 └────────────────── unidade executora
```

- A **base** (`#AR.0001.2.000`) é a identidade permanente: **nunca muda**. Como o sequencial reinicia a cada ano, a identificação completa é **ano + ID**.
- O **bloco das beneficiárias** pode ser ajustado depois da priorização (com histórico).

**Como ler o bloco das beneficiárias.** Cada ano tem uma **tabela de posições** (Administração → Cadastros → Posições no ID) que ordena as unidades. Cada caractere hexadecimal representa **4 unidades**, com os valores **8, 4, 2, 1**:

| Caractere | Bits | Unidades do grupo beneficiadas |
|---|---|---|
| `0` | 0000 | nenhuma |
| `8` | 1000 | a 1ª |
| `4` | 0100 | a 2ª |
| `C` | 1100 | 1ª e 2ª (8 + 4) |
| `9` | 1001 | 1ª e 4ª (8 + 1) |
| `F` | 1111 | as quatro (8 + 4 + 2 + 1) |

Exemplo `840100` (tabela de 2026: Areia = 1, Esperança = 6, Picuí = 16):
- `8` → 1º grupo (posições 1–4): bit 8 = posição 1 = **Areia**
- `4` → 2º grupo (5–8): bit 4 = posição 6 = **Esperança**
- `0` → 3º grupo: ninguém
- `1` → 4º grupo (13–16): bit 1 = posição 16 = **Picuí**

> As posições de um ano **não mudam** depois de criadas; unidades novas entram no fim. Para 2027 (18 unidades, após o IFSertãoPB), cria-se a tabela de 2027.

### 2.9 Receita: previsão e chegada
Cada **lançamento de receita** tem ano, unidade, ação, origem, natureza e valor.
- **Previsão orçamentária** (caixa marcada): o orçamento esperado, como a LOA de cada unidade.
- **Chegada** (caixa desmarcada): receita que efetivamente chegou, com data.
- Revisões e estornos são **novos lançamentos**, inclusive com valor negativo. O histórico fica completo.

### 2.10 Transferências
Movimentação de recurso planejada no GEDI. Há **três tipos**, cada um com um **código** que deve constar na **observação do documento no SIAFI**:

| Tipo | Quando | Objeto | De → para | Código |
|---|---|---|---|---|
| **Automática (despesa)** | A Reitoria banca uma despesa de outra unidade | **Definido**: a despesa | Fonte → executora | A base do ID da despesa (`#AR.0001.2.000`) |
| **Repasse** (manual) | A Reitoria repassa recurso; a unidade prioriza os pagamentos | **Sem objeto** definido | Unidade A → unidade B | `#TR.0001` (sequencial do ano) |
| **Troca orçamentária** (manual) | Mudar ação, origem ou natureza **na mesma unidade** | Remanejamento (exige **pedido formal**) | Unidade X → unidade X | `#TO.0001` (sequencial do ano) |

**Planejado × realizado.** O valor da transferência é o **planejado**. O **realizado** é a soma dos **lançamentos**:
- nas automáticas e nos repasses, as **notas de crédito (NC)**;
- na troca, o **documento da alteração orçamentária**;
- **anulação** = lançamento negativo: reduz o realizado e mantém o planejado. O saldo "falta realizar" fica visível.

**Situação**, calculada pelo GEDI:
- **Prevista**: nada lançado;
- **Parcial**: realizado diferente do planejado (uma despesa pode receber várias NCs);
- **Realizada**: a soma **bate** com o planejado;
- **Cancelada**.

**A automática acompanha a despesa**: mudar valor, ação, origem ou natureza atualiza o planejado. Cancelar a demanda cancela a transferência; se já houver NC, é preciso registrar a anulação antes.

**Efeito nos saldos**: a transferência tira da origem e soma no destino. O planejado entra na **receita prevista**; as NCs entram na **receita recebida**. No total do IFPB, as transferências se anulam.

---

## 3. Perfis de acesso

Os perfis são **acumuláveis** (uma pessoa pode ter vários). O acesso é pela conta Google **@ifpb.edu.br** cadastrada em Administração → Usuários.

| Perfil | O que pode fazer |
|---|---|
| **Administrador** | Tudo, em todas as unidades: usuários, cadastros (unidades/UG, origens, ações, financiadores, posições), importação, além do que os gestores fazem |
| **Gestor de Planejamento** *(por unidade)* | Demanda e **analisa** as demandas das suas unidades: **prioriza** (fonte: a própria unidade ou, se tiver a Reitoria, a Reitoria), **devolve para ajuste**, **não prioriza** e **cancela** (até o 1º empenho) |
| **Gestor de Orçamento** *(por unidade)* | Lança **receitas** (previsões e chegadas), **transferências** (repasses, trocas, NCs e anulações) e a **execução das demandas** (empenhos, pagamentos, evolução física) das suas unidades |
| **Demandante de Despesas** *(por unidade)* | **Demanda** nas suas unidades, edita enquanto está em análise, **ajusta e reenvia** as devolvidas e pode retirar (cancelar) as que ainda não foram priorizadas |
| **Leitor Orçamentário-Financeiro** | Consulta o módulo Orçamento e as Demandas |
| **Leitor de Recursos Humanos** | Consulta Estrutura Organizacional e Funções Gratificadas |

**Escopo por perfil.** Para cada perfil marcado *(por unidade)*, o administrador indica em *Administração → Usuários* as unidades em que ele vale (busca digitável, várias unidades) ou marca **Todas as unidades** (caso da DPI; vale também para unidades criadas depois). Uma pessoa pode, por exemplo, ser gestora de planejamento de Areia e Picuí e gestora de orçamento só de Areia. Gestores e leitores consultam todas as unidades; o escopo limita o que podem **gravar**. Gestores também consultam o histórico (`#auditoria`).

As permissões são aplicadas **no servidor** (regras do Firestore), não só escondidas na tela.

---

## 4. Tutorial: o ciclo completo, passo a passo

Exemplo: em 2026, a Reitoria vai bancar a estruturação de um laboratório em Areia que também atende Esperança e Picuí.

**Passo 0 · Tabelas (administrador, uma vez por ano)**
0. Logo após a implantação, no primeiro acesso de um administrador, o GEDI **carrega sozinho os valores padrão**: as unidades, as origens (LOA = L, EFQ = Q…) e as 17 ações do orçamento do IFPB. Só cria o que falta e não altera nada do que já existe. Se algo faltar depois, o botão **Carregar valores padrão** aparece em *Administração → Cadastros*.
1. *Administração → Cadastros*: confira as **UGs** (aba Unidades) e cadastre as **ações** (aba Ações do orçamento, uma a uma ou pelo botão **Importar lista**: veja a seção 5).
2. Na aba **Posições no ID**, crie a tabela de posições do ano.
3. Na aba **Financiadores**, cadastre os financiadores, se houver emendas.

**Passo 1 · Previsão orçamentária (gestor de orçamento)**
*Orçamento → Receitas → + Lançar receita*, com a caixa **Previsão orçamentária** marcada: Reitoria · ação 20RL · RP2 · Custeio · R$ 1.000.000,00. Faça o mesmo com a LOA de cada unidade.

**Passo 2 · Demanda (demandante ou gestor de planejamento)**
*Orçamento → Demandas → + Nova demanda*: Areia · "Estruturação de laboratório" · R$ 100.000,00 · Custeio · processo e link do SUAP. A demanda fica **Em análise** e aparece em **Minhas pendências** do gestor de planejamento (o contador do menu aumenta).
> Se faltar algo, o gestor usa **Devolver para ajuste** com o motivo; a demanda vai para **Em ajuste** e aparece nas pendências do demandante, que clica em **Editar**, faz os ajustes e usa **Reenviar para análise**.

**Passo 3 · Priorização (gestor de planejamento da DPI, com todas as unidades)**
Clique em **Analisar**: escolha a origem RP2, o financiador 000, digite "20RL" (ou "funcionamento") na ação, inclua **Esperança** e **Picuí** nas unidades beneficiadas e deixe a fonte **Reitoria**. A prévia mostra `#AR.····.2.000.840100`. Clique em **Priorizar e gerar ID**.
> Atalho: o gestor de planejamento usa **Salvar e priorizar** no passo 2 e cai direto no passo 3. Um gestor de planejamento só de Areia faria o mesmo, mas com fonte Areia (sem transferência).
- O ID gerado é `#AR.0001.2.000.840100`.
- Como a fonte (Reitoria) é diferente da executora (Areia), nasce a **transferência automática** `#AR.0001.2.000`, *prevista*, Reitoria → Areia, R$ 100.000,00.

**Passo 4 · Emissão da NC no SIAFI (equipe de orçamento)**
A equipe emite a NC da Reitoria para a UG de Areia, com **`#AR.0001.2.000` na observação**.

**Passo 5 · Registro da NC no GEDI (gestor de orçamento da Reitoria)**
*Orçamento → Transferências → NCs*. A demanda aparece em **Minhas pendências** do gestor de orçamento da fonte até a NC ser lançada. Hoje o lançamento é manual: número, data e valor. Depois virá da importação do Tesouro Gerencial.
- NC de 60 mil → **parcial**; NC de mais 40 mil → **realizada**.
- Se uma NC for anulada, lance a **anulação**: o realizado cai, e o saldo a realizar reaparece.

**Passo 6 · Execução (gestor de orçamento de Areia)**
Com a transferência *realizada*, a demanda passa para **Minhas pendências** do gestor de orçamento da executora. *Orçamento → Demandas → Execução*: lance os empenhos (nº da NE) e os pagamentos. Em obras, informe a evolução física. Antes da NC, o empenho fica bloqueado (**empenho só com recurso**).
> Provisório: empenhos e pagamentos passarão a ser importados diretamente do Tesouro Gerencial.

**Passo 7 · Acompanhamento**
*Orçamento → Painel do Orçamento*, agrupado por unidade: a Reitoria mostra a previsão reduzida pela transferência; Areia mostra a receita recebida (pela NC), a despesa priorizada, a empenhada e a paga, com os saldos.

**Remanejamentos:**
- Para mandar recurso a uma unidade **sem objeto definido**, use *Transferências → **+ Repasse*** (código `#TR`).
- Para mudar **ação, origem ou natureza na mesma unidade** (após o pedido formal), use ***+ Troca orçamentária*** (código `#TO`), informando o processo. Ela fica *prevista* até a alteração aparecer no Tesouro Gerencial.

---

## 5. Tela por tela

**Perguntas frequentes** (no menu, logo abaixo de Início, para todos os perfis): perguntas organizadas por seção (Acesso e navegação, Demandas, Análise e priorização, Transferências e NCs, Execução, Receitas e Painel do Orçamento, Administração), com busca por palavra (ignora acentos e destaca o termo) e filtro por seção. Cada pessoa vê só as seções das telas que acessa. O conteúdo fica em `assets/js/modulos/ajuda/perguntas.js`: para incluir uma pergunta, acrescente `{ p, r }` na seção certa.

**Orçamento** (receitas e despesas no mesmo módulo)
- **Painel do Orçamento**: indicadores de receita, despesa e saldos, e tabela agrupada por origem, unidade, ação ou natureza. Mostra também o total de transferências ainda a realizar. Saldos negativos aparecem em vermelho. Substitui a antiga tela de Totais.
- **Receitas**: lançamentos de previsão e de chegada, com filtros por tipo, unidade, origem, ação e natureza.
- **Demandas**: abas **Todas**, **Minhas pendências** (o que depende de você, com contador também no menu) e **Em análise**. As demais situações (Em ajuste, Priorizada, Em execução, Concluída, Não priorizada, Cancelada) ficam no filtro **Situação**, junto com Unidade, Ano e Busca. Ao escolher uma situação, nenhuma aba fica marcada e o filtro vale para todas as demandas; clicar numa aba limpa a situação. Canceladas só aparecem quando filtradas. Cada linha mostra a situação e o **próximo passo** com o responsável. Ações: **Nova demanda** (Salvar ou Salvar e priorizar), **Analisar**, **Editar** (só quem registrou, enquanto em análise ou em ajuste; o gestor de planejamento, depois de priorizada), Execução, Ver, **Cancelar** (até o 1º empenho), Reativar (administrador) e Importar (administrador; planilha antiga → demandas já priorizadas).
- **Transferências**: automáticas, repasses e trocas. Botões: **NCs/Documentos** (lançamentos e anulações), **Ver**, **Editar** e **Cancelar** (só manuais e enquanto previstas).
- **Formação do Orçamento**: continua lendo a planilha "Bases e reforços orçamentários".

**Administração**
- **Cadastros**, em abas: **Unidades** (sigla, nome, UG), **Origens** (sigla e código no ID), **Ações do orçamento**, **Financiadores** (código de 3 dígitos) e **Posições no ID** (tabela por ano).
  - **Importar lista de ações**: cole linhas de planilha. Servem a exportação do **Painel do Orçamento Federal (SIOP)** (`20RL - Funcionamento…`) ou o CSV de despesas do **Portal da Transparência** filtrado pelo órgão 26417 (o GEDI acha as colunas de código e nome da ação e remove repetições). As duas fontes são públicas.
    Também serve uma planilha com as colunas "Código da ação" e "Descrição da ação".
- **Usuários**: e-mail, perfis e, para cada perfil por unidade, as unidades em que vale (ou todas).

**Histórico de alterações** (gestor e administrador): página fora do menu, aberta pelo endereço do GEDI terminado em **`#auditoria`** (ex.: `https://dpi-ifpb.github.io/gedi/#auditoria`). Mostra, por entidade, cada gravação com data, usuário, operação e o que mudou.

**Textos**: as letras ficaram cerca de 10% maiores. Nos formulários, os dados já preenchidos aparecem como *Rótulo: valor*, e a segunda linha começa alinhada ao valor.

**Layout**: menu lateral por módulos (abre e fecha pelo botão no topo; a tela atual tem uma linha à esquerda e o nome em negrito), faixa no topo com o módulo, o escopo e o usuário (com **Sair**). Os formulários abrem **dentro da área principal**, no lugar da lista, com "Voltar" e os botões no rodapé; não há janelas por cima.

**No celular**: o menu abre por cima do conteúdo pelo mesmo botão, as listas aparecem em cartões e os formulários ocupam a largura da tela.

---

## 6. Integração com o Tesouro Gerencial

O GEDI **planeja**; o SIAFI **executa**; o **Tesouro Gerencial** lê o SIAFI e devolve ao GEDI o que aconteceu.

**Regra de ouro:** nada se faz no SIAFI sem antes existir no GEDI. Na **observação** de cada documento, deve constar o código do GEDI:

| Documento no SIAFI | Código na observação |
|---|---|
| NC de despesa bancada pela Reitoria | Base do ID da despesa: `#AR.0001.2.000` |
| NC de repasse | `#TR.NNNN` |
| Documento da troca orçamentária | `#TO.NNNN` |
| Nota de empenho | ID da demanda |

**Como o cruzamento vai funcionar** (importação em construção):

| GEDI | Tesouro Gerencial |
|---|---|
| Unidade | UG emitente / favorecida |
| Ação | Ação de governo |
| Natureza | GND 3 / 4 |
| Origem | Só no GEDI (LOA/EFQ/RTC…), identificada pelo código do GEDI na observação do documento |
| Transferência | NC (ou documento de alteração), reconhecida pelo código |

### 6.1 Relatórios já integrados (v6.3)

A tela **Integrações → Tesouro Gerencial** recebe os relatórios em CSV, confere e grava. Hoje o envio é manual (administrador ou gestor de orçamento com todas as unidades); a leitura automática das submissões que chegam ao e-mail do GEDI virá em seguida, com o mesmo processamento (`assets/js/modulos/integracoes/tg-leitor.js`).

| Relatório | Linhas | Métrica | Regra principal |
|---|---|---|---|
| **Dotação** | dia, evento, UG executora, fonte, RP, plano orçamentário (ação + PO), grupo de despesa | itens 9, 10, 11, 12, 14 e 20 em Movim. Credor + Movim. Devedor | valor = credor + devedor; o evento classifica o movimento (inicial, suplementação, cancelamento, remanejamento, contingenciamento, bloqueio, pré-empenho, detalhamento) |
| **Notas de crédito** | dia de emissão, documento, observação, emitente, UG executora, RP, favorecida, plano orçamentário, natureza, PTRES, PI, conta contábil | Movim. Líquido | crédito da UG = recebido (contas 5…) − concedido (contas 6…), pela UG executora |

- Cada arquivo traz o **ano inteiro** e substitui o anterior; a conferência mostra novas, alteradas e as que saíram. Arquivo idêntico é recusado.
- **Saldo** é recusado como métrica: no Tesouro Gerencial ele soma o saldo de cada mês.
- Remover uma importação exige motivo; a anterior volta a valer. As linhas ficam guardadas nas 10 importações mais recentes de cada relatório e exercício.
- Banco: `tg_lotes/{id}` (resumo e nomes) e `tg_lotes/{id}/partes/pNNN` (até 1000 linhas por documento, em texto separado por tabulação).
- Análises: dotação atualizada, indisponível por tipo, descentralizado pela setorial e saldo na setorial (aba Dotação); crédito líquido por UG e documentos (aba Notas de crédito). As UGs são ligadas às unidades pelo campo **UG** do cadastro de unidades.

### 6.2 Unidades, vigência e UGR

- **Dados básicos** versionados em `dados/base/` (`unidades.json`, `ugrs.json`, `acoes.json`, `origens.json`). Em Cadastros, **Conferir dados básicos** compara arquivo × cadastro (novos, diferentes, só no cadastro) e aplica o que o administrador escolher, com histórico. Instalação nova: aplica tudo sozinho.
- **Vigência** (`vigencia: [{ de, ate }]`) em unidades e UGRs: define os exercícios em que contam. Ex.: as 7 unidades que passam ao IF Sertão-PB (Cajazeiras, Catolé do Rocha, Itaporanga, Patos, Princesa Isabel, Santa Luzia, Sousa) valem até 2026; Alagoa Grande, Mamanguape, Queimadas e Sapé, desde 2027.
- **Unidade sem UG** (Areia, Cabedelo Centro, João Pessoa Zona Sul, Pedras de Fogo, Soledade e as em implantação): campo `administradaPor` (em geral, RE).
- **UGR** (`ugrs/{código}`): `unidade` (valores vão para a unidade ligada), `setor` (separado dentro da UG executora, ex.: Extensão) ou `outro` (somado à UG).
- Nas importações, UG ou UGR sem cadastro (ou fora da vigência) vira pendência com cadastro pré-preenchido; os valores ficam na UG executora até lá.

### 6.3 Próximas etapas

Documentos importados **com** código são vinculados automaticamente e atualizam o realizado. Documentos **sem** código vão para uma fila de **não conciliados**, para o gestor vincular. A importação também trará **dotações** (previsão), **empenhos** e **pagamentos**: os empenhos e pagamentos das demandas virão diretamente do Tesouro Gerencial, substituindo o lançamento manual (provisório) da tela Execução.

---

## 7. Auditoria e histórico

- Todo cadastro guarda **quem criou, quando, quem alterou por último, quando** e o **número da versão**.
- Cada gravação gera um registro no **histórico** com o que mudou (*de → para*). O histórico nunca é alterado nem apagado.
- As regras de segurança **recusam** qualquer gravação sem esse registro.
- As telas não mostram quem cadastrou ou alterou. Gestor e administrador consultam essas informações na página **Histórico de alterações**, aberta pelo endereço terminado em `#auditoria` (não aparece no menu), organizada por entidade e com busca.

---

## 8. Glossário

| Termo | Significado |
|---|---|
| **Anulação** | Lançamento negativo que reduz o realizado de uma transferência (anulação de NC) |
| **Beneficiárias** | Unidades que usufruem de uma despesa |
| **Demandar** | Registrar a necessidade de uma despesa (sem ID) |
| **Priorizar / não priorizar** | Decisão do gestor de planejamento: aprova (gera o ID) ou recusa (com justificativa) |
| **Salvar e priorizar** | Grava a demanda e segue para a priorização (gestor de planejamento) |
| **Executora** | Unidade que recebe e executa o recurso da despesa |
| **Fonte do recurso** | Unidade de onde sai o recurso (Reitoria, por padrão) |
| **GND** | Grupo de natureza de despesa: 3 = custeio, 4 = investimento |
| **NC** | Nota de crédito: descentralização de crédito entre UGs no SIAFI |
| **NE** | Nota de empenho |
| **Origem** | Por onde o recurso veio (LOA, EFQ, RTC, RP2, RP6, RP7, PAC…) |
| **PTRES** | Programa de trabalho resumido do SIAFI; não é usado no GEDI porque pode mudar a cada exercício |
| **Repasse** | Transferência manual entre unidades, sem objeto definido (`#TR`) |
| **Tabela de posições** | Ordem das unidades no bloco hexadecimal das beneficiárias, por ano |
| **Tesouro Gerencial** | Ferramenta de consulta aos dados do SIAFI, usada na integração |
| **Troca orçamentária** | Mudança de ação, origem ou natureza dentro da mesma unidade, por pedido formal (`#TO`) |
| **UG** | Unidade gestora no SIAFI (6 dígitos) |

---

## 9. Parte técnica

**Hospedagem**: site estático no GitHub Pages (repositório `dpi-ifpb/gedi`), sem build e sem framework.
**Banco e login**: Firebase, projeto `gedi-351e0` (Authentication com Google + Cloud Firestore). As chaves em `config.js` não são secretas; a proteção está em `firebase/firestore.rules`.

**Módulos e perfis.** O GEDI é organizado em módulos (Orçamento, Organização e Pessoal, Indicadores, Análises Estratégicas, Administração). O registro `MODULOS`, em `assets/js/nucleo/config.js`, lista as telas de cada módulo e os perfis que as veem; dele saem o menu lateral, as permissões de tela e a lista de telas. Cada pessoa vê só os módulos que os seus perfis liberam (com vários perfis, a soma deles). Para criar uma tela ou um módulo: acrescente-o em `MODULOS`, crie a `<div id="page-…">` no `index.html` e o código em `assets/js/modulos/<módulo>/`.

```
index.html                         estrutura: entrada (login), menu, faixa do topo, telas e formulário
versao.json                        número da versão publicada (controle de cache)
ferramentas/nova-versao.py         marca uma versão nova antes de publicar
firebase/firestore.rules           regras de segurança (publicar no Console do Firebase)
IMPLANTACAO.md                     passo a passo da versão atual
assets/css/                        base, tabelas, modal, auth (entrada), cadastros, layout (menu, faixa, formulários)
assets/js/nucleo/
  config.js                        perfis, MÓDULOS (menu e permissões), valores padrão
  auth.js                          login e perfis do usuário
  app.js                           navegação, menu por módulos, faixa do topo
  formularios.js                   formulário na área principal, busca digitável, histórico, utilidades
  utils.js                         formatação
assets/js/data/
  repo.js                          ÚNICA camada de acesso ao banco (gravação com auditoria + histórico)
  assinaturas.js                   dados ao vivo e escopo (unidades) de cada perfil
assets/js/modulos/
  orcamento/                       despesas.js, orcamento.js (painel, receitas, transferências), formacao-orcamento.js…
  pessoal/                         estrutura-organizacional.js, funcoes-gratificadas.js
  indicadores/                     indicadores.js, indicadores-historico.js
  analises/                        análise dos pares e simuladores (ocultos no menu)
  administracao/                   administracao.js (cadastros, usuários), auditoria.js (#auditoria)
  ajuda/                           perguntas.js (conteúdo das perguntas frequentes), ajuda.js (tela)
```

**Coleções do Firestore**: `usuarios`, `unidades`, `origens`, `acoes`, `posicoes`, `financiadores`, `receitas`, `transferencias`, `despesas`, `ids`, `contadores`, `historico`, `dados_estaticos`.

**Versão e cache**: cada publicação tem um número (`window.GEDI_VERSAO` no `index.html` e `versao.json`). Todos os arquivos são pedidos com `?v=<versão>`, e a página recarrega sozinha se o `versao.json` indicar uma versão mais nova. Para marcar uma versão nova: `python3 ferramentas/nova-versao.py 5.6`.

**Trocar de banco de dados**: reescreva só `assets/js/data/repo.js`, mantendo as funções e o formato dos objetos.

**Fontes de dados ainda em planilha**: Formação do Orçamento ("Bases e reforços orçamentários") e Nova Distribuição de Custeio.

Desenvolvido para a DPI/REITORIA do IFPB. Sugestões: dpi@ifpb.edu.br.
