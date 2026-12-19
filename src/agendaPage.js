import { themeCss, brandCss, brandMark } from './theme.js';
export function agendaPage(business) {
  const configJson = JSON.stringify(business).replaceAll('</script', '<\\/script');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agenda — ${business.name}</title>
<style>${themeCss}${brandCss}
  main{max-width:1240px;margin:0 auto;padding:34px 20px 64px}
  .topbar{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;margin-bottom:30px}
  .nav{display:flex;flex-wrap:wrap;gap:8px}
  .nav a{padding:9px 14px;border:1px solid var(--line2);border-radius:999px;color:var(--text);background:rgba(255,255,255,.03);font-size:14px;font-weight:700}
  .nav a:hover{border-color:var(--gold);text-decoration:none}
  .nav a.active{background:linear-gradient(135deg,var(--gold2),var(--gold));color:#241604;border-color:transparent}
  header.hero{padding:8px 0 24px}
  .hero p{max-width:720px;font-size:17px}
  .toolbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:14px}
  .summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin:16px 0;padding:14px}
  .metric{position:relative;overflow:hidden;background:linear-gradient(160deg,rgba(224,170,78,.13),rgba(255,255,255,.025));border:1px solid var(--line2);border-radius:16px;padding:17px}
  .metric::after{content:"";position:absolute;inset:auto -20px -34px auto;width:84px;height:84px;border-radius:50%;background:rgba(224,170,78,.1)}
  .metric strong{display:block;font-family:Georgia,serif;font-size:32px;margin-top:5px;color:#fff3df}
  .metric span{color:var(--muted);font-size:13px;text-transform:uppercase;letter-spacing:.08em;font-weight:750}
  .layout{display:grid;grid-template-columns:minmax(0,1fr) 350px;gap:16px;align-items:start}
  @media(max-width:940px){.layout{grid-template-columns:1fr}}
  .table-wrap{overflow-x:auto}
  table{width:100%;border-collapse:separate;border-spacing:0;min-width:640px}
  th,td{border-bottom:1px solid var(--line2);padding:10px;vertical-align:top;text-align:left}
  th{color:var(--gold2);font-size:15px;text-transform:uppercase;letter-spacing:.06em}
  td.time{width:84px;font-weight:850;color:var(--gold2);white-space:nowrap}
  .slot{min-height:62px;border-radius:14px;padding:11px;background:var(--free);border:1px dashed rgba(200,178,153,.25);color:var(--faint)}
  .slot.busy{background:var(--busy);border:1px solid rgba(224,170,78,.5);border-left:5px solid var(--gold);color:var(--text)}
  .slot.blocked{background:linear-gradient(145deg,rgba(166,58,50,.25),rgba(40,20,20,.5));border:1px solid rgba(255,150,140,.35);color:#ffd9d4}
  .slot .name{font-weight:900;margin-bottom:3px}
  .slot .meta{color:var(--muted);font-size:13px;line-height:1.5}
  .slot button{margin-top:8px;padding:6px 9px;font-size:12px;border-radius:999px}
  form{display:grid;gap:11px}
  form label{display:grid;gap:6px}
  .block-item{display:flex;justify-content:space-between;gap:10px;align-items:start;border-top:1px solid var(--line2);padding:11px 0}
  hr{border:0;border-top:1px solid var(--line2);margin:24px 0}
  .message{min-height:22px;color:var(--muted)}
  .message.error{color:#ffb4b4}.message.ok{color:#b7e4c7}
  section.panel{margin-top:16px}
  #clients-list p,#waitlist-list p,#reminders-list p,#notifications-list p,#products-list p{
    margin:0;padding:11px 0;border-bottom:1px solid var(--line2);line-height:1.55;color:#ead9c3
  }
  @media(max-width:640px){main{padding:24px 12px 44px}.panel{padding:16px}}
</style>
</head>
<body>
<main>
  <div class="topbar">
    ${brandMark(business.name)}
    <nav class="nav" aria-label="Navegação do sistema">
      <a class="active" href="/agenda">Agenda</a>
      <a href="/">Bot de teste</a>
      <a href="/agendar">Página de agendamento</a>
    </nav>
  </div>
  <header class="hero">
    <div class="eyebrow">Painel da barbearia</div>
    <h1>Agenda do dia,<br>sem bagunça.</h1>
    <p class="subtitle">Segunda a sábado, das 09:00 às 20:00 • atendimentos de 30 minutos • ${business.barbers.length} barbeiros por horário</p>
  </header>

  <section class="toolbar" aria-label="Escolher data">
    <button id="prev" type="button">← Dia anterior</button>
    <label>Data <input id="date" type="date"></label>
    <button id="today" type="button">Hoje</button>
    <button id="next" type="button">Próximo dia →</button>
    <button id="refresh" type="button">Atualizar</button>
  </section>

  <section class="summary" aria-label="Resumo do dia">
    <div class="metric"><span>Agendamentos confirmados</span><strong id="confirmed">–</strong></div>
    <div class="metric"><span>Horários livres</span><strong id="free">–</strong></div>
    <div class="metric"><span>Receita prevista</span><strong id="revenue">–</strong></div>
    <div class="metric"><span>Cancelados no dia</span><strong id="cancelled">–</strong></div>
  </section>

  <div class="layout">
    <section class="panel table-wrap" aria-label="Grade de horários">
      <table>
        <thead><tr id="head"></tr></thead>
        <tbody id="body"></tbody>
      </table>
      <p id="empty" class="subtitle"></p>
    </section>

    <aside class="panel">
      <h2>Novo agendamento manual</h2>
      <form id="manual-form">
        <label>Nome do cliente <input id="customer" required autocomplete="name"></label>
        <label>Telefone (DDI+DDD+número) <input id="phone" inputmode="tel" placeholder="5511999999999"></label>
        <label>Serviço <select id="service"></select></label>
        <label>Barbeiro <select id="barber"></select></label>
        <label>Horário <select id="time"></select></label>
        <button class="primary" type="submit">Salvar agendamento</button>
        <div id="form-message" class="message" role="status"></div>
      </form>
      <hr>
      <h2>Bloquear folga ou horário</h2>
      <form id="block-form">
        <label>Quem fica indisponível?
          <select id="block-scope">
            <option value="">Barbearia toda</option>
          </select>
        </label>
        <label>Tipo de bloqueio
          <select id="block-type">
            <option value="date">Somente na data selecionada</option>
            <option value="weekly">Toda semana neste dia</option>
          </select>
        </label>
        <label id="weekday-row" hidden>Dia da semana
          <select id="block-weekday">
            <option value="1">Segunda-feira</option>
            <option value="2">Terça-feira</option>
            <option value="3">Quarta-feira</option>
            <option value="4">Quinta-feira</option>
            <option value="5">Sexta-feira</option>
            <option value="6">Sábado</option>
            <option value="0">Domingo</option>
          </select>
        </label>
        <label>Começa às <select id="block-start"></select></label>
        <label>Termina às <select id="block-end"></select></label>
        <label>Motivo <input id="block-reason" placeholder="Ex.: almoço, folga, feriado"></label>
        <button class="primary" type="submit">Salvar bloqueio</button>
        <div id="block-message" class="message" role="status"></div>
      </form>
      <h3>Bloqueios cadastrados</h3>
      <div id="blocks-list"></div>
      <p class="subtitle">Este painel é para uso local neste protótipo. Não exponha publicamente sem senha.</p>
    </aside>
  </div>
  <section class="panel" style="margin-top:16px" aria-label="Relatório de faturamento">
    <h2>Relatório de faturamento</h2>
    <div class="toolbar">
      <label>De <input id="report-from" type="date"></label>
      <label>Até <input id="report-to" type="date"></label>
      <button id="report-today" type="button">Hoje</button>
      <button id="report-week" type="button">Últimos 7 dias</button>
      <button id="report-month" type="button">Este mês</button>
      <button id="report-load" class="primary" type="button">Gerar relatório</button>
    </div>
    <div class="summary">
      <div class="metric"><span>Faturamento previsto</span><strong id="report-revenue">–</strong></div>
      <div class="metric"><span>Atendimentos confirmados</span><strong id="report-confirmed">–</strong></div>
      <div class="metric"><span>Ticket médio</span><strong id="report-average">–</strong></div>
      <div class="metric"><span>Cancelamentos</span><strong id="report-cancelled">–</strong></div>
      <div class="metric"><span>Recebido (caixa)</span><strong id="report-paid">–</strong></div>
      <div class="metric"><span>A receber</span><strong id="report-pending">–</strong></div>
      <div class="metric"><span>Avaliação média</span><strong id="report-rating">–</strong></div>
      <div class="metric"><span>Faltas</span><strong id="report-noshows">–</strong></div>
    </div>
    <div class="layout">
      <div>
        <h3>Por barbeiro</h3>
        <div id="report-barbers"></div>
      </div>
      <div>
        <h3>Por serviço</h3>
        <div id="report-services"></div>
      </div>
    </div>
    <p class="subtitle">O faturamento é a soma dos serviços confirmados no período. Ele vira faturamento realizado conforme os atendimentos acontecem e são pagos.</p>
  </section>

  <section class="panel" style="margin-top:16px" aria-label="Clientes e operação">
    <h2>Clientes, espera, lembretes e avisos</h2>
    <div class="layout">
      <div><h3>Clientes e histórico</h3><div id="clients-list"></div></div>
      <div>
        <h3>Lista de espera</h3><div id="waitlist-list"></div>
        <h3>Lembretes para enviar</h3><div id="reminders-list"></div>
      </div>
    </div>
    <h3>Avisos recentes</h3>
    <div id="notifications-list"></div>
  </section>

  <section class="panel" style="margin-top:16px" aria-label="Produtos e ferramentas">
    <h2>Produtos, exportação e backup</h2>
    <form id="product-form" class="toolbar">
      <input id="product-name" placeholder="Produto (ex.: pomada)" required>
      <input id="product-price" type="number" min="0" step="0.01" placeholder="Preço">
      <input id="product-stock" type="number" min="0" step="1" placeholder="Estoque">
      <button class="primary" type="submit">Cadastrar produto</button>
    </form>
    <div id="products-list"></div>
    <hr>
    <div class="toolbar">
      <a href="/agendar" target="_blank"><button type="button">Abrir página de agendamento</button></a>
      <a href="/api/export/appointments.csv"><button type="button">Exportar planilha CSV</button></a>
      <a href="/api/export/calendar.ics"><button type="button">Exportar para Google Agenda (.ics)</button></a>
      <button id="backup-button" type="button">Fazer backup agora</button>
      <span id="backup-message" class="subtitle"></span>
    </div>
    <div id="backups-list" class="subtitle"></div>
  </section>
</main>
<script>
const business = ${configJson};
const slots = [];
for (let minutes = 9 * 60; minutes <= 19 * 60 + 30; minutes += 30) {
  slots.push(String(Math.floor(minutes / 60)).padStart(2,'0') + ':' + String(minutes % 60).padStart(2,'0'));
}
const dateInput = document.querySelector('#date');
function todayInSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', { timeZone:'America/Sao_Paulo', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
}
function shiftDate(days) {
  const blocksList = document.querySelector('#blocks-list');
  blocksList.replaceChildren();
  if (!allBlocks.length) {
    blocksList.append(el('p','subtitle','Nenhum bloqueio cadastrado.'));
  } else {
    allBlocks.forEach(block => {
      const item = el('div','block-item');
      item.append(el('span','',blockDescription(block)));
      if (!block.configured) {
        const button = el('button','danger','Excluir');
        button.type = 'button';
        button.addEventListener('click', async () => {
          if (!confirm('Excluir este bloqueio?')) return;
          await fetch('/api/blocks/' + encodeURIComponent(block.id), { method:'DELETE' });
          load();
        });
        item.append(button);
      }
      blocksList.append(item);
    });
  }

  const [y,m,d] = dateInput.value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  dateInput.value = date.toISOString().slice(0,10);
  load();
}
function money(value) {
  return value.toLocaleString('pt-BR', { style:'currency', currency:'BRL' });
}
function priceNumber(price) {
  return Number(String(price || '').replace(/[^0-9,]/g,'').replace(',','.')) || 0;
}
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const serviceSelect = document.querySelector('#service');
business.services.forEach(service => {
  const option = el('option', '', service.name + ' — ' + service.price);
  option.value = service.name;
  serviceSelect.append(option);
});
const barberSelect = document.querySelector('#barber');
const anyOption = el('option', '', 'Qualquer barbeiro disponível');
anyOption.value = '';
barberSelect.append(anyOption);
business.barbers.forEach(barber => {
  const option = el('option', '', barber.name);
  option.value = barber.id;
  barberSelect.append(option);
});
const timeSelect = document.querySelector('#time');
slots.forEach(slot => {
  const option = el('option', '', slot);
  option.value = slot;
  timeSelect.append(option);
});

const blockScope = document.querySelector('#block-scope');
business.barbers.forEach(barber => {
  const option = el('option', '', barber.name);
  option.value = barber.id;
  blockScope.append(option);
});
const blockStart = document.querySelector('#block-start');
const blockEnd = document.querySelector('#block-end');
[...slots, '20:00'].forEach(slot => {
  const startOption = el('option', '', slot);
  startOption.value = slot;
  blockStart.append(startOption);
  const endOption = el('option', '', slot);
  endOption.value = slot;
  blockEnd.append(endOption);
});
blockStart.value = '12:00';
blockEnd.value = '13:00';
document.querySelector('#block-type').addEventListener('change', (event) => {
  document.querySelector('#weekday-row').hidden = event.target.value !== 'weekly';
});

function blockDescription(block) {
  const who = block.barberId
    ? (business.barbers.find(barber => barber.id === block.barberId)?.name || 'Barbeiro')
    : 'Barbearia toda';
  const weekdays = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
  const when = block.date
    ? block.date.split('-').reverse().join('/')
    : 'toda ' + weekdays[block.weekday];
  return who + ' • ' + when + ' • ' + block.startTime + '–' + block.endTime + (block.reason ? ' • ' + block.reason : '');
}

async function cancelAppointment(appointment) {
  if (!confirm('Cancelar o agendamento de ' + appointment.customerName + ' às ' + appointment.time + '?')) return;
  const response = await fetch('/api/appointments/' + encodeURIComponent(appointment.id) + '/cancel', { method:'POST' });
  if (!response.ok) alert('Não foi possível cancelar este agendamento.');
  load();
}

async function load() {
  const [response, blocksResponse] = await Promise.all([
    fetch('/api/appointments?date=' + encodeURIComponent(dateInput.value)),
    fetch('/api/blocks?date=' + encodeURIComponent(dateInput.value))
  ]);
  const data = await response.json();
  const blocksData = await blocksResponse.json();
  const appointments = data.appointments || [];
  const dayBlocks = blocksData.blocks || [];
  const allBlocks = blocksData.allBlocks || [];
  const confirmed = appointments.filter(item => item.status === 'confirmado');
  const cancelled = appointments.filter(item => item.status === 'cancelado');

  document.querySelector('#confirmed').textContent = confirmed.length;
  const blockedCells = slots.reduce((total, slot) => total + business.barbers.filter(barber => (
    !confirmed.some(item => item.time === slot && item.barberId === barber.id)
    && dayBlocks.some(block => (!block.barberId || block.barberId === barber.id) && slot >= block.startTime && slot < block.endTime)
  )).length, 0);
  document.querySelector('#free').textContent = Math.max(0, slots.length * business.barbers.length - confirmed.length - blockedCells);
  document.querySelector('#revenue').textContent = money(confirmed.reduce((sum,item) => sum + priceNumber(item.price), 0));
  document.querySelector('#cancelled').textContent = cancelled.length;

  const head = document.querySelector('#head');
  head.replaceChildren(el('th','','Horário'), ...business.barbers.map(barber => el('th','',barber.name)));

  const body = document.querySelector('#body');
  body.replaceChildren();
  slots.forEach(slot => {
    const row = el('tr');
    row.append(el('td','time',slot));
    business.barbers.forEach(barber => {
      const appointment = confirmed.find(item => item.time === slot && item.barberId === barber.id);
      const block = dayBlocks.find(item => (!item.barberId || item.barberId === barber.id) && slot >= item.startTime && slot < item.endTime);
      const cell = el('td');
      const box = el('div', 'slot' + (appointment ? ' busy' : block ? ' blocked' : ''));
      if (!appointment && block) {
        box.append(el('div','name','Bloqueado'), el('div','meta',block.reason || 'Indisponível'));
      } else if (!appointment) {
        box.textContent = 'Livre';
      } else {
        box.append(
          el('div','name',appointment.customerName),
          el('div','meta',appointment.service + ' • ' + appointment.price),
          el('div','meta',appointment.phone || 'sem telefone'),
          el('div','meta','Protocolo ' + appointment.id.slice(0,8))
        );
        const button = el('button','danger','Cancelar');
        button.type = 'button';
        button.addEventListener('click', () => cancelAppointment(appointment));
        box.append(button);
      }
      cell.append(box);
      row.append(cell);
    });
    body.append(row);
  });

  const blocksList = document.querySelector('#blocks-list');
  blocksList.replaceChildren();
  if (!allBlocks.length) {
    blocksList.append(el('p','subtitle','Nenhum bloqueio cadastrado.'));
  } else {
    allBlocks.forEach(block => {
      const item = el('div','block-item');
      item.append(el('span','',blockDescription(block)));
      if (!block.configured) {
        const button = el('button','danger','Excluir');
        button.type = 'button';
        button.addEventListener('click', async () => {
          if (!confirm('Excluir este bloqueio?')) return;
          await fetch('/api/blocks/' + encodeURIComponent(block.id), { method:'DELETE' });
          load();
        });
        item.append(button);
      }
      blocksList.append(item);
    });
  }

  const [y,m,d] = dateInput.value.split('-').map(Number);
  const weekday = new Date(Date.UTC(y,m-1,d)).getUTCDay();
  document.querySelector('#empty').textContent = weekday === 0
    ? 'Domingo: a barbearia não abre neste dia.'
    : (confirmed.length ? '' : 'Nenhum agendamento confirmado para este dia ainda.');
}

document.querySelector('#prev').addEventListener('click', () => shiftDate(-1));
document.querySelector('#next').addEventListener('click', () => shiftDate(1));
document.querySelector('#today').addEventListener('click', () => { document.querySelector('#block-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#block-message');
  const type = document.querySelector('#block-type').value;
  message.className = 'message';
  message.textContent = 'Salvando bloqueio...';
  const response = await fetch('/api/blocks', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      barberId:blockScope.value || null,
      date:type === 'date' ? dateInput.value : null,
      weekday:type === 'weekly' ? Number(document.querySelector('#block-weekday').value) : null,
      startTime:blockStart.value,
      endTime:blockEnd.value,
      reason:document.querySelector('#block-reason').value
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    message.className = 'message error';
    message.textContent = data.error || 'Não foi possível salvar o bloqueio.';
    return;
  }
  message.className = 'message ok';
  message.textContent = 'Bloqueio salvo.';
  document.querySelector('#block-reason').value = '';
  load();
});


function reportTable(container, rows) {
  container.replaceChildren();
  if (!rows.length) {
    container.append(el('p','subtitle','Sem atendimentos confirmados no período.'));
    return;
  }
  const table = el('table');
  const head = el('tr');
  head.append(el('th','','Nome'), el('th','','Atendimentos'), el('th','','Valor'));
  table.append(head);
  rows.forEach(row => {
    const tr = el('tr');
    tr.append(el('td','',row.name), el('td','',String(row.appointments)), el('td','',money(row.revenue)));
    table.append(tr);
  });
  container.append(table);
}

async function loadReport() {
  const from = document.querySelector('#report-from').value;
  const to = document.querySelector('#report-to').value;
  if (!from || !to) return;
  const response = await fetch('/api/reports?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to));
  const data = await response.json();
  if (!response.ok) {
    alert(data.error || 'Não foi possível gerar o relatório.');
    return;
  }
  const report = data.report;
  document.querySelector('#report-revenue').textContent = money(report.revenue);
  document.querySelector('#report-confirmed').textContent = report.confirmedAppointments;
  document.querySelector('#report-average').textContent = money(report.averageTicket);
  document.querySelector('#report-cancelled').textContent = report.cancelledAppointments;
  document.querySelector('#report-paid').textContent = money(report.paidRevenue || 0);
  document.querySelector('#report-pending').textContent = money(report.pendingRevenue || 0);
  document.querySelector('#report-rating').textContent = report.averageRating ? report.averageRating.toFixed(1) + '/5' : '–';
  document.querySelector('#report-noshows').textContent = report.attendance?.noShows || 0;
  reportTable(document.querySelector('#report-barbers'), report.byBarber.map(row => ({
    ...row,
    name: row.name + ' • comissão ' + money(row.commission || 0) + ' (' + Math.round((row.commissionRate || 0) * 100) + '%)'
  })));
  reportTable(document.querySelector('#report-services'), report.byService);
}

function setReportPeriod(from, to) {
  document.querySelector('#report-from').value = from;
  document.querySelector('#report-to').value = to;
  loadReport();
}

document.querySelector('#report-load').addEventListener('click', loadReport);
document.querySelector('#report-today').addEventListener('click', () => {
  const today = todayInSaoPaulo();
  setReportPeriod(today, today);
});
document.querySelector('#report-week').addEventListener('click', () => {
  const today = todayInSaoPaulo();
  const [y,m,d] = today.split('-').map(Number);
  const from = new Date(Date.UTC(y,m-1,d-6)).toISOString().slice(0,10);
  setReportPeriod(from, today);
});
document.querySelector('#report-month').addEventListener('click', () => {
  const today = todayInSaoPaulo();
  setReportPeriod(today.slice(0,8) + '01', today);
});


function simpleList(container, items, emptyText, render) {
  container.replaceChildren();
  if (!items.length) {
    container.append(el('p','subtitle',emptyText));
    return;
  }
  items.forEach(item => container.append(render(item)));
}

async function loadExtras() {
  const [clientsData, waitlistData, remindersData, notificationsData, productsData, backupsData] = await Promise.all([
    fetch('/api/clients').then(r => r.json()),
    fetch('/api/waitlist').then(r => r.json()),
    fetch('/api/reminders').then(r => r.json()),
    fetch('/api/notifications').then(r => r.json()),
    fetch('/api/products').then(r => r.json()),
    fetch('/api/backups').then(r => r.json())
  ]);

  simpleList(document.querySelector('#clients-list'), clientsData.clients || [], 'Nenhum cliente ainda.', client =>
    el('p','', client.name + ' • ' + client.phone + ' • ' + client.appointments + ' agendamento(s), '
      + client.attended + ' presente(s), ' + client.noShows + ' falta(s), gasto ' + money(client.spent)
      + ' • fidelidade ' + client.loyalty.progress + '/' + client.loyalty.goal
      + (client.loyalty.freeAvailable ? ' • ' + client.loyalty.freeAvailable + ' grátis' : '')));

  simpleList(document.querySelector('#waitlist-list'), (waitlistData.waitlist || []).filter(item => item.status !== 'agendado'), 'Ninguém na lista de espera.', entry => {
    const row = el('p','', entry.customerName + ' • ' + entry.service + ' • ' + entry.date.split('-').reverse().join('/') + ' às ' + entry.time + ' • ' + entry.status + ' ');
    const book = el('button','','Agendar se houver vaga');
    book.type = 'button';
    book.addEventListener('click', async () => {
      const response = await fetch('/api/waitlist/' + encodeURIComponent(entry.id) + '/book', {method:'POST'});
      const data = await response.json().catch(() => ({}));
      alert(response.ok ? 'Agendamento criado para ' + entry.customerName + '.' : (data.error || 'Sem vaga ainda.'));
      load(); loadExtras();
    });
    const remove = el('button','danger','Remover');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      await fetch('/api/waitlist/' + encodeURIComponent(entry.id), {method:'DELETE'});
      loadExtras();
    });
    row.append(book, remove);
    return row;
  });

  simpleList(document.querySelector('#reminders-list'), remindersData.reminders || [], 'Nenhum lembrete pendente nas próximas 24h.', appointment => {
    const row = el('p','', appointment.customerName + ' • ' + appointment.date.split('-').reverse().join('/') + ' às ' + appointment.time + ' ');
    const whats = el('a','','Abrir WhatsApp');
    whats.href = 'https://wa.me/' + appointment.phone + '?text=' + encodeURIComponent('Olá, ' + appointment.customerName + '! Lembrete do seu horário na Luck Barbearia: ' + appointment.date.split('-').reverse().join('/') + ' às ' + appointment.time + '. Responda CONFIRMAR para confirmar sua presença.');
    whats.target = '_blank';
    const sent = el('button','','Marcar enviado');
    sent.type = 'button';
    sent.addEventListener('click', async () => {
      await fetch('/api/reminders/' + encodeURIComponent(appointment.id) + '/sent', {method:'POST'});
      loadExtras();
    });
    row.append(whats, document.createTextNode(' '), sent);
    return row;
  });

  simpleList(document.querySelector('#notifications-list'), notificationsData.notifications || [], 'Nenhum aviso ainda.', item =>
    el('p','', new Date(item.createdAt).toLocaleString('pt-BR') + ' — ' + item.message));

  simpleList(document.querySelector('#products-list'), productsData.products || [], 'Nenhum produto cadastrado.', product => {
    const row = el('p','', product.name + ' • ' + money(product.price) + ' • estoque ' + product.stock + ' • vendidos ' + (product.sold || 0) + ' ');
    const sell = el('button','','Vender 1');
    sell.type = 'button';
    sell.addEventListener('click', async () => {
      const response = await fetch('/api/products/' + encodeURIComponent(product.id) + '/sell', {method:'POST'});
      if (!response.ok) alert('Produto sem estoque.');
      loadExtras();
    });
    const remove = el('button','danger','Excluir');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      await fetch('/api/products/' + encodeURIComponent(product.id), {method:'DELETE'});
      loadExtras();
    });
    row.append(sell, remove);
    return row;
  });

  document.querySelector('#backups-list').textContent = (backupsData.backups || []).length
    ? 'Backups: ' + backupsData.backups.join(', ')
    : 'Nenhum backup criado ainda.';
}

document.querySelector('#product-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  await fetch('/api/products', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      name:document.querySelector('#product-name').value,
      price:Number(document.querySelector('#product-price').value),
      stock:Number(document.querySelector('#product-stock').value)
    })
  });
  event.target.reset();
  loadExtras();
});

document.querySelector('#backup-button').addEventListener('click', async () => {
  const response = await fetch('/api/backup', {method:'POST'});
  const data = await response.json().catch(() => ({}));
  document.querySelector('#backup-message').textContent = response.ok ? 'Backup criado: ' + data.backup : 'Falha no backup.';
  loadExtras();
});

dateInput.value = todayInSaoPaulo(); load(); });
document.querySelector('#refresh').addEventListener('click', load);
dateInput.addEventListener('change', load);

document.querySelector('#manual-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#form-message');
  message.className = 'message';
  message.textContent = 'Salvando...';
  const response = await fetch('/api/appointments', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      customerName:document.querySelector('#customer').value,
      phone:document.querySelector('#phone').value,
      service:serviceSelect.value,
      barberId:barberSelect.value || null,
      date:dateInput.value,
      time:timeSelect.value
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    message.className = 'message error';
    message.textContent = data.error || 'Não foi possível salvar.';
    return;
  }
  message.className = 'message ok';
  message.textContent = 'Agendamento salvo com ' + data.appointment.barberName + '.';
  event.target.reset();
  load();
});

document.querySelector('#block-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.querySelector('#block-message');
  const type = document.querySelector('#block-type').value;
  message.className = 'message';
  message.textContent = 'Salvando bloqueio...';
  const response = await fetch('/api/blocks', {
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      barberId:blockScope.value || null,
      date:type === 'date' ? dateInput.value : null,
      weekday:type === 'weekly' ? Number(document.querySelector('#block-weekday').value) : null,
      startTime:blockStart.value,
      endTime:blockEnd.value,
      reason:document.querySelector('#block-reason').value
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    message.className = 'message error';
    message.textContent = data.error || 'Não foi possível salvar o bloqueio.';
    return;
  }
  message.className = 'message ok';
  message.textContent = 'Bloqueio salvo.';
  document.querySelector('#block-reason').value = '';
  load();
});


function reportTable(container, rows) {
  container.replaceChildren();
  if (!rows.length) {
    container.append(el('p','subtitle','Sem atendimentos confirmados no período.'));
    return;
  }
  const table = el('table');
  const head = el('tr');
  head.append(el('th','','Nome'), el('th','','Atendimentos'), el('th','','Valor'));
  table.append(head);
  rows.forEach(row => {
    const tr = el('tr');
    tr.append(el('td','',row.name), el('td','',String(row.appointments)), el('td','',money(row.revenue)));
    table.append(tr);
  });
  container.append(table);
}

async function loadReport() {
  const from = document.querySelector('#report-from').value;
  const to = document.querySelector('#report-to').value;
  if (!from || !to) return;
  const response = await fetch('/api/reports?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to));
  const data = await response.json();
  if (!response.ok) {
    alert(data.error || 'Não foi possível gerar o relatório.');
    return;
  }
  const report = data.report;
  document.querySelector('#report-revenue').textContent = money(report.revenue);
  document.querySelector('#report-confirmed').textContent = report.confirmedAppointments;
  document.querySelector('#report-average').textContent = money(report.averageTicket);
  document.querySelector('#report-cancelled').textContent = report.cancelledAppointments;
  document.querySelector('#report-paid').textContent = money(report.paidRevenue || 0);
  document.querySelector('#report-pending').textContent = money(report.pendingRevenue || 0);
  document.querySelector('#report-rating').textContent = report.averageRating ? report.averageRating.toFixed(1) + '/5' : '–';
  document.querySelector('#report-noshows').textContent = report.attendance?.noShows || 0;
  reportTable(document.querySelector('#report-barbers'), report.byBarber.map(row => ({
    ...row,
    name: row.name + ' • comissão ' + money(row.commission || 0) + ' (' + Math.round((row.commissionRate || 0) * 100) + '%)'
  })));
  reportTable(document.querySelector('#report-services'), report.byService);
}

function setReportPeriod(from, to) {
  document.querySelector('#report-from').value = from;
  document.querySelector('#report-to').value = to;
  loadReport();
}

document.querySelector('#report-load').addEventListener('click', loadReport);
document.querySelector('#report-today').addEventListener('click', () => {
  const today = todayInSaoPaulo();
  setReportPeriod(today, today);
});
document.querySelector('#report-week').addEventListener('click', () => {
  const today = todayInSaoPaulo();
  const [y,m,d] = today.split('-').map(Number);
  const from = new Date(Date.UTC(y,m-1,d-6)).toISOString().slice(0,10);
  setReportPeriod(from, today);
});
document.querySelector('#report-month').addEventListener('click', () => {
  const today = todayInSaoPaulo();
  setReportPeriod(today.slice(0,8) + '01', today);
});


function simpleList(container, items, emptyText, render) {
  container.replaceChildren();
  if (!items.length) {
    container.append(el('p','subtitle',emptyText));
    return;
  }
  items.forEach(item => container.append(render(item)));
}

async function loadExtras() {
  const [clientsData, waitlistData, remindersData, notificationsData, productsData, backupsData] = await Promise.all([
    fetch('/api/clients').then(r => r.json()),
    fetch('/api/waitlist').then(r => r.json()),
    fetch('/api/reminders').then(r => r.json()),
    fetch('/api/notifications').then(r => r.json()),
    fetch('/api/products').then(r => r.json()),
    fetch('/api/backups').then(r => r.json())
  ]);

  simpleList(document.querySelector('#clients-list'), clientsData.clients || [], 'Nenhum cliente ainda.', client =>
    el('p','', client.name + ' • ' + client.phone + ' • ' + client.appointments + ' agendamento(s), '
      + client.attended + ' presente(s), ' + client.noShows + ' falta(s), gasto ' + money(client.spent)
      + ' • fidelidade ' + client.loyalty.progress + '/' + client.loyalty.goal
      + (client.loyalty.freeAvailable ? ' • ' + client.loyalty.freeAvailable + ' grátis' : '')));

  simpleList(document.querySelector('#waitlist-list'), (waitlistData.waitlist || []).filter(item => item.status !== 'agendado'), 'Ninguém na lista de espera.', entry => {
    const row = el('p','', entry.customerName + ' • ' + entry.service + ' • ' + entry.date.split('-').reverse().join('/') + ' às ' + entry.time + ' • ' + entry.status + ' ');
    const book = el('button','','Agendar se houver vaga');
    book.type = 'button';
    book.addEventListener('click', async () => {
      const response = await fetch('/api/waitlist/' + encodeURIComponent(entry.id) + '/book', {method:'POST'});
      const data = await response.json().catch(() => ({}));
      alert(response.ok ? 'Agendamento criado para ' + entry.customerName + '.' : (data.error || 'Sem vaga ainda.'));
      load(); loadExtras();
    });
    const remove = el('button','danger','Remover');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      await fetch('/api/waitlist/' + encodeURIComponent(entry.id), {method:'DELETE'});
      loadExtras();
    });
    row.append(book, remove);
    return row;
  });

  simpleList(document.querySelector('#reminders-list'), remindersData.reminders || [], 'Nenhum lembrete pendente nas próximas 24h.', appointment => {
    const row = el('p','', appointment.customerName + ' • ' + appointment.date.split('-').reverse().join('/') + ' às ' + appointment.time + ' ');
    const whats = el('a','','Abrir WhatsApp');
    whats.href = 'https://wa.me/' + appointment.phone + '?text=' + encodeURIComponent('Olá, ' + appointment.customerName + '! Lembrete do seu horário na Luck Barbearia: ' + appointment.date.split('-').reverse().join('/') + ' às ' + appointment.time + '. Responda CONFIRMAR para confirmar sua presença.');
    whats.target = '_blank';
    const sent = el('button','','Marcar enviado');
    sent.type = 'button';
    sent.addEventListener('click', async () => {
      await fetch('/api/reminders/' + encodeURIComponent(appointment.id) + '/sent', {method:'POST'});
      loadExtras();
    });
    row.append(whats, document.createTextNode(' '), sent);
    return row;
  });

  simpleList(document.querySelector('#notifications-list'), notificationsData.notifications || [], 'Nenhum aviso ainda.', item =>
    el('p','', new Date(item.createdAt).toLocaleString('pt-BR') + ' — ' + item.message));

  simpleList(document.querySelector('#products-list'), productsData.products || [], 'Nenhum produto cadastrado.', product => {
    const row = el('p','', product.name + ' • ' + money(product.price) + ' • estoque ' + product.stock + ' • vendidos ' + (product.sold || 0) + ' ');
    const sell = el('button','','Vender 1');
    sell.type = 'button';
    sell.addEventListener('click', async () => {
      const response = await fetch('/api/products/' + encodeURIComponent(product.id) + '/sell', {method:'POST'});
      if (!response.ok) alert('Produto sem estoque.');
      loadExtras();
    });
    const remove = el('button','danger','Excluir');
    remove.type = 'button';
    remove.addEventListener('click', async () => {
      await fetch('/api/products/' + encodeURIComponent(product.id), {method:'DELETE'});
      loadExtras();
    });
    row.append(sell, remove);
    return row;
  });

  document.querySelector('#backups-list').textContent = (backupsData.backups || []).length
    ? 'Backups: ' + backupsData.backups.join(', ')
    : 'Nenhum backup criado ainda.';
}

document.querySelector('#product-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  await fetch('/api/products', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      name:document.querySelector('#product-name').value,
      price:Number(document.querySelector('#product-price').value),
      stock:Number(document.querySelector('#product-stock').value)
    })
  });
  event.target.reset();
  loadExtras();
});

document.querySelector('#backup-button').addEventListener('click', async () => {
  const response = await fetch('/api/backup', {method:'POST'});
  const data = await response.json().catch(() => ({}));
  document.querySelector('#backup-message').textContent = response.ok ? 'Backup criado: ' + data.backup : 'Falha no backup.';
  loadExtras();
});

dateInput.value = todayInSaoPaulo();
load();
loadExtras();
document.querySelector('#report-month').click();
</script>
</body>
</html>`;
}
