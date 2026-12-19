# Luck Barbearia no VS Code + GitHub

O GitHub é a ponte entre o seu VS Code e o Chico da Tiana: os dois trabalham
no mesmo repositório, sem vai-e-vem de ZIP.

## Primeira vez

1. No GitHub, crie um repositório **privado** chamado `luck-barbearia`
   (sem README, sem .gitignore — o projeto já traz os dois).
2. Autorize o acesso do Muse a esse repositório na tela
   "Select repositories" e avise o Chico aqui no chat com o nome do
   repositório. Ele confirma o acesso e sobe o projeto.
3. No VS Code: `Ctrl+Shift+P` → **Git: Clone** → cole a URL do repositório
   → escolha uma pasta → **Open** quando ele perguntar.
4. Aceite instalar as extensões recomendadas (o VS Code sugere sozinho ao
   abrir a pasta).

Requisito: Node.js 20 ou mais novo. Não precisa `npm install` — o projeto
não tem dependências externas.

## Rodar e testar

- **Servidor:** F5 com "Luck Barbearia: servidor" (ou `npm start` no
  terminal). Depois abra http://localhost:3000 — `/agenda` é o painel e
  `/agendar` é a página do cliente.
- **Testes:** F5 com "Luck Barbearia: testes", ou Terminal → Run Test Task,
  ou `npm test`. Hoje são 22 testes.

## Rotina de trabalho

- Antes de mexer: clique em **Sync/Pull** no painel Source Control para
  pegar o que o Chico subiu.
- Depois de mexer: escreva uma mensagem curta do que mudou, **Commit** e
  **Push**. Aí avise o Chico no chat ("subi tal coisa") que ele lê, testa e
  continua de onde você parou.
- Se os dois mexerem no mesmo arquivo ao mesmo tempo, o Git avisa o
  conflito — não force nada, chama o Chico que a gente resolve junto.

## O que nunca vai para o GitHub

O `.gitignore` já bloqueia:

- `.env` — senhas e tokens ficam só na sua máquina. Para criar o seu,
  copie `.env.example` para `.env` e preencha localmente. Nunca mande
  token ou senha pelo chat.
- `data/` — agendamentos, bloqueios e backups reais da barbearia.
- `node_modules/` — não é usado hoje, mas já está bloqueado.

Ou seja: clonar o repositório em outra máquina traz o código, mas não os
dados nem as senhas. Isso é de propósito.
