import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { replyFor } from '../src/bot.js';
import { AppointmentStore } from '../src/appointments.js';
import { business } from '../src/config.js';

function temporaryStore() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'luck-barbearia-'));
  return new AppointmentStore(path.join(directory, 'appointments.json'));
}

test('mostra menu de serviços e agendamento', () => {
  const reply = replyFor('oi');
  assert.match(reply, /Luck Barbearia/);
  assert.match(reply, /Agendar um horário/);
  assert.match(reply, /Ver meus agendamentos/);
});

test('mostra serviços e preços na opção 2', () => {
  const reply = replyFor('2');
  assert.match(reply, /Cabelo \(30 min — R\$ 50,00\)/);
  assert.match(reply, /Barba e cabelo \(30 min — R\$ 90,00\)/);
});

test('aceita 2 barbeiros no mesmo horário e bloqueia o terceiro', () => {
  const appointmentStore = temporaryStore();
  const baseContext = {
    appointmentStore,
    now: new Date('2026-12-11T15:00:00Z')
  };

  function book(name, phone, barberOption) {
    const context = { ...baseContext, phone };
    const session = {};
    replyFor('1', session, context);
    replyFor(name, session, context);
    replyFor('3', session, context); // barba e cabelo
    replyFor(barberOption, session, context);
    return { session, context, reply: replyFor('12/12 às 14:00', session, context) };
  }

  const first = book('Marcelo Silva', '5511999999999', '1'); // qualquer barbeiro
  assert.match(first.reply, /Agendamento confirmado/);
  assert.match(first.reply, /Barbeiro 1/);

  const second = book('Outro Cliente', '5511888888888', '1');
  assert.match(second.reply, /Agendamento confirmado/);
  assert.match(second.reply, /Barbeiro 2/);
  assert.equal(appointmentStore.list().length, 2);

  const third = book('Terceiro Cliente', '5511777777777', '1');
  assert.match(third.reply, /Todos os barbeiros estão ocupados/);
  assert.equal(appointmentStore.list().length, 2);
});

test('se o barbeiro escolhido estiver ocupado, oferece trocar', () => {
  const appointmentStore = temporaryStore();
  const baseContext = {
    appointmentStore,
    now: new Date('2026-12-11T15:00:00Z')
  };

  function start(name, phone) {
    const context = { ...baseContext, phone };
    const session = {};
    replyFor('1', session, context);
    replyFor(name, session, context);
    replyFor('1', session, context); // cabelo
    return { session, context };
  }

  const first = start('Cliente Um', '5511999999999');
  replyFor('2', first.session, first.context); // Barbeiro 1
  assert.match(replyFor('12/12 às 14:00', first.session, first.context), /Barbeiro 1/);

  const second = start('Cliente Dois', '5511888888888');
  replyFor('2', second.session, second.context); // também quer o Barbeiro 1
  assert.match(
    replyFor('12/12 às 14:00', second.session, second.context),
    /Barbeiro 1 já tem um atendimento/
  );
  // Aceita trocar para o Barbeiro 2 no mesmo horário.
  assert.match(replyFor('3', second.session, second.context), /Barbeiro 2/);
  assert.equal(appointmentStore.list().length, 2);
});


function seedAppointment(store, { name = 'Marcelo Silva', phone = '5511999999999', barberId = 'barbeiro-1', date = '2026-12-12', time = '14:00' } = {}) {
  const result = store.create({
    customerName: name,
    phone,
    service: 'Cabelo',
    price: 'R$ 50,00',
    date,
    time,
    barberId,
    barbers: business.barbers
  });
  assert.equal(result.ok, true);
  return result.appointment;
}

test('cancela agendamento pelo WhatsApp com confirmação', () => {
  const appointmentStore = temporaryStore();
  const appointment = seedAppointment(appointmentStore);
  const context = {
    phone: '5511999999999',
    appointmentStore,
    now: new Date('2026-12-11T15:00:00Z')
  };
  const session = {};

  assert.match(replyFor('7', session, context), /Qual agendamento/);
  assert.match(replyFor('1', session, context), /O que você quer fazer/);
  assert.match(replyFor('1', session, context), /quer cancelar/);
  assert.match(replyFor('1', session, context), /Agendamento cancelado/);
  assert.equal(appointmentStore.getById(appointment.id).status, 'cancelado');
});

test('remarca mantendo o barbeiro quando ele está livre', () => {
  const appointmentStore = temporaryStore();
  const appointment = seedAppointment(appointmentStore);
  const context = {
    phone: '5511999999999',
    appointmentStore,
    now: new Date('2026-12-11T15:00:00Z')
  };
  const session = {};

  assert.match(replyFor('remarcar', session, context), /quer remarcar/);
  assert.match(replyFor('1', session, context), /novo dia e horário/);
  const reply = replyFor('12/12 às 15:00', session, context);
  assert.match(reply, /Agendamento remarcado/);
  assert.match(reply, /Barbeiro 1/);
  assert.equal(appointmentStore.getById(appointment.id).time, '15:00');
});

test('remarca com outro barbeiro se o escolhido estiver ocupado', () => {
  const appointmentStore = temporaryStore();
  const appointment = seedAppointment(appointmentStore);
  seedAppointment(appointmentStore, {
    name: 'Outro Cliente',
    phone: '5511888888888',
    barberId: 'barbeiro-1',
    time: '15:00'
  });
  const context = {
    phone: '5511999999999',
    appointmentStore,
    now: new Date('2026-12-11T15:00:00Z')
  };
  const session = {};

  replyFor('7', session, context);
  replyFor('1', session, context);
  replyFor('2', session, context);
  assert.match(replyFor('12/12 às 15:00', session, context), /outro barbeiro disponível/);
  assert.match(replyFor('1', session, context), /Barbeiro 2/);
  assert.equal(appointmentStore.getById(appointment.id).barberName, 'Barbeiro 2');
});

test('remarcar avisa a lista de espera do horário liberado', () => {
  const appointmentStore = temporaryStore();
  seedAppointment(appointmentStore);
  const freedSlots = [];
  const context = {
    phone: '5511999999999',
    appointmentStore,
    now: new Date('2026-12-11T15:00:00Z'),
    onSlotFreed(slot) { freedSlots.push(slot); }
  };
  const session = {};

  replyFor('remarcar', session, context);
  replyFor('1', session, context);
  assert.match(replyFor('12/12 às 15:00', session, context), /Agendamento remarcado/);
  assert.deepEqual(freedSlots, [{ date: '2026-12-12', time: '14:00', barberId: 'barbeiro-1' }]);
});
