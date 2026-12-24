# Importação automática · instalação na conta do GEDI

O script `Codigo.js` roda no **Google Apps Script** da conta institucional do GEDI. A cada 15 minutos ele confere as agendas definidas na aplicação e faz duas importações:

- **Tesouro Gerencial** (agenda em Tesouro Gerencial → **Importação automática**): na hora marcada, ou quando alguém pede **Verificar agora**, lê as submissões novas na caixa de e-mail e importa os relatórios com o mesmo código do envio manual.
- **Obras** (desde a versão 6.13; agenda em Integrações → ObrasGov → **Importação automática**): na hora marcada, ou quando o administrador pede **Importar agora**, consulta a API pública do ObrasGov e grava as obras do IFPB. A API não pede senha nem chave.

- **Resumo financeiro das obras** (desde a 6.14): quando muda a importação das obras ou alguma importação de execuções do Tesouro Gerencial (inclusive as enviadas à mão), o script cruza os empenhos das obras com as execuções e grava um resumo só com esses empenhos. É o que o Panorama das Obras mostra como empenhado e pago, inclusive para o Leitor de Obras.

- **Serviço de exportação com CPF completo** (desde a 6.20): o mesmo projeto, publicado como **aplicativo web**, atende os pedidos de exportação das telas Pagamentos (Financeiro) e Benefícios (arquivo do MEC). Ver a seção 5.

Em cada acionamento roda uma coisa só: o Tesouro Gerencial tem a vez, depois as obras, depois o resumo financeiro.

O script não guarda senha nem chave. Ele roda como a conta do GEDI e entra no GEDI com a identidade dela, no perfil **Importador automático**.

A instalação é feita uma vez. Leva cerca de 15 minutos.

## 1 · Firebase e GEDI (com a sua conta de administrador)

1. **Regras.** Publique o arquivo `firebase/firestore.rules` da versão 6.10 em: Console do Firebase → Firestore Database → Regras → colar → **Publicar**.
2. **Usuário da conta do GEDI.**
   1. No GEDI, abra Administração → **Usuários** → Novo usuário.
   2. Informe o e-mail institucional do GEDI.
   3. Marque só o perfil **Importador automático (conta do GEDI)**.

## 2 · Apps Script (entrando no Google com a conta do GEDI)

3. **Criar o projeto.**
   1. Abra <https://script.google.com> e clique em **Novo projeto**.
   2. Dê o nome **GEDI · Importação automática**.
4. **Manifesto.**
   1. Em ⚙️ Configurações do projeto, marque **Mostrar o arquivo de manifesto "appsscript.json" no editor**.
   2. No editor, abra `appsscript.json` e substitua o conteúdo pelo arquivo `appsscript.json` desta pasta.

   O manifesto também ativa o serviço **Gmail API**, que passa a aparecer em **Serviços**, na lateral do editor. É por esse serviço que o script lê a caixa, só para leitura.
5. **Código.** Abra `Código.gs`, apague o conteúdo e cole o arquivo `Codigo.js` desta pasta. Salve.
6. **Remetente das submissões.** Em ⚙️ Configurações do projeto → **Propriedades do script**, adicione:
   - `REMETENTES`: o endereço que envia as submissões do Tesouro Gerencial. Se houver mais de um, separe com vírgula.
   - `ASSUNTO` (opcional): um trecho do assunto dos e-mails, para filtrar mais.

   Esses valores ficam só no projeto do script. Eles não vão para o repositório.
7. **Autorizar e identificar o script.**
   1. No editor, escolha a função `mostrarClienteOAuth` e clique em **Executar**.
   2. O Google pede autorização. Os acessos pedidos são:
      - ler o e-mail, só leitura;
      - conectar a serviços externos (o site do GEDI e o Firebase);
      - gerenciar os acionadores do próprio script;
      - saber o e-mail da conta.
   3. Autorize.
   4. No registro de execução, copie o valor de **Cliente OAuth (aud)**. Ele termina em `.apps.googleusercontent.com`.

## 3 · Firebase (com a sua conta de administrador)

8. **Permitir o script.**
   1. No Console do Firebase, abra Authentication → **Método de login** → **Google** → editar.
   2. Em **Lista de permissões de IDs de clientes de projetos externos**, adicione o valor copiado no passo 7.
   3. Salve.

## 4 · Testar e ligar

9. No Apps Script, execute `testar`. O registro deve mostrar:
   - `GEDI: ok`, com o e-mail da conta;
   - a situação da agenda;
   - a versão do código carregada do site;
   - quantos e-mails candidatos existem;
   - quantas obras o ObrasGov tem para o CNPJ configurado e a situação da agenda das obras.

   Nada é importado nesse teste.
10. Execute `instalar`. Isso cria o acionador de 15 em 15 minutos.
11. No GEDI, abra Tesouro Gerencial → **Importação automática**:
    1. ligue o interruptor;
    2. escolha os dias e os horários;
    3. clique em **Salvar agenda**.
    
    Para conferir na hora, use **Verificar agora**. O resultado aparece em **Últimas verificações**, em até 15 minutos.
12. Para as obras, abra Integrações → **ObrasGov** → **Importação automática**, ligue o interruptor, escolha o dia e o horário (por exemplo, domingo às 07:00), confira o **CNPJ consultado** (vem preenchido com o do IFPB) e salve. Para a primeira carga, use **Importar agora**: em até 15 minutos as obras aparecem em **Importações** e na tela **Obras**.

## 5 · Serviço de exportação com CPF completo (desde a 6.20)

O CPF completo dos favorecidos das ordens bancárias fica em `pag_privado`, que nenhum navegador lê: só esta conta. Quem tem a permissão de exportar pede a planilha pela tela; o pedido chega a este script, que confere tudo de novo antes de ler o CPF.

1. No editor (conta do GEDI), cole o `Codigo.js` e o `appsscript.json` da versão 6.20 e salve. O manifesto inclui a permissão de **enviar e-mail como você** (para o código) e a configuração do aplicativo web.
2. Execute `testar` uma vez e **autorize** de novo (aparece a nova permissão de e-mail).
3. **Implantar → Nova implantação → Tipo: App da Web**.
   - Descrição: `GEDI · exportação`.
   - **Executar como: Eu** (a conta do GEDI).
   - **Quem pode acessar: Qualquer pessoa**. O Google não confere quem chama; quem confere é o script: cada pedido traz o token do login do GEDI, verificado no Firebase, e só passa quem está cadastrado com a permissão, o perfil do módulo e o código de 6 dígitos enviado ao e-mail do login (10 minutos, 5 tentativas, uso único).
4. Copie o **URL do app da Web** (termina em `/exec`) e cole no GEDI em Administração → **Configurações → Serviços → Exportação com CPF completo** → Salvar endereço.
5. Em cada nova versão do `Codigo.js`, use **Implantar → Gerenciar implantações → Editar → Versão: nova versão**: assim o endereço não muda.

O que fica registrado: cada exportação em `exportacoes/` (quem, quando, tipo, quantas linhas, filtros), sem CPF; o registro de execução do Apps Script tem só o tipo, o e-mail e a contagem.

## Depois da instalação

- **Novas versões do GEDI:** nada a fazer. O script carrega o código de importação do site publicado, na versão em vigor. Só é preciso colar o `Codigo.js` de novo quando a nota da versão (`IMPLANTACAO.md`) pedir.
- **Desligar:** pelo interruptor, na aplicação. Para parar o script de vez, apague o acionador no Apps Script, em ⏰ Acionadores.
- **Mudou o remetente:** altere `REMETENTES` nas Propriedades do script.
- **O site do GEDI mudou de endereço:** informe o novo endereço na propriedade `SITE` (padrão: o GitHub Pages do repositório).

## Se algo der errado

| Mensagem | O que fazer |
|---|---|
| `não foi possível entrar no GEDI (HTTP 400)` | Refaça o passo 8: o ID do cliente OAuth não está na lista permitida do Firebase. |
| `Firestore respondeu HTTP 403` | Confira os passos 1 e 2: as regras publicadas e o perfil **Importador automático** da conta do GEDI. |
| `defina REMETENTES nas Propriedades do script` | Faça o passo 6. |
| `Gmail: …` ou `o serviço Gmail API não está ativo` | Confira se **Gmail API** aparece em **Serviços**, na lateral do editor. Se não aparecer, cole de novo o `appsscript.json` ou adicione o serviço pelo botão **+**. Depois execute `testar` e autorize de novo. Se o erro falar em acesso bloqueado pela organização, a administração do Google Workspace restringiu o Gmail para scripts; nesse caso, fale com a TI. |
| Consulta das obras com `a API do ObrasGov não respondeu (…) depois de 3 tentativas` | A API estava fora do ar. Nada foi gravado e as obras da importação anterior continuam valendo. Peça **Importar agora** mais tarde. |
| Consulta das obras `interrompida` (passou de 5 minutos) | A API estava lenta. Nada foi gravado. Tente de novo em outro horário. |
| Exportação: `O serviço de exportação ainda não foi implantado` | Faça a seção 5 e salve o endereço `/exec` em Configurações. |
| Exportação: `Sessão expirada` | A pessoa deve sair e entrar de novo no GEDI. |
| Verificação com erro em um arquivo | O motivo aparece em **Últimas verificações**. Um arquivo recusado não impede os demais. Se for preciso, envie o zip pela aba **Enviar arquivo**: o processamento é o mesmo. |

## v6.37 · Contratos e resumo por e-mail
- **Contratos:** quando não há Tesouro Gerencial nem obras a importar, o script monta a base de contratos de cada exercício (`contratos_base/{ano}`) e o cruzamento com as obras (`contratos_obras/atual`) com o modelo do site (`modelo/contratos.js`, incluído em `ARQUIVOS_MODELO`). Só refaz quando a lista de importações, a consulta às obras ou o modelo mudam.
- **Resumo por e-mail:** a cada verificação do Tesouro Gerencial, um e-mail aos administradores ativos (perfil `administrador`) com o que foi importado, o que ficou em revisão, os erros e os relatórios que não chegaram. Usa `MailApp` (escopo `script.send_mail`, já no `appsscript.json`); o script lista `usuarios` para achar os administradores (regra do Firestore da v6.37).

## v6.40 · Aviso mensal do ContratosGov
- A verificação diária passa a mandar, **uma vez por mês** (na primeira verificação do mês), um e-mail a administradores, gestores de planejamento e a quem tem a permissão "Importação do ContratosGov", se faltar a importação do mês de alguma UG acompanhada (começa só com a 158138).
- O controle de envio fica em `tg_automatica/estado.avisoCtGov` (mês do último aviso). A conta do GEDI só **lê** `contratosgov_meta/situacao`; a importação é feita no site.
- Para atualizar: copie o `Codigo.js` novo para o projeto do Apps Script e salve. Nada mais muda (gatilhos e propriedades continuam).

