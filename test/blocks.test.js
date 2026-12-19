import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BlockStore, blockAppliesTo } from '../src/blocks.js';
import { replyFor } from '../src/bot.js';
import { AppointmentStore } from '../src/appointments.js';

function temporaryStores() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'luck-bloqueios-'));
  return {
    appointmentStore: new AppointmentStore(path.join(directory, 'appointments.json')),
    blockStore: new BlockStore(path.join(directory, 'blocks.json'))
  };
}

function book(context, barberOption, dateTime) {
  const session = {};
  replyFor('1', session, context);
  replyFor('Marcelo Silva', session, context);
  replyFor('1', session, context);
  replyFor(barberOption, session, context);
  return replyFor(dateTime, session, context);
}

test('bloqueio semanal de almoço vale no dia certo', () => {
  const block = { weekday: 6, date: null, startTime: '12:00', endTime: '13:00' };
  assert.equal(blockAppliesTo(block, '2026-12-12', '12:30'), true); // sábado
  assert.equal(blockAppliesTo(block, '2026-12-14', '12:30'), false); // segunda
  assert.equal(blockAppliesTo(block, '2026-12-12', '13:00'), false);
});

test('folga de um barbeiro não bloqueia o outro', () => {
  const { appointmentStore, blockStore } = temporaryStores();
  blockStore.create({
    barberId: 'barbeiro-1',
    date: '2026-12-12',
    startTime: '09:00',
    endTime: '20:00',
    reason: 'folga'
  });
  const context = {
    phone: '5511999999999',
    appointmentStore,
    blockStore,
    now: new Date('2026-12-11T15:00:00Z')
  };

  assert.match(book(context, '1', '12/12 às 14:00'), /Barbeiro 2/);
  assert.equal(appointmentStore.list().length, 1);
});

test('bloqueio da barbearia toda impede agendamento', () => {
  const { appointmentStore, blockStore } = temporaryStores();
  blockStore.create({
    barberId: null,
    date: '2026-12-12',
    startTime: '09:00',
    endTime: '20:00',
    reason: 'feriado'
  });
  const context = {
    phone: '5511999999999',
    appointmentStore,
    blockStore,
    now: new Date('2026-12-11T15:00:00Z')
  };

  assert.match(book(context, '1', '12/12 às 14:00'), /bloqueado \(feriado\)/);
  assert.equal(appointmentStore.list().length, 0);
});
