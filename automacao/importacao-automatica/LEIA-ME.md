# Importação automática · instalação na conta do GEDI

O script `Codigo.js` roda no **Google Apps Script** da conta institucional do GEDI. A cada 15 minutos ele confere a agenda definida na aplicação (Tesouro Gerencial → **Importação automática**). Na hora marcada, ou quando alguém pede **Verificar agora**, ele lê as submissões novas do Tesouro Gerencial na caixa de e-mail e importa os relatórios com o mesmo código do envio manual.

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
   - quantos e-mails candidatos existem.

   Nada é importado nesse teste.
10. Execute `instalar`. Isso cria o acionador de 15 em 15 minutos.
11. No GEDI, abra Tesouro Gerencial → **Importação automática**:
    1. ligue o interruptor;
    2. escolha os dias e os horários;
    3. clique em **Salvar agenda**.
    
    Para conferir na hora, use **Verificar agora**. O resultado aparece em **Últimas verificações**, em até 15 minutos.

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
| Verificação com erro em um arquivo | O motivo aparece em **Últimas verificações**. Um arquivo recusado não impede os demais. Se for preciso, envie o zip pela aba **Enviar arquivo**: o processamento é o mesmo. |
