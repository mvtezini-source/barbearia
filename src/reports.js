export function priceNumber(price) {
  return Number(String(price || '').replace(/[^0-9,]/g, '').replace(',', '.')) || 0;
}

function groupBy(items, keyFn) {
  const groups = new Map();
  for (const item of items) {
    const key = keyFn(item);
    const current = groups.get(key) || { name: key, appointments: 0, revenue: 0 };
    current.appointments += 1;
    current.revenue += priceNumber(item.price);
    groups.set(key, current);
  }
  return [...groups.values()].sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name));
}

export function buildReport(appointments, { from, to, barbers = [] }) {
  const inPeriod = appointments.filter((item) => item.date >= from && item.date <= to);
  const confirmed = inPeriod.filter((item) => item.status === 'confirmado');
  const cancelled = inPeriod.filter((item) => item.status === 'cancelado');
  const revenue = confirmed.reduce((sum, item) => sum + priceNumber(item.price), 0);
  const paid = confirmed.filter((item) => item.paymentStatus === 'pago');
  const paidRevenue = paid.reduce((sum, item) => sum + priceNumber(item.price), 0);
  const ratings = confirmed.filter((item) => item.rating).map((item) => item.rating);
  const byBarber = groupBy(confirmed, (item) => item.barberName || 'Sem barbeiro').map((row) => {
    const barber = barbers.find((item) => item.name === row.name);
    const rate = Number(barber?.commissionRate || 0);
    const paidForBarber = paid
      .filter((item) => (item.barberName || 'Sem barbeiro') === row.name)
      .reduce((sum, item) => sum + priceNumber(item.price), 0);
    return { ...row, paidRevenue: paidForBarber, commissionRate: rate, commission: paidForBarber * rate };
  });

  return {
    from,
    to,
    confirmedAppointments: confirmed.length,
    cancelledAppointments: cancelled.length,
    revenue,
    averageTicket: confirmed.length ? revenue / confirmed.length : 0,
    paidRevenue,
    pendingRevenue: revenue - paidRevenue,
    byPaymentMethod: groupBy(paid, (item) => item.paymentMethod || 'Não informado'),
    attendance: {
      present: confirmed.filter((item) => item.attendance === 'presente').length,
      late: confirmed.filter((item) => item.attendance === 'atrasado').length,
      noShows: confirmed.filter((item) => item.attendance === 'faltou').length
    },
    averageRating: ratings.length ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length : null,
    ratingsCount: ratings.length,
    byBarber,
    byService: groupBy(confirmed, (item) => item.service || 'Sem serviço'),
    byDay: groupBy(confirmed, (item) => item.date)
      .sort((a, b) => a.name.localeCompare(b.name))
  };
}
