import { priceNumber } from './reports.js';

export function appointmentDateTime(item) {
  // Horários da barbearia são de São Paulo (UTC-3, sem horário de verão atualmente).
  return new Date(`${item.date}T${item.time}:00-03:00`);
}

export function dueReminders(appointments, now = new Date(), hoursBefore = 24) {
  const limit = new Date(now.getTime() + hoursBefore * 60 * 60 * 1000);
  return appointments
    .filter((item) => item.status === 'confirmado' && !item.reminderSentAt)
    .filter((item) => {
      const when = appointmentDateTime(item);
      return when > now && when <= limit;
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
}

export function loyaltyStatus(appointments, phone, goal = 10) {
  const cleanPhone = String(phone || '').replace(/\D/g, '');
  const attended = appointments.filter((item) => (
    item.phone === cleanPhone
    && item.status === 'confirmado'
    && (item.attendance === 'presente' || item.attendance === 'atrasado')
  )).length;
  return {
    attended,
    goal,
    progress: attended % goal,
    freeAvailable: Math.floor(attended / goal),
    remaining: goal - (attended % goal)
  };
}

export function buildClients(appointments, goal = 10) {
  const clients = new Map();
  for (const item of appointments) {
    const phone = item.phone || 'sem-telefone';
    const client = clients.get(phone) || {
      phone,
      name: item.customerName,
      appointments: 0,
      confirmed: 0,
      cancelled: 0,
      attended: 0,
      noShows: 0,
      late: 0,
      spent: 0,
      ratings: [],
      lastService: null,
      lastBarber: null,
      lastDate: null
    };
    client.name = item.customerName || client.name;
    client.appointments += 1;
    if (item.status === 'confirmado') client.confirmed += 1;
    if (item.status === 'cancelado') client.cancelled += 1;
    if (item.attendance === 'presente' || item.attendance === 'atrasado') client.attended += 1;
    if (item.attendance === 'faltou') client.noShows += 1;
    if (item.attendance === 'atrasado') client.late += 1;
    if (item.paymentStatus === 'pago') client.spent += priceNumber(item.price);
    if (item.rating) client.ratings.push(item.rating);
    if (!client.lastDate || `${item.date} ${item.time}` > `${client.lastDate} ${client.lastTime || ''}`) {
      client.lastDate = item.date;
      client.lastTime = item.time;
      client.lastService = item.service;
      client.lastBarber = item.barberName;
    }
    clients.set(phone, client);
  }

  return [...clients.values()]
    .map((client) => ({
      ...client,
      averageRating: client.ratings.length
        ? client.ratings.reduce((sum, rating) => sum + rating, 0) / client.ratings.length
        : null,
      loyalty: {
        attended: client.attended,
        goal,
        progress: client.attended % goal,
        freeAvailable: Math.floor(client.attended / goal)
      }
    }))
    .sort((a, b) => b.appointments - a.appointments || a.name.localeCompare(b.name));
}

function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

export function appointmentsCsv(appointments) {
  const header = ['data', 'hora', 'cliente', 'telefone', 'servico', 'valor', 'barbeiro', 'status', 'pagamento', 'forma_pagamento', 'presenca', 'avaliacao'];
  const rows = appointments.map((item) => [
    item.date, item.time, item.customerName, item.phone, item.service, item.price,
    item.barberName, item.status, item.paymentStatus || 'pendente', item.paymentMethod || '',
    item.attendance || 'pendente', item.rating || ''
  ].map(csvCell).join(';'));
  return `\uFEFF${header.join(';')}\n${rows.join('\n')}\n`;
}

function icsDate(date, time) {
  return `${date.replace(/-/g, '')}T${time.replace(':', '')}00`;
}

export function appointmentsIcs(appointments, businessName = 'Luck Barbearia') {
  const events = appointments
    .filter((item) => item.status === 'confirmado')
    .map((item) => {
      const [hour, minute] = item.time.split(':').map(Number);
      const end = new Date(Date.UTC(2000, 0, 1, hour, minute + 30));
      const endTime = `${String(end.getUTCHours()).padStart(2, '0')}:${String(end.getUTCMinutes()).padStart(2, '0')}`;
      return [
        'BEGIN:VEVENT',
        `UID:${item.id}@luck-barbearia`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`,
        `DTSTART;TZID=America/Sao_Paulo:${icsDate(item.date, item.time)}`,
        `DTEND;TZID=America/Sao_Paulo:${icsDate(item.date, endTime)}`,
        `SUMMARY:${item.service} - ${item.customerName} (${item.barberName || businessName})`,
        `DESCRIPTION:Cliente ${item.customerName} - ${item.phone} - ${item.price}`,
        'END:VEVENT'
      ].join('\r\n');
    });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Luck Barbearia//Agenda//PT-BR', ...events, 'END:VCALENDAR', ''].join('\r\n');
}
