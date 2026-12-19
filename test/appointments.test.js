import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppointmentStore, parseAppointmentDateTime } from '../src/appointments.js';

const now = new Date('2026-12-11T15:00:00Z'); // 12:00 em São Paulo

test('interpreta data e horário', () => {
  assert.deepEqual(parseAppointmentDateTime('12/12 às 14:30', now), {
    date: '2026-12-12',
    time: '14:30'
  });
  assert.deepEqual(parseAppointmentDateTime('amanhã às 10h', now), {
    date: '2026-12-12',
    time: '10:00'
  });
});

test('interpreta dia da semana, dia do mês e hora seca', () => {
  // Sexta 11/12/2026, 12:00 em São Paulo.
  assert.deepEqual(parseAppointmentDateTime('sábado às 10:00', now), {
    date: '2026-12-12', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('sexta 14h', now), {
    date: '2026-12-11', time: '14:00'
  });
  // Horário de hoje já passou: "sexta" vira a sexta da semana que vem.
  assert.deepEqual(parseAppointmentDateTime('sexta às 10:00', now), {
    date: '2026-12-18', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('segunda às 10:00', now), {
    date: '2026-12-14', time: '10:00'
  });
  assert.match(parseAppointmentDateTime('domingo às 10:00', now).error, /domingos/);
  assert.deepEqual(parseAppointmentDateTime('amanhã 10', now), {
    date: '2026-12-12', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('dia 19 às 10:00', now), {
    date: '2026-12-19', time: '10:00'
  });
  // Dia do mês que já passou é o do mês seguinte, virando o ano.
  assert.deepEqual(parseAppointmentDateTime('dia 5 às 10:00', now), {
    date: '2027-01-05', time: '10:00'
  });

  // Terça 15/12/2026, 20:34 em São Paulo.
  const tuesdayNight = new Date('2026-12-15T23:34:00Z');
  assert.deepEqual(parseAppointmentDateTime('sábado às 10h', tuesdayNight), {
    date: '2026-12-19', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('segunda 10', tuesdayNight), {
    date: '2026-12-21', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('terça que vem às 10:00', tuesdayNight), {
    date: '2026-12-22', time: '10:00'
  });
  // "Da semana que vem" é uma semana depois do próximo sábado (19/12),
  // não o sábado desta semana; nas duas ordens da frase.
  assert.deepEqual(parseAppointmentDateTime('sábado da semana que vem às 10h', tuesdayNight), {
    date: '2026-12-26', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('semana que vem sábado às 10h', tuesdayNight), {
    date: '2026-12-26', time: '10:00'
  });
  // Hora seca depois de dia com "-feira": "terça-feira 10".
  assert.deepEqual(parseAppointmentDateTime('terça-feira 10', now), {
    date: '2026-12-15', time: '10:00'
  });
});

test('interpreta depois de amanhã, mês por extenso e hora falada', () => {
  // Quarta 16/12/2026, 14:34 em São Paulo.
  const wednesday = new Date('2026-12-16T17:34:00Z');
  // Sem o ramo próprio, "depois de amanhã" agendava para amanhã.
  assert.deepEqual(parseAppointmentDateTime('depois de amanhã às 10h', wednesday), {
    date: '2026-12-18', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('meio-dia de sábado', wednesday), {
    date: '2026-12-19', time: '12:00'
  });
  assert.deepEqual(parseAppointmentDateTime('sábado às três da tarde', wednesday), {
    date: '2026-12-19', time: '15:00'
  });
  assert.deepEqual(parseAppointmentDateTime('sábado três e meia da tarde', wednesday), {
    date: '2026-12-19', time: '15:30'
  });
  assert.deepEqual(parseAppointmentDateTime('19 de dezembro às 10h', wednesday), {
    date: '2026-12-19', time: '10:00'
  });
  // Mês que já passou neste ano é o do ano seguinte.
  assert.deepEqual(parseAppointmentDateTime('2 de janeiro às 10h', wednesday), {
    date: '2027-01-02', time: '10:00'
  });
  // "10 e meia" não pode virar 10:00 em silêncio.
  assert.deepEqual(parseAppointmentDateTime('amanhã às 10 e meia', wednesday), {
    date: '2026-12-17', time: '10:30'
  });
  assert.deepEqual(parseAppointmentDateTime('sábado 10 e meia', wednesday), {
    date: '2026-12-19', time: '10:30'
  });
  // Hora numérica com período: "7 da noite" é 19:00, não fora do expediente.
  assert.deepEqual(parseAppointmentDateTime('sábado às 7 da noite', wednesday), {
    date: '2026-12-19', time: '19:00'
  });
  assert.deepEqual(parseAppointmentDateTime('dia 19 às 7 e meia da noite', wednesday), {
    date: '2026-12-19', time: '19:30'
  });
  assert.deepEqual(parseAppointmentDateTime('meio-dia e meia de sábado', wednesday), {
    date: '2026-12-19', time: '12:30'
  });
  // Sem período, "três e meia" só cabe na tarde do expediente.
  assert.deepEqual(parseAppointmentDateTime('sábado às três e meia', wednesday), {
    date: '2026-12-19', time: '15:30'
  });
  // Hora por extenso sem período: "às dez", "dez horas".
  assert.deepEqual(parseAppointmentDateTime('amanhã às dez', wednesday), {
    date: '2026-12-17', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('sábado dez horas', wednesday), {
    date: '2026-12-19', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('sábado às três horas da tarde', wednesday), {
    date: '2026-12-19', time: '15:00'
  });
  // Palavra solta não é horário: "uma barba" não pode virar 13:00.
  assert.deepEqual(parseAppointmentDateTime('quero uma barba sábado às 10h', wednesday), {
    date: '2026-12-19', time: '10:00'
  });
  // "Daqui a..." conta a partir de hoje.
  assert.deepEqual(parseAppointmentDateTime('daqui a uma semana às 10h', wednesday), {
    date: '2026-12-23', time: '10:00'
  });
  assert.deepEqual(parseAppointmentDateTime('daqui a 2 dias às dez', wednesday), {
    date: '2026-12-18', time: '10:00'
  });
});

test('rejeita domingo, horário quebrado e fora do expediente', () => {
  assert.match(parseAppointmentDateTime('13/12 às 14:00', now).error, /domingos/);
  assert.match(parseAppointmentDateTime('12/12 às 14:15', now).error, /30 minutos/);
  assert.match(parseAppointmentDateTime('12/12 às 20:00', now).error, /último horário/);
});

test('rejeita feriado cadastrado e aceita o dia seguinte', () => {
  assert.match(parseAppointmentDateTime('25/12 às 10:00', now).error, /Natal/);
  assert.match(parseAppointmentDateTime('01/01/2027 às 10:00', now).error, /Ano Novo/);
  assert.deepEqual(parseAppointmentDateTime('26/12 às 10:00', now), {
    date: '2026-12-26',
    time: '10:00'
  });
});

const barbers = [
  { id: 'barbeiro-1', name: 'Barbeiro 1' },
  { id: 'barbeiro-2', name: 'Barbeiro 2' }
];

function tempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'luck-test-'));
  return new AppointmentStore(path.join(dir, 'appointments.json'));
}

function booking(overrides = {}) {
  return {
    customerName: 'Carlos',
    phone: '11999990000',
    service: 'Cabelo',
    price: 'R$ 50,00',
    date: '2026-12-19',
    time: '10:00',
    barbers,
    blocks: [],
    ...overrides
  };
}

test('mesmo cliente não ocupa os dois barbeiros no mesmo horário', () => {
  const store = tempStore();
  assert.equal(store.create(booking()).ok, true);

  const duplicate = store.create(booking());
  assert.equal(duplicate.ok, false);
  assert.equal(duplicate.code, 'duplicate');
  assert.equal(store.list().filter((item) => item.status === 'confirmado').length, 1);

  // Outra pessoa no mesmo telefone (pai e filho) continua podendo agendar.
  const family = store.create(booking({ customerName: 'Pedro' }));
  assert.equal(family.ok, true);
  assert.equal(family.appointment.barberId, 'barbeiro-2');
});

test('remarcar reinicia lembrete e confirmação do novo horário', () => {
  const store = tempStore();
  const { appointment } = store.create(booking());
  store.update(appointment.id, {
    reminderSentAt: '2026-12-18T13:00:00.000Z',
    confirmedByCustomer: true,
    confirmedAt: '2026-12-18T13:05:00.000Z'
  });

  const moved = store.reschedule(appointment.id, {
    date: '2026-12-21', time: '11:00', barbers, blocks: []
  });
  assert.equal(moved.ok, true);
  assert.equal(moved.appointment.reminderSentAt, null);
  assert.equal(moved.appointment.confirmedByCustomer, false);
  assert.equal(moved.appointment.confirmedAt, null);

  // Remarcar para cima de outro agendamento do mesmo cliente também é recusado.
  const other = store.create(booking({ date: '2026-12-22', time: '09:00' }));
  assert.equal(other.ok, true);
  const clash = store.reschedule(other.appointment.id, {
    date: '2026-12-21', time: '11:00', barbers, blocks: []
  });
  assert.equal(clash.ok, false);
  assert.equal(clash.code, 'duplicate');
});
