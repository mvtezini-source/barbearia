// Edite apenas este arquivo para personalizar o bot com os dados reais.
export const business = {
  name: 'Luck Barbearia',
  services: [
    { name: 'Cabelo', price: 'R$ 50,00', duration: '30 min' },
    { name: 'Barba', price: 'R$ 50,00', duration: '30 min' },
    { name: 'Barba e cabelo', price: 'R$ 90,00', duration: '30 min' },
    { name: 'Sobrancelha', price: 'R$ 20,00', duration: '30 min' }
  ],
  // A capacidade de cada horário é a quantidade de barbeiros cadastrados aqui.
  // Para aumentar ou diminuir, basta adicionar ou remover um barbeiro desta lista.
  barbers: [
    { id: 'barbeiro-1', name: 'Barbeiro 1', commissionRate: 0 },
    { id: 'barbeiro-2', name: 'Barbeiro 2', commissionRate: 0 }
  ],
  // Horário de almoço: ativar e ajustar quando Marcelo confirmar horário e dias.
  lunchBreak: {
    enabled: false,
    startTime: '12:00',
    endTime: '13:00',
    weekdays: [1, 2, 3, 4, 5, 6]
  },
  // Dias em que a barbearia não abre (feriados). Para abrir num desses dias,
  // basta remover a data desta lista.
  closedDates: [
    { date: '2026-12-25', reason: 'Natal' },
    { date: '2027-01-01', reason: 'Ano Novo' }
  ],
  reminderHoursBefore: 24,
  loyaltyGoal: 10,
  // Sinal via Pix manual: ativar e preencher a chave quando Marcelo decidir.
  pixDeposit: { enabled: false, amount: 'R$ 20,00', key: '' },
  ownerPhone: '',
  hours: 'de segunda a sábado, das 09:00 às 20:00',
  address: 'Rua das Palmeiras, 120 - Jardim Teste',
  payment: 'cartão de débito, cartão de crédito e Pix'
};
