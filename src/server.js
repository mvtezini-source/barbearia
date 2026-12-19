import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { replyFor } from './bot.js';
import { AppointmentStore, formatDateBR, parseAppointmentDateTime } from './appointments.js';
import { business } from './config.js';
import { agendaPage } from './agendaPage.js';
import { BlockStore, configuredBlocks } from './blocks.js';
import { buildReport } from './reports.js';
import { JsonStore } from './store.js';
import { appointmentsCsv, appointmentsIcs, buildClients, dueReminders } from './features.js';
import { bookingPage } from './bookingPage.js';
import { homePage } from './homePage.js';

const PORT = Number(process.env.PORT || 3000);
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'meu-token-de-teste';
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || '';
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID || '';
const API_VERSION = process.env.WHATSAPP_API_VERSION || 'v27.0';
const META_APP_SECRET = process.env.META_APP_SECRET || '';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const isLive = Boolean(WHATSAPP_TOKEN && PHONE_NUMBER_ID);
const history = [];
const sessions = new Map();
const appointmentStore = new AppointmentStore();
const blockStore = new BlockStore();
const allBlocks = () => [...configuredBlocks(business), ...blockStore.list()];
const waitlistStore = new JsonStore('waitlist.json', 'WAITLIST_FILE');
const productStore = new JsonStore('products.json', 'PRODUCTS_FILE');
const notificationStore = new JsonStore('notifications.json', 'NOTIFICATIONS_FILE');

function notify(type, message, related = null) {
  return notificationStore.add({
    type,
    message,
    relatedId: related?.id || null,
    phone: related?.phone || business.ownerPhone || null,
    read: false
  });
}

// Chamado quando um horário é liberado, por cancelamento ou remarcação.
function onSlotFreed(freed) {
  const waiting = waitlistStore.list().find((entry) => (
    entry.status === 'aguardando'
    && entry.date === freed.date
    && entry.time === freed.time
    && (!entry.barberId || entry.barberId === freed.barberId)
  ));
  if (waiting) {
    waitlistStore.update(waiting.id, { status: 'vaga_aberta', notifiedAt: new Date().toISOString() });
    notify('vaga_lista_espera', `Abriu vaga para ${waiting.customerName} em ${formatDateBR(waiting.date)} às ${waiting.time}. Avisar pelo WhatsApp ${waiting.phone}.`, waiting);
  }
}

function botContext(phone) {
  return {
    phone,
    appointmentStore,
    blockStore,
    waitlistStore,
    blocks: allBlocks(),
    notify,
    onCancel: onSlotFreed,
    onSlotFreed
  };
}

function createAppointmentFromBody(body) {
  const service = business.services.find((item) => item.name === body.service);
  if (!String(body.customerName || '').trim()) return { status: 400, error: 'Informe o nome do cliente.' };
  if (!service) return { status: 400, error: 'Serviço não encontrado.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date || '') || !/^\d{2}:\d{2}$/.test(body.time || '')) {
    return { status: 400, error: 'Informe data e horário válidos.' };
  }
  const parsed = parseAppointmentDateTime(`${formatDateBR(body.date)} às ${body.time}`);
  if (parsed.error) return { status: 400, error: parsed.error };
  const result = appointmentStore.create({
    customerName: String(body.customerName).trim(),
    phone: body.phone,
    service: service.name,
    price: service.price,
    date: parsed.date,
    time: parsed.time,
    barberId: body.barberId || null,
    barbers: business.barbers,
    blocks: allBlocks()
  });
  if (!result.ok) return { status: 409, error: result.error };
  notify('novo_agendamento', `Novo agendamento: ${result.appointment.customerName}, ${result.appointment.service}, ${formatDateBR(result.appointment.date)} às ${result.appointment.time} com ${result.appointment.barberName}.`, result.appointment);
  return { status: 201, appointment: result.appointment };
}

function sessionFor(from) {
  const key = String(from || 'desconhecido');
  if (!sessions.has(key)) sessions.set(key, {});
  return sessions.get(key);
}


function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function isAdminRoute(pathname) {
  return pathname === '/agenda'
    || pathname.startsWith('/api/appointments')
    || pathname.startsWith('/api/blocks')
    || pathname.startsWith('/api/reports')
    || pathname === '/api/history'
    || pathname === '/api/config'
    || pathname === '/api/simulate'
    || pathname === '/api/send'
    || pathname.startsWith('/api/clients')
    || pathname.startsWith('/api/waitlist')
    || pathname.startsWith('/api/products')
    || pathname.startsWith('/api/notifications')
    || pathname.startsWith('/api/reminders')
    || pathname.startsWith('/api/backup')
    || pathname.startsWith('/api/backups')
    || pathname.startsWith('/api/export');
}

function requireAdmin(req, res) {
  if (!ADMIN_PASSWORD) return true;
  const header = req.headers.authorization || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme === 'Basic' && encoded) {
    const [user, ...passwordParts] = Buffer.from(encoded, 'base64').toString('utf8').split(':');
    if (safeEqual(user, ADMIN_USER) && safeEqual(passwordParts.join(':'), ADMIN_PASSWORD)) {
      return true;
    }
  }
  res.writeHead(401, {
    'WWW-Authenticate': 'Basic realm="Luck Barbearia"',
    'Content-Type': 'application/json; charset=utf-8'
  });
  res.end(JSON.stringify({ error: 'Acesso restrito. Informe usuário e senha do painel.' }));
  return false;
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data, null, 2);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function readJson(req) {
  const raw = (await readBody(req)).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function validWebhookSignature(req, rawBody) {
  if (!META_APP_SECRET) return true;
  const signature = req.headers['x-hub-signature-256'] || '';
  const expected = `sha256=${crypto.createHmac('sha256', META_APP_SECRET).update(rawBody).digest('hex')}`;
  const receivedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length
    && crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

export async function sendWhatsAppText(to, text) {
  const cleanTo = String(to || '').replace(/\D/g, '');
  if (!cleanTo || !String(text || '').trim()) {
    throw new Error('Informe "to" (número com DDI+DDD) e "text".');
  }

  if (!isLive) {
    const mocked = {
      mode: 'mock',
      to: cleanTo,
      text,
      note: 'Nenhuma mensagem real foi enviada. Configure WHATSAPP_TOKEN e PHONE_NUMBER_ID no .env para conectar o número de teste da Meta.'
    };
    history.push({ at: new Date().toISOString(), direction: 'out', ...mocked });
    return mocked;
  }

  const response = await fetch(
    `https://graph.facebook.com/${API_VERSION}/${PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanTo,
        type: 'text',
        text: { body: text }
      })
    }
  );

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`Meta respondeu ${response.status}: ${JSON.stringify(data)}`);
  }

  const sent = { mode: 'live', to: cleanTo, text, meta: data };
  history.push({ at: new Date().toISOString(), direction: 'out', ...sent });
  return sent;
}

function extractMessages(payload) {
  const messages = [];
  for (const entry of payload?.entry || []) {
    for (const change of entry?.changes || []) {
      for (const message of change?.value?.messages || []) {
        messages.push(message);
      }
    }
  }
  return messages;
}


const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    if (isAdminRoute(url.pathname) && !requireAdmin(req, res)) return;

    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(homePage(business, isLive));
    }

    if (req.method === 'GET' && url.pathname === '/health') {
      return sendJson(res, 200, {
        ok: true,
        mode: isLive ? 'live' : 'mock',
        whatsappConfigured: isLive,
        webhookSignatureCheck: Boolean(META_APP_SECRET),
        panelPasswordConfigured: Boolean(ADMIN_PASSWORD),
        missing: [
          ...(!WHATSAPP_TOKEN ? ['WHATSAPP_TOKEN'] : []),
          ...(!PHONE_NUMBER_ID ? ['PHONE_NUMBER_ID'] : []),
          ...(!META_APP_SECRET ? ['META_APP_SECRET'] : [])
        ]
      });
    }

    if (req.method === 'GET' && url.pathname === '/agenda') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(agendaPage(business));
    }

    if (req.method === 'GET' && url.pathname === '/agendar') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(bookingPage(business));
    }

    if (req.method === 'POST' && url.pathname === '/api/public/appointments') {
      const result = createAppointmentFromBody(await readJson(req));
      if (result.error) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, 201, { appointment: result.appointment });
    }

    if (req.method === 'GET' && url.pathname === '/api/config') {
      return sendJson(res, 200, { business });
    }

    // Verificação do webhook exigida pela Meta.
    if (req.method === 'GET' && url.pathname === '/webhook') {
      const mode = url.searchParams.get('hub.mode');
      const token = url.searchParams.get('hub.verify_token');
      const challenge = url.searchParams.get('hub.challenge');
      if (mode === 'subscribe' && token === VERIFY_TOKEN) {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        return res.end(challenge || '');
      }
      return sendJson(res, 403, { error: 'Token de verificação inválido.' });
    }

    // Mensagens reais recebidas pelo webhook da Meta.
    if (req.method === 'POST' && url.pathname === '/webhook') {
      const rawBody = await readBody(req);
      if (!validWebhookSignature(req, rawBody)) {
        return sendJson(res, 401, { error: 'Assinatura do webhook inválida.' });
      }
      const payload = rawBody.length ? JSON.parse(rawBody.toString('utf8')) : {};
      const results = [];
      for (const message of extractMessages(payload)) {
        const text = message?.text?.body || '';
        const reply = replyFor(text, sessionFor(message.from), botContext(message.from));
        history.push({ at: new Date().toISOString(), direction: 'in', from: message.from, text });
        results.push(await sendWhatsAppText(message.from, reply));
      }
      return sendJson(res, 200, { received: true, replies: results });
    }

    // Teste local, sem precisar da Meta.
    if (req.method === 'POST' && url.pathname === '/api/simulate') {
      const { from = '5511999999999', text = '' } = await readJson(req);
      const reply = replyFor(text, sessionFor(from), botContext(from));
      const delivery = await sendWhatsAppText(from, reply);
      return sendJson(res, 200, { from, receivedText: text, reply, delivery });
    }

    if (req.method === 'POST' && url.pathname === '/api/send') {
      const { to, text } = await readJson(req);
      return sendJson(res, 200, await sendWhatsAppText(to, text));
    }

    if (req.method === 'POST' && url.pathname === '/api/appointments') {
      const result = createAppointmentFromBody(await readJson(req));
      if (result.error) return sendJson(res, result.status, { error: result.error });
      return sendJson(res, 201, { appointment: result.appointment });
    }

    if (req.method === 'GET' && url.pathname === '/api/reports') {
      const from = url.searchParams.get('from');
      const to = url.searchParams.get('to');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(to || '') || from > to) {
        return sendJson(res, 400, { error: 'Informe um período válido com from e to no formato AAAA-MM-DD.' });
      }
      return sendJson(res, 200, { report: buildReport(appointmentStore.list(), { from, to, barbers: business.barbers }) });
    }

    if (req.method === 'GET' && url.pathname === '/api/blocks') {
      const date = url.searchParams.get('date');
      const blocks = allBlocks();
      return sendJson(res, 200, {
        blocks: date
          ? blocks.filter((block) => block.date === date || (block.date === null && block.weekday === new Date(`${date}T12:00:00Z`).getUTCDay()))
          : blocks,
        allBlocks: blocks
      });
    }

    if (req.method === 'POST' && url.pathname === '/api/blocks') {
      const body = await readJson(req);
      if (body.barberId && !business.barbers.some((barber) => barber.id === body.barberId)) {
        return sendJson(res, 400, { error: 'Barbeiro não encontrado.' });
      }
      const result = blockStore.create(body);
      if (!result.ok) return sendJson(res, 400, { error: result.error });
      return sendJson(res, 201, { block: result.block });
    }

    const blockMatch = url.pathname.match(/^\/api\/blocks\/([^/]+)$/);
    if (req.method === 'DELETE' && blockMatch) {
      const block = blockStore.delete(decodeURIComponent(blockMatch[1]));
      if (!block) return sendJson(res, 404, { error: 'Bloqueio não encontrado.' });
      return sendJson(res, 200, { block });
    }

    // Agenda salva em data/appointments.json.
    // Atenção: neste protótipo local esta rota não tem senha; não exponha publicamente sem autenticação.
    if (req.method === 'GET' && url.pathname === '/api/appointments') {
      const date = url.searchParams.get('date');
      const appointments = appointmentStore.list()
        .filter((item) => !date || item.date === date);
      return sendJson(res, 200, { appointments });
    }

    const cancelMatch = url.pathname.match(/^\/api\/appointments\/([^/]+)\/cancel$/);
    if (req.method === 'POST' && cancelMatch) {
      const appointment = appointmentStore.cancel(decodeURIComponent(cancelMatch[1]));
      if (!appointment) return sendJson(res, 404, { error: 'Agendamento não encontrado.' });
      notify('cancelamento', `Cancelamento: ${appointment.customerName}, ${formatDateBR(appointment.date)} às ${appointment.time}.`, appointment);
      onSlotFreed(appointment);
      return sendJson(res, 200, { appointment });
    }


    const patchMatch = url.pathname.match(/^\/api\/appointments\/([^/]+)$/);
    if (req.method === 'PATCH' && patchMatch) {
      const body = await readJson(req);
      const allowed = {};
      if (['pendente', 'pago'].includes(body.paymentStatus)) allowed.paymentStatus = body.paymentStatus;
      if (['Pix', 'Cartão de débito', 'Cartão de crédito', 'Dinheiro'].includes(body.paymentMethod)) allowed.paymentMethod = body.paymentMethod;
      if (['pendente', 'presente', 'faltou', 'atrasado'].includes(body.attendance)) allowed.attendance = body.attendance;
      if (['nao_solicitado', 'solicitado', 'pago'].includes(body.depositStatus)) allowed.depositStatus = body.depositStatus;
      if (typeof body.confirmedByCustomer === 'boolean') allowed.confirmedByCustomer = body.confirmedByCustomer;
      if (allowed.paymentStatus === 'pago') allowed.paidAt = new Date().toISOString();
      const appointment = appointmentStore.update(decodeURIComponent(patchMatch[1]), allowed);
      if (!appointment) return sendJson(res, 404, { error: 'Agendamento não encontrado.' });
      return sendJson(res, 200, { appointment });
    }

    if (req.method === 'GET' && url.pathname === '/api/clients') {
      return sendJson(res, 200, { clients: buildClients(appointmentStore.list(), business.loyaltyGoal || 10) });
    }

    if (req.method === 'GET' && url.pathname === '/api/waitlist') {
      return sendJson(res, 200, { waitlist: waitlistStore.list() });
    }

    const waitlistBookMatch = url.pathname.match(/^\/api\/waitlist\/([^/]+)\/book$/);
    if (req.method === 'POST' && waitlistBookMatch) {
      const entry = waitlistStore.list().find((item) => item.id === decodeURIComponent(waitlistBookMatch[1]));
      if (!entry) return sendJson(res, 404, { error: 'Item da lista de espera não encontrado.' });
      const result = createAppointmentFromBody(entry);
      if (result.error) return sendJson(res, result.status, { error: result.error });
      waitlistStore.update(entry.id, { status: 'agendado', appointmentId: result.appointment.id });
      return sendJson(res, 201, { appointment: result.appointment });
    }

    const waitlistMatch = url.pathname.match(/^\/api\/waitlist\/([^/]+)$/);
    if (req.method === 'DELETE' && waitlistMatch) {
      const entry = waitlistStore.delete(decodeURIComponent(waitlistMatch[1]));
      if (!entry) return sendJson(res, 404, { error: 'Item da lista de espera não encontrado.' });
      return sendJson(res, 200, { entry });
    }

    if (req.method === 'GET' && url.pathname === '/api/reminders') {
      return sendJson(res, 200, {
        reminders: dueReminders(appointmentStore.list(), new Date(), business.reminderHoursBefore || 24)
      });
    }

    const reminderMatch = url.pathname.match(/^\/api\/reminders\/([^/]+)\/sent$/);
    if (req.method === 'POST' && reminderMatch) {
      const appointment = appointmentStore.update(decodeURIComponent(reminderMatch[1]), {
        reminderSentAt: new Date().toISOString()
      });
      if (!appointment) return sendJson(res, 404, { error: 'Agendamento não encontrado.' });
      notify('lembrete_enviado', `Lembrete marcado como enviado para ${appointment.customerName}.`, appointment);
      return sendJson(res, 200, { appointment });
    }

    if (req.method === 'GET' && url.pathname === '/api/notifications') {
      return sendJson(res, 200, { notifications: notificationStore.list().slice(-50).reverse() });
    }

    if (req.method === 'GET' && url.pathname === '/api/products') {
      return sendJson(res, 200, { products: productStore.list() });
    }

    if (req.method === 'POST' && url.pathname === '/api/products') {
      const body = await readJson(req);
      if (!String(body.name || '').trim()) return sendJson(res, 400, { error: 'Informe o nome do produto.' });
      const product = productStore.add({
        name: String(body.name).trim(),
        price: Number(body.price) || 0,
        stock: Math.max(0, Number(body.stock) || 0),
        sold: 0,
        revenue: 0
      });
      return sendJson(res, 201, { product });
    }

    const productSellMatch = url.pathname.match(/^\/api\/products\/([^/]+)\/sell$/);
    if (req.method === 'POST' && productSellMatch) {
      const product = productStore.list().find((item) => item.id === decodeURIComponent(productSellMatch[1]));
      if (!product) return sendJson(res, 404, { error: 'Produto não encontrado.' });
      if (product.stock <= 0) return sendJson(res, 409, { error: 'Produto sem estoque.' });
      const updated = productStore.update(product.id, {
        stock: product.stock - 1,
        sold: (product.sold || 0) + 1,
        revenue: (product.revenue || 0) + product.price
      });
      notify('venda_produto', `Venda de produto: ${updated.name}. Estoque restante: ${updated.stock}.`, updated);
      return sendJson(res, 200, { product: updated });
    }

    const productMatch = url.pathname.match(/^\/api\/products\/([^/]+)$/);
    if (req.method === 'DELETE' && productMatch) {
      const product = productStore.delete(decodeURIComponent(productMatch[1]));
      if (!product) return sendJson(res, 404, { error: 'Produto não encontrado.' });
      return sendJson(res, 200, { product });
    }

    if (req.method === 'GET' && url.pathname === '/api/export/appointments.csv') {
      const from = url.searchParams.get('from');
      const to = url.searchParams.get('to');
      const appointments = appointmentStore.list().filter((item) => (!from || item.date >= from) && (!to || item.date <= to));
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="agendamentos-luck-barbearia.csv"'
      });
      return res.end(appointmentsCsv(appointments));
    }

    if (req.method === 'GET' && url.pathname === '/api/export/calendar.ics') {
      res.writeHead(200, {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="agenda-luck-barbearia.ics"'
      });
      return res.end(appointmentsIcs(appointmentStore.list(), business.name));
    }

    if (req.method === 'POST' && url.pathname === '/api/backup') {
      const directory = path.join(path.dirname(appointmentStore.filePath), 'backups');
      fs.mkdirSync(directory, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `backup-${stamp}.json`;
      const data = {
        createdAt: new Date().toISOString(),
        appointments: appointmentStore.list(),
        blocks: blockStore.list(),
        waitlist: waitlistStore.list(),
        products: productStore.list(),
        notifications: notificationStore.list()
      };
      fs.writeFileSync(path.join(directory, fileName), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
      notify('backup', `Backup criado: ${fileName}.`);
      return sendJson(res, 201, { backup: fileName });
    }

    if (req.method === 'GET' && url.pathname === '/api/backups') {
      const directory = path.join(path.dirname(appointmentStore.filePath), 'backups');
      const backups = fs.existsSync(directory) ? fs.readdirSync(directory).sort().reverse() : [];
      return sendJson(res, 200, { backups });
    }

    if (req.method === 'GET' && url.pathname === '/api/history') {
      return sendJson(res, 200, { history });
    }

    return sendJson(res, 404, { error: 'Rota não encontrada.' });
  } catch (error) {
    return sendJson(res, 400, { error: error.message });
  }
});

if (process.argv[1] === new URL(import.meta.url).pathname) {
  server.listen(PORT, () => {
    console.log(`Protótipo rodando em http://localhost:${PORT} (${isLive ? 'Meta' : 'mock'})`);
  });
}

export { server };
