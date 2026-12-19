import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport } from '../src/reports.js';

test('relatório soma faturamento por barbeiro e serviço', () => {
  const report = buildReport([
    { date: '2026-12-12', status: 'confirmado', price: 'R$ 90,00', barberName: 'Barbeiro 1', service: 'Barba e cabelo' },
    { date: '2026-12-12', status: 'confirmado', price: 'R$ 50,00', barberName: 'Barbeiro 2', service: 'Cabelo' },
    { date: '2026-12-13', status: 'cancelado', price: 'R$ 50,00', barberName: 'Barbeiro 1', service: 'Barba' },
    { date: '2026-12-20', status: 'confirmado', price: 'R$ 20,00', barberName: 'Barbeiro 1', service: 'Sobrancelha' }
  ], { from: '2026-12-01', to: '2026-12-15' });

  assert.equal(report.confirmedAppointments, 2);
  assert.equal(report.cancelledAppointments, 1);
  assert.equal(report.revenue, 140);
  assert.equal(report.averageTicket, 70);
  assert.equal(report.byBarber[0].name, 'Barbeiro 1');
  assert.equal(report.byService[0].name, 'Barba e cabelo');
});
