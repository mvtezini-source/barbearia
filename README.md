# Protótipo gratuito da API do WhatsApp

Este projeto serve para testar o fluxo de um chatbot **sem custo e sem risco para o seu número**.

Ele começa em modo **simulado (mock)**: nenhuma mensagem real é enviada.
Depois, se você quiser, pode conectar o **número de teste oficial da Meta**.

## Rodar localmente

Requer Node.js 20 ou mais recente. Não há dependências para instalar.

```bash
cd whatsapp-api-prototipo
npm test
npm start
```

Abra <http://localhost:3000> e simule mensagens como `oi`, `menu`, `1`, `2`, `3`, `4`, `5`, `6` e `7`.
A opção `7` permite ao cliente cancelar ou remarcar um agendamento futuro do próprio número, com confirmação antes do cancelamento.
O menu atual é da **Luck Barbearia**. Para testar o fluxo completo, envie `1`, depois seu nome, o número do serviço e um dia/horário como `sábado às 10:00`, `amanhã às 10:30` ou `20/12 às 14:00`.

## Agenda salva

Os agendamentos confirmados são gravados em `data/appointments.json` e continuam lá depois de reiniciar o servidor.
O bot aceita horários de segunda a sábado, das 09:00 às 19:30 para início do atendimento, sempre a cada 30 minutos.
Dias fechados (feriados) ficam em `business.closedDates` no arquivo `src/config.js` — já cadastrados 25/12/2026 (Natal) e 01/01/2027 (Ano Novo). Para abrir num desses dias, basta remover a data da lista.
A capacidade de cada horário é a quantidade de barbeiros cadastrados em `business.barbers` no arquivo `src/config.js` — atualmente 2. O cliente pode escolher um barbeiro específico ou qualquer barbeiro disponível; o sistema só bloqueia quando todos os barbeiros cadastrados estão ocupados naquele horário.

Para ver a agenda local, abra o painel em <http://localhost:3000/agenda>.
Nele dá para trocar o dia, ver a grade por barbeiro, acompanhar confirmados/livres/receita prevista, cancelar um agendamento e criar um agendamento manual.
Também dá para bloquear folgas e horários em `data/blocks.json`: para a barbearia toda ou um barbeiro, numa data específica ou toda semana no mesmo dia (ex.: almoço). O bot e o agendamento manual respeitam esses bloqueios.

Também dá para consultar pela API:

```bash
curl http://localhost:3000/api/appointments
curl 'http://localhost:3000/api/appointments?date=2026-12-20'
```

O painel também tem relatório de faturamento por período, com total previsto, ticket médio, cancelamentos e valores por barbeiro e por serviço.

Para proteger o painel com senha, defina no `.env`:

```dotenv
ADMIN_USER=admin
ADMIN_PASSWORD=uma-senha-forte-que-so-voce-sabe
```

Com `ADMIN_PASSWORD` preenchida, `/agenda` e as APIs administrativas pedem usuário e senha. Sem ela, o painel abre sem senha e deve ficar só no uso local.

Para trocar nome do negócio, serviços, preços, horários, endereço e pagamento, edite apenas `src/config.js`.

Também dá para testar pelo terminal:

```bash
curl -X POST http://localhost:3000/api/simulate \
  -H 'Content-Type: application/json' \
  -d '{"from":"5511999999999","text":"menu"}'
```

## Rotas

- `GET /` — página simples de teste
- `GET /health` — mostra se está em modo `mock` ou `live`
- `GET /agenda` — painel visual da agenda por dia e barbeiro
- `POST /api/simulate` — simula uma mensagem recebida e devolve a resposta do bot
- `POST /api/send` — envia texto; em modo mock, apenas registra a simulação
- `GET /api/appointments` — lista os agendamentos salvos; aceita `?date=AAAA-MM-DD`
- `GET /api/reports?from=AAAA-MM-DD&to=AAAA-MM-DD` — relatório de faturamento do período
- `POST /api/appointments/:id/cancel` — cancela um agendamento pelo ID completo
- `GET /api/history` — histórico em memória desta execução
- `GET /webhook` — verificação do webhook da Meta
- `POST /webhook` — recebe mensagens reais da Meta e responde automaticamente

## Conectar o número de teste oficial da Meta (opcional)

1. Crie um app em <https://developers.facebook.com/apps/>.
2. Adicione o produto **WhatsApp** ao app.
3. Na configuração da API, a Meta fornece um número de teste, um `Phone Number ID` e um token temporário.
4. Adicione seu próprio número como destinatário de teste e confirme o código recebido.
5. Copie `.env.example` para `.env` e preencha:

```bash
cp .env.example .env
```

```dotenv
VERIFY_TOKEN=meu-token-de-teste
WHATSAPP_TOKEN=cole_o_token_da_meta_aqui
PHONE_NUMBER_ID=cole_o_phone_number_id_aqui
WHATSAPP_API_VERSION=v27.0
```

6. Rode `npm start`. Para receber mensagens reais, o webhook precisa estar acessível por HTTPS público; em desenvolvimento, use um túnel HTTPS de sua preferência e cadastre na Meta a URL `https://SEU-DOMINIO/webhook`, com o mesmo `VERIFY_TOKEN` do `.env`, assinando o campo `messages`.

Nunca compartilhe o `WHATSAPP_TOKEN` nem envie o arquivo `.env` para o Git.

## Limites importantes

- Texto livre só pode ser enviado dentro da janela de atendimento de 24 horas após a última mensagem do cliente. Fora dela, a Meta exige template aprovado.
- Este protótipo não usa Evolution API/Baileys e não conecta seu número pessoal por QR Code, justamente para evitar risco de banimento durante os testes.
- Para produção, use token de usuário do sistema, validação de assinatura do webhook, banco de dados e tratamento de erros/filas.

## Funcionalidades da Luck Barbearia

Cliente (WhatsApp simulado / Meta depois):

- lembrete preparado no painel, com link do WhatsApp e confirmação respondendo `CONFIRMAR`;
- lista de espera quando o horário lota, com aviso quando abre vaga por cancelamento ou remarcação, sem entrada duplicada do mesmo cliente;
- trava contra agendamento duplicado: mesmo telefone + mesmo nome + mesmo horário não ocupa os dois barbeiros (outra pessoa no mesmo telefone, com outro nome, pode agendar); remarcar reinicia o lembrete e a confirmação para o novo horário;
- repetir último atendimento (opção 8), avaliação de 1 a 5 (opção 9) e fidelidade a cada 10 atendimentos (opção 10).

Barbearia (painel `/agenda`):

- clientes e histórico, caixa por forma de pagamento, comissão por barbeiro, faltas/atrasos;
- exportação CSV, backup manual em `data/backups/` e avisos de agendamento/cancelamento/remarcação;
- página online de agendamento em `/agendar`;
- exportação `.ics` para importar no Google Agenda;
- estoque e venda simples de produtos;
- sinal via Pix manual configurável em `src/config.js` (`pixDeposit`), ainda sem confirmação automática de pagamento.

Ajustes pendentes de dados reais: nomes dos barbeiros, percentual de comissão (`commissionRate`, hoje 0), horário/dias do almoço, chave/valor do sinal Pix e senha do painel no `.env`.
