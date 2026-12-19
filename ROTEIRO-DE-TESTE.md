# Roteiro de teste — Luck Barbearia (sem Meta, ~10 minutos)

Tudo roda local, em modo simulado. Nenhuma mensagem real é enviada.

## 1. Subir o sistema

```bash
cd whatsapp-api-prototipo
npm test     # deve mostrar 16 testes passando
npm start
```

Abra três abas:

- Bot simulado: <http://localhost:3000>
- Painel da agenda: <http://localhost:3000/agenda>
- Página de agendamento: <http://localhost:3000/agendar>

## 2. Testar como cliente (na aba do bot)

Marque conforme for fazendo:

- [ ] Enviar `menu` e conferir as opções 1 a 10
- [ ] Opção `2` — serviços e preços (Cabelo/Barba R$ 50, Barba e cabelo R$ 90, Sobrancelha R$ 20)
- [ ] Opção `1` — agendar: nome → serviço → barbeiro → dia/horário (ex.: `amanhã às 10h`)
- [ ] Opção `6` — ver o agendamento que acabou de criar
- [ ] Responder `CONFIRMAR` — presença confirmada (lembrete)
- [ ] Opção `7` — remarcar para outro horário e conferir a confirmação
- [ ] Opção `8` — repetir último atendimento
- [ ] Opção `9` — avaliar de 1 a 5
- [ ] Opção `10` — ver a fidelidade (a cada 10 concluídos, 1 grátis)
- [ ] Tentar domingo e horário quebrado (ex.: `14:15`) — os dois devem ser recusados

## 3. Testar a lotação e a lista de espera

- [ ] Agendar 2 clientes no mesmo horário (um com cada barbeiro) — os dois passam
- [ ] Tentar um 3º cliente no mesmo horário — deve oferecer a lista de espera
- [ ] Cancelar um dos dois (opção `7`) — o painel gera aviso de vaga aberta

## 4. Testar como barbearia (no painel `/agenda`)

- [ ] Ver o agendamento na grade do dia, no barbeiro certo
- [ ] Marcar **Presente / Faltou / Atrasado**
- [ ] Marcar **pago** (Pix, cartão ou dinheiro) e ver o caixa atualizar
- [ ] Criar um bloqueio de folga/almoço e tentar agendar nesse horário — deve recusar
- [ ] Ver clientes e histórico, relatório de faturamento do período
- [ ] Exportar CSV, exportar `.ics` (Google Agenda) e fazer backup
- [ ] Cadastrar um produto (ex.: pomada), vender 1 e ver o estoque baixar
- [ ] Agendar pela página `/agendar` e conferir no painel

## 5. Para deixar com os dados reais (quando quiser)

É só me passar nesta conversa — eu configuro e testo:

```text
Almoço: das __:__ às __:__, dias:
Barbeiro 1: nome, comissão __%
Barbeiro 2: nome, comissão __%
Sinal Pix: valor e chave (ou "sem sinal por enquanto")
```

A senha do painel você define direto no arquivo `.env`
(`ADMIN_USER` / `ADMIN_PASSWORD`) — nunca mande senha pelo chat.

## O que ainda depende de fora

- WhatsApp real: conta Meta + número de teste (guia em `GUIA-META.md`)
- Pix automático e sincronização automática com Google Agenda: contas/serviços externos
