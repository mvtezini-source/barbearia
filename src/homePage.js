import { themeCss, brandCss, brandMark } from './theme.js';

export function homePage(business, isLive) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Bot de teste — ${business.name}</title>
<style>
${themeCss}
${brandCss}
  main{max-width:1120px;margin:0 auto;padding:34px 20px 64px}
  .topbar{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;margin-bottom:34px}
  .nav{display:flex;flex-wrap:wrap;gap:8px}
  .nav a{padding:9px 14px;border:1px solid var(--line2);border-radius:999px;color:var(--text);background:rgba(255,255,255,.03);font-size:14px;font-weight:700}
  .nav a.active{background:linear-gradient(135deg,var(--gold2),var(--gold));color:#241604;border-color:transparent}
  .grid{display:grid;grid-template-columns:minmax(0,1fr) 430px;gap:36px;align-items:center}
  @media(max-width:900px){.grid{grid-template-columns:1fr}}
  .lead{font-size:18px;max-width:560px}
  .status{display:inline-flex;gap:8px;align-items:center;margin-top:18px;padding:9px 13px;border:1px solid var(--line);border-radius:999px;color:var(--muted);background:rgba(255,255,255,.03)}
  .dot{width:9px;height:9px;border-radius:50%;background:var(--green);box-shadow:0 0 0 5px rgba(127,201,138,.14)}
  .phone{
    border:1px solid rgba(224,170,78,.35);border-radius:34px;padding:12px;
    background:linear-gradient(160deg,#2b2117,#120e0a);box-shadow:var(--shadow);
  }
  .screen{border-radius:25px;overflow:hidden;background:#0b141a;border:1px solid rgba(255,255,255,.08)}
  .chat-head{display:flex;gap:11px;align-items:center;padding:14px 16px;background:#1f2c34;color:#e9edef}
  .avatar{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 30% 25%,#ffe9b8,var(--gold) 60%,#a87324);color:#241604;font-weight:900}
  .chat-head strong{display:block}.chat-head span{font-size:13px;color:#aebac1}
  .messages{
    height:470px;overflow-y:auto;padding:18px 14px;display:flex;flex-direction:column;gap:9px;
    background:
      radial-gradient(circle at 20% 10%,rgba(224,170,78,.08),transparent 35%),
      #0b141a;
  }
  .bubble{max-width:86%;padding:10px 12px;border-radius:13px;line-height:1.48;white-space:pre-line;font-size:15px;box-shadow:0 2px 6px rgba(0,0,0,.25)}
  .bubble.bot{align-self:flex-start;background:#1f2c34;color:#e9edef;border-top-left-radius:4px}
  .bubble.me{align-self:flex-end;background:#005c4b;color:#e7ffdb;border-top-right-radius:4px}
  .chips{display:flex;flex-wrap:wrap;gap:7px;padding:11px 12px;background:#111b21}
  .chips button{padding:7px 11px;border-radius:999px;font-size:13px;background:#1f2c34;border-color:rgba(255,255,255,.12)}
  .composer{display:flex;gap:9px;padding:12px;background:#111b21}
  .composer input{flex:1;border-radius:999px;background:#2a3942;border-color:transparent}
  .composer button{border-radius:50%;width:48px;height:48px;padding:0;background:#00a884;color:#06281f;border:0;font-size:20px}
  .phone-row{display:grid;gap:6px;margin-top:16px}
</style>
</head>
<body>
<main>
  <div class="topbar">
    ${brandMark(business.name)}
    <nav class="nav">
      <a href="/agenda">Agenda</a>
      <a class="active" href="/">Bot de teste</a>
      <a href="/agendar">Página de agendamento</a>
    </nav>
  </div>

  <div class="grid">
    <section>
      <div class="eyebrow">Atendimento pelo WhatsApp</div>
      <h1>Teste o bot como se fosse um cliente.</h1>
      <p class="subtitle lead">Agende, confirme presença, remarque, repita o último corte e veja a fidelidade — tudo em modo simulado, sem enviar mensagem real.</p>
      <div class="status"><span class="dot"></span>${isLive ? 'Conectado à Meta' : 'Modo simulado • sem custo • nenhuma mensagem real'}</div>
      <label class="phone-row">Número de teste (DDI + DDD + número)
        <input id="from" value="5511999999999" inputmode="tel">
      </label>
    </section>

    <section class="phone" aria-label="Simulador de conversa">
      <div class="screen">
        <div class="chat-head">
          <div class="avatar">✂</div>
          <div><strong>${business.name}</strong><span>online • atendimento automático</span></div>
        </div>
        <div id="messages" class="messages" aria-live="polite"></div>
        <div class="chips" aria-label="Atalhos">
          <button type="button" data-send="menu">Menu</button>
          <button type="button" data-send="1">Agendar</button>
          <button type="button" data-send="2">Serviços</button>
          <button type="button" data-send="6">Meus horários</button>
          <button type="button" data-send="7">Cancelar / remarcar</button>
          <button type="button" data-send="CONFIRMAR">Confirmar presença</button>
        </div>
        <form id="composer" class="composer">
          <input id="text" placeholder="Digite uma mensagem" autocomplete="off">
          <button type="submit" aria-label="Enviar">➤</button>
        </form>
      </div>
    </section>
  </div>
</main>
<script>
const messages = document.querySelector('#messages');
function addBubble(text, who) {
  const bubble = document.createElement('div');
  bubble.className = 'bubble ' + who;
  bubble.textContent = text;
  messages.append(bubble);
  messages.scrollTop = messages.scrollHeight;
}
async function send(text) {
  const clean = String(text || '').trim();
  if (!clean) return;
  addBubble(clean, 'me');
  const response = await fetch('/api/simulate', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({ from:document.querySelector('#from').value, text:clean })
  });
  const data = await response.json().catch(() => ({}));
  addBubble(data.reply || data.error || 'Não consegui responder agora.', 'bot');
}
document.querySelector('#composer').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = document.querySelector('#text');
  send(input.value);
  input.value = '';
  input.focus();
});
document.querySelectorAll('[data-send]').forEach(button => {
  button.addEventListener('click', () => send(button.dataset.send));
});
send('oi');
</script>
</body>
</html>`;
}
