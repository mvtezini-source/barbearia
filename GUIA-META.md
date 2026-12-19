# Conectar o número de teste da Meta — Luck Barbearia

Este guia conecta o protótipo ao **número de teste oficial** da WhatsApp Cloud API.
Não use ainda o número real da barbearia.

> Segurança: nunca envie o token, o segredo do app ou o arquivo `.env` pelo chat.
> Esses valores ficam só no seu computador/servidor.

## 1. Criar o app na Meta

1. Acesse <https://developers.facebook.com/apps/> e entre com sua conta do Facebook.
2. Clique em **Criar app**.
3. Escolha o caso de uso de conectar com clientes pelo **WhatsApp** (o nome exato pode variar).
4. Dê um nome ao app, por exemplo `Luck Barbearia Testes`, e conclua a criação.
5. No painel do app, abra a área do WhatsApp / **API Setup** (configuração da API).
   A Meta fornece um número de teste, um token temporário e os IDs da conta.

## 2. Adicionar seu celular como destinatário de teste

1. Na tela de configuração da API, em **To** (para), escolha gerenciar a lista de números.
2. Adicione seu número pessoal com DDI e DDD, por exemplo `+55 11 99999-9999`.
3. Digite o código de confirmação que chegar no seu WhatsApp.
4. Clique em **Send message** para enviar o modelo `hello_world`.
5. Se a mensagem chegar, a ligação básica com a Meta está funcionando.

O número de teste aceita apenas poucos destinatários cadastrados (até 5).

## 3. Copiar os dados para o `.env`

Na pasta do projeto:

```bash
cp .env.example .env
```

Preencha o `.env` com os valores mostrados no painel da Meta:

```dotenv
PORT=3000
VERIFY_TOKEN=crie-uma-senha-qualquer-para-o-webhook
WHATSAPP_TOKEN=token-gerado-no-painel-da-meta
PHONE_NUMBER_ID=id-do-numero-de-teste
WHATSAPP_BUSINESS_ACCOUNT_ID=id-da-conta-whatsapp-business
META_APP_SECRET=segredo-do-app-em-configuracoes-basicas
WHATSAPP_API_VERSION=v27.0
```

Observações:

- `PHONE_NUMBER_ID` é o **ID** do número, não o número de telefone.
- O token temporário expira rápido (cerca de 24 horas). Para deixar rodando,
  depois crie um token permanente de usuário do sistema com as permissões
  `whatsapp_business_messaging` e `whatsapp_business_management`.
- `META_APP_SECRET` fica em **Configurações do app → Básico**. Ele permite ao
  servidor conferir a assinatura dos webhooks recebidos.

Confira a conexão sem enviar mensagem:

```bash
npm run check:meta
```

Se estiver tudo certo, o comando mostra o número de teste e o nome verificado.

## 4. Expor o webhook por HTTPS

A Meta precisa alcançar seu servidor pela internet para entregar as mensagens.
Rodando no seu computador, use um túnel HTTPS temporário, por exemplo:

```bash
npm start
# em outro terminal, com o cloudflared instalado:
cloudflared tunnel --url http://localhost:3000
```

O túnel mostra um endereço como `https://alguma-coisa.trycloudflare.com`.
A URL do webhook será esse endereço + `/webhook`.

Atenção: o painel `/agenda` ainda não tem senha. Num túnel temporário ele
também fica acessível para quem tiver o link, então feche o túnel ao terminar
o teste e não compartilhe o endereço.

## 5. Cadastrar o webhook na Meta

1. No painel do app, abra a configuração de **Webhooks** do WhatsApp.
2. Em **Callback URL**, cole `https://SEU-TUNEL/webhook`.
3. Em **Verify token**, cole exatamente o mesmo valor de `VERIFY_TOKEN` do `.env`.
4. Clique em **Verify and save** (verificar e salvar).
5. Na lista de campos do webhook, assine o campo **`messages`**.
   Sem essa assinatura, o webhook verifica, mas nenhuma mensagem chega.

## 6. Testar a conversa de verdade

1. Deixe `npm start` e o túnel rodando.
2. No seu celular, responda à conversa do número de teste ou envie `oi` para ele.
3. O bot da Luck Barbearia deve responder com o menu.
4. Faça um agendamento completo e confira em <http://localhost:3000/agenda>.

Se não responder, confira nesta ordem:

- o servidor e o túnel continuam rodando;
- o campo `messages` está assinado;
- seu número está na lista de destinatários de teste;
- o token não expirou (`npm run check:meta`);
- `http://localhost:3000/health` mostra `"mode": "live"`.

## Depois do teste

Para usar o número real da barbearia, será preciso cadastrar esse número na
Cloud API, revisar o nome de exibição, verificar a empresa e usar um token
permanente, além de hospedar o servidor com HTTPS e proteger o painel com senha.
Não faça essa troca sem planejar, porque o número sai do aplicativo comum.
