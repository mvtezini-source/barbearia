import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { blockAppliesTo } from './blocks.js';
import { business } from './config.js';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const DEFAULT_APPOINTMENTS_FILE = path.join(projectRoot, 'data', 'appointments.json');
export const TIME_ZONE = 'America/Sao_Paulo';

function pad(value) {
  return String(value).padStart(2, '0');
}

export function formatDateBR(date) {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

export function saoPauloNow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute)
  };
}

function calendarDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) return null;
  return date;
}

function toISODate(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function normalize(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const WEEKDAYS = {
  domingo: 0, dom: 0,
  segunda: 1, seg: 1,
  terca: 2, ter: 2,
  quarta: 3, qua: 3,
  quinta: 4, qui: 4,
  sexta: 5, sex: 5,
  sabado: 6, sab: 6
};
const WEEKDAY_PATTERN = Object.keys(WEEKDAYS).join('|');
const MONTHS = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12
};
const HOUR_WORDS = {
  uma: 1, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6,
  sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12
};

// Aceita: "20/12 às 14:00", "20/12/2026 14h30", "amanhã às 14h", "hoje 15:30",
// "sábado às 10h", "sexta 10", "dia 19 às 10:00" e "amanhã 10".
// Dia da semana sem data é a próxima ocorrência futura daquele dia
// (ex.: numa terça à noite, "sábado" é o sábado desta semana e
// "segunda" é a segunda da semana que vem). A confirmação mostra a
// data completa, então o cliente confere antes de valer.
export function parseAppointmentDateTime(text, now = new Date()) {
  const message = normalize(text);
  // Formas faladas comuns no WhatsApp: "meio-dia", "três da tarde",
  // "três e meia da tarde", "10 e meia", "7 da noite", "meio-dia e meia".
  // Convertidas antes da leitura normal: sem isto, "10 e meia" caía no
  // ramo "às 10" e agendava 10:00 em silêncio, e "7 da noite" era
  // recusado como fora do expediente.
  let spokenTime = null;
  const noonMatch = message.match(/\bmeio[- ]dia(\s+e\s+meia)?\b/);
  if (noonMatch) spokenTime = [null, '12', noonMatch[1] ? '30' : '00'];
  const spokenMatch = message.match(new RegExp(`\\b(${Object.keys(HOUR_WORDS).join('|')})(?:(\\s+e\\s+meia)(\\s+da\\s+(manha|tarde|noite))?|\\s+da\\s+(manha|tarde|noite))\\b`));
  if (spokenMatch && !spokenMatch[4]) spokenMatch[4] = spokenMatch[5];
  if (!spokenTime && spokenMatch) {
    let spokenHour = HOUR_WORDS[spokenMatch[1]];
    // Sem período, "três e meia" só pode ser da tarde no expediente
    // (03:30 não existe na agenda); "dez e meia" continua de manhã.
    const period = spokenMatch[4] || (spokenHour <= 8 ? 'tarde' : 'manha');
    if (period !== 'manha' && spokenHour < 12) spokenHour += 12;
    spokenTime = [null, String(spokenHour), spokenMatch[2] ? '30' : '00'];
  }
  // Hora por extenso sem período: "amanhã às dez", "segunda dez horas",
  // "três horas da tarde". Exige o "às" ou o "horas": palavra solta
  // ("quero uma barba", "daqui a uma semana") não é horário.
  const spokenBare = message.match(new RegExp(`\\bas\\s+(${Object.keys(HOUR_WORDS).join('|')})(?:\\s+horas?)?(\\s+e\\s+meia)?\\b`))
    || message.match(new RegExp(`\\b(${Object.keys(HOUR_WORDS).join('|')})\\s+horas(\\s+e\\s+meia)?(?:\\s+da\\s+(manha|tarde|noite))?\\b`));
  if (!spokenTime && spokenBare) {
    let spokenHour = HOUR_WORDS[spokenBare[1]];
    const period = spokenBare[3] || (spokenHour <= 8 ? 'tarde' : 'manha');
    if (period !== 'manha' && spokenHour < 12) spokenHour += 12;
    spokenTime = [null, String(spokenHour), spokenBare[2] ? '30' : '00'];
  }
  const numericSpoken = message.match(/\b(\d{1,2})(?:[:h](\d{2}))?(?:\s*h(?:oras)?)?(?:(\s+e\s+meia)(?:\s+da\s+(manha|tarde|noite))?|\s+da\s+(manha|tarde|noite))\b/);
  if (numericSpoken && !numericSpoken[4]) numericSpoken[4] = numericSpoken[5];
  if (!spokenTime && numericSpoken) {
    let spokenHour = Number(numericSpoken[1]);
    if (numericSpoken[4] && numericSpoken[4] !== 'manha' && spokenHour < 12) spokenHour += 12;
    spokenTime = [null, String(spokenHour), numericSpoken[3] ? '30' : (numericSpoken[2] || '00')];
  }
  const explicitTime = spokenTime || message.match(/(?:as\s*)?(\d{1,2})[:h](\d{2})?\b/)
    || message.match(/(?:as\s+)(\d{1,2})(?:\s*h(?:oras)?)?\b/)
    // Hora "seca" logo depois do dia: "amanhã 10", "sábado 10", "dia 19 10".
    // O "-feira" precisa entrar: sem ele, "terça-feira 10" era recusado.
    || message.match(new RegExp(`(?:\\bhoje\\b|\\bamanha\\b|\\b(?:${WEEKDAY_PATTERN})(?:-feira)?\\b|\\bdia\\s+\\d{1,2}\\b)(?:\\s+que\\s+vem)?\\s+(\\d{1,2})(?:[:h](\\d{2})?)?\\b`));

  if (!explicitTime) {
    return { error: 'Não consegui identificar o horário. Envie como "sábado às 10:00" ou "20/12 às 14:00".' };
  }

  const hour = Number(explicitTime[1]);
  const minute = Number(explicitTime[2] || 0);
  if (hour > 23 || minute > 59) {
    return { error: 'Esse horário não é válido. Envie como "sábado às 10:00" ou "20/12 às 14:00".' };
  }

  const today = saoPauloNow(now);
  const todayDate = calendarDate(today.year, today.month, today.day);
  let date = null;
  const dateMatch = message.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/);
  const weekdayMatch = message.match(new RegExp(`\\b(${WEEKDAY_PATTERN})\\b`));
  const dayOfMonthMatch = message.match(/\bdia\s+(\d{1,2})\b/);
  const monthNameMatch = message.match(new RegExp(`\\b(\\d{1,2})\\s+de\\s+(${Object.keys(MONTHS).join('|')})(?:\\s+de\\s+(\\d{4}))?\\b`));

  if (dateMatch) {
    const day = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    let year = dateMatch[3] ? Number(dateMatch[3]) : today.year;
    date = calendarDate(year, month, day);
    if (!date) return { error: 'Essa data não existe. Confira o dia e o mês e tente de novo.' };

    // Sem ano, uma data que já passou neste ano é interpretada como do ano seguinte.
    if (!dateMatch[3] && toISODate(date) < toISODate(calendarDate(today.year, today.month, today.day))) {
      year += 1;
      date = calendarDate(year, month, day);
    }
  } else if (monthNameMatch) {
    const day = Number(monthNameMatch[1]);
    const month = MONTHS[monthNameMatch[2]];
    let year = monthNameMatch[3] ? Number(monthNameMatch[3]) : today.year;
    date = calendarDate(year, month, day);
    if (!date) return { error: 'Essa data não existe. Confira o dia e o mês e tente de novo.' };
    if (!monthNameMatch[3] && toISODate(date) < toISODate(todayDate)) {
      year += 1;
      date = calendarDate(year, month, day);
      if (!date) return { error: 'Essa data não existe. Confira o dia e o mês e tente de novo.' };
    }
  } else if (/\bdaqui\s+(?:a\s+)?(\d+|uma?|duas|dois|tres|quatro|cinco|seis|sete)\s+(dias?|semanas?)\b/.test(message)) {
    // "Daqui a uma semana", "daqui a 7 dias": sem este ramo, a data
    // não era identificada e o cliente tinha que reformular.
    const relative = message.match(/\bdaqui\s+(?:a\s+)?(\d+|uma?|duas|dois|tres|quatro|cinco|seis|sete)\s+(dias?|semanas?)\b/);
    const countWords = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7 };
    const amount = /^\d+$/.test(relative[1]) ? Number(relative[1]) : countWords[relative[1]];
    date = calendarDate(today.year, today.month, today.day);
    date.setUTCDate(date.getUTCDate() + amount * (relative[2].startsWith('semana') ? 7 : 1));
  } else if (/\bhoje\b/.test(message)) {
    date = todayDate;
  } else if (/\bdepois\s+de\s+amanha\b/.test(message)) {
    // Antes do "amanhã" puro: sem isto, "depois de amanhã" caía no
    // ramo seguinte e agendava um dia antes do pedido.
    date = calendarDate(today.year, today.month, today.day);
    date.setUTCDate(date.getUTCDate() + 2);
  } else if (/\bamanha\b/.test(message)) {
    date = calendarDate(today.year, today.month, today.day);
    date.setUTCDate(date.getUTCDate() + 1);
  } else if (weekdayMatch) {
    const target = WEEKDAYS[weekdayMatch[1]];
    let offset = (target - todayDate.getUTCDay() + 7) % 7;
    const timeAlreadyPassedToday = hour < today.hour
      || (hour === today.hour && minute <= today.minute);
    // "terça que vem" numa terça é a da semana que vem, mesmo com
    // horário ainda livre hoje; sem o "que vem", hoje só vale se o
    // horário ainda não passou.
    if (offset === 0 && (timeAlreadyPassedToday || /\bque\s+vem\b|\bproxim[ao]\b/.test(message))) {
      offset = 7;
    }
    // "Sábado da semana que vem" é o sábado da outra semana, não o
    // próximo: sem isto, numa sexta ele agendava para amanhã, uma
    // semana antes do pedido. Vale também para "semana que vem sábado".
    if (/\bsemana\s+que\s+vem\b/.test(message) && offset < 7) {
      offset += 7;
    }
    date = calendarDate(today.year, today.month, today.day);
    date.setUTCDate(date.getUTCDate() + offset);
  } else if (dayOfMonthMatch) {
    const day = Number(dayOfMonthMatch[1]);
    date = calendarDate(today.year, today.month, day);
    if (!date) return { error: 'Essa data não existe. Confira o dia e tente de novo.' };
    // "dia 5" depois do dia 5 é o dia 5 do mês que vem.
    if (toISODate(date) < toISODate(todayDate)) {
      const nextMonth = today.month === 12
        ? { year: today.year + 1, month: 1 }
        : { year: today.year, month: today.month + 1 };
      date = calendarDate(nextMonth.year, nextMonth.month, day);
      if (!date) return { error: 'Essa data não existe. Confira o dia e tente de novo.' };
    }
  } else {
    return { error: 'Não consegui identificar a data. Envie como "sábado às 10:00", "amanhã às 14:00" ou "20/12 às 14:00".' };
  }

  const isoDate = toISODate(date);
  const todayISO = toISODate(calendarDate(today.year, today.month, today.day));

  if (isoDate < todayISO || (isoDate === todayISO && (hour < today.hour || (hour === today.hour && minute <= today.minute)))) {
    return { error: 'Esse dia/horário já passou. Escolha um horário futuro, por favor.' };
  }

  if (date.getUTCDay() === 0) {
    return { error: 'A Luck Barbearia não abre aos domingos. Escolha um dia de segunda a sábado.' };
  }

  const closedDay = (business.closedDates || []).find((item) => item.date === isoDate);
  if (closedDay) {
    return {
      error: `A Luck Barbearia não abre em ${formatDateBR(isoDate)}${closedDay.reason ? ` (${closedDay.reason})` : ''}. Escolha outro dia, por favor.`
    };
  }

  if (minute !== 0 && minute !== 30) {
    return { error: 'Os atendimentos começam a cada 30 minutos. Escolha um horário como 14:00 ou 14:30.' };
  }

  const startMinutes = hour * 60 + minute;
  if (startMinutes < 9 * 60 || startMinutes > 19 * 60 + 30) {
    return { error: 'Atendemos de segunda a sábado, das 09:00 às 20:00. O último horário começa às 19:30.' };
  }

  return { date: isoDate, time: `${pad(hour)}:${pad(minute)}` };
}

export class AppointmentStore {
  constructor(filePath = process.env.APPOINTMENTS_FILE || DEFAULT_APPOINTMENTS_FILE) {
    this.filePath = filePath;
  }

  list() {
    try {
      const data = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return Array.isArray(data) ? data : [];
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  saveAll(appointments) {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    fs.writeFileSync(temporary, `${JSON.stringify(appointments, null, 2)}\n`, 'utf8');
    fs.renameSync(temporary, this.filePath);
  }

  chooseBarber(appointments, { date, time, barberId = null, barbers = [], blocks = [], excludeId = null }) {
    const registeredBarbers = barbers.length ? barbers : [{ id: null, name: '' }];
    const sameSlot = appointments.filter((item) => (
      item.id !== excludeId
      && item.status === 'confirmado'
      && item.date === date
      && item.time === time
    ));

    const applicableBlocks = blocks.filter((block) => blockAppliesTo(block, date, time));
    const wholeShopBlock = applicableBlocks.find((block) => !block.barberId);
    if (wholeShopBlock) {
      return {
        ok: false,
        code: 'blocked',
        error: `Esse horário está bloqueado${wholeShopBlock.reason ? ` (${wholeShopBlock.reason})` : ''}. Escolha outro horário, por favor.`
      };
    }
    const blockedByBarber = new Map(
      applicableBlocks.filter((block) => block.barberId).map((block) => [block.barberId, block])
    );

    const occupiedBarberIds = new Set(sameSlot.map((item) => item.barberId).filter(Boolean));
    blockedByBarber.forEach((block, blockedBarberId) => occupiedBarberIds.add(blockedBarberId));
    // Agendamentos antigos, sem barbeiro gravado, ocupam os primeiros barbeiros da lista.
    const legacyCount = sameSlot.filter((item) => !item.barberId).length;
    registeredBarbers.slice(0, legacyCount).forEach((barber) => occupiedBarberIds.add(barber.id));

    if (barberId) {
      const barber = registeredBarbers.find((item) => item.id === barberId);
      if (!barber) {
        return { ok: false, code: 'barber_not_found', error: 'Esse barbeiro não está cadastrado.' };
      }
      if (occupiedBarberIds.has(barber.id)) {
        const block = blockedByBarber.get(barber.id);
        return {
          ok: false,
          code: 'barber_busy',
          error: block
            ? `${barber.name} está indisponível nesse horário${block.reason ? ` (${block.reason})` : ''}.`
            : `${barber.name} já tem um atendimento nesse horário.`
        };
      }
      return { ok: true, barber };
    }

    const barber = registeredBarbers.find((item) => !occupiedBarberIds.has(item.id));
    if (!barber) {
      return {
        ok: false,
        code: 'slot_full',
        error: 'Todos os barbeiros estão ocupados nesse horário. Escolha outro horário, por favor.'
      };
    }
    return { ok: true, barber };
  }

  // Mesmo telefone + mesmo nome + mesmo horário é quase sempre toque duplo ou
  // repetição do fluxo: sem essa trava, um cliente só ocupava os 2 barbeiros.
  // Nome diferente no mesmo telefone continua permitido (ex.: pai e filho).
  findDuplicate(appointments, { customerName, phone, date, time, excludeId = null }) {
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    if (!cleanPhone) return null;
    return appointments.find((item) => (
      item.id !== excludeId
      && item.status === 'confirmado'
      && item.phone === cleanPhone
      && item.date === date
      && item.time === time
      && normalize(item.customerName) === normalize(customerName)
    )) || null;
  }

  duplicateError(date, time) {
    return {
      ok: false,
      code: 'duplicate',
      error: `Já existe um agendamento para esse cliente em ${formatDateBR(date)} às ${time}. Se for para outra pessoa no mesmo telefone, agende com o nome dela; se quiser mudar o horário, use a opção de remarcar.`
    };
  }

  create({ customerName, phone, service, price, date, time, barberId = null, barbers = [], blocks = [] }) {
    const appointments = this.list();
    if (this.findDuplicate(appointments, { customerName, phone, date, time })) {
      return this.duplicateError(date, time);
    }
    const choice = this.chooseBarber(appointments, { date, time, barberId, barbers, blocks });
    if (!choice.ok) return choice;

    const appointment = {
      id: crypto.randomUUID(),
      customerName,
      phone: String(phone || '').replace(/\D/g, ''),
      service,
      price,
      barberId: choice.barber.id,
      barberName: choice.barber.name,
      durationMinutes: 30,
      date,
      time,
      status: 'confirmado',
      paymentStatus: 'pendente',
      paymentMethod: null,
      attendance: 'pendente',
      confirmedByCustomer: false,
      reminderSentAt: null,
      rating: null,
      depositStatus: 'nao_solicitado',
      createdAt: new Date().toISOString()
    };

    appointments.push(appointment);
    appointments.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    this.saveAll(appointments);
    return { ok: true, appointment };
  }

  listByPhone(phone) {
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    return this.list()
      .filter((item) => item.phone === cleanPhone && item.status === 'confirmado')
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }

  update(id, patch) {
    const appointments = this.list();
    const appointment = appointments.find((item) => item.id === id);
    if (!appointment) return null;
    Object.assign(appointment, patch, { updatedAt: new Date().toISOString() });
    this.saveAll(appointments);
    return appointment;
  }

  listAllByPhone(phone) {
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    return this.list()
      .filter((item) => item.phone === cleanPhone)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }

  getById(id) {
    return this.list().find((item) => item.id === id) || null;
  }

  cancel(id) {
    const appointments = this.list();
    const appointment = appointments.find((item) => item.id === id);
    if (!appointment) return null;
    appointment.status = 'cancelado';
    appointment.cancelledAt = new Date().toISOString();
    this.saveAll(appointments);
    return appointment;
  }

  reschedule(id, { date, time, barberId = null, barbers = [], blocks = [] }) {
    const appointments = this.list();
    const appointment = appointments.find((item) => item.id === id && item.status === 'confirmado');
    if (!appointment) {
      return { ok: false, code: 'not_found', error: 'Agendamento não encontrado ou já cancelado.' };
    }

    if (this.findDuplicate(appointments, {
      customerName: appointment.customerName,
      phone: appointment.phone,
      date,
      time,
      excludeId: id
    })) {
      return this.duplicateError(date, time);
    }

    const choice = this.chooseBarber(appointments, {
      date,
      time,
      barberId,
      barbers,
      blocks,
      excludeId: id
    });
    if (!choice.ok) return choice;

    const moved = appointment.date !== date || appointment.time !== time;
    appointment.previousDate = appointment.date;
    appointment.previousTime = appointment.time;
    appointment.date = date;
    appointment.time = time;
    if (moved) {
      // Lembrete e confirmação valiam para o horário antigo: sem reiniciar,
      // o cliente remarcado não receberia lembrete do novo horário.
      appointment.reminderSentAt = null;
      appointment.confirmedByCustomer = false;
      appointment.confirmedAt = null;
      appointment.attendance = 'pendente';
    }
    appointment.barberId = choice.barber.id;
    appointment.barberName = choice.barber.name;
    appointment.rescheduledAt = new Date().toISOString();

    appointments.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    this.saveAll(appointments);
    return { ok: true, appointment };
  }
}
