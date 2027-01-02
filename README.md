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
6A. [Obras e integração com o ObrasGov](#6a-obras-e-integração-com-o-obrasgov)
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
| **Priorizada** | Tem ID e entra nos saldos | Aguardando a NC da transferência e, depois, o empenho · Tesouro Gerencial (revisar a associação, quando encontrada · planejamento sistêmico) |
| **Em execução** | Tem empenho associado | Aguardando pagamento · Tesouro Gerencial |
| **Concluída** | Pagamento igual ao empenhado | — |
| **Não priorizada** | Com justificativa; pode ser reavaliada | — |
| **Cancelada** | Retirada antes do 1º empenho; sai dos saldos | — |

- **Demandar**: ano, unidade executora, descrição, valor, natureza, processo eletrônico e link do SUAP, e se a demanda é *acompanhada em percentual* (obras e serviços de engenharia).
- **Analisar** (gestor de planejamento): **Priorizar** (define origem, financiador, ação, unidades beneficiadas e fonte do recurso e gera o ID), **Devolver para ajuste** ou **Não priorizar**. Para devolver e para não priorizar, o motivo é obrigatório.
- **Duas etapas**: o formulário de *Nova demanda* tem **Salvar** (a demanda fica em análise) e, para o gestor de planejamento da unidade, **Salvar e priorizar**, que grava a demanda e abre a análise.
- **Desde a v6.18, demandas são do sistêmico:** registrar, priorizar, alterar, cancelar, distribuir por unidade beneficiada e associar a empenhos só o **administrador** e o **gestor de planejamento sistêmico** (a demanda nasce da falta de recurso da unidade e passa pela Reitoria). Demandante e gestor de planejamento de unidade consultam; o gestor de orçamento da unidade segue com a execução. As regras abaixo de quem edita valem dentro do sistêmico.
- **Distribuição por unidade beneficiada** (`distribuicao`, em R$): quando a demanda tem mais de uma beneficiada, quanto é de cada uma; antes de empenho associado, a soma não passa do valor da demanda. O Balanço divide a execução nessa proporção; sem ela, fica com a executora.
- **Demandas × empenhos** (Integrações → Tesouro Gerencial): a cada importação da execução, o GEDI encontra os empenhos das demandas (ID na descrição da NE ou mesmo processo) e os põe em revisão; confirmada, a associação (`nes`) guarda o valor do empenho para conferência; rejeitada (`nesRejeitadas`), não volta. Se o empenho muda de valor, a distribuição falta ou não bate com o empenhado, ou o empenhado passa do valor da demanda, a demanda aparece em "Demandas que precisam de ajuste" — sem bloquear nada.
- **Editar**: em análise ou em ajuste, só **quem registrou** a demanda (o demandante da unidade, ou o gestor que registrou a própria demanda). Quem analisa não edita: se algo precisa mudar, usa **Devolver para ajuste**. Depois de priorizada, o gestor de planejamento pode corrigir a priorização (valor, fonte, beneficiárias).
- **Editar e reenviar** (demanda em ajuste): a tela mostra o motivo da devolução; **Reenviar para análise** devolve a demanda ao gestor (ou **Salvar sem reenviar**, para continuar depois).
- **Execução: só do Tesouro Gerencial (desde a v6.18).** Não há tela de lançamento de empenhos, pagamentos ou evolução física. À mão, só três coisas: **registrar a demanda**, **associar** um empenho identificado e importado a uma demanda já cadastrada ou a cadastrar, e **importar** os relatórios do Tesouro Gerencial. A situação (priorizada → em execução → concluída), o empenhado e o pago da demanda vêm dos empenhos ligados a ela (confirmados ou, até a revisão, encontrados pelo ID/processo). No detalhe de um empenho sem demanda (Orçamento → Empenhos), o sistêmico pode **Associar** a uma demanda priorizada ainda sem empenho ou **Cadastrar demanda a partir deste empenho** (o formulário vem preenchido; ao priorizar, o empenho fica associado).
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
*Desde a v6.20, os lançamentos manuais de receita e o Painel do Orçamento saíram do GEDI: o que entra e sai de cada unidade vem do Tesouro Gerencial (Créditos, Balanço). Os lançamentos antigos ficam guardados, só para consulta no banco.*
Cada **lançamento de receita** tinha ano, unidade, ação, origem, natureza e valor.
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

Os perfis são **acumuláveis** (uma pessoa pode ter vários). O acesso é pela conta Google **@ifpb.edu.br** ou **@academico.ifpb.edu.br** (v6.26) cadastrada em Administração → Usuários. Entrar não dá acesso a nada: sem cadastro, a pessoa vê o aviso para falar com a DPI. Contas acadêmicas costumam ser de estudantes: atenção aos perfis que mostram CPF ou valores.

| Perfil | O que pode fazer |
|---|---|
| **Administrador** | Tudo, em todas as unidades: usuários, cadastros (unidades/UG, origens, ações, financiadores, posições), importação, além do que os gestores fazem |
| **Gestor de Planejamento** *(por unidade)* | Demanda e **analisa** as demandas das suas unidades: **prioriza** (fonte: a própria unidade ou, se tiver a Reitoria, a Reitoria), **devolve para ajuste**, **não prioriza** e **cancela** (até o 1º empenho) |
| **Gestor de Orçamento** *(por unidade)* | Lança **receitas** (previsões e chegadas) e **transferências** (repasses, trocas, NCs e anulações) das suas unidades; a execução das demandas vem do Tesouro Gerencial |
| **Demandante de Despesas** *(por unidade)* | **Demanda** nas suas unidades, edita enquanto está em análise, **ajusta e reenvia** as devolvidas e pode retirar (cancelar) as que ainda não foram priorizadas |
| **Leitor Orçamentário-Financeiro** *(por unidade)* | Consulta o módulo Orçamento e as Demandas só das unidades indicadas (demandas, receitas, transferências, Panorama, Peça, Créditos e Execuções do Tesouro Gerencial); com **Todas as unidades**, consulta o IFPB inteiro (leitor sistêmico). **Dotação** (aba Dotações, conferência da peça, crédito do exercício no Panorama): só a visão sistêmica — administrador ou gestor de orçamento, gestor de planejamento ou leitor com todas as unidades (também nas regras do Firebase). Leitores cadastrados antes da v6.7 continuam com todas as unidades |
| **Leitor de Recursos Humanos** | Consulta Estrutura Organizacional e Funções Gratificadas |
| **Gestor da Assistência Estudantil** | Módulo **Assistência Estudantil**: Panorama e **Benefícios** — associa as ordens bancárias pagas a estudantes (CPF) nas ações da assistência a um benefício (código do MEC) e a um mês de referência, e desfaz associações. Vê o CPF mascarado. Não altera as ações nem os benefícios (Administração → Configurações) |
| **Exportação de pagamentos** *(permissão)* | Soma-se a um perfil que lê o orçamento: exporta em XLSX as ordens bancárias filtradas na tela Pagamentos, com o **CPF completo**, depois de confirmar o código de 6 dígitos enviado ao e-mail do login |
| **Exportação para o MEC** *(permissão)* | Soma-se ao Gestor da Assistência Estudantil: exporta o arquivo do MEC (CPF, Nome, Código Benefício, Ação orçamentária, R$ Pago, Mês\|Ano), com o mesmo código por e-mail |
| **Leitor de Obras** *(sistêmico)* | Consulta o **Panorama das Obras** do IFPB inteiro, com empenhado e pago, e a seção Obras do Início (com as etiquetas das importações, sem acesso às telas de integração). Não vê o orçamento, as Integrações nem os Indicadores: no menu, só o agrupador Obras. Quem lê o orçamento (administrador, gestores e Leitor Orçamentário-Financeiro) já vê as obras sem este perfil. Empenhado e pago vêm de um resumo gravado pela conta do GEDI (`obras_financeiro/atual`), só com os empenhos das obras: as regras do Firebase não deixam este perfil ler os relatórios do Tesouro Gerencial |

**Organização por módulo.** Em *Administração → Usuários*, os perfis aparecem agrupados por módulo (Administração, Planejamento, Orçamento e Financeiro, Assistência Estudantil, Obras, Organização e Pessoal); as permissões de exportação ficam recuadas sob o perfil a que se somam. O módulo **Financeiro** (Execuções e Pagamentos) usa os mesmos perfis do Orçamento.

**Alcance sistêmico (desde a v6.20).** Enquanto o projeto amadurece, **todo perfil vale para todas as unidades**: cada pessoa vê o IFPB inteiro e pode filtrar uma unidade nas telas, mas não fica restrita a ela. O formulário de usuários não pede mais as unidades. As unidades já gravadas por perfil continuam guardadas e voltam a valer se a chave for desligada (`ALCANCE_SISTEMICO` em `config.js`, `alcanceSistemico()` em `firestore.rules` e `EXPORTA.ALCANCE_SISTEMICO` no `Codigo.js`, as três juntas). O texto abaixo descreve o funcionamento com a chave desligada.

**Escopo por perfil.** Para cada perfil marcado *(por unidade)*, o administrador indica em *Administração → Usuários* as unidades em que ele vale (busca digitável, várias unidades) ou marca **Todas as unidades** (caso da DPI; vale também para unidades criadas depois). Uma pessoa pode, por exemplo, ser gestora de planejamento de Areia e Picuí e gestora de orçamento só de Areia. Gestores e leitores consultam todas as unidades; o escopo limita o que podem **gravar**. Gestores também consultam o histórico (`#auditoria`).

As permissões são aplicadas **no servidor** (regras do Firestore), não só escondidas na tela.

**Sessão.** O login vale só enquanto o navegador estiver aberto (cada aba nova pede login). A sessão termina após **30 minutos sem uso** (v6.28; antes, 15) — contagem comum a todas as abas, conferida também ao recarregar a página — ou **8 horas** de duração, mesmo com uso. Dois minutos antes de encerrar por inatividade aparece um aviso com **Continuar**; ao entrar de novo, a tela de login diz o motivo. Ao sair (ou se outra conta entrar), a página recomeça do zero, sem nada da sessão anterior na memória, e toda sessão abre no Início.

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
*Planejamento → Demandas → + Nova demanda*: Areia · "Estruturação de laboratório" · R$ 100.000,00 · Custeio · processo e link do SUAP. A demanda fica **Em análise** e aparece em **Minhas pendências** do gestor de planejamento (o contador do menu aumenta).
> Se faltar algo, o gestor usa **Devolver para ajuste** com o motivo; a demanda vai para **Em ajuste** e aparece nas pendências do demandante, que clica em **Editar**, faz os ajustes e usa **Reenviar para análise**.

**Passo 3 · Priorização (gestor de planejamento da DPI, com todas as unidades)**
Clique em **Analisar**: escolha a origem RP2, o financiador 000, digite "20RL" (ou "funcionamento") na ação, inclua **Esperança** e **Picuí** nas unidades beneficiadas e deixe a fonte **Reitoria**. A prévia mostra `#AR.····.2.000.840100`. Clique em **Priorizar e gerar ID**.
> Atalho: o gestor de planejamento usa **Salvar e priorizar** no passo 2 e cai direto no passo 3. Um gestor de planejamento só de Areia faria o mesmo, mas com fonte Areia (sem transferência).
- O ID gerado é `#AR.0001.2.000.840100`.
- Como a fonte (Reitoria) é diferente da executora (Areia), nasce a **transferência automática** `#AR.0001.2.000`, *prevista*, Reitoria → Areia, R$ 100.000,00.

**Passo 4 · Emissão da NC no SIAFI (equipe de orçamento)**
A equipe emite a NC da Reitoria para a UG de Areia, com **`#AR.0001.2.000` na observação**.

**Passo 5 · Registro da NC no GEDI (gestor de orçamento da Reitoria)**
*Planejamento → Transferências → NCs*. A demanda aparece em **Minhas pendências** do gestor de orçamento da fonte até a NC ser lançada. Hoje o lançamento é manual: número, data e valor. Depois virá da importação do Tesouro Gerencial.
- NC de 60 mil → **parcial**; NC de mais 40 mil → **realizada**.
- Se uma NC for anulada, lance a **anulação**: o realizado cai, e o saldo a realizar reaparece.

**Passo 6 · Execução (Tesouro Gerencial)**
Areia empenha no SIAFI, escrevendo o ID do GEDI na descrição da NE (ou usando o mesmo processo). Na importação seguinte da execução, o GEDI encontra o empenho e o põe em *Integrações → Tesouro Gerencial → Demandas × empenhos* para o planejamento sistêmico confirmar. A demanda mostra "Aguardando empenho" até lá e, depois, "Aguardando pagamento" — nada é lançado à mão.

**Passo 7 · Acompanhamento**
*Planejamento → Painel do Orçamento*, agrupado por unidade: a Reitoria mostra a previsão reduzida pela transferência; Areia mostra a receita recebida (pela NC), a despesa priorizada, a empenhada e a paga, com os saldos.

**Remanejamentos:**
- Para mandar recurso a uma unidade **sem objeto definido**, use *Transferências → **+ Repasse*** (código `#TR`).
- Para mudar **ação, origem ou natureza na mesma unidade** (após o pedido formal), use ***+ Troca orçamentária*** (código `#TO`), informando o processo. Ela fica *prevista* até a alteração aparecer no Tesouro Gerencial.

---

## 5. Tela por tela

**Início** (para todos): cenários dos módulos que a pessoa acessa, em cards, uma seção (título de nível 2) por módulo e, por último, **Integrações**. **Orçamento**: crédito disponível, sem direcionamento, apropriado e pago do exercício escolhido no topo (sem dados no ano, a seção avisa). **Obras**: investido nas obras em execução, execução física em valores e obras sem atualização há mais de 45 dias (não dependem do exercício). **Integrações**: uma linha por integração (Tesouro Gerencial, ObrasGov), com a situação da importação automática e uma etiqueta por fonte de dados (verde: em dia; laranja: atrasada ou sem importação; lilás: a peça). Cards e etiquetas abrem a tela correspondente. Substitui o texto de apresentação do GEDI.

**Perguntas frequentes** (no menu, logo abaixo de Início, para todos os perfis): perguntas organizadas por seção (Acesso e navegação, Demandas, Análise e priorização, Transferências e NCs, Execução, Financeiro e Assistência Estudantil, Administração), com busca por palavra (ignora acentos e destaca o termo) e filtro por seção. Cada pessoa vê só as seções das telas que acessa. O conteúdo fica em `assets/js/modulos/ajuda/perguntas.js`: para incluir uma pergunta, acrescente `{ p, r }` na seção certa.

**Orçamento** (receitas e despesas no mesmo módulo)
- **Panorama Financeiro** (v6.47; no menu Panoramas, "Financeiro"): **restos a pagar** (do relatório Execuções, sem pessoal e dívida) e **contratos** (contas de controle do TG), no estilo do Panorama da Assistência. Abas numa caixa à direita dos blocos: **Principal** (RAP Parados, RAP sem movimento no ano, Contratos parados, Contratos sem execução no ano e um resumo de cada tema, que abre a aba dele), **Restos a Pagar** (RAP pagos — medidor do inscrito já pago, com a liquidar e a pagar —, para onde foi o inscrito, a liquidar por ano do empenho, pagos por mês, a liquidar por unidade) e **Contratos** (a executar, executados no ano, executado por mês, a executar por categoria). Desdobramentos com título próprio: **RAP Parados** e **Contratos**. **RAP Parados** = resto a pagar com saldo a liquidar e **nenhuma liquidação no exercício**, enquanto um empenho do exercício do **mesmo processo** — mesmo favorecido (CNPJ/CPF), UG executora, natureza da despesa e ação — já tem liquidação (`rpParados`, só campos padronizados; processo com 10 dígitos ou mais). É um indício a verificar (usar ou cancelar o empenho antigo), não uma conclusão. A tela lista um processo por linha, com os restos a pagar parados e os empenhos novos lado a lado (clique no número abre o empenho), filtros Buscar e Unidade e o total.
- **Panorama Orçamentário** (v6.47; antes "Orçamentário e Financeiro"; no menu Panoramas, "Orçamento"; contratos e restos a pagar parados foram para o Panorama Financeiro): o exercício a partir dos relatórios importados do Tesouro Gerencial. Duas seções de nível 2: **Composição e Execução** e, por último, **Integrações** (as tags com a data de cada relatório, na regra única de cor das etiquetas; a peça em lilás) e **Composição e Execução Orçamentária**, que começa pelos seletores **Origem do crédito** (Todos, Orçamento próprio ou Créditos de outros órgãos) e **Emendas parlamentares** (todos os créditos, só emendas ou uma modalidade — RP 6 a 9 —, só as que o IFPB teve no exercício; uma camada que combina com qualquer origem) e traz os cartões no padrão dos panoramas (`.bento`, v6.39): crédito previsto, indisponível, disponível, sem direcionamento (direcionado = disponível − sem direcionamento), **Empenhos do exercício** (empenhado, com o liquidado e o pago numa barra aninhada; leva à tela Empenhos do exercício) e restos a pagar pagos, com os não pagos divididos em a pagar e a liquidar, a composição do crédito, o gráfico ao longo do ano e a tabela **Por Ação do Orçamento** (crédito previsto, disponível, direcionamento, a apropriar, priorizado e indisponível). O orçamento do IFPB e os créditos de outros órgãos têm a mesma obrigação de executar; a separação só mostra a fonte. O Panorama analisa só a despesa que o IFPB decide como executar: ficam fora, em qualquer origem, Pessoal e Encargos Sociais (GND 1) e a dívida (GND 2 e 6), e, no orçamento próprio, os RP 0 e 1. Origem e emendas acompanham o usuário nas telas de detalhe: **Crédito sem direcionamento** (cards de sem direcionamento — com Reitoria e campi — e de parado há mais de 90 dias, filtros de unidade e de ação do orçamento — só as ações com crédito sem direcionamento — e treemap por unidade ou, escolhida a unidade, por ação), sem direcionamento por ação de cada UG e execução por unidade, abertas pelos cards, com a trilha de volta ao Panorama.
  - **Crédito** (dotação atualizada: o que o IFPB tem para receber no ano) = **indisponível** (restrições externas: contingenciado e bloqueado) + **disponível**.
  - **Disponível** = **direcionado** (pré-empenhado + empenhado) + **sem direcionamento**. O pré-empenho conta como direcionado: é decisão do IFPB, crédito reservado para um destino conhecido (embora o Tesouro Gerencial o lance no item 20, crédito indisponível).
  - **Disponível sem direcionamento** = disponível − direcionado: crédito liberado que ainda não tem destino. Aparece por UG na tela **Crédito sem direcionamento** (card do disponível sem direcionamento), com filtro por **ação** (a ação escolhida em cada UG) e, ao clicar numa UG, o **sem direcionamento por ação** dessa UG: na Reitoria, dotação disponível − provisões líquidas repassadas aos campi − pré-empenhos − empenhos; nos campi, provisões recebidas − devoluções − pré-empenhos − empenhos. Com **há quanto tempo está parado** (idade do saldo, por ordem de chegada: até 30, 31–90, mais de 90 dias) e **tempo médio até o destino** (dias entre a chegada do crédito e o pré-empenho ou empenho, ou o repasse, na Reitoria).
  - **Apropriado** = liquidado (sentido do SIAFI); a apropriar = empenhado − liquidado; pago; a pagar = liquidado − pago; restos a pagar à parte.
  - Barra "para onde foi o crédito", gráfico mensal de crédito disponível × empenhado acumulados e tabela por ação (a descrição da ação abre num popup, ao clicar no código).
  - **Créditos de outros órgãos** (TED e destaques): reconhecidos pela unidade orçamentária, inclusive quando a Reitoria os repassa aos campi como provisão. Cards de recebido, empenhado, pago e sem direcionamento; a linha **Nas duas fontes** soma as duas fontes. Tela de detalhe por UG (recebido do órgão, recebido de outra UG, repassado, empenhado, pago) e por órgão de origem; o **Caminho do crédito** de cada UG mostra, em ordem de data, a origem, as provisões e os empenhos, com o saldo depois de cada movimento.
  - **Execução por unidade** (cards de execução): pela UG executora e pela UGR, com o orçamento do IFPB e os créditos de outros órgãos lado a lado (empenhado, a apropriar, a pagar e pago em cada fonte), e as demandas priorizadas.
  - Perfis sistêmicos veem o IFPB inteiro; quem tem escopo de unidades vê o crédito recebido e o sem direcionamento das suas UGs. Avisa quando os relatórios estão em datas diferentes.
- Telas do Orçamento desde a v6.20: Panorama, Balanço, Créditos, Dotações, Empenhos e Peça Orçamentária. **Painel do Orçamento** e **Receitas** saíram (os dados vêm do Tesouro Gerencial); **Execuções** foi para o Financeiro.
- **Demandas**: abas **Todas**, **Minhas pendências** (o que depende de você, com contador também no menu) e **Em análise**. As demais situações (Em ajuste, Priorizada, Em execução, Concluída, Não priorizada, Cancelada) ficam no filtro **Situação**, junto com Unidade, Ano e Busca. Ao escolher uma situação, nenhuma aba fica marcada e o filtro vale para todas as demandas; clicar numa aba limpa a situação. Canceladas só aparecem quando filtradas. Cada linha mostra a situação e o **próximo passo** com o responsável. Ações: **Nova demanda** (Salvar ou Salvar e priorizar), **Analisar**, **Editar** (só quem registrou, enquanto em análise ou em ajuste; o gestor de planejamento, depois de priorizada), Execução, Ver, **Cancelar** (até o 1º empenho), Reativar (administrador) e Importar (administrador; planilha antiga → demandas já priorizadas).
- **Transferências**: automáticas, repasses e trocas. Botões: **NCs/Documentos** (lançamentos e anulações), **Ver**, **Editar** e **Cancelar** (só manuais e enquanto previstas).
- **Peça Orçamentária**: a distribuição interna do crédito do exercício por unidade × ação × grupo de despesa × resultado primário, em versões: **PLOA** (proposta), **LOA** (aprovada) e **Ajuste** (redistribuições no ano, com motivo obrigatório). Uma versão vale por vez (vigente); as anteriores ficam substituídas e guardadas, com histórico. Rascunho é editável numa grade; publicado, não muda mais. Nova versão começa da vigente, da Formação do Orçamento (total de cada unidade para a ação, grupo e RP escolhidos), da peça de outro exercício ou em branco. A **conferência** compara cada ação · GND · RP com o crédito do exercício (dotações do Tesouro Gerencial): confere quando distribui o disponível (crédito − contingenciado − bloqueado); quando há contingenciamento ou bloqueio e a versão ainda distribui o crédito cheio, aparece como **restrição a revisar** pelo setor de orçamento, que define o impacto nas unidades e publica um ajuste. Edita: administrador e gestor de orçamento com todas as unidades; os demais perfis do orçamento consultam. No **Panorama**, a peça vigente mostra previsto × recebido × a receber por unidade. Coleção `pecas/{ano}_{número}`.
- **Formação do Orçamento**: continua lendo a planilha "Bases e reforços orçamentários" (e serve de ponto de partida para a peça).

**Financeiro** (mesmos perfis do Orçamento)
- **Execuções**: a tela de execução do Tesouro Gerencial (antes no Orçamento), sem mudança.
- **Pagamentos**: as **ordens bancárias** do exercício (relatório "Ordens bancárias" do Tesouro Gerencial), com o resumo por mês e por ação e a lista (dia, unidade, CPF/CNPJ, favorecido, ação, valor, OB e observação), filtros por ação, mês, unidade, exercício ou restos a pagar, documento e nome, 100 por página. **CPF mascarado** (`***.456.789-**`); a busca por CPF compara os 6 dígitos visíveis. **Exportar planilha** só aparece com a permissão Exportação de pagamentos e visão do IFPB inteiro: o GEDI envia um código de 6 dígitos ao e-mail do login (vale 10 minutos, 5 tentativas, uso único) e só depois de confirmado gera o XLSX simples, sem estilo, com as OBs da tela e o CPF completo. Toda exportação fica registrada (`exportacoes/`).

**Assistência Estudantil** (Gestor da Assistência Estudantil, administrador)
- **Panorama** (v6.24): painel único de blocos (sem tabelas), com tudo o que o módulo tem. Execução orçamentária (Tesouro Gerencial: dotação, créditos e execuções das ações da assistência): **Execução do crédito** (medidor em meia-lua com o % empenhado, crédito, empenhado e saldo a empenhar, liquidado e pago com o % na cor da faixa), **Composição por ação** (pago, liquidado não pago, empenhado não liquidado, não empenhado), **Pago do crédito** (anel, bloco escuro), **Execução acumulada no ano**, **Unidades** (% do crédito pago, na cor da faixa; a barrinha é o tamanho do crédito; na Reitoria, a execução das unidades que ela executa — campus avançado sem UG própria — entra junto, "+N") e **Em que se gasta** (cinco maiores naturezas). Benefícios (pagamentos importados): **Estudantes atendidos**, **Associado a benefício** (anel), **Pago a estudantes por mês** e **Benefícios** (até seis, os maiores; o ainda não associado em cinza). Crédito da unidade = provisões recebidas; na Reitoria, a dotação menos o que ela descentralizou.
  - v6.29: **Pago / Unidade** (antes "Unidades"): bloco branco; cada unidade em cor viva da faixa do % do crédito pago, com leve degradê, sem barrinha. Só aparecem unidades do IFPB no exercício (vigência do cadastro; ex.: as unidades que passam ao IF Sertão-PB contam até 2026). Quem executa para outras unidades (a Reitoria) fica num só bloco, com o % do seu crédito, que inclui o pago para elas (detalhe ao passar o mouse). Nos relatórios do Tesouro, o crédito dessas unidades não vem separado. Novo bloco **Benefício direto e indireto**: barra arredondada em três partes (direto em azul, indireto em coral, a associar em cinza) e um mini cartão para cada parte, com valor, pagamentos e pessoas, sobre o total pago por CPF nas ações da assistência. Pago a estudantes por mês e Benefícios ficam lado a lado.
- **Benefícios**: aba **A associar** — as OBs a pessoa física nas ações da assistência, agrupadas pela mesma observação (e ação): **Associar** abre o grupo, sugere o mês de referência lido da observação (MMM/AAAA ou MM/AAAA), pede o benefício (só os ativos daquela ação) e permite desmarcar OBs; tudo é gravado de uma vez. No formulário (v6.27): acima, uma caixa bege com o resumo do grupo (observação, ação, período, pagamentos marcados, estudantes e valor marcado, que acompanham as marcas); abaixo, benefício, mês e a lista **Pagamentos** (rótulo de formulário, v6.30.1) com borda e rolagem sempre visível, com a caixa de marcar todos na linha de títulos; o botão **Benefício indireto** (rodapé, à esquerda; v6.29, antes "Não é benefício") marca os pagamentos escolhidos como benefício indireto — pagamento da assistência que não é benefício direto ao estudante. **Associar** registra o benefício direto. O código gravado do indireto continua `NAO_BENEFICIO`; ele fica fora de A associar e da exportação ao MEC, e no Panorama aparece à parte. Aba **Pagamentos** — o que já foi associado, com o botão **Desfazer** (no formato do Associar). As duas tabelas são zebradas. O mês de referência é o mês a que o benefício se refere, não o do pagamento. **Exportar para o MEC** (permissão Exportação para o MEC): escolhe o mês de referência (ou todos), confirma o código por e-mail e baixa o XLSX no layout do MEC — uma linha por estudante × benefício × ação × mês de referência, R$ Pago como 1.051,31 e Mês|Ano como 07|2026.

**Administração**
- **Configurações** (só o administrador altera): **Assistência Estudantil** — as ações que contam como assistência, o cadastro de **programas** (código e nome, ativo/inativo) e o de **benefícios** (programa, código do MEC no formato PROGRAMA_NÚMERO, nome, ações em que ocorre, ativo/inativo), com **Carregar os Benefícios do PNAES 2026** (os 9 programas e 25 benefícios diretos do manual do MEC, sem alterar os já cadastrados); **Serviços** — o endereço do serviço de exportação com CPF completo. Coleção `config/{assistencia, servicos}`.
- **Cadastros**, em abas: **Unidades** (sigla, nome, UG), **Origens** (sigla e código no ID), **Ações do orçamento**, **Financiadores** (código de 3 dígitos) e **Posições no ID** (tabela por ano).
  - **Importar lista de ações**: cole linhas de planilha. Servem a exportação do **Painel do Orçamento Federal (SIOP)** (`20RL - Funcionamento…`) ou o CSV de despesas do **Portal da Transparência** filtrado pelo órgão 26417 (o GEDI acha as colunas de código e nome da ação e remove repetições). As duas fontes são públicas.
    Também serve uma planilha com as colunas "Código da ação" e "Descrição da ação".
- **Usuários**: e-mail, perfis e, para cada perfil por unidade, as unidades em que vale (ou todas).

**Histórico de alterações** (gestor e administrador): página fora do menu, aberta pelo endereço do GEDI terminado em **`#auditoria`** (ex.: `https://dpi-ifpb.github.io/gedi/#auditoria`). Mostra, por entidade, cada gravação com data, usuário, operação e o que mudou.

**Textos**: as letras ficaram cerca de 10% maiores. Nos formulários, os dados já preenchidos aparecem como *Rótulo: valor*, e a segunda linha começa alinhada ao valor.

**Layout**: menu lateral por módulos (abre e fecha pelo botão no topo; a tela atual tem uma linha à esquerda e o nome em negrito; v6.26: cada módulo abre e fecha pela seta ao lado do nome — com mais de dois módulos, vêm fechados por padrão, mostrando só a tela aberta e um ponto coral quando alguma tela do módulo tem aviso, como as pendências de Demandas; a escolha fica no navegador; com o menu recolhido, só ícones, o módulo volta a ser um fio fino e todas as telas aparecem), faixa no topo com o módulo, o escopo e o usuário (com **Sair**). Os formulários abrem **dentro da área principal**, no lugar da lista, com "Voltar" e os botões no rodapé; não há janelas por cima.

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
| Nota de empenho | ID da demanda, na **descrição** da NE |

**Como o cruzamento funciona:**

| GEDI | Tesouro Gerencial |
|---|---|
| Unidade | UG emitente / favorecida |
| Ação | Ação de governo |
| Natureza | GND 3 / 4 |
| Origem | Só no GEDI (LOA/EFQ/RTC…), identificada pelo código do GEDI na observação do documento |
| Transferência | NC (ou documento de alteração), reconhecida pelo código |

### 6.1 Relatórios já integrados (v6.3 e v6.4)

A tela **Integrações → Tesouro Gerencial** recebe os relatórios, confere e grava. Eles chegam de duas formas, com **o mesmo processamento** (`assets/js/modelo/importacao.js` e `tg-leitor.js`): pela **importação automática** (seção 6.3) e pelo **envio manual** (administrador ou gestor de orçamento com todas as unidades), em CSV, Excel ou o próprio zip da submissão.

| Relatório | Linhas | Métrica | Regra principal |
|---|---|---|---|
| **Dotações** | dia, evento, UG executora, fonte, RP, plano orçamentário (ação + PO), grupo de despesa | itens 9, 10, 11, 12, 14 e 20 em Movim. Credor + Movim. Devedor | valor = credor + devedor; o evento classifica o movimento (inicial, suplementação, cancelamento, remanejamento, contingenciamento, bloqueio, pré-empenho, detalhamento) |
| **Créditos** | dia de emissão, documento, observação, emitente, UG executora, RP, favorecida, plano orçamentário, natureza, PTRES, PI, conta contábil | Movim. Líquido | crédito da UG = recebido (contas 5…) − concedido (contas 6…), pela UG executora |
| **Execuções** | dia, NE CCor, NE CCor - Descrição, Núm. Processo, Favorecido, UG executora, UG Responsável, natureza detalhada, PI, fonte, RP, plano orçamentário | itens 29, 31, 34 (controle empenho) e 35–46 (restos a pagar) em Movim. Líquido (Item Informação) | filtros: ano e órgão da UGE 26417; empenhado, liquidado e pago por NE; restos a pagar = inscrito + reinscrito − cancelado − pago; dia “000” = abertura |
| **Execuções – eventos** | dia, NE CCor, evento | itens 29, 37 e 42 em Movim. Líquido | dá nome aos movimentos de cada NE (emissão 401201/401219, reforço 401202, anulação 401203, cancelamento de RP…); confere com o empenhado das Execuções por NE e dia |
| **Ordens bancárias** (v6.20) | OB - Dia Saque Bacen, OB, UG executora, UG responsável, Favorecido Doc., Item Informação, Resultado Primário Lei, Ação Governo, Fonte Recursos Detalhada, Natureza Despesa Detalhada, NE CCor, Doc - Observação | valor pago (despesas pagas + restos a pagar pagos) | filtros no TG: UO 26417, ano de pagamento, RP diferente de 0 e 1, OB diferente de -9; OB sem dia de saque é ignorada; aceita saques de outro ano (avisa) |

- Cada arquivo traz o **ano inteiro** e substitui o anterior; a conferência mostra novas, alteradas e as que saíram. Arquivo idêntico é recusado.
- **Saldo** é recusado como métrica: no Tesouro Gerencial ele soma o saldo de cada mês.
- Remover uma importação exige motivo; a anterior volta a valer. As linhas ficam guardadas nas 10 importações mais recentes de cada relatório e exercício (5 nas execuções).
- Banco: `tg_lotes/{id}` (resumo e nomes) e `tg_lotes/{id}/partes/pNNN` (até 1000 linhas por documento, em texto separado por tabulação). Na execução, as linhas que começam com `@` são o dicionário de NEs (descrição, processo, favorecido); a gravação vai em vários envios de até 8 partes e até ~1,5 MB de texto cada (v6.30.2: o Firestore recusa envios grandes, "Transaction too big") e, se falhar no meio, a importação é marcada como removida.
- **Privacidade (ordens bancárias):** o CPF é gravado mascarado nas linhas (`***.456.789-**`), que os perfis do orçamento e da assistência leem; o CPF completo vai, por OB, para `pag_privado/{importação}/partes`, que **nenhum navegador lê** (regras do Firestore): só a conta do GEDI, no serviço de exportação (Apps Script publicado como aplicativo web), que confere o login, o perfil, a permissão, o escopo e o código enviado por e-mail antes de montar o XLSX. CPF e matrícula escritos na observação são omitidos. Só a importação vigente e a anterior guardam linhas e CPF. O envio manual deste relatório é só do administrador.
- **Privacidade (execução):** favorecido pessoa física não tem CPF, nome nem texto da descrição gravados (só o ID do GEDI, se houver); CPF e matrícula escritos na descrição de outras NEs são omitidos.
- **Vínculo NE → demanda:** ID do GEDI na descrição da NE; sem ele, o mesmo processo, quando o processo é de uma só demanda.
- **Telas dos dados (desde a v6.15):** os dados importados ficam no módulo **Orçamento**, cada um numa tela, e não em Integrações (que fica só com Importações, Enviar arquivo, Importação automática e Como funciona):
  - **Dotações** (só visão sistêmica): dotação atualizada, indisponível por tipo, descentralizado pela setorial, saldo na setorial e a linha do tempo;
  - **Créditos**: crédito líquido por UG e as notas de crédito de cada UG, com filtros de ação, resultado primário e mês, e a tabela do crédito líquido por UG e mês (pelo dia de emissão da NC);
  - **Execuções**: cards, conferência com os eventos e a tabela por unidade ou setor; o link leva aos empenhos com os mesmos filtros;
  - **Balanço** (`modelo/balanco.js`): por unidade, previsto (peça LOA), recebido (NCs + execução de outra unidade em benefício dela; na Reitoria, a dotação), saiu (NCs concedidas + execução para outras), líquido, diferença e executado em benefício (NE → demanda → beneficiadas pelo detalhamento; sem demanda, UGR; senão, executora);
  - **Empenhos** (v6.30; filtros revistos na v6.43): um filtro por pergunta, combináveis, em três linhas — **Ano do empenho** (o exercício e cada ano de restos a pagar, ou "Restos a pagar (todos os anos)"; padrão: o exercício), **Buscar** e **Ação**; **Unidade ou setor** (v6.48: uma ou mais, com etiquetas de nome curto; nas Execuções, clicar numa linha acrescenta ou tira a unidade), **Movimento**, **Origem do crédito** (orçamento do IFPB, emendas RP 6 a 9 ou outros órgãos — TED e destaques) e **Resultado primário** (padrão: os acompanhados; RP 0 e 1 opcionais); **Saldo** (a liquidar, a pagar, um dos dois, sem saldo) e **Demanda no GEDI**. A origem vem da UO da classificação do crédito (coluna Plano Orçamentário do relatório Execuções): UO diferente de 26417 = crédito descentralizado de outro órgão; o relatório não diferencia TED de outro destaque nem traz o número do TED. Créditos de outros órgãos entram com qualquer resultado primário, como no Panorama. Com um filtro de saldo, os maiores saldos primeiro; a tabela tem as colunas Saldo (a liquidar) e A pagar. Nas Execuções ficam só Buscar, Unidade, Ação, Origem e Resultado primário. O **Movimento** **No último dia** / **Nos últimos 7 dias** troca a lista pelos **movimentos do empenhado por dia** (emissão, reforço, anulação e cancelamento de restos a pagar, pelo relatório de eventos; sem ele, pelo sinal do empenhado). O "último dia" é o último com movimento para os filtros escolhidos (o que foi lançado hoje só chega na importação seguinte). Nos movimentados, o botão **olho** do cartão (ao lado do Filtro; desabilitado na lista) abre o resumo antes da tabela: variação do empenhado (= quanto o saldo a empenhar diminuiu ou aumentou), emissões, reforços, anulações e, nos 7 dias, um card por dia (clicar filtra o dia). A lista mostra só Empenho, Favorecido, Ação, **Unidade** (v6.46: o código da UGR — sem UGR no empenho, o da UG —, com o nome na dica; no PDF, "código - nome"; nome da UGR pelo cadastro de dados básicos ou pelo relatório, sem o prefixo "UGR - "), Empenhado, Liquidado, Pago, Saldo, A pagar e o ícone da **Demanda** (✓ verde: ligada a uma demanda registrada; ? laranja: o processo é de mais de uma demanda e o GEDI não sabe qual — fica sem ligação até o ID do GEDI ir na descrição da NE ou a associação manual; corrente partida: sem demanda). Valores sem "R$" (v6.44), sem as marcas "restos a pagar"/"inscrito", e uma **linha de total** com a soma de todos os empenhos dos filtros (não só os 200 da tela). O ícone **Imprimir** (entre Visualizar e Filtro) gera o **PDF** da lista: cabeçalho com a logo do IFPB, os filtros (todos, inclusive os do padrão) e todos os registros dos filtros, com o total; desabilitado nos movimentos. O número do empenho é o link para o **detalhe em tela própria** (trilha Orçamento › Empenhos › Empenho …): uma caixa de dados no formato da associação de benefícios (empenho, UG, unidade, processo, favorecido, ação/PO, RP/fonte, PI, natureza, descrição, valores e a demanda — a descrição dela ou "Este empenho não está associado a uma demanda.", com os botões ao lado) e, abaixo, o título **Linha do tempo** com a tabela dos movimentos. Nenhuma troca de filtro ou de período lê o banco de novo.
- Análises: As UGs são ligadas às unidades pelo campo **UG** do cadastro de unidades.

### 6.2 Unidades, vigência e UGR

- **Dados básicos** versionados em `dados/base/` (`unidades.json`, `ugrs.json`, `acoes.json`, `origens.json`). Em Cadastros, **Conferir dados básicos** compara arquivo × cadastro (novos, diferentes, só no cadastro) e aplica o que o administrador escolher, com histórico. Instalação nova: aplica tudo sozinho.
- **Vigência** (`vigencia: [{ de, ate }]`) em unidades e UGRs: define os exercícios em que contam. Ex.: as 7 unidades que passam ao IF Sertão-PB (Cajazeiras, Catolé do Rocha, Itaporanga, Patos, Princesa Isabel, Santa Luzia, Sousa) valem até 2026; Alagoa Grande, Mamanguape, Queimadas e Sapé, desde 2027.
- **Unidade sem UG** (Areia, Cabedelo Centro, João Pessoa Zona Sul, Pedras de Fogo, Soledade e as em implantação): campo `administradaPor` (em geral, RE).
- **UGR** (`ugrs/{código}`): `unidade` (valores vão para a unidade ligada), `setor` (separado dentro da UG executora e somado em todo o IFPB, ex.: Projetos de Extensão) ou `outro` (somado à UG). As UGRs de 2026 (85) foram levantadas do relatório de execução e estão em `dados/base/ugrs.json`: as cinco unidades administradas pela Reitoria (C.A. Areia, Pedras de Fogo, Mangabeira, Cabedelo Centro e Soledade), as UGRs com nome de campus, os setores da Reitoria (pró-reitorias, diretorias, Projetos de Extensão e de Pesquisa, Polo de Inovação, Reserva Técnica) e as internas dos campi. Uma UGR com o mesmo código da UG de uma unidade vai para essa unidade sem cadastro.
- Nas importações, UG ou UGR sem cadastro (ou fora da vigência) vira pendência com cadastro pré-preenchido; os valores ficam na UG executora até lá.

### 6.3 Importação automática

O Tesouro Gerencial envia as submissões dos relatórios, em zip, ao e-mail institucional do GEDI. Um script na própria conta do GEDI (Google Apps Script, `automacao/importacao-automatica/`) verifica essa caixa nos dias e horários escolhidos na aplicação e importa o que chegou de novo.

- **Mesmo resultado do envio manual.** Do zip ao que é gravado, a importação automática usa os mesmos arquivos do site (`modelo/importacao.js`, `tg-leitor.js`, `integracoes.js`), carregados da versão publicada. Um teste (`ferramentas/teste-importacao-automatica/`) importa os mesmos zips pelos dois caminhos e confere que o documento da importação, as linhas e o histórico são idênticos; só mudam a data, a origem e a autoria.
- **Autoria.** Toda importação grava quem a fez: o e-mail de quem enviou (manual) ou **“Importação automática”**, com a conta que importou e o e-mail de origem (automática). A lista mostra a origem; o histórico fica na auditoria.
- **Agenda.** Em **Importação automática** (aba da tela Tesouro Gerencial), o administrador liga ou desliga, escolhe os dias e até seis horários (Brasília) e pode pedir **Verificar agora**. A verificação acontece em até 15 minutos do horário. Se a frequência dos e-mails mudar (diária, semanal…), nada precisa mudar: cada verificação importa só o que chegou de novo.
- **Cuidado com diferenças fortes.** Arquivo idêntico a uma importação já feita é ignorado. Se a nova importação perde mais de 2% das linhas da vigente, tem total menor em mais de 5% ou dados mais antigos, ela fica **aguardando revisão** e só vale depois que alguém aprova; descartar exige motivo.
- **Segurança.** O script não guarda senha nem chave: roda como a conta do GEDI e entra no GEDI com a identidade dela, num perfil próprio (**Importador automático**) que as regras do Firestore limitam a criar importações automáticas, ler a agenda e registrar as verificações. O e-mail é lido só em modo leitura; remetente e assunto aceitos ficam nas propriedades do script, fora do repositório. O zip passa por limites de tamanho e só pode conter CSV; o registro de execução tem só contagens, nenhum dado dos relatórios.
- **Acompanhamento.** A aba mostra a próxima verificação, a última e o resultado de cada uma (importadas, em revisão, idênticas, erros).
- **Resumo por e-mail** (v6.37). A cada verificação (agenda ou "Verificar agora"), a conta do GEDI manda um e-mail a **todos os administradores ativos**: o que foi importado (com a data dos dados), o que ficou em revisão, os idênticos, os erros e os relatórios que **não chegaram** nesta verificação. Só nomes de arquivo, contagens e datas, nenhum dado dos relatórios. A frequência de cada relatório é controlada no próprio Tesouro Gerencial (agendamento das submissões): o que não está na caixa simplesmente não é importado, e o e-mail avisa.

- **Virada do ano (v6.51.1)**: os relatórios filtrados pelo ano precisam do ano novo no Tesouro Gerencial. Enquanto um tipo tiver importação ativa do ano anterior e nenhuma do ano novo (`tgRelatoriosDoAnoNovo`), quem importa vê a janela "Atualize o ano dos relatórios" ao entrar (a cada sessão, depois do aviso do ContratosGov) e uma faixa nas Importações. Contratos e identificações: pendente enquanto o ano novo não estiver entre os anos do arquivo. Compromissos a pagar não têm filtro de ano.

### 6.4 Contratos (v6.37)

Dois relatórios do Tesouro Gerencial, com os filtros **Órgão UGE = 26417** e **Conta Contábil (Número como texto) começa com 81231** (contas de controle de contratos do PCASP; a 71231 repete o total sem o contrato e é ignorada):

| Relatório | Linhas | Métricas | Ano |
|---|---|---|---|
| **Contratos** (`contratos`) | UG Executora, Conta Contábil, Conta Corrente, Mês Lançamento | Movim. Líquido e Saldo – R$ (Conta Contábil) | um por arquivo; cada arquivo substitui o do mesmo exercício |
| **Contratos e identificações** (`contratosId`) | UG Executora, Conta Corrente, Favorecido Doc., Doc – Observação | Movim. Líquido – R$ (Conta Contábil) | um ou vários (filtro); o exercício da importação é o primeiro ano do filtro e cada arquivo substitui o de mesmo primeiro ano |

- **Contas:** 8123101**TT**01 = em execução (o que falta executar; o saldo passa de um ano para o outro) e …02 = executados (zera a cada ano). TT = tipo: 01 seguros, 02 serviços, 03 aluguéis, 04 bens, 09 serviços com PC/RC. "000/AAAA" é o saldo de abertura.
- **O contrato** é a conta corrente: o código que cada UG cria no SIAFI (IC + sigla + sequencial). **Contratado e objeto** vêm do lançamento de registro (o de maior valor) nas identificações de **todos os anos importados** — um contrato antigo foi registrado no ano em que foi firmado.
- **Categoria:** natureza da despesa paga ao mesmo CNPJ pela mesma UG (ordens bancárias do exercício; na falta, por qualquer UG) e, sem ela, palavras da observação e do nome do contratado (`CT_CATEGORIAS` em `modelo/contratos.js`).
- **Pessoa física:** nem o CPF, nem o nome, nem a observação são guardados (a leitura em `tg-leitor.js` já os descarta).
- **Base pré-calculada:** a conta do GEDI monta `contratos_base/{ano}` (um contrato por linha de texto, ~2 documentos para 839 contratos) e `contratos_obras/atual` (o cruzamento com o ObrasGov) em até 15 minutos de cada importação; as telas só leem essas bases.
- **Telas:** Financeiro → **Contratos** (lista que começa nos contratos **em execução**, com filtros de unidade executora, situação e várias categorias; o % executado na célula do executado; o detalhe em tela própria, com CNPJ e natureza da despesa em campos próprios). **Situações:** em execução (há saldo a executar), parado há 3 meses ou mais, sem execução no ano e **concluído** (saldo a executar zerado: todo o contratado foi executado ou o saldo foi baixado no SIAFI). O total "a executar" não aparece no resumo da lista: a lista é do exercício, e os contratos são de vários anos e, no **Panorama de Orçamento e Finanças**, os cartões de contratos e a tela Contratos (por categoria e mês a mês).
- **Anos:** ficam no GEDI os contratos dos exercícios importados. Para a análise completa de um exercício, importam-se os documentos dos anos anteriores de que ele precisa (ex.: as identificações dos anos em que os contratos ainda com saldo foram firmados; os relatórios "Contratos" dos anos anteriores, para o executado acumulado das obras).

### 6.4A Pagamentos por documento (v6.49)

Relatório **Pagamentos por documento** (`documentos`): cada pagamento das NEs pelo documento que o fez. Filtros **Ano Lançamento** = exercício, **Órgão UGE = 26417** (os mesmos das Execuções; entram os créditos de outros órgãos) e **Item Informação 34, 38 e 46**; o Resultado Primário 0 e 1 (folha) pode ficar de fora. Linhas: UG Executora, UG Responsável, Favorecido Doc., Item Informação, Resultado Primário Lei, NE CCor, OB – Dia Saque Bacen, **Dia Lançamento**, OB, **OB – Tipo** (v6.50), Ação Governo, Fonte Recursos Detalhada, Natureza Despesa Detalhada, **Documento**, Doc – Observação; métrica **Movim. Líquido – Moeda Origem (Item Informação)** (a métrica em R$ não aceita o Dia Lançamento). Chega por e-mail, como os demais (importação automática), ou pelo envio manual.

- **Tipo do documento**: posições 16–17 do número — OB, NS, DF (DARF), DR (DAR), GR (GRU), GP (GPS). Guias = retenções; OB e NS contam pelo favorecido: o do empenho (líquido) ou outro (ISS, trabalhadores na rescisão…). A glosa não aparece (não é liquidada nem paga).
- **Pago ao banco (BB 00.000.000/0001-91, Caixa 00.360.305/0001-04)** (v6.50), pelo **OB – Tipo**: OB Fatura = fatura paga pelo código de barras (energia, água, TIC…), conta como **líquido** ao fornecedor; OB Judicial = **conta vinculada ou depósito judicial** (retido); as demais = "via banco". Sem a coluna (lotes anteriores), pela natureza detalhada do empenho (3.3.90.39.43/44/58 = fatura; 3.3.90.37 = conta vinculada). Gravado só para os pagamentos aos bancos (campo `modo`, no fim da linha: lotes antigos seguem válidos).
- **Ligação com a execução**: empenho + **dia do lançamento** (exata); a soma dos documentos do dia é conferida com o pagamento da execução (pago, restos a pagar pagos, cancelamentos). Na importação de 29/12/2026: 3.788 de 3.788 empenhos e 10.122 de 10.122 pagamentos conferem. Documentos que se anulam no dia (emitido e cancelado) aparecem juntos, sem alerta.
- **Armazenamento** (`modelo/importacao.js · plano`): as partes começam pelas linhas **somadas** por NE × tipo × favorecido × item (`resumo.partesSomadas`, ~6) e seguem com os **documentos um a um**, em ordem de NE (`resumo.cortes` = primeiro NE de cada parte; linhas marcadas com "#"). ~27 partes por importação. Contratos e empenhos leem só as somadas; o detalhe do empenho, só a parte da sua faixa (`Repo.pagDocs`). Cada parte lida fica no navegador (lote importado não muda).
- **Pessoa física**: nem CPF nem nome. Documentos a pessoa física um a um só nos empenhos que pagam também a CNPJ/UG; nos demais, só somados ("PF").
- **Telas**: no **contrato**, "Pagamentos em AAAA" pelos empenhos associados — cartões Pago (bruto), Pago ao contratado (líquido) e Retido e pago a terceiros, a barra das partes e as retenções por guia; na tabela de empenhos do contrato, as colunas **Pago (bruto)** e **Líquido** (v6.50; o Portal fica no detalhe do empenho). No **Panorama Financeiro**, a aba **Pagamentos** (v6.50) e, na Principal, o resumo e o alerta "Pagamentos sem documento" (pago na execução ≠ soma dos documentos). Aviso se execução e documentos estiverem em datas diferentes. No **empenho**, a linha "Pagamentos por documento" na caixa de dados e, na **linha do tempo**, os documentos dentro de cada pagamento (padrão abaixo).
- O relatório **Ordens bancárias** continua (Assistência Estudantil e exportação com CPF).

### 6.4B Compromissos a pagar (v6.51)

Relatório **Compromissos a pagar** (`compromissos`): o que foi liquidado e ainda não foi pago ou recolhido — os compromissos dos documentos hábeis pendentes de realização, de todos os tipos (NP, FL, RP, DT…) e anos. Filtros **DH – Órgão Emitente = 26417**, **DH – Estado = Pendente de realização** e **Compr. – Tipo** com todos os valores (líquido, dedução, encargo…); sem filtro de ano nem de tipo de documento. Linhas: DH – UG Emitente, **DH – Doc. Origem**, Documento Hábil, DH – Situação, Compr. – Tipo Doc. Realização, **Compr. – Tipo**, DH Item – Nota Empenho, DH – Credor, DH – Dia Emissão, DH – Dia Ateste, DH Item – Fonte Recursos Det., DH Item – Natureza Despesa Det., DH – Dia Vencimento, DH – Processo; métrica **Realizável**. Chega por e-mail todo dia (importação automática) ou pelo envio manual.
- **Não usar**: Compr. – Dia Vencimento (o calendário vai só até o dia: somem os compromissos a vencer), Compr. – Credor/Devedor (erro no relatório), DH – Doc. Relacionado (multiplica o Realizável).
- **Leitura** (`modelo/tg-leitor.js · lerCompromissos`): o TG repete cada compromisso, com o valor inteiro, para cada documento de origem (nota fiscal); a leitura junta as linhas que só diferem pela nota — o valor conta uma vez e as notas ficam numa lista (`nfs`). Zeros (já realizados) saem. Dedução e encargo não têm empenho (ficam no documento, não no item): recebem o empenho do documento quando há um só; com vários, a parte de cada empenho na proporção do líquido em aberto (`rateio`, "retenção do documento" na tela). O total sem as repetições bate com o liquidado a pagar das Execuções (31/12/2026: R$ 126,69 mi × R$ 125,64 mi até 30/12).
- **Pessoa física**: CPF mascarado; sem nome e sem documento de origem.
- **Armazenamento**: a fotografia do dia substitui a anterior do mesmo ano; ~2.500 compromissos em 3 partes, lidas uma vez e guardadas no navegador. Os compromissos pagos saem de um dia para o outro sem pedir revisão.
- **Tela** Financeiro → **Compromissos a pagar** (`controle/visao/modelo compromissos.js`): cartões que filtram (vencidos, vencem no dia, próximos 7 dias, retenções e encargos a recolher), vencidos por faixa de atraso, alerta de juros e encargos de mora (DSP97x), grupos (fornecedores, pessoas físicas, retenções, folha, regularizações, pendências de anos anteriores — os dois últimos fora da lista principal), busca pela **nota fiscal** (número inteiro, com ou sem zeros à esquerda), documento hábil, processo, empenho ou credor; empenho com link e contrato ligado; PDF. O vencimento vale para o líquido; retenções e encargos vencem em outra data, que o relatório não traz ("a recolher"). Os vencimentos são contados até o dia da importação.
- **Conferência com as Execuções** (fim da tela): liquidado a pagar × compromissos por empenho; empenhos ligados por retenções divididas são conferidos juntos.
- **Panorama Financeiro**, aba Principal: "Compromissos vencidos" e "Vencem em até 7 dias", que abrem a lista filtrada.

### 6.5 Próximas etapas

- **Fila de não conciliados**: NEs sem ID nem processo reconhecível, para o gestor ligar à demanda; e a tela Execução da demanda passando a mostrar as NEs do SIAFI no lugar do lançamento manual.

---

## 6A. Obras e integração com o ObrasGov

**Fonte.** A API pública do ObrasGov (`https://api-publica.obrasgov.gestao.gov.br/obras`, sem autenticação). As obras vêm pelo **CNPJ do órgão responsável**, definido na configuração da importação (padrão: o do IFPB, 10.783.898/0001-75; o CNPJ é conferido pelos dígitos verificadores e cada importação grava o CNPJ usado; trocar de CNPJ sempre cria nova versão), todas as páginas; para cada obra, a execução física, os contratos, os empenhos e a localização (município do IBGE e o ponto do mapa da obra, que é confiável: a longitude avulsa vem malformada em algumas obras). A data de atualização do ObrasGov vem de `/data-atualizacao`. Campos vazios ficam vazios: nada é estimado.

**Importação.** Feita pela conta do GEDI, no mesmo script da importação do Tesouro Gerencial (`automacao/importacao-automatica/Codigo.js`), com o mesmo modelo do site (`modelo/obras.js`, carregado da versão publicada). Na tela **Integrações → ObrasGov**:
- **Importações**: o histórico (quando, se pela agenda ou a pedido de quem, quantas obras, contratos e empenhos, o que mudou, até quando vão os dados do ObrasGov) e as consultas que falharam;
- **Importação automática**: a configuração (dias, horários — um dia por semana costuma bastar — e o CNPJ consultado), **Importar agora** e as últimas consultas (número de chamadas à API, duração, resultado). Só o administrador altera a configuração e pede a importação;
- **Obras importadas**: as obras como vieram do ObrasGov, com busca, para conferência.

Regras: até 4 chamadas por obra, juntas, com pausa de 0,3 s entre as obras e até 3 tentativas por chamada; se a API falhar ou vier vazia, **nada é gravado** e a importação anterior continua valendo; se nada mudou, a consulta fica registrada, mas não cria nova versão; a importação nova e a anterior guardam as obras, as mais antigas só o resumo. Em cada acionamento do script roda uma importação só: o Tesouro Gerencial tem a vez e as obras ficam para o acionamento seguinte (15 minutos).

**Execução pelo Tesouro Gerencial; ObrasGov como cadastro a manter em dia** (v6.37). O avanço das obras passa a ser acompanhado pelos **contratos** no Tesouro Gerencial (registros do SIAFI, prioridade dos pagamentos): **execução financeira** = executado ÷ (executado + a executar) dos contratos da obra, achados pelo CNPJ do fornecedor e pelo número do contrato informados no ObrasGov (o executado dos anos anteriores entra quando os relatórios "Contratos" desses anos estão importados). O ObrasGov, ferramenta normatizada, continua sendo atualizado, e o GEDI aponta quando a atualização está **devida**: houve execução no contrato depois da última atualização da execução física ou ela passou de 45 dias (`ctAtualizacaoObra`). Também lista os **contratos de obra fora do ObrasGov** (com saldo e sem obra correspondente). Na tela: mapa e cartão pela execução financeira, coluna "Atualização no ObrasGov" (data e motivo), telas "Atualização devida no ObrasGov" e "Contratos de obra fora do ObrasGov", e a **tela da obra** (no lugar do popup), com a curva financeira mês a mês e o ponto da execução física.

**Panorama das Obras** (agrupador Panoramas; quem lê o orçamento e o Leitor do Panorama de Obras). A tela tem três partes:
- **Cards**, sem título: investido nas obras em execução, execução física em valores, pago, **obras em atraso** e obras sem atualização há mais de 45 dias. Obra em atraso é a que tem previsão de término vencida e não foi concluída; o card informa também quantas obras deveriam ser entregues no ano corrente e quantas destas já foram concluídas.
- **Resumo** (os cards) e **Situação**: o filtro (Em execução, que já vem marcado, Paralisadas, Concluídas, Todas) vale para o mapa e para a tabela.
  - O **mapa da Paraíba** mostra os 223 municípios (`assets/js/dados/mapa-pb.js`, malha do IBGE simplificada, baixada só nesta tela) e um marcador por obra: a cor indica a faixa de execução física, o tamanho indica o investimento previsto e o contorno tracejado marca obra paralisada.
  - **Zoom** de 1× a 16×: botões +, − e ⤢ (estado inteiro), duplo clique (Shift + duplo clique afasta), Ctrl + rolagem no cursor e pinça com dois dedos; com zoom, arrastar move o mapa sem abrir a obra. O zoom é mantido ao trocar o filtro. Os marcadores mantêm o tamanho na tela (raio ÷ escala); obras cujos círculos se sobreporiam na escala atual ficam em roda, lado a lado, em volta do ponto comum (`obMapaEspalhar`, recalculado a cada zoom).
  - A **tabela** traz a situação em uma letra (E, P, C, ✓, com o nome completo ao passar o mouse), obra (e há quanto tempo está atrasada), município, investimento previsto, empenhado (soma dos empenhos, com a quantidade), pago (com o percentual do empenhado) e execução física (com a data da atualização).
- **Integrações**, por último.

A tela da obra (v6.37, no lugar do popup) lista cada empenho com o empenhado e o pago.

**Empenhado e pago** não vêm do ObrasGov: a conta do GEDI (no mesmo script) cruza os empenhos de cada obra com os relatórios de **execuções do Tesouro Gerencial** e grava um resumo só com os empenhos das obras (`obras_financeiro/atual`), refeito quando muda a importação das obras ou alguma importação de execuções (inclusive as enviadas à mão), em até 15 minutos; todos os perfis leem esse resumo. O cruzamento vai do ano do empenho mais antigo até o atual — empenhado no ano de emissão; pago no ano de emissão mais os restos a pagar pagos nos anos seguintes. A chave do empenho é UG + gestão (26417) + número; sem a UG no ObrasGov, vale a única UG com aquele número no Tesouro Gerencial (havendo mais de uma, a Reitoria, 158138). Um empenho em mais de uma obra conta em cada obra, mas uma vez só nos totais. Faltando o relatório de execuções de algum desses anos, a tela avisa. **Pagamento** = pago ÷ empenhado. **Em execução** = situação "Em execução" no ObrasGov (paralisadas ficam fora dos cards). **Execução física em valores** = média da execução física ponderada pelo investimento previsto.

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
| **Crédito (do exercício)** | Dotação atualizada: o que o IFPB tem para receber no ano; divide-se em indisponível e disponível |
| **Indisponível** | Crédito que o IFPB não pode usar por restrição externa: contingenciado ou bloqueado (para remanejamento) |
| **Direcionado** | Crédito disponível que já tem destino: pré-empenhado (reservado para licitação ou contratação) ou empenhado |
| **Disponível sem direcionamento** | Crédito disponível que ainda não foi pré-empenhado nem empenhado, na Reitoria ou nos campi |
| **Apropriado** | Liquidado, como no SIAFI; a apropriar = empenhado − liquidado |
| **Crédito de outro órgão (destaque)** | Crédito de fora do orçamento do IFPB (UO diferente de 26417: MEC, FNDE, Saúde…). Fica fora do crédito do exercício mesmo quando a Reitoria o repassa aos campi como provisão |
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

**Módulos e perfis.** O GEDI é organizado em módulos (Planejamento, Orçamento, Financeiro, Assistência Estudantil, Obras, Organização e Pessoal, Indicadores, Análises Estratégicas, Administração). O registro `MODULOS`, em `assets/js/nucleo/config.js`, lista as telas de cada módulo e os perfis que as veem; dele saem o menu lateral, as permissões de tela e a lista de telas. Cada pessoa vê só os módulos que os seus perfis liberam (com vários perfis, a soma deles). Para criar uma tela ou um módulo: acrescente-o em `MODULOS`, crie a `<div id="page-…">` no `index.html` e o código nas três camadas descritas abaixo (arquitetura MVC).

**Exercício (ano) único.** O ano é escolhido na faixa do topo, antes do módulo, e vale para toda a ferramenta: Início (o orçamento), Panorama, Peça Orçamentária, Tesouro Gerencial, Financeiro, Assistência Estudantil e Demandas (que mantém a opção "Todos" no próprio filtro). Nas telas que não dependem do ano, o seletor fica desabilitado. O ano escolhido fica guardado no navegador (`controle/exercicio.js`).

**Projeto gráfico.** Toda orientação de layout passa a valer para todos os componentes de mesmo comportamento ou apresentação.
- **Títulos.** N1 título da tela (`.topbar h1`): Oswald, caixa alta, roxo escuro. Logo abaixo dele, a **trilha** (`.trilha`, criada por `definirTrilha`), só nas telas de detalhe, sempre a partir do módulo (Orçamento › Panorama › …), em letra menor. N2 subtela (`.titulo-n2`): caixa alta, roxo escuro, sobre um fio fino magenta com um trecho grosso no início; o texto vem logo abaixo (`.texto-n2`), na largura do conteúdo. N3 seção (`.ig-h3`; também os títulos de seção dos Cadastros, da execução da demanda e do Painel do Orçamento): roxo escuro, sobre um fio fino coral com um trecho grosso no início. N4 subseção (`.ig-h4`, monoespaçada em caixa alta). Espaços: `--esp-antes-titulo` antes de N2 e N3 e `--esp-apos-fio` do fio até o texto.
- **Faixa do topo.** Exercício, **Módulo** (só o nome do módulo, sem a tela) e Escopo; à direita, só as **iniciais** do usuário: o clique abre o cartão com nome, perfis e **Sair**.
- **Textos clicáveis em tabelas** (`.link-tabela`): na cor dos títulos, em negrito e sublinhados; o link já visitado não muda. Botões de ação das tabelas mantêm o formato próprio.
- **Trilha acima do título** (v6.37.1/6.38): a trilha fica no espaço de cima da tela, antes do título; o título não sai do lugar, com ou sem trilha. No celular, o último item é cortado com reticências. Na trilha do detalhe, o item final é curto (ex.: só o número do contrato).
- **Barra de integrações das telas de lista** (v6.38; `definirBarraIntegracoes`): as tags das fontes dos dados ficam numa barra logo abaixo do título (14 px), e o espaço depois dela é o mesmo de uma tela sem barra. **Só as tags, sem caixa em volta**; as tags, sem borda, nas cores de sempre (verde = importado hoje, laranja = não conferido hoje, lilás = outras). Panoramas e telas de Integrações não usam a barra (têm a sua seção). Nada de faixa de aviso com a descrição da fonte acima da lista.
- **Filtro cumulativo na segunda linha** (v6.38): na faixa de filtros, um campo de vários valores (`htmlCombo` múltiplo) vai sozinho na linha de baixo (`.filter-linha`), para não quebrar o alinhamento da primeira.
- **Legendas dos gráficos mês a mês** (v6.38): embaixo do gráfico, alinhadas à esquerda.
- **Indicador sem título** (v6.38): `htmlIndicador` com `titulo` vazio desenha só a caixa (ex.: o mês a mês no detalhe do contrato).
- **Sem popups** (v6.37): todo detalhamento abre uma **tela nova**, e a **trilha** (`definirTrilha`) guarda o caminho e serve de navegação de volta. Quando a tela de detalhe é aberta a partir de uma lista intermediária (ex.: Obras › Atualização devida no ObrasGov › obra; Orçamento e Finanças › Crédito sem direcionamento › Ação 20RL), a trilha inclui esse passo. Popup fica só para confirmações e formulários.
- **Detalhe de um registro** (v6.37; contrato): caixa de dados (`.caixa.as-resumo`), em seguida **três cartões coloridos** no estilo dos panoramas (`.bento .bt`: verde-água = executado, areia = a executar, lavanda = percentual, com trilho) e o indicador mês a mês. Sem títulos de nível 2.
- **Barra de percentual na célula do valor** (v6.37): quando o percentual se refere a um valor da linha (ex.: executado do contrato), a barra e o percentual vão na mesma célula, abaixo do valor, em vez de uma coluna própria.
- **Chave/valor** (`.chave-valor`): rótulo na cor dos títulos, valor na cor do texto básico.
- **Títulos de nível 1** (v6.32; nome da tela e dos formulários): Oswald 44px em caixa alta, em **preto** `#000000`.
- **Padrão das tabelas** (v6.32; variáveis `--tab-*` em base.css):
  - **barra de ícones** (resumo, olho, filtro): lavanda `#E0E1ED`, resumo em `#243363` 14,5px, ícones em `#32267D`;
  - **barra de filtros** (e o painel do olho): lavanda clara `#EDEEF5`, rótulos 11,5px em caixa alta, campos 14,5px;
  - **cabeçalho:** roxo-noite `#240054`, texto 12px em caixa alta;
  - **linha de destaque** (`tr.linha-destaque`, como a Rede na Base PNP): índigo `#3C3295`, texto branco em negrito;
  - **zebrado:** bege `#FAF6F2`;
  - **linha selecionada** (ao passar o mouse): lavanda `#EDEEF5`;
  - **botões da barra de ícones:** sem borda; o ativo ganha só um fundo claro;
  - **linha de total** (`tfoot`): lavanda `#E0E1ED`, texto `#240054` extra-negrito, com linha de 2px em cima;
  - **links de detalhamento** (`.link-tabela`): azul-marinho `#243363` em negrito, sem sublinhado; ao passar o mouse, `#3484AD` e sublinhado;
  - **borda do cartão:** `#D9DAE8`;
  - **fontes:** células 15,5px; códigos e links 14,5px (mono).
  - **alinhamento:** índices e percentuais (RAP, IEA, percentuais legais) centralizados (`td.num-ind`); valores em reais e quantidades à direita (`.num`); texto à esquerda.
- **Caixa de dados** (`.caixa.as-resumo`, v6.30.1; detalhe do empenho e resumo da associação de benefícios): fundo bege, rótulos no estilo dos formulários (caixa alta, **12,5px**, na cor dos rótulos dos forms) e valores em **16,5px** na cor do texto básico; complementos (CNPJ, nome da natureza) em cinza. É o padrão do GEDI para mostrar os dados de um registro.
- **Paleta dos gráficos** (`--gf1` a `--gf8`, em `base.css`): mescla de verdes acinzentados com amarelo, roxo e rosa, do mais escuro ao mais claro. Vale para treemaps, gráficos e barras de percentual; nas barras, verde = parte feita (`--gf-ok`) e amarelo = parte que falta (`--gf-falta`).
- **Treemap** (`htmlTreemap` em `visao/comum.js`): blocos proporcionais aos valores, clicáveis para filtrar, com tabela oculta para leitores de tela.
- **Nomes das ações** (`capitalizarNome`): só as iniciais em maiúscula, menos preposições e artigos; siglas mantidas e acentos comuns devolvidos (o SIAFI grava sem acento).
- **Tags** (`.ig-chip`): sem marcador, em tons suaves — verde = em dia/ok, laranja = atenção/atrasado, lilás = neutro.
- **Espaço antes do título** (v6.27): 48 px do topo da área principal até o título de nível 1 (32 px no celular), nas telas e nos formulários.
- **Espaço depois do título** (v6.21): entre o título da tela (ou a trilha, quando há) e o primeiro componente, 40 px — o primeiro componente não soma margem própria; nos formulários, o mesmo espaço entre o topo e o cartão.
- **Texto sobre o conteúdo da tabela** (v6.21): contagens e totais que descrevem a tabela (`.result-count`, ex.: "25 grupo(s) de observação · 924 pagamento(s) a associar") na cor do título.
- **Seletor de visões** (v6.21): o mesmo das Demandas (`.seg` / `.seg-b.ativa`, contagem em `.n`), em toda troca de lista na mesma tela. Itens com 34 px de altura (v6.47; antes 40 px): menos espaço em cima e embaixo. **Estilo das abas** (v6.47, seletor das telas e caixa dos panoramas): caixa e itens arredondados (pílula, como o seletor Tabela | Treemap), sem borda, fundo creme (`--abas-fundo: #F6F2EF`) e uma linha fina entre os itens (`--abas-linha`; vertical no seletor, horizontal na caixa dos panoramas), que some ao lado da aba ativa; a ativa em roxo do GEDI.
- **Níveis de navegação** (v6.24): abas só num nível, no seletor `.seg` (o das Demandas); dentro do indicador, Gráfico | Tabela. Quando o conteúdo pede mais abas, ele vira uma tela própria.
- **Indicador com gráfico e tabela** (v6.24): todo indicador traz as duas formas de ver os mesmos números — título (N2 ou N3) fora, e na caixa a descrição e o seletor Gráfico | Tabela no alto (`htmlIndicador`, `novoGrafico` em `visao/comum.js`).
- **Gráficos arredondados** (v6.24): linhas com pontos de contorno branco, barras com cantos de 6–8 px, grade tracejada clara, legenda em círculos, eixo em "R$ 25 mi". Estágios da execução com cores próprias (`base.css`): linhas `--ex-credito` azul, `--ex-empenhado` verde, `--ex-liquidado` laranja, `--ex-pago` amarelo; composição `--cp-pago` verde, `--cp-liquidado` laranja, `--cp-empenhado` azul, `--cp-saldo` cinza.
- **Fundo e caixas de conteúdo** (v6.24): a área principal é **branca**; o bege (`--bg`) passou a ser o fundo das **caixas de conteúdo** (`.caixa`: cantos de 18 px, sem borda). Os títulos N1, N2 e N3 continuam como antes (com os fios) e ficam fora; todo o conteúdo de um título N2 ou N3 vai na caixa logo abaixo dele. Gráficos e barras ficam direto no fundo da caixa; cartões e tabelas continuam brancos dentro dela. Nível 3 só existe depois de um nível 2. O agrupamento é automático (`nucleo/caixas.js`: tudo o que vem depois de um título, até o próximo título, entra na caixa; as notas `.ig-nota` do fim ficam fora; telas que montam a sua caixa ficam como estão; popups, formulários e cartões não entram).
- **Panoramas em painel único** (v6.24; primeiro, o da Assistência Estudantil): abaixo do título da tela, uma caixa bege com uma grade de **blocos** brancos de tamanhos diferentes (`.bento` / `.bt`, 12 colunas; 6 abaixo de 1180 px; 1 no celular), cantos de 22 px, sem borda, com sombra suave. Cada bloco: título curto à esquerda e, à direita, a base do número ("% do crédito pago"). Elementos: medidor em meia-lua de blocos arredondados, anel com arco e pontos (bloco escuro no roxo do GEDI para o destaque), barras de composição, linhas suaves, blocos por unidade na cor da faixa, colunas arredondadas (a maior cheia, as demais listradas), barras finas. Etiquetas de percentual na cor da faixa. Os valores completos aparecem ao passar o mouse.
- **Filtros em mais de uma linha** (v6.39.1): campos alinhados pelo topo (`.tb-cartao .filter-bar{align-items:flex-start}`). Filtros de panorama com várias escolhas usam `htmlCombo` múltiplo (digitável, com chips).
- **Nomes de classe em SVG** (v6.39.4): elementos de SVG não usam classes de componentes de HTML (`.seg`, `.tag`, `.chip`…), porque as regras desses componentes (largura, padding, borda) se aplicam também a eles. O medidor usa `md-seg`.
- **Execuções e Empenhos** (v6.39.3): o filtro Ação é cumulativo (`IG.ex.acao` é uma lista; `igAcaoEm` aceita lista ou código solto, para os atalhos que abrem a tela com uma ação).
- **Título do detalhe** (v6.41): o título da tela passa a ser o do item aberto ("Empenho 2026NE000043", "Contrato 28/2023") — `definirTrilha` com `titulo` no último item; com `link`, um link discreto (14px, cor `--c2`, sem negrito) ao lado direito do título, alinhado pela base do texto (`.titulo-linha`), como "Portal da Transparência ↗" (v6.42.2); não muda o espaço depois do título e, em tela estreita, desce para a linha de baixo. Ao voltar, o título da tela.
- **Documento do favorecido** (v6.41): campo próprio com o rótulo do tipo (CNPJ formatado, UG favorecida). Sem documento a mostrar (pessoa física, cujo CPF não é guardado), não há o campo, e o favorecido ocupa o espaço. Natureza como "44905191 - Obras em Andamento", na mesma cor.
- **Linha do tempo do empenho** (v6.41): do mais recente para o mais antigo; os acumulados de cada linha continuam calculados em ordem cronológica.
- **Caixas de dados** (v6.42, `htmlCaixaDados` em `nucleo/caixas.js`): os detalhes de uma entidade (contrato, empenho, fornecedor, pagamentos de Benefícios, obra, RAPP) na caixa bege, no layout das Demandas — "RÓTULO: valor", um por linha, pares unidos por "·"; rótulo em mono 12px no magenta suave `#9A5487`, valor em **15,5px (o das tabelas, padrão de todo o GEDI)**. Com **acordeão** (padrão; opcional por caixa): seta no canto superior direito; fechada, só o título ("Dados do empenho") e a seta; vem aberta e continua fechada nos redesenhos da mesma tela.
- **Caixas de dados lado a lado** (v6.42.1): uma linha pode ter pares rótulo/valor lado a lado (`linhas: [[rot, val], [rot, val]]`, `.campo-linha`, quebra quando não cabe). Nas caixas com acordeão, uma coluna à direita fica reservada à seta (`padding-right:44px`): nenhum rótulo ou valor entra nela, e a seta fica sempre no mesmo lugar.
- **Organização dos panoramas** (v6.47): **sem títulos de nível 2** separando os blocos. Com um tema só, ou poucos blocos, **tudo junto** num bento. Quando crescer (vários temas, ou temas com muitos blocos), **abas numa caixa à direita** dos blocos (`.pf-layout`, `.pf-nav`): texto sem ícones, itens compactos (8 px em cima e embaixo), a caixa só com a altura dos itens, a aba ativa em roxo do GEDI, acompanhando a rolagem; no celular, em cima, lado a lado. Sempre com a aba **Principal** primeiro: os blocos **sensíveis** (alertas) ficam nela — e só nela — e cada tema tem um resumo que abre a aba dele. Cada bloco diz o tema no próprio título ("RAP…", "Contratos…"). **Desdobramentos** de um panorama têm **título próprio e curto** (ex.: "RAP Parados", "Contratos"), via `definirTrilha` com `titulo`. Cartões com `panBt({ …, fn })` abrem o desdobramento pela função do panorama (`panIr`, `pfIr`).
- **Dicas (tooltips)** (v6.46, `nucleo/dica.js`): padrão do GEDI em todo o site, no lugar da dica nativa do navegador: fundo grafite (#2A2130), texto branco, fonte simples (sem negrito), 13px, cantos de 8px, sombra suave e seta para o gatilho. Vale para qualquer elemento com `title`, sem mudar as telas (o `title` fica vazio só enquanto a dica está aberta). Aparece com o mouse parado (~0,35 s) ou ao focar pelo teclado; some ao sair, clicar, rolar, redimensionar ou com Esc. **Sempre inteira na tela**: perto das bordas, desloca-se para o centro (a seta continua no gatilho); sem espaço em cima, vai para baixo. Em telas de toque não há dica (não existe "passar o mouse").
- **Imprimir em PDF** (v6.44, `nucleo/pdf.js` e `data-imprimir` na caixa de filtros): o ícone de impressora no cabeçalho do cartão da tabela, entre Visualizar e Filtro, chama a função da tela, que monta o PDF com `gerarPdfTabela` — no navegador, sem servidor (jsPDF + AutoTable, do jsDelivr, baixados no primeiro uso): A4 paisagem, cabeçalho (GEDI · IFPB, título, linhas de contexto, data e hora; a logo `assets/img/ifpb-logo-vertical.png` à direita), filtros, tabela com todos os registros dos filtros (sem paginação), linha de total e "Página x de y". Mesmas colunas da tela; zero como "-". `data-imprimir-off="dica"` desabilita o botão. **Ordem dos registros** (v6.45, `escolherOrdemPdf` e `ordenarPorCriterios`): antes de gerar, um diálogo com até 4 critérios em cascata (campo + crescente/decrescente; valores começam decrescentes, textos crescentes; um campo por critério); sem critério, a ordem da tela. A última escolha de cada tabela volta preenchida na impressão seguinte (enquanto a página está aberta), e o cabeçalho do PDF diz a ordem usada. Nada de CPF em PDF sem as regras da exportação com código.
- **Valores em tabela sem "R$"** (v6.44, Empenhos): quando a tabela só tem valores em reais, o "R$" sai das células (`igNumCel`); o PDF diz "valores em R$".
- **Seleção múltipla com caixas de marcar** (v6.43, `htmlSelecaoMultipla` em `nucleo/formularios.js`): fechada, igual a uma caixa de seleção comum (altura, borda, seta), com o escolhido em texto curto ("2, 3, 6, 7, 8"; nada = "Todos"); aberta, as opções com caixas de marcar e os atalhos Marcar todos · Desmarcar todos. A escolha vale ao fechar (uma redesenhada só). A escolha padrão da tela (`padrao`) não conta no número do botão Filtro. Para listas curtas; listas longas continuam na caixa digitável (`htmlCombo`). Opções podem ter `chip`, o texto curto mostrado (também nos chips do `htmlCombo`).
- **Caixas de dados em duas colunas** (v6.42.2): com linhas de pares, a caixa vira uma grade de duas colunas (`.cx-2col`, subgrid): o 2º par de todas as linhas começa no mesmo ponto. A 1ª coluna tem a largura do maior 1º par (até 60%). As linhas de pares vêm **primeiro**; depois, as de um campo só, na largura toda. Cada par é um dado (ex.: "Unidade executora" e "Tipo" separados). No celular (até 760px) e nos popups, uma coluna.
- **Espaço antes do título de nível 1** (v6.42.2): 40px (antes 48px) nas telas e formulários; no celular, 24px. A trilha fica no mesmo lugar (2px acima do título).
- **Coluna Ações centralizada** (v6.42.2): na tabela de empenhos do contrato, o grupo de botões (`.linha-acoes`, que por padrão fica à direita) é centralizado.
- **Confirmação obrigatória** (v6.42.1): toda ação que grava dados, disparada de uma tela que não é visivelmente um formulário, abre um popup de confirmação (`confirmarGedi` ou `htmlBotaoConfirmar`, em `nucleo/acoes.js`). O `confirm()` do navegador não é usado. Popups servem a confirmações e menus de ações; a navegação continua em telas próprias.
- **Popups** (v6.42.1, `abrirDialogo`): título em mono, pergunta em destaque, dados numa caixa com rótulo **acima** do valor, e botões **lado a lado** como no rodapé dos formulários — Cancelar/Fechar primeiro, a ação principal por último; textos curtos nos botões (a pergunta explica). Esc e o fundo fecham. No celular em pé (até 560px): preso embaixo, dentro da tela, botões na largura toda, empilhados com a ação principal em cima.
- **Ações nas tabelas** (v6.42.1, `htmlAcoesLinha`): a coluna de ações tem sempre título ("Ações"), é a **primeira** da tabela quando concentra as decisões (empenhos do contrato), só com a largura do título e o conteúdo centralizado. Uma ação: o botão dela. Mais de uma: o ícone ⋯ (`.acoes-ic`, sem borda, como o ícone de filtro), que abre o popup com as ações em texto. Abaixo da tabela, só a legenda dos ícones.
- **Ícones de RAP** (v6.42.1): empenho do exercício, seta para baixo em fundo azul (`.emp-ico.ex`); restos a pagar, seta circular para a esquerda em fundo laranja (`.emp-ico.rap`).
- **Ícones do menu** (v6.42.1): no mesmo agrupador, cada tela tem um ícone diferente; o console avisa quando um ícone se repete.
- **Natureza da despesa** (v6.42): sempre com esse nome, e o código sempre com pontos (`formatarNatureza`: 3.3.90.39.41; 6 dígitos: 3.3.90.39), seguido do nome com hífen ("3.3.90.37.03 - Vigilância ostensiva"). Guardado sem pontos. (Em Demandas, "Natureza" é Custeio/Investimento: conceito diferente — ver REQUISITOS.)
- **Título N2** (v6.42): o fio fino de um canto a outro no magenta suave `#9A5487`; o trecho grosso do início continua `--c2`. `h2.titulo-n2.sem-caixa`: o conteúdo fica direto na seção, sem a caixa de conteúdo automática.
- **Barra aninhada do empenho** (v6.42): no detalhe, empenhado (cinza) ⊃ liquidado (azul) ⊃ pago (verde), cores do PNP, com valores e % abaixo; em restos a pagar, o total é inscrito − cancelado.
- **Caixas de envio de arquivo** (v6.40.1): `.ig-soltar` ocupa toda a largura do conteúdo; o respiro de 18px fica entre as abas e a caixa (`.ig-cab` no Tesouro Gerencial, `.cg-abas` no ContratosGov), não dentro de um painel.
- **Lista dos filtros digitáveis** (v6.39.2): o `.tb-cartao` corta o conteúdo (`overflow:hidden`, para os cantos redondos); enquanto um combo está aberto (`aria-expanded="true"`), o cartão passa a `overflow:visible` e fica por cima do que vem abaixo.
- **Valores × percentuais nas tabelas** (v6.39.1): uma informação por célula. Quando a tabela tem as duas leituras, um ícone **%** sem borda (`acoesTabela` de `htmlIndicador`, `.ind-pct`) fica ao lado de Gráfico | Tabela, só no modo tabela; os títulos dizem a base ("% do empenhado"). Tabelas não levam marcadores de cor.
- **Panorama de Orçamento e Finanças** (v6.39): cartões no mesmo padrão (`panBt`: valor grande em "R$ x mi", valor completo na dica; cor por papel: crédito em roxo, disponível em verde, sem direcionamento escuro, alerta em rosa claro, empenhos em azul). **Barras aninhadas** (empenhado ⊃ liquidado ⊃ pago) seguem as barras em pílula do PNP (`.pnp-uni-grade`: nome e valor em cima, barra de 14 px), com as cores do PNP (cinza, azul, verde); gráficos de linha seguem "Oferta e procura". Ao lado de Gráfico | Tabela não há texto descritivo. Categorias têm cor fixa (`empCorCat`) em qualquer filtro.
  - v6.26: nos panoramas, **sem a caixa bege** — os blocos ficam direto no fundo branco, com sombra. A maioria é branca; alguns em cor para destaque: **Execução do crédito** no fundo da faixa do % empenhado (laranja, amarelo, verde-claro, verde; textos brancos no laranja e no verde, escuros no amarelo e no verde-claro; o medidor em tons de branco), **Pago do crédito** em roxo escuro, **Estudantes atendidos** em azul (degradê), **Associado a benefício** em coral suave, **Em que se gasta** em magenta sólido (`--c2`, #8E1774; v6.26.1), com as barras em tons de branco (a maior cheia; as demais listradas).
- **Escala de faixas de execução** (v6.24): laranja abaixo de 50%, amarelo de 50% a 75%, verde-claro de 75% a 90%, verde de 90% em diante (`AS_FAIXAS`, `faixaExecucao`). Crédito em azul.
- **Mês de referência** (v6.23): dois campos de seleção lado a lado — o mês por extenso, em português, e o ano —, nunca o `input type=month` (que aparece no idioma do navegador). Campos de escolha com muitas opções usam o campo com busca (`htmlCombo`).
- **Formulário largo** (v6.21): formulários com tabela (ex.: associar pagamentos) usam a largura toda (`abrirFormModal({ largo: true })`); os demais ficam em 1.100 px. Tabelas com caixas de marcar ordenam pelas colunas com `.ordena-com-marcas`.
- **Dados pessoais na tela** (v6.20): CPF sempre mascarado (`***.456.789-**`, `mascararCPF`), sem negrito, em fonte de números tabulares e sem quebra; exportação com o documento completo só por um passo de confirmação em duas etapas no próprio formulário (enviar código → digitar código), nunca por botão direto.
- **Resumos lado a lado não**: tabelas de resumo (por mês, por ação) ficam uma abaixo da outra, na largura do conteúdo, para que nenhuma coluna de valor seja cortada.
- **Etiquetas das integrações** (seção Integrações dos Panoramas e do Início, sempre a **última** seção da tela): uma regra só (`situacaoDaFonte` em `modelo/integracoes.js`, `tagFonte`/`htmlTagFonte` em `visao/comum.js`). Verde = fonte conferida hoje (importação nova, ou arquivo idêntico/consulta sem mudanças, que grava `conferidoEm` na importação vigente e leva a data da etiqueta até o dia da conferência); laranja = conferida em outro dia ou sem importação; lilás = neutro (Peça).
- **Popups e cartões** (`.pan-pop-card`, também o cartão do usuário): cantos arredondados, cabeçalho em fundo claro com o título, corpo em chave/valor e o botão principal à direita.
- **Caixas de seleção:** a mesma seta, à mesma distância da borda direita (`--sel-seta-dir`), com o texto parando antes dela (`--sel-pad-dir`), em todos os selects.
- **Menu lateral:** mais espaço antes de cada agrupador e menos entre os itens do mesmo agrupador. Dentro de cada agrupador, telas em ordem alfabética, com Panorama e painéis primeiro. A seta de rolar fica numa faixa própria, abaixo do fim do menu.
- **Textos importados** (v6.22): nomes e textos das integrações que chegam em CAIXA ALTA aparecem com inicial maiúscula (`capitalizarLinhasTG`, `capitalizarObra` em `nucleo/utils.js`, sobre `capitalizarNome` de `visao/comum.js`: ligações em minúsculas, siglas mantidas, acentos comuns devolvidos). Só a exibição: gravação, conferência e exportações usam o texto da origem.
- **Cartão das tabelas** (v6.21, estrutura base das listas; `nucleo/filtros.js`, montado sozinho a partir de `.filter-bar` + `.result-count` + `.panel`/`.tabela-wrap` + `.tb-rodape`): um cartão branco com, de cima para baixo, (1) **cabeçalho** — à esquerda o resumo do conteúdo (`.result-count`, ex.: "25 grupos de observação · 924 pagamentos a associar", na cor das notas, #5E5160); à direita, o botão só com ícone **Filtro** (v6.27: três trilhos com botões deslizantes; com selo do número de filtros em uso; destacado com a faixa aberta); os filtros em uso não são descritos no cabeçalho (v6.30.1): só o número no botão, e a lista na dica dele; (2) **faixa de filtros** (fundo #F6F2EF) com os campos no estilo dos formulários (rótulo em caixa alta na cor do título, campo branco de 44 px), com a mesma borda magenta no foco (v6.27.1), dividindo a largura toda, e o link **Limpar filtros** no fim; começa oculta, a menos que já haja filtro em uso; (3) a **tabela**, com a linha de títulos de sempre (roxa, caixa alta) e **zebrada** (v6.30: todas as tabelas do GEDI são zebradas, também dentro do cartão; quando a busca esconde linhas, a zebra segue as linhas à vista); **painel de resumo** (v6.30, opcional): uma faixa com `data-painel="id"` ganha o botão **olho** ao lado do Filtro, que abre e fecha, entre os filtros e a tabela, o elemento com esse id (cards de resumo, no mesmo fundo #F6F2EF da faixa de filtros); começa fechado e fica desabilitado quando a tela não desenha o resumo; (4) **rodapé** paginado à direita ("1 – 25 de 924 ‹ ›", `htmlRodapePaginado`), quando a lista tem páginas. **Paginação** (v6.38): 25 linhas por página em todo o GEDI (antes, 50). Telas com paginação própria (Pagamentos, Benefícios) usam `PAG_POR_PAGINA = 25`; as demais tabelas com mais de 25 linhas são paginadas sozinhas por `nucleo/paginacao.js` (a busca volta à primeira página; linhas de total ficam sempre visíveis). Não são paginadas: tabelas em formulários e popups, as de edição (com campos), a tabela dinâmica da Peça, a árvore da Estrutura e as marcadas com `.sem-paginacao`. A **busca** (v6.23) é o primeiro campo da faixa de filtros, em largura dobrada: se a tela tem um campo próprio com id terminado em `Busca`, é ele (busca em todos os dados, não só na página aberta); senão, o cartão acrescenta um campo **Buscar** que esconde as linhas da tabela sem o texto. Se a tela redesenha enquanto se digita, o foco e o cursor voltam ao campo. Filtros que aceitam mais de um valor usam a caixa com etiquetas (`htmlCombo` múltiplo). Caixas que não são filtros levam `.filtro-fixo`. Filtros, busca e exercício valem durante a sessão na tela e voltam ao padrão ao sair.
- **Tabelas ordenáveis** (`nucleo/ordenacao.js`): o título de cada coluna ordena a tabela pelo conteúdo (números em R$ e %, datas dd/mm/aaaa, textos sem diferenciar acentos); crescente/decrescente/original, seta só na coluna ordenada, linha de total no fim. Vale para toda tabela de lista simples; ficam de fora as com campos de edição, linhas de detalhe (colspan/rowspan), mais de um corpo ou `.sem-ordenacao`. Listas de unidades começam em ordem alfabética. **Listas paginadas** (v6.53): `data-ordenar="função"` na tabela passa o título da coluna clicada para a tela, que ordena a lista filtrada inteira antes de paginar; `data-ordem="título|1"` (ou `-1`) marca a coluna atual (ex.: Compromissos a pagar, `cpOrdenar`). **Trilha** (v6.53): `definirTrilha` põe a barra da trilha antes do `.topbar`; ela fica presa abaixo da faixa do topo (`--faixa-altura`, medida por `alturaDaFaixa`).
- **Telas sem descrição**: depois do título (N1) não há texto de descrição; o que explica a tela fica nas notas ao pé ou em Perguntas frequentes.
- **Avisos sobre os dados da tela** (`.aviso-box`, como em Cadastros): no topo do conteúdo, antes dos filtros — fonte e data dos dados, peça usada, pendências (amarelo quando pede atenção; `.discreto` quando só informa), sem negrito em parte do texto.
- **Tabelas** (`tables.css`): células em **15,5px** em todas as tabelas; **sem bordas** (nem entre colunas, nem no cabeçalho, que pinta a linha inteira); cada célula mostra um dado só — detalhes e resumos não ficam embaixo do valor na mesma célula (já aplicado no Balanço; as demais tabelas seguem nas próximas revisões).
- **Nome das unidades** (`nomeUnidadeCurto` em `nucleo/utils.js`; `nomeDaUG`/`nomeDaUGR` em `data/assinaturas.js` para os relatórios do Tesouro Gerencial): em todas as tabelas, o nome curto do cadastro — "Areia", nunca "Campus Areia", "Campus Avançado …", "IFPB - …" ou "UGR - Campus …".
- **Detalhes nos formulários** (`.form-pagina .modal-dl`, ex.: detalhe da demanda): o conteúdo fica direto na caixa branca do formulário, em "Rótulo: valor", sem caixa dentro da caixa.
- Links dos cards em itálico, na cor de destaque. Tabelas com cantos retos. Descrições usam toda a largura do conteúdo. Avisos que dependem das importações ficam nas tags, não em caixas de mensagem.

**Arquitetura MVC (regra para todo o desenvolvimento).** Cada tela é dividida em três camadas, cada uma num arquivo e numa pasta:

| Camada | Pasta | O que faz | O que não faz |
|---|---|---|---|
| **Modelo** | `assets/js/data/` (banco, dados ao vivo, permissões) e `assets/js/modelo/` (regras e cálculos) | lê e grava pelo `repo.js`; calcula saldos, conferências, atribuições; recebe dados e devolve dados | não monta HTML, não lê a tela, não guarda o estado da tela |
| **Visão** | `assets/js/visao/` | transforma os dados já calculados em HTML (funções `html…`) e desenha gráficos | não grava, não calcula regra de negócio, não altera estado; os cliques só chamam funções do controle |
| **Controle** | `assets/js/controle/` | guarda o estado da tela (aba, exercício, filtros, edição), carrega os dados, chama o modelo, entrega à visão e responde aos cliques | não escreve HTML extenso nem repete cálculos do modelo |

No `index.html` os arquivos carregam nessa ordem: dados → modelo → visão → controle. Assim, trocar de ambiente (outro banco, um servidor próprio, outro framework de tela) mexe numa camada só: o banco fica em `repo.js`; as regras do `modelo/` rodam também fora do navegador (o leitor do Tesouro Gerencial já é testado em Node e servirá à leitura automática por e-mail); a tela pode ser refeita sem tocar nos cálculos. Já seguem o padrão: Integrações (Tesouro Gerencial e ObrasGov), Panorama, Peça Orçamentária, Obras e Início. As demais telas, ainda em `assets/js/modulos/`, passam para as três camadas nas próximas versões: primeiro Demandas, Receitas e Transferências; depois Administração e as demais. Código novo já nasce nas três camadas.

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
assets/js/modelo/                  regras e cálculos (sem tela): tg-leitor.js (leitura dos relatórios), integracoes.js, panorama.js, peca.js, obras.js
assets/js/visao/                   HTML de cada tela: comum.js (formatação), integracoes.js, integracoes-como.js, panorama.js, peca.js, obras.js (Obras, ObrasGov e Início)
assets/js/controle/                estado da tela e eventos: integracoes.js, panorama.js, peca.js, obras.js
assets/js/dados/                   dados fixos baixados sob demanda: mapa-pb.js (municípios da Paraíba, IBGE)
assets/js/modulos/                 telas ainda não separadas em camadas (migração em andamento)
  orcamento/                       despesas.js, orcamento.js (painel, receitas, transferências), formacao-orcamento.js…
  pessoal/                         estrutura-organizacional.js, funcoes-gratificadas.js
  analises/                        análise dos pares e simuladores (ocultos no menu; mantidos para retomada, com os documentos de dados_estaticos que leem)
  administracao/                   administracao.js (cadastros, usuários), auditoria.js (#auditoria); Leituras do banco em modelo/visao/controle `leituras.js` (v6.31)
  pnp                              modelo/visao/controle `pnp.js` (v6.32): Integrações → Plataforma Nilo Peçanha, Indicadores → Panorama PNP e Indicadores → Base MDO
  ajuda/                           perguntas.js (conteúdo das perguntas frequentes), ajuda.js (tela)
```

**Coleções do Firestore**: `usuarios`, `unidades`, `origens`, `acoes`, `posicoes`, `financiadores`, `receitas` (só leitura desde a v6.20), `transferencias`, `despesas`, `ids`, `contadores`, `historico`, `dados_estaticos`, `tg_meta` (v6.31), `uso_leituras` (v6.31), `pnp` (v6.32: índice das importações da PNP), `pnp_anos` (v6.32: um documento por ano, só IFPB e somas por instituição), `pnp_rapp` (v6.32: RAPP registrada por ano, com quem cadastrou e editou), `tg_lotes`, `pag_privado` (CPF completo das OBs; nenhum navegador lê), `assist_assoc` (v6.28: OB → benefício e mês de referência, em blocos; `assist_associacoes`, um documento por OB, é o formato antigo, só leitura até a conversão), `config` (Configurações), `exportacoes` (registro das exportações com CPF completo).

**Economia da cota do Firebase** (v6.28). O plano gratuito do Firestore limita leituras e gravações por dia (50 mil e 20 mil), contadas por documento. Por isso:
- **Associações da assistência em blocos.** `assist_assoc/{ano}` é o índice, com a versão de cada bloco. `assist_assoc/{ano}/blocos/{UG+gestão}_{faixa}` guarda um mapa OB → `{ beneficio, mesRef, associadoPor, associadoEm }`. O bloco de uma OB é a UG e a gestão emitente mais a faixa de 500 do número sequencial (`blocoDaOB`). Assim, OBs pagas juntas caem no mesmo bloco: associar um grupo grava os poucos blocos tocados mais o índice, e cada gravação sobe a versão do bloco.
- **Leitura pelo que mudou.** Abrir a Assistência lê o índice (1 leitura) e só os blocos com versão nova. Os blocos ficam guardados no navegador (`nucleo/cache-local.js`, IndexedDB "gedi-cache"). Exemplo nos testes: 210 associações custavam 215 leituras por abertura; agora a primeira custa 24, e as seguintes, 1.
- **Quando o guardado no navegador é apagado:** ao sair, ao fim da sessão (30 minutos sem uso ou 8 horas), quando outra conta entra, quando o GEDI abre sem sessão e, no login, se o guardado é de outra pessoa, de outros perfis, de outro formato ou tem mais de 8 horas. É o mesmo que a pessoa vê na tela (CPF mascarado); `pag_privado` nunca é lido no navegador.
- **Num banco relacional (ex.: Postgres):** os blocos viram a tabela `assist_associacoes(ob PK, ano, beneficio, mes_ref, associado_por, associado_em)`. A conversão lê os mapas dos blocos e grava uma linha por OB. Só mudam `data/repo.js` e o trecho correspondente do `Codigo.js`; o controle por versão pode continuar, com a data de atualização.
- **Conversão do formato antigo:** `ferramentas/converter-associacoes-blocos.js` (Cloud Shell, firebase-admin). Pode rodar de novo sem duplicar, tem a opção `--conferir` e, depois de conferido, `--apagar-antigo`.
- **Linhas das importações guardadas** (v6.30): as partes de `tg_lotes` (imutáveis) ficam no navegador durante a sessão, menos as das ordens bancárias (têm nomes de pessoas).
- **Lista das importações guardada** (v6.31): toda gravação em `tg_lotes` (navegador e Apps Script) sobe `tg_meta/lotes.versao` na mesma gravação. Ao abrir, o GEDI lê esse documento (1 leitura) e só relê a lista quando a versão mudou. Descartar as linhas antigas apaga as partes pelos nomes, sem lê-las antes.
- **Resumo financeiro das obras** (v6.31): o Apps Script roda a cada 15 minutos e, antes, listava todas as importações a cada vez. Agora faz uma prévia de 3 leituras (o resumo, `tg_meta/lotes` e o estado das obras) e só refaz o cálculo quando algo mudou. Dentro de uma execução, a lista das importações é lida uma vez e relida só depois de gravar.
- **Base PNP** (v6.32): a tela lê o índice `pnp/indice` (1 leitura) e guarda cada ano e as RAPPs no navegador pela versão do índice; reabrir custa 1 leitura. A importação grava um documento por ano.
- **Leituras do banco** (v6.31, Administração → Leituras do banco, só o administrador): `nucleo/leituras.js` conta, em cada navegador, os documentos lidos por coleção e pela tela aberta, e envia a soma a cada 5 minutos para `uso_leituras/{AAAA-MM-DD}_{e-mail}` (só contagens; cada um grava só o seu). A importação automática registra as dela no mesmo formato (tela "Importação automática"). A tela soma hoje, ontem ou os últimos 7 dias por coleção, tela e pessoa.

**Versão e cache**: cada publicação tem um número (`window.GEDI_VERSAO` no `index.html` e `versao.json`). Todos os arquivos são pedidos com `?v=<versão>`, e a página recarrega sozinha se o `versao.json` indicar uma versão mais nova. Para marcar uma versão nova: `python3 ferramentas/nova-versao.py 5.6`.

**Trocar de banco de dados**: reescreva só `assets/js/data/repo.js`, mantendo as funções e o formato dos objetos.

**Correlações diretas, sem palavras-chave** (v6.39, princípio do projeto). Para classificar ou ligar registros, o GEDI usa sempre os campos padronizados das fontes (ação, natureza da despesa, CNPJ + UG, número do documento), nunca palavras de textos livres (descrição, objeto, observação), que dependem de como cada um escreve. Quando a correlação direta não existe e só sobra uma classificação aproximada, ela aparece como **sugestão a confirmar** pelo usuário, nunca como dado certo. Exemplo: as categorias dos Empenhos do exercício (ação da assistência e natureza da despesa, tabela única `EMP_NATUREZAS`). A classificação dos contratos ainda usa palavras para desempatar e vai migrar (REQUISITOS.md).

**Desempenho, qualquer que seja o banco** (v6.31, princípio do projeto). As economias não dependem do Firestore: são regras de acesso a dados que valem também para um Postgres (ou outro SGBD) atrás de uma API, e ficam em `repo.js`, que é o que se troca.
- **Ler pelo que mudou.** Coleções que mudam pouco têm um marcador de versão (`tg_meta/lotes`, o índice `assist_assoc/{ano}`). O navegador guarda a lista e só a relê quando o marcador muda. No Postgres, o marcador é uma linha numa tabela `versoes(chave, versao, atualizado_em)`, atualizada por gatilho (`trigger`) ou na mesma transação da gravação; a API responde `304`/"sem mudança" quando a versão é a mesma.
- **Agrupar o que é lido junto.** Associações em blocos, linhas das importações em partes de até 1.000: menos idas ao banco. No Postgres, isso corresponde a consultas por faixa com índice (`WHERE ano = ? AND ob BETWEEN …`) e paginação, em vez de uma consulta por registro.
- **O que não muda fica no navegador durante a sessão.** As linhas das importações e a lista delas, apagadas pelas regras de sessão de sempre. Isso vale para qualquer banco, porque evita tráfego e trabalho do servidor.
- **Prévia barata antes do trabalho caro.** A automação confere 2 ou 3 marcadores antes de recalcular. No Postgres, é a mesma comparação de versão antes de uma consulta agregada pesada.
- **Medir.** A tela Leituras do banco mostra onde está o gasto. No Postgres, o equivalente é contar as chamadas na API (por rota e por tela) e usar `pg_stat_statements` no servidor.
- **Gravar o mínimo.** Incrementos e mesclas (só os campos que mudam), gravações em grupos limitados por tamanho, e apagar pelo nome, sem ler antes.

**Fontes de dados ainda em planilha**: Formação do Orçamento ("Bases e reforços orçamentários") e Nova Distribuição de Custeio.

Desenvolvido para a DPI/REITORIA do IFPB. Sugestões: dpi@ifpb.edu.br.


## Plataforma Nilo Peçanha (v6.32)
- **Importação manual**, uma ou poucas vezes por ano, dos arquivos do Extrator (moduloextratorpnp.mec.gov.br):
  - Percentuais Legais (consulta 6);
  - Eficiência Acadêmica (11);
  - Relação Aluno/Professor (12);
  - Dados Gerais (3; cursos do IFPB, guardados para a futura tela "Oferta e procura").
  O tipo é reconhecido pelas colunas; arquivos de outras consultas são recusados na prévia.
- **Guardado:** só as linhas dos campi do IFPB e as somas por instituição. Vale a correlação de unidades dos arquivos.
- **RAPP** (RAP presencial da Matriz, Portaria MEC 243/2026): o Extrator não a traz, nem é possível reconstituí-la dos Dados Gerais. Por isso é registrada manualmente, por campus (matrículas equivalentes RAP e professor equivalente) e pela Rede, em qualquer ano importado. É editável, com criadoPor/criadoEm, editadoPor/editadoEm e histórico.
- **Rede:** o IEA é o de todas as instituições; os percentuais legais são só dos IFs.
- **Faixas e cores** (v6.33.1): faixas e pesos das Tabelas 1 a 5 da Portaria. A cor é a posição da faixa no indicador: verde = a melhor (mais recurso ao Instituto), vermelho = a pior; entre elas, laranja, amarelo e azul (`pnpCorDaFaixa`). 3 faixas: vermelho · azul · verde; 4: vermelho · amarelo · azul · verde; 5: vermelho · laranja · amarelo · azul · verde. A dica mostra a faixa, a posição e o peso.
- **RAPP por CSV** (v6.33): `Ano;Instituição;Unidade;RAP;Matrículas Equivalentes - RAP;Professor Equivalente` (separado por ";"; vazio = "(Vide)"). Linhas do IFPB por unidade e uma linha "RFEPCT" por ano com a RAPP da Rede; a Reitoria fica de fora. Conferência campus × ano antes de gravar.
- **Nomes de hoje** (v6.33, `pnpUnidade`): "Avançado João Pessoa Mangabeira" → João Pessoa Zona Sul; "Centro de Referência X" → campus X (somado). Aplicado na importação e na leitura dos anos já gravados.
- **IEA da Rede** (v6.33): sem as Escolas Técnicas Vinculadas, como o parâmetro da Matriz. Os cursos de qualificação profissional, que a Matriz também exclui, não são separáveis no arquivo do Extrator.
- **Tela** (v6.33): Indicadores → **PNP** (título "Indicadores PNP"); a antiga tela Base saiu do menu. v6.35: a Série Histórica também saiu; o módulo Indicadores tem Panorama PNP e Base MDO.

## Panorama PNP (v6.34)
- **Tela:** Indicadores → **Panorama PNP**. Modelo em `modelo/pnp-panorama.js`, visão em `visao/pnp-panorama.js` e controle em `controle/pnp.js`. A antiga tela "PNP" agora se chama **Base MDO** (Matriz de Distribuição Orçamentária).
- **Fontes:**
  - Dados Gerais, por curso: matrículas, ingressantes, concluintes, vagas e inscritos por unidade, tipo de curso e modalidade;
  - Percentuais Legais: marcos legais por unidade;
  - Classificação Racial, Renda e Sexo: perfil dos estudantes;
  - Titulação Docente, Técnico-Administrativo por Nível e Professores por Instituição: pessoal.

  As quatro últimas são só por instituição. Ficam guardadas as somas do IFPB e dos Institutos Federais em `pnp_anos/{ano}`, nas seções `perfil`, `titulacao`, `tae` e `docentes`. O ITCD dos IFs é a média ponderada pelo número de docentes.
- **Navegação:**
  - Matrículas, Ingressantes e Concluintes abrem o detalhe da medida (`PNP.pan.vista`), com trilha;
  - o detalhe mostra o perfil dos estudantes daquela medida, a distribuição por unidade e tipo de curso e as curvas por unidade.
- **Tipos de curso** (caixas de marcar):
  - Técnico (com Especialização Técnica);
  - Graduação (Tecnologia, Bacharelado, Licenciatura);
  - Pós-graduação;
  - FIC (Qualificação Profissional).
- **Marcos legais:**
  - técnicos ≥ 50%, formação de professores ≥ 20% (Lei 11.892/2008) e PROEJA ≥ 10% (Decreto 5.840/2006), em % das matrículas equivalentes;
  - o PROEJA já está dentro dos técnicos, por isso a barra separa "técnico exceto PROEJA";
  - o cabeçalho e o IFPB ficam fixos, as unidades rolam e a legenda fica fixa.
- **Cores dos cartões:**
  - Matrículas: degradê roxo;
  - Ingressantes: verde;
  - Concluintes: azul;
  - Inscritos por vaga: roxo-noite;
  - marcos legais: azul-marinho;
  - Inscritos por vaga por unidade: vinho (como "Em que se gasta");
  - Docentes: laranja;
  - ITCD: índigo;
  - dedicação exclusiva: verde-petróleo.

  Cartões de barras com fundo suave e barra no tom forte da mesma família (cor/raça verde-água, renda âmbar, titulação docente laranja, técnicos-administrativos índigo).
- **Leituras:** a tela lê o índice (1 leitura) e cada ano uma vez por versão do índice, guardado no navegador.
- **v6.35:**
  - **Visibilidade:** o módulo Indicadores fica visível para qualquer perfil (`P_INDICADORES = null`).
  - **Concluintes por ano:** barras empilhadas com raio só nas pontas do empilhamento e rótulos dentro dos segmentos (plugin `ppRotulos`).
  - **Filtros:** tipos de curso numa segunda linha da barra de filtros.
  - **Detalhe:** com unidade no filtro, mostra só essa unidade.
  - **Avisos** (`pnpSoIfpb`, `pnpSoTodosCursos`): perfil e pessoal são só do IFPB inteiro; marcos legais são sobre todos os cursos.
- **v6.35.1:**
  - **Cartões que o filtro não alcança:** ficam esmaecidos (`.bt:has(.pnp-so-ifpb)`) e levam o selo "IFPB inteiro · sem filtro".
  - **Celular (até 760px):** gráficos e tabelas largas rolam na horizontal dentro do cartão (`.pnp-rola-x` com `.pnp-largo`).

## Gravação de arquivos grandes (v6.35.2)
- **Gravações pequenas:** as partes de um arquivo do Tesouro Gerencial vão para o Firestore em grupos de até 8 partes e ~700 KB.
- **Divisão automática:** se o Firestore recusar por tamanho ("Transaction too big"), o grupo se divide ao meio até caber (`gravarDividindo` no Apps Script e em `Repo.integracoes.importar`). A primeira gravação leva o lote, o histórico e ao menos uma parte.
- **Sem índice:** os campos `linhas`, `texto` e `obras` das subcoleções `partes` têm isenção de índice (`firebase/firestore.indexes.json`), porque nenhuma consulta filtra por eles. Equivalente em Postgres: guardar o conteúdo em coluna `jsonb` sem índice GIN.

## Agrupador Panoramas (v6.36)
- **Onde ficam:** todos os panoramas ficam no módulo `panoramas` de `MODULOS` (config.js), logo abaixo de Início. São eles: Orçamento e Finanças (`panorama`), Assistência Estudantil (`assistPanorama`), Obras (`obras`) e PNP (`panoramaPnp`).
- **Módulos:** guardam só as telas de trabalho.
- **Perfis:** cada panorama mantém os perfis da tela. Leitores só de panoramas ficam no grupo "Panoramas" da tela de Usuários; por enquanto, o Leitor do Panorama de Obras.
- **Próximos leitores:** os de Orçamento e da Assistência dependem dos resumos pré-calculados (REQUISITOS.md), para não dar acesso às coleções de trabalho.

## Contratos (v6.37)
- **Fontes, base e regras:** seção 6.4. Leitura em `tg-leitor.js` (tipos `contratos` e `contratosId`); regras e cálculos em `modelo/contratos.js`; telas em `visao/contratos.js` e `controle/contratos.js`; leitura em `Repo.contratos` (`base(ano)`, `dasObras()`).
- **Gravação:** só a conta do GEDI (`atualizarContratos` no Apps Script), com prévia de 3 leituras (versão da lista de importações, consulta às obras e digital de `contratos.js`): sem mudança, nada é relido.
- **Regras do Firestore:** `contratos_base` (quem lê o orçamento) e `contratos_obras` (também o Leitor do Panorama de Obras); gravação só pelo importador automático.
- **E-mail aos administradores:** `enviarResumoImportacao`, a cada verificação do Tesouro Gerencial; a conta do GEDI lista `usuarios` só para isso.

## Empenhos do exercício (v6.39)
- **Onde:** Panoramas › Orçamento e Finanças › cartão **Empenhos do exercício** (`PAN.tela` `empenhos` e `empUnidade`). Só as NEs emitidas no ano (o número da NE contém `{ano}NE`), com o empenhado, o liquidado (apropriado no SIAFI) e o pago delas; restos a pagar de anos anteriores não entram. Sem pessoal e dívida (GND 1, 2 e 6), como o resto do Panorama.
- **Dados:** o mesmo lote de execução do Panorama, sem leitura nova. As ordens bancárias (aba da unidade) vêm do lote de pagamentos, lido só quando a aba é aberta. O relatório de OBs não traz a NE: entram as do item "exercício".
- **Filtros** (cumulativos e digitáveis desde a v6.39.1): unidades, ações do orçamento, origens do recurso (orçamento do IFPB sem emendas, RP 6 a 9, créditos de outros órgãos), categorias e grupos de despesa. Cada lista só oferece o que existe com os outros filtros. Uma unidade escolhida → mês a mês; várias → comparação entre elas.
- **Visões:** todas as unidades → barras aninhadas no padrão do PNP (trilho = empenhado; dentro, liquidado; dentro deste, pago) e tabela por unidade; uma unidade → linhas acumuladas mês a mês (cores de "Oferta e procura" do PNP). Abaixo, as **categorias**: tabela unidade × categoria (primeira coluna fixa, % do empenhado da unidade) e linhas por categoria (as cinco maiores ligadas; as outras pela legenda); com uma unidade, as categorias mês a mês.
- **Unidade:** cartões e abas Empenhos (uma linha por NE) e Ordens bancárias, com a conciliação pago × soma das OBs (a diferença são retenções em DARF, GPS e DAR, GRU e compensações).
- **Categorias** (`modelo/panorama.js`): as dos contratos mais Assistência estudantil, Diárias e Demais despesas. 1º a ação da assistência (Configurações › Assistência Estudantil; sem ações salvas, valem as padrão `ASSIST_ACOES_PADRAO`, e a tela de Configurações avisa); 2º a natureza, pelo código mais detalhado de `EMP_NATUREZAS`. Sem palavras-chave. A relação aparece em Administração › Configurações › **Categorias de despesa** (consulta, em ordem alfabética), gerada da mesma tabela.
- **Alimentação fora da assistência:** coffee break de evento e refeição de restaurante usam as mesmas naturezas (3.3.90.39.41 e 3.3.90.30.07); por isso a alimentação de outras ações (ex.: 20RL) fica em Alimentação. Para contá-la como assistência, a correlação direta seria um PI próprio.

## ContratosGov (v6.40)
- **Fonte**: a exportação CSV da lista de contratos do ContratosGov (contratos.gov.br), uma ou mais UGs por arquivo — a API aberta responde 404 desde 09/12/2026. Só a **situação contratual** (vigência, encerramento, situação Ativo/Inativo) vem dela; valores e execução continuam do SIAFI/TG. O GEDI nunca deduz "concluído" da execução: divergência vira alerta.
- **Importação**: Integrações → ContratosGov (`modelo/contratosgov.js`, `visao/contratosgov.js`, `controle/contratosgov.js`). Leitura no navegador (`cgLerExportacao`), prévia por UG e gravação em `contratosgov/{ug}` (linhas compactas, `cgCompactar`), `contratosgov/{ug}/envios` (autoria) e `contratosgov_meta/situacao` (mês por UG; UGs acompanhadas, começando por 158138). Colunas não usadas são descartadas na leitura; CPF mascarado com `mascararCPF`, sem nome.
- **Permissão** `importa_contratosgov` (P_CTGOV = administrador, gestor de planejamento e a permissão). Quem só tem a permissão vê só essa tela.
- **Cruzamento** (`cgCruzar`, na tela; nada gravado): UG + CNPJ + número (o código do TG traz o número: ICRE02823 = 28/2023); só pelo fornecedor quando ele tem um contrato só na UG e o TG não traz número que contradiga. Sem par único: "a confirmar", nunca por palavras.
- **Situações** (`cgSituacao`): encerrado (data de encerramento ou Inativo), vencido sem encerramento (vigência terminada e Ativo), a vencer (até 90 dias), vigente. **Alertas** (`cgAlertasDe`, `CG_ALERTAS`) em Financeiro → Contratos, clicáveis.
- **Aviso mensal**: janela no login de quem importa (`cgAvisoMensal`, fechável, volta a cada sessão até a importação do mês) e e-mail no começo do mês (Apps Script, `avisarContratosGov`).
- **Leituras**: 1 (meta) + 1 por UG acompanhada, compartilhadas entre Contratos e Integrações.

## Catálogo de elementos gráficos dos panoramas (v6.50)
Peças sem biblioteca em `visao/graficos-svg.js`, para variar **cor, formato e tamanho** dos cartões — ajuda a reconhecer cada cartão e a perceber mudanças. Recebem números já calculados; as cores vêm de quem chama.

| Peça | Para quê | Onde |
|---|---|---|
| `svgFluxo` (Sankey) | de onde para onde vai um total (2–3 colunas); fundo branco | Financeiro › Pagamentos: "Para onde foi o pago" |
| `svgArcoSegmentado` | **contador** (padrão, v6.50.2): meio-arco de 17 blocos arredondados, os preenchidos em tons crescentes da cor — o mesmo `svgMedidor` de "RAP pagos" e da Assistência; número e texto por cima | Pagamentos: "Chegou líquido às empresas"; Principal: resumo |
| `svgMostrador` | círculo escuro "solto" (sem cartão): arco do % e pontos no restante | Pagamentos: "Não chegou ao fornecedor" |
| `svgAneis` | anéis concêntricos: comparar 3–5 percentuais | Pagamentos: retido por natureza |
| `htmlBolhas` | bolhas proporcionais: 3–5 parcelas de um total | Pagamentos: retenções por guia |
| `htmlBarrasDestaque` | barras finas com uma em destaque e etiqueta | Pagamentos: pago por mês |
| `svgAnel`, `svgMedidor` (anteriores) | anel pontilhado; medidor | RAP, Contratos |

**Cores** além da paleta base: degradês suaves com texto branco (`gd-noite`, `gd-laranja`, `gd-petroleo`, `gd-indigo`) e tons claros (`tn-ceu`, `tn-lilas`, `tn-pessego`, `tn-mostarda`, `tn-menta`); por cartão em `PF_CORES` (`visao/panorama-fin.js`). Gráficos de leitura fina (fluxo, listas com barras) ficam em fundo branco.

## Trilha pelo caminho usado (v6.50)
Um detalhe aberto a partir de outra tela leva a trilha dela: o empenho aberto de um contrato fica "Financeiro › Contratos › contrato › Empenho …" (cada item volta ao ponto certo; menu e módulo do topo ficam os da origem); de um desdobramento do Panorama, "Panoramas › Panorama Financeiro › RAP Parados › Empenho …". Aberto da lista, "Orçamento › Empenhos › Empenho …". `origemDoEmpenho` / `igVoltarOrigem` em `controle/integracoes.js`; `definirTrilha(…, prefixo)`.

## Documentos na linha do tempo (v6.49) — padrão
- O detalhe de um movimento fica **na própria linha**, sem repetir o valor: um documento → tipo (etiqueta), número curto e destino logo abaixo do nome do movimento.
- Vários → botão "N documentos ▸" que **abre e recolhe as sub-linhas na própria tabela** (↳, com a parte de cada um). Começam recolhidas. Não usar popup para detalhe (regra de navegação).
- Diferença entre a soma e o movimento: ⚠ com o valor exato; diferença compensada exatamente em outro dia: ↔ com o outro dia.

## Empenhos × contratos e Portal da Transparência (v6.41, revisto na v6.42)
- **Ligação** (`ctVincularEmpenhos` em `modelo/contratos.js`, calculada na tela; só as decisões são gravadas): cada empenho da execução (UG emitente = 6 primeiros dígitos da NE, favorecido, processo) com os contratos da mesma UG e do mesmo contratado. Nunca pela descrição nem pela natureza.
  - **Processo** (direta): o processo da NE é o do contrato no ContratosGov. Processo diferente **não** exclui (o empenho anual de contrato contínuo costuma sair em processo novo).
  - **Confirmado**: decisão gravada ('sim'). 'nao' descarta, inclusive uma ligação direta ("Não é deste contrato").
  - **Provável** (v6.42): o único contrato conhecido do fornecedor na UG. Não é direta — a base pode não ter contratos antigos (anos não importados), a compra pode ter sido fora do contrato, ou haver contrato não registrado no SIAFI —, então a pessoa confirma; o contrato vem pré-selecionado.
  - **A confirmar**: mais de um contrato possível; a pessoa escolhe.
  - **Período** (`ctCabeEmpenho`): empenho do exercício → contrato com execução ou saldo no ano (ou registrado nele); restos a pagar → contrato registrado antes do exercício. Com o ContratosGov, o ano da NE tem de estar na vigência.
- **Decisões**: `contratos_vinculos/{ano}` (`decisoes["NE|UG|código"] = {d, por, em}`), por administrador, gestor de planejamento ou de orçamento (`Repo.contratos.vinculos` / `decidirVinculo` / `decidirVinculos`, este em lote numa gravação). Um documento por ano comporta umas 8 mil decisões; se apertar, dividir por UG.
- **Fila "Empenhos a associar"** (v6.42, Financeiro → Contratos, entrada abaixo dos alertas): no padrão de "Associar pagamentos ao benefício". Abas **A associar** (uma associação por UG + fornecedor, 25 por página) e **Sem contrato** (naturezas típicas de contrato — `CT_NAT_CONTRATO`: 3.3.90.37, 3.3.90.40, 3.3.90.39, 4.4.90.51 — sem contrato do CNPJ na UG; só aponta). **Associar** abre o formulário (tela própria): caixa de dados do fornecedor, "Aplicar a todos" e a tabela de **todos** os empenhos, cada um com o seu contrato (provável pré-selecionado; "Decidir depois" continua na fila; "Nenhum destes" descarta). Barra de botões: Cancelar e Salvar associações.
- **Telas**: no contrato, a seção **Empenhos** (sem caixa de conteúdo) com **Associados** (✕ desfaz) e **A confirmar** (✓/✕; "Confirmar os N prováveis"). No detalhe do empenho, o campo **Contrato**: ligação direta com "Não é deste contrato"; provável/a confirmar com dropdown e ✓.
- **Coluna RAP**: ✓ verde = restos a pagar; calendário lilás = empenho do exercício (os ícones da lista de Empenhos).
- **Portal da Transparência**: o endereço do empenho é `portaldatransparencia.gov.br/despesas/empenho/` + a NE completa (UG + gestão 26417 + ano + NE + número), `ctLinkPortalNE`. Aparece logo após o título do detalhe do empenho e em cada linha da tabela do contrato. Um empenho novo pode levar alguns dias para aparecer no Portal.
- **Saldo do empenho** (`saldoNE`, em `TG.resumoEmpenhos`): uma regra para todo empenho, como no SIAFI — valor − cancelado − liquidado (exercício: empenhado − liquidado; restos a pagar não processados: inscrito − cancelado − liquidado no ano; processados entram liquidados, saldo zero). **A pagar** (`aPagarNE`) = liquidado − pago (nos processados, inscrito − cancelado − pago). Vale no detalhe, na lista de Empenhos (e no filtro "com saldo") e na tabela do contrato.

