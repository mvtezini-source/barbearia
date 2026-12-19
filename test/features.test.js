import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppointmentStore } from '../src/appointments.js';
import { JsonStore } from '../src/store.js';
import { replyFor } from '../src/bot.js';
import { appointmentsCsv, appointmentsIcs, buildClients, dueReminders, loyaltyStatus } from '../src/features.js';

function context() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'luck-features-'));
  return {
    phone: '5511999999999',
    now: new Date('2026-12-11T15:00:00Z'),
    appointmentStore: new AppointmentStore(path.join(directory, 'appointments.json')),
    waitlistStore: new JsonStore(path.join(directory, 'waitlist.json')),
    notifications: [],
    notify(type, message) { this.notifications.push({ type, message }); }
  };
}

function book(ctx, name, barberOption, dateTime) {
  const session = {};
  replyFor('1', session, ctx);
  replyFor(name, session, ctx);
  replyFor('1', session, ctx);
  replyFor(barberOption, session, ctx);
  return { session, reply: replyFor(dateTime, session, ctx) };
}

test('lista de espera quando horário lota', () => {
  const ctx = context();
  book(ctx, 'Cliente Um', '1', '12/12 às 14:00');
  book({ ...ctx, phone: '5511888888888' }, 'Cliente Dois', '1', '12/12 às 14:00');
  const third = book({ ...ctx, phone: '5511777777777' }, 'Cliente Três', '1', '12/12 às 14:00');
  assert.match(third.reply, /lista de espera/);
  const reply = replyFor('1', third.session, { ...ctx, phone: '5511777777777' });
  assert.match(reply, /entrou na lista de espera/);
  assert.equal(ctx.waitlistStore.list().length, 1);

  // Repetir o fluxo não cria uma segunda entrada para o mesmo cliente.
  const again = book({ ...ctx, phone: '5511777777777' }, 'Cliente Três', '1', '12/12 às 14:00');
  assert.match(again.reply, /lista de espera/);
  const repeatReply = replyFor('1', again.session, { ...ctx, phone: '5511777777777' });
  assert.match(repeatReply, /já está na lista de espera/);
  assert.equal(ctx.waitlistStore.list().length, 1);
});

test('confirmar presença, repetir, avaliar e fidelidade', () => {
  const ctx = context();
  book(ctx, 'Marcelo Silva', '2', '12/12 às 14:00');
  assert.match(replyFor('CONFIRMAR', {}, ctx), /Presença confirmada/);
  assert.equal(ctx.appointmentStore.list()[0].confirmedByCustomer, true);

  const repeatSession = {};
  assert.match(replyFor('8', repeatSession, ctx), /último atendimento foi Cabelo/);
  assert.match(replyFor('14/12 às 10:00', repeatSession, ctx), /Agendamento confirmado/);

  const appointment = ctx.appointmentStore.list()[0];
  ctx.appointmentStore.update(appointment.id, { attendance: 'presente', paymentStatus: 'pago', paymentMethod: 'Pix' });
  const ratingSession = {};
  const later = { ...ctx, now: new Date('2026-12-13T15:00:00Z') };
  assert.match(replyFor('9', ratingSession, later), /nota de 1 a 5/);
  assert.match(replyFor('5', ratingSession, later), /5 de 5/);
  assert.match(replyFor('10', {}, ctx), /Progresso: 1\/10/);
});

test('clientes, lembrete, CSV e ICS', () => {
  const appointments = [{
    id: 'abc', customerName: 'Marcelo', phone: '5511999999999', service: 'Cabelo',
    price: 'R$ 50,00', barberName: 'Barbeiro 1', date: '2026-12-12', time: '14:00',
    status: 'confirmado', attendance: 'presente', paymentStatus: 'pago', rating: 5
  }];
  assert.equal(buildClients(appointments)[0].spent, 50);
  assert.equal(loyaltyStatus(appointments, '5511999999999').attended, 1);
  assert.equal(dueReminders(appointments, new Date('2026-12-11T15:00:00Z'), 48).length, 1);
  assert.match(appointmentsCsv(appointments), /Marcelo/);
  assert.match(appointmentsIcs(appointments), /BEGIN:VEVENT/);
});
