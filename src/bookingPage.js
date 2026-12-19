import { themeCss, brandCss, brandMark } from './theme.js';

export function bookingPage(business) {
  const services = business.services.map((service, index) => `
    <label class="service-card">
      <input type="radio" name="service" value="${service.name}" ${index === 0 ? 'checked' : ''}>
      <span><strong>${service.name}</strong><small>${service.duration || '30 min'}</small></span>
      <b>${service.price}</b>
    </label>`).join('');
  const barbers = business.barbers
    .map((barber) => `<option value="${barber.id}">${barber.name}</option>`)
    .join('');
  const times = [];
  for (let hour = 9; hour <= 19; hour += 1) {
    times.push(`${String(hour).padStart(2, '0')}:00`, `${String(hour).padStart(2, '0')}:30`);
  }

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agendar — ${business.name}</title>
<style>
${themeCss}
${brandCss}
  main{max-width:1080px;margin:0 auto;padding:34px 20px 64px}
  .topbar{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;margin-bottom:38px}
  .nav a{padding:9px 14px;border:1px solid var(--line2);border-radius:999px;color:var(--text);background:rgba(255,255,255,.03);font-size:14px;font-weight:700}
  .grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:34px;align-items:start}
  @media(max-width:900px){.grid{grid-template-columns:1fr}}
  .lead{font-size:18px;max-width:480px}
  .facts{display:grid;gap:12px;margin-top:26px}
  .fact{padding:16px;border:1px solid var(--line2);border-radius:16px;background:rgba(255,255,255,.03)}
  .fact span{display:block;color:var(--gold);font-size:12px;font-weight:850;letter-spacing:.14em;text-transform:uppercase;margin-bottom:5px}
  form{display:grid;gap:16px}
  .fields{display:grid;grid-template-columns:1fr 1fr;gap:14px}
  @media(max-width:620px){.fields{grid-template-columns:1fr}}
  form label{display:grid;gap:7px}
  input,select{width:100%}
  .services{display:grid;grid-template-columns:1fr 1fr;gap:11px}
  @media(max-width:620px){.services{grid-template-columns:1fr}}
  .service-card{
    display:flex!important;grid-template-columns:none;align-items:center;gap:12px;
    padding:15px;border:1px solid var(--line2);border-radius:16px;background:rgba(255,255,255,.03);
    cursor:pointer;transition:border-color .18s,background .18s,transform .18s;
  }
  .service-card:hover{transform:translateY(-1px);border-color:rgba(224,170,78,.55)}
  .service-card:has(input:checked){border-color:var(--gold);background:linear-gradient(145deg,rgba(224,170,78,.18),rgba(255,255,255,.03));box-shadow:0 12px 28px rgba(0,0,0,.25)}
  .service-card input{width:auto;accent-color:var(--gold)}
  .service-card span{flex:1}.service-card strong{display:block;color:var(--text);font-size:16px}
  .service-card small{color:var(--muted)}
  .service-card b{color:var(--gold2);white-space:nowrap}
  .submit{width:100%;padding:16px;border-radius:14px;font-size:17px}
  #message{white-space:pre-line;line-height:1.55}
  #message.error{color:#ffb4b4}
  #message.ok{color:#b7e4c7;border:1px solid rgba(127,201,138,.35);background:rgba(127,201,138,.08);border-radius:14px;padding:15px}
</style>
</head>
<body>
<main>
  <div class="topbar">
    ${brandMark(business.name)}
    <nav class="nav"><a href="/">Bot de teste</a></nav>
  </div>

  <div class="grid">
    <section>
      <div class="eyebrow">Agendamento online</div>
      <h1>Seu horário,<br>sem esperar resposta.</h1>
      <p class="subtitle lead">Escolha o serviço, o barbeiro e o melhor horário. A confirmação aparece na hora.</p>
      <div class="facts">
        <div class="fact"><span>Funcionamento</span>${business.hours}</div>
        <div class="fact"><span>Endereço</span>${business.address}</div>
        <div class="fact"><span>Pagamento</span>${business.payment}</div>
      </div>
    </section>

    <section class="panel">
      <h2>Agendar atendimento</h2>
      <form id="form">
        <div class="fields">
          <label>Nome completo <input id="name" required autocomplete="name" placeholder="Seu nome"></label>
          <label>WhatsApp com DDD <input id="phone" required inputmode="tel" placeholder="11999999999"></label>
        </div>
        <div>
          <label style="display:block;margin-bottom:9px">Serviço</label>
          <div class="services">${services}</div>
        </div>
        <div class="fields">
          <label>Barbeiro <select id="barber"><option value="">Qualquer disponível</option>${barbers}</select></label>
          <label>Data <input id="date" type="date" required></label>
        </div>
        <label>Horário <select id="time">${times.map((time) => `<option>${time}</option>`).join('')}</select></label>
        <button class="primary submit" type="submit">Confirmar agendamento</button>
        <div id="message" role="status"></div>
      </form>
    </section>
  </div>
</main>
<script>
document.querySelector('#date').value = new Date().toLocaleDateString('en-CA', { timeZone:'America/Sao_Paulo' });
document.querySelector('#form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#message');
  message.className = '';
  message.textContent = 'Agendando...';
  const response = await fetch('/api/public/appointments', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      customerName:document.querySelector('#name').value,
      phone:document.querySelector('#phone').value,
      service:document.querySelector('input[name="service"]:checked').value,
      barberId:document.querySelector('#barber').value || null,
      date:document.querySelector('#date').value,
      time:document.querySelector('#time').value
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    message.className = 'error';
    message.textContent = data.error || 'Não foi possível agendar.';
    return;
  }
  const a = data.appointment;
  message.className = 'ok';
  message.textContent = 'Agendamento confirmado!\\n' + a.service + ' com ' + a.barberName + '\\n' + a.date.split('-').reverse().join('/') + ' às ' + a.time + '\\nProtocolo: ' + a.id.slice(0,8);
});
</script>
</body>
</html>`;
}
