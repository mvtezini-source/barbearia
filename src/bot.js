import { business } from './config.js';
import { formatDateBR, parseAppointmentDateTime, saoPauloNow } from './appointments.js';
import { loyaltyStatus } from './features.js';

function normalize(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function servicesList() {
  return business.services
    .map((service, index) => {
      const details = [service.duration, service.price].filter(Boolean).join(' — ');
      return `${index + 1} - ${service.name}${details ? ` (${details})` : ''}`;
    })
    .join('\n');
}

export function menuText() {
  return [
    `Olá! Bem-vindo(a) ao atendimento de ${business.name}.`,
    '',
    'Como posso ajudar?',
    '1 - Agendar um horário',
    '2 - Ver serviços e preços',
    '3 - Horário de atendimento',
    '4 - Endereço e formas de pagamento',
    '5 - Falar com um atendente',
    '6 - Ver meus agendamentos',
    '7 - Cancelar ou remarcar',
    '8 - Repetir meu último atendimento',
    '9 - Avaliar meu atendimento',
    '10 - Meus pontos de fidelidade',
    '',
    'Responda com o número da opção desejada.'
  ].join('\n');
}

function clearSession(session) {
  delete session.step;
  delete session.data;
}

function barbersList() {
  return [
    '1 - Qualquer barbeiro disponível',
    ...business.barbers.map((barber, index) => `${index + 2} - ${barber.name}`)
  ].join('\n');
}

function attemptBooking(session, context, parsed) {
  const { name, service, price, barberId } = session.data || {};
  const result = context.appointmentStore.create({
    customerName: name,
    phone: context.phone,
    service,
    price,
    date: parsed.date,
    time: parsed.time,
    barberId,
    barbers: business.barbers,
    blocks: context.blocks || context.blockStore?.list() || []
  });

  if (!result.ok && result.code === 'barber_busy') {
    session.data = { ...session.data, pendingDate: parsed.date, pendingTime: parsed.time };
    session.step = 'awaiting_barber';
    return [
      result.error,
      'Quer escolher outro barbeiro para o mesmo horário?',
      '',
      barbersList(),
      '',
      'Ou envie "cancelar" para voltar ao menu.'
    ].join('\n');
  }

  if (!result.ok && result.code === 'slot_full' && context.waitlistStore) {
    session.data = { ...session.data, pendingDate: parsed.date, pendingTime: parsed.time };
    session.step = 'awaiting_waitlist';
    return [
      result.error,
      '',
      'Quer entrar na lista de espera desse horário? Se alguém cancelar, avisamos você.',
      '',
      '1 - Sim, entrar na lista de espera',
      '2 - Não, escolher outro horário'
    ].join('\n');
  }

  if (!result.ok) {
    delete session.data.pendingDate;
    delete session.data.pendingTime;
    session.step = 'awaiting_datetime';
    return `${result.error}\n\nEnvie outro dia/horário ou "cancelar" para voltar ao menu.`;
  }

  clearSession(session);
  let appointment = result.appointment;
  context.notify?.('novo_agendamento', `Novo agendamento: ${appointment.customerName}, ${appointment.service}, ${formatDateBR(appointment.date)} às ${appointment.time} com ${appointment.barberName}.`, appointment);
  const depositLines = [];
  if (business.pixDeposit?.enabled) {
    appointment = context.appointmentStore.update(appointment.id, { depositStatus: 'solicitado' }) || appointment;
    depositLines.push('', `Para garantir o horário, envie o sinal de ${business.pixDeposit.amount} via Pix para a chave: ${business.pixDeposit.key}`);
  }
  return [
    'Agendamento confirmado! ✅',
    '',
    `Nome: ${appointment.customerName}`,
    `Serviço: ${appointment.service} (${appointment.price})`,
    `Barbeiro: ${appointment.barberName}`,
    `Data: ${formatDateBR(appointment.date)} às ${appointment.time}`,
    `Duração: ${appointment.durationMinutes} minutos`,
    `Endereço: ${business.address}`,
    `Protocolo: ${appointment.id.slice(0, 8)}`,
    ...depositLines,
    '',
    'Envie "menu" se precisar de outra coisa.'
  ].join('\n');
}


function appointmentLine(item) {
  return `${formatDateBR(item.date)} às ${item.time} — ${item.service} (${item.price})${item.barberName ? ` com ${item.barberName}` : ''} — protocolo ${item.id.slice(0, 8)}`;
}

function futureAppointments(context) {
  const now = saoPauloNow(context.now || new Date());
  const pad = (value) => String(value).padStart(2, '0');
  const current = `${now.year}-${pad(now.month)}-${pad(now.day)} ${pad(now.hour)}:${pad(now.minute)}`;
  return (context.appointmentStore?.listByPhone(context.phone) || [])
    .filter((item) => `${item.date} ${item.time}` > current);
}

function startManage(session, context, preferredAction = null) {
  const appointments = futureAppointments(context);
  if (!appointments.length) {
    clearSession(session);
    return 'Você não tem agendamentos futuros confirmados neste número. Para agendar, responda 1.';
  }

  session.step = 'awaiting_manage_choice';
  session.data = {
    appointmentIds: appointments.map((item) => item.id),
    preferredAction
  };

  return [
    preferredAction === 'cancel'
      ? 'Qual agendamento você quer cancelar?'
      : preferredAction === 'reschedule'
        ? 'Qual agendamento você quer remarcar?'
        : 'Qual agendamento você quer cancelar ou remarcar?',
    '',
    ...appointments.map((item, index) => `${index + 1} - ${appointmentLine(item)}`),
    '',
    'Responda com o número do agendamento ou envie "voltar".'
  ].join('\n');
}

function managedAppointment(session, context) {
  const appointment = context.appointmentStore?.getById(session.data?.appointmentId);
  const phone = String(context.phone || '').replace(/\D/g, '');
  if (!appointment || appointment.status !== 'confirmado' || appointment.phone !== phone) return null;
  return appointment;
}

function askManageAction(appointment) {
  return [
    `Agendamento selecionado: ${appointmentLine(appointment)}`,
    '',
    'O que você quer fazer?',
    '1 - Cancelar este agendamento',
    '2 - Remarcar para outro dia/horário',
    '3 - Voltar ao menu'
  ].join('\n');
}

function attemptReschedule(session, context, parsed, barberId) {
  const appointment = managedAppointment(session, context);
  if (!appointment) {
    clearSession(session);
    return 'Esse agendamento não foi encontrado ou já foi cancelado. Envie "menu" para ver as opções.';
  }

  const previousSlot = { date: appointment.date, time: appointment.time, barberId: appointment.barberId };
  const result = context.appointmentStore.reschedule(appointment.id, {
    date: parsed.date,
    time: parsed.time,
    barberId,
    barbers: business.barbers,
    blocks: context.blocks || context.blockStore?.list() || []
  });

  if (!result.ok && result.code === 'barber_busy') {
    session.data = {
      ...session.data,
      pendingDate: parsed.date,
      pendingTime: parsed.time
    };
    session.step = 'awaiting_reschedule_barber_choice';
    return [
      result.error,
      'Quer remarcar para esse mesmo horário com outro barbeiro disponível?',
      '',
      '1 - Sim, qualquer barbeiro disponível',
      '2 - Não, escolher outro horário',
      '3 - Voltar ao menu'
    ].join('\n');
  }

  if (!result.ok) {
    session.step = 'awaiting_reschedule_datetime';
    return `${result.error}\n\nEnvie outro dia/horário ou "voltar" para sair.`;
  }

  clearSession(session);
  const updated = result.appointment;
  // Remarcar libera o horário antigo igual a um cancelamento: quem estava na
  // lista de espera daquele horário precisa ser avisado da vaga.
  if (previousSlot.date !== updated.date || previousSlot.time !== updated.time) {
    (context.onSlotFreed || context.onCancel)?.(previousSlot);
  }
  context.notify?.('remarcacao', `Remarcação: ${updated.customerName} para ${formatDateBR(updated.date)} às ${updated.time} com ${updated.barberName}.`, updated);
  return [
    'Agendamento remarcado! ✅',
    '',
    `Nome: ${updated.customerName}`,
    `Serviço: ${updated.service} (${updated.price})`,
    `Barbeiro: ${updated.barberName}`,
    `Novo horário: ${formatDateBR(updated.date)} às ${updated.time}`,
    `Endereço: ${business.address}`,
    `Protocolo: ${updated.id.slice(0, 8)}`,
    '',
    'Envie "menu" se precisar de outra coisa.'
  ].join('\n');
}

// session é um objeto por cliente, mantido em memória pelo servidor.
// Assim o fluxo de agendamento consegue lembrar nome e serviço escolhidos.
export function replyFor(text, session = {}, context = {}) {
  const original = String(text || '').trim();
  const message = normalize(original);

  if (!message) {
    return 'Recebi sua mensagem, mas ela veio vazia. Envie "menu" para ver as opções.';
  }

  if (message === 'menu' || message === 'voltar') {
    clearSession(session);
    return menuText();
  }

  // Dentro de um fluxo, "cancelar" significa sair dele.
  // Fora de um fluxo, significa cancelar um agendamento (tratado mais abaixo).
  if (message === 'cancelar' && session.step) {
    clearSession(session);
    return menuText();
  }


  if (session.step === 'awaiting_manage_choice') {
    const index = Number(message) - 1;
    const appointmentId = session.data?.appointmentIds?.[index];
    if (!appointmentId) {
      return 'Não reconheci esse número. Responda com o número do agendamento da lista ou envie "voltar".';
    }

    session.data = { ...session.data, appointmentId };
    const appointment = managedAppointment(session, context);
    if (!appointment) {
      clearSession(session);
      return 'Esse agendamento não foi encontrado ou já foi cancelado. Envie "menu" para ver as opções.';
    }

    if (session.data.preferredAction === 'cancel') {
      session.step = 'awaiting_cancel_confirmation';
      return [
        `Você quer cancelar este agendamento?`,
        appointmentLine(appointment),
        '',
        '1 - Sim, cancelar',
        '2 - Não, voltar ao menu'
      ].join('\n');
    }

    if (session.data.preferredAction === 'reschedule') {
      session.step = 'awaiting_reschedule_datetime';
      return [
        `Vamos remarcar: ${appointmentLine(appointment)}`,
        '',
        'Qual é o novo dia e horário?',
        'Exemplo: sábado às 10:00, amanhã às 10:30 ou 20/12 às 14:00.'
      ].join('\n');
    }

    session.step = 'awaiting_manage_action';
    return askManageAction(appointment);
  }

  if (session.step === 'awaiting_manage_action') {
    const appointment = managedAppointment(session, context);
    if (!appointment) {
      clearSession(session);
      return 'Esse agendamento não foi encontrado ou já foi cancelado. Envie "menu" para ver as opções.';
    }

    if (message === '1' || message.includes('cancelar')) {
      session.step = 'awaiting_cancel_confirmation';
      return [
        'Você quer cancelar este agendamento?',
        appointmentLine(appointment),
        '',
        '1 - Sim, cancelar',
        '2 - Não, voltar ao menu'
      ].join('\n');
    }

    if (message === '2' || message.includes('remarcar')) {
      session.step = 'awaiting_reschedule_datetime';
      return [
        `Vamos remarcar: ${appointmentLine(appointment)}`,
        '',
        'Qual é o novo dia e horário?',
        'Exemplo: sábado às 10:00, amanhã às 10:30 ou 20/12 às 14:00.'
      ].join('\n');
    }

    if (message === '3') {
      clearSession(session);
      return menuText();
    }

    return askManageAction(appointment);
  }

  if (session.step === 'awaiting_cancel_confirmation') {
    const appointment = managedAppointment(session, context);
    if (!appointment) {
      clearSession(session);
      return 'Esse agendamento não foi encontrado ou já foi cancelado. Envie "menu" para ver as opções.';
    }

    if (message === '1' || message === 'sim') {
      const cancelled = context.appointmentStore.cancel(appointment.id);
      context.notify?.('cancelamento', `Cancelamento: ${cancelled.customerName}, ${formatDateBR(cancelled.date)} às ${cancelled.time}.`, cancelled);
      context.onCancel?.(cancelled);
      clearSession(session);
      return [
        'Agendamento cancelado. ✅',
        '',
        appointmentLine(cancelled),
        '',
        'Se quiser marcar outro horário, responda 1.'
      ].join('\n');
    }

    if (message === '2' || message === 'nao') {
      clearSession(session);
      return `Tudo bem, mantive seu agendamento.\n\n${menuText()}`;
    }

    return 'Responda 1 para confirmar o cancelamento ou 2 para manter o agendamento.';
  }

  if (session.step === 'awaiting_reschedule_datetime') {
    const parsed = parseAppointmentDateTime(original, context.now);
    if (parsed.error) {
      return `${parsed.error}\n\nTente novamente ou envie "voltar" para sair.`;
    }
    if (!context.appointmentStore) {
      return 'A agenda ainda não foi configurada neste servidor. Fale com um atendente, por favor.';
    }
    const appointment = managedAppointment(session, context);
    // Primeiro tenta manter o mesmo barbeiro.
    return attemptReschedule(session, context, parsed, appointment?.barberId || null);
  }

  if (session.step === 'awaiting_reschedule_barber_choice') {
    if (message === '1' || message === 'sim') {
      return attemptReschedule(session, context, {
        date: session.data.pendingDate,
        time: session.data.pendingTime
      }, null);
    }
    if (message === '2' || message === 'nao') {
      session.step = 'awaiting_reschedule_datetime';
      return 'Sem problema. Qual outro dia e horário você prefere? Exemplo: sábado às 10:00 ou 20/12 às 14:00.';
    }
    if (message === '3') {
      clearSession(session);
      return menuText();
    }
    return 'Responda 1 para aceitar outro barbeiro, 2 para escolher outro horário ou 3 para voltar ao menu.';
  }


  if (session.step === 'awaiting_waitlist') {
    if (message === '1' || message === 'sim') {
      const phone = String(context.phone || '').replace(/\D/g, '');
      // Mesmo telefone + mesmo nome + mesmo horário já na fila não entra de
      // novo: a entrada repetida travaria o aviso de vaga para os próximos.
      const alreadyWaiting = context.waitlistStore.list().some((item) => (
        (item.status === 'aguardando' || item.status === 'vaga_aberta')
        && item.phone === phone
        && item.date === session.data.pendingDate
        && item.time === session.data.pendingTime
        && normalize(item.customerName) === normalize(session.data.name)
      ));
      if (alreadyWaiting) {
        const { pendingDate, pendingTime } = session.data;
        clearSession(session);
        return `Você já está na lista de espera para ${formatDateBR(pendingDate)} às ${pendingTime}. Se abrir vaga, avisamos neste número.`;
      }
      const entry = context.waitlistStore.add({
        customerName: session.data.name,
        phone: String(context.phone || '').replace(/\D/g, ''),
        service: session.data.service,
        price: session.data.price,
        barberId: session.data.barberId || null,
        date: session.data.pendingDate,
        time: session.data.pendingTime,
        status: 'aguardando'
      });
      clearSession(session);
      context.notify?.('lista_espera', `Lista de espera: ${entry.customerName} para ${formatDateBR(entry.date)} às ${entry.time}.`, entry);
      return `Pronto! Você entrou na lista de espera para ${formatDateBR(entry.date)} às ${entry.time}. Se abrir vaga, avisamos neste número.`;
    }
    if (message === '2' || message === 'nao') {
      session.step = 'awaiting_datetime';
      return 'Sem problema. Qual outro dia e horário você prefere? Exemplo: sábado às 10:00 ou 20/12 às 14:00.';
    }
    return 'Responda 1 para entrar na lista de espera ou 2 para escolher outro horário.';
  }

  if (session.step === 'awaiting_rating') {
    const rating = Number(message);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return 'Envie uma nota de 1 a 5.';
    }
    context.appointmentStore.update(session.data.appointmentId, { rating, ratedAt: new Date().toISOString() });
    clearSession(session);
    return `Obrigado pela avaliação: ${rating} de 5! ⭐`;
  }

  if (session.step === 'awaiting_name') {
    session.data = { ...session.data, name: original };
    session.step = 'awaiting_service';
    return [
      `Obrigado, ${original}. Qual serviço você quer agendar?`,
      '',
      servicesList(),
      '',
      'Responda com o número do serviço ou envie "cancelar".'
    ].join('\n');
  }

  if (session.step === 'awaiting_service') {
    const index = Number(message) - 1;
    const service = business.services[index]
      || business.services.find((item) => normalize(item.name) === message);

    if (!service) {
      return `Não reconheci esse serviço. Escolha uma opção:\n\n${servicesList()}`;
    }

    session.data = { ...session.data, service: service.name, price: service.price };
    session.step = 'awaiting_barber';
    return [
      `Perfeito: ${service.name} (${service.price}).`,
      'Você tem preferência de barbeiro?',
      '',
      barbersList()
    ].join('\n');
  }

  if (session.step === 'awaiting_barber') {
    let barberId = null;

    if (message === '1' || message.includes('qualquer')) {
      barberId = null;
    } else {
      const index = Number(message) - 2;
      const barber = business.barbers[index]
        || business.barbers.find((item) => normalize(item.name) === message);
      if (!barber) {
        return `Não reconheci essa opção. Escolha:\n\n${barbersList()}`;
      }
      barberId = barber.id;
    }

    session.data = { ...session.data, barberId };

    // Se o cliente já tinha escolhido o horário e só trocou de barbeiro, tenta reservar direto.
    if (session.data.pendingDate && session.data.pendingTime) {
      if (!context.appointmentStore) {
        return 'A agenda ainda não foi configurada neste servidor. Fale com um atendente, por favor.';
      }
      return attemptBooking(session, context, {
        date: session.data.pendingDate,
        time: session.data.pendingTime
      });
    }

    session.step = 'awaiting_datetime';
    return [
      'Qual dia e horário você prefere?',
      'Atendemos de segunda a sábado, das 09:00 às 20:00, com horários a cada 30 minutos.',
      'Exemplo: sábado às 10:00, amanhã às 10:30 ou 20/12 às 14:00.'
    ].join('\n');
  }

  if (session.step === 'awaiting_datetime') {
    const parsed = parseAppointmentDateTime(original, context.now);

    if (parsed.error) {
      return `${parsed.error}\n\nTente novamente ou envie "cancelar" para voltar ao menu.`;
    }

    if (!context.appointmentStore) {
      return 'A agenda ainda não foi configurada neste servidor. Fale com um atendente, por favor.';
    }

    return attemptBooking(session, context, parsed);
  }

  if (['oi', 'ola', 'opa', 'bom dia', 'boa tarde', 'boa noite', 'ajuda'].some((word) => message.startsWith(word))) {
    return menuText();
  }



  if (message === 'confirmar' || message.includes('confirmar presenca') || message.includes('confirmo')) {
    const next = futureAppointments(context)[0];
    if (!next) return 'Não encontrei agendamento futuro neste número para confirmar.';
    context.appointmentStore.update(next.id, { confirmedByCustomer: true, confirmedAt: new Date().toISOString() });
    context.notify?.('confirmacao', `Presença confirmada: ${next.customerName}, ${formatDateBR(next.date)} às ${next.time}.`, next);
    return `Presença confirmada! ✅\n\n${appointmentLine(next)}\n\nTe esperamos na ${business.name}.`;
  }

  if (message === '8' || message.includes('repetir')) {
    const history = (context.appointmentStore?.listAllByPhone(context.phone) || [])
      .filter((item) => item.status === 'confirmado');
    const last = history[history.length - 1];
    if (!last) return 'Ainda não encontrei atendimento anterior neste número. Para agendar, responda 1.';
    session.step = 'awaiting_datetime';
    session.data = {
      name: last.customerName,
      service: last.service,
      price: last.price,
      barberId: last.barberId || null
    };
    return [
      `Seu último atendimento foi ${last.service} (${last.price})${last.barberName ? ` com ${last.barberName}` : ''}.`,
      '',
      'Quer repetir o mesmo serviço e barbeiro? Qual dia e horário?',
      'Exemplo: sábado às 10:00, amanhã às 10:30 ou 20/12 às 14:00.'
    ].join('\n');
  }

  if (message === '9' || message.includes('avaliar')) {
    const now = saoPauloNow(context.now || new Date());
    const pad = (value) => String(value).padStart(2, '0');
    const current = `${now.year}-${pad(now.month)}-${pad(now.day)} ${pad(now.hour)}:${pad(now.minute)}`;
    const candidates = (context.appointmentStore?.listAllByPhone(context.phone) || [])
      .filter((item) => item.status === 'confirmado' && !item.rating && `${item.date} ${item.time}` <= current);
    const last = candidates[candidates.length - 1];
    if (!last) return 'Não encontrei atendimento concluído sem avaliação neste número.';
    session.step = 'awaiting_rating';
    session.data = { appointmentId: last.id };
    return `Como foi seu atendimento de ${last.service}${last.barberName ? ` com ${last.barberName}` : ''}? Envie uma nota de 1 a 5.`;
  }

  if (message === '10' || message.includes('fidelidade') || message.includes('pontos')) {
    const status = loyaltyStatus(context.appointmentStore?.list() || [], context.phone, business.loyaltyGoal || 10);
    return [
      'Seu programa de fidelidade:',
      `Atendimentos concluídos: ${status.attended}`,
      `Progresso: ${status.progress}/${status.goal}`,
      status.freeAvailable
        ? `Você tem ${status.freeAvailable} atendimento(s) grátis disponível(is)! 🎁`
        : `Faltam ${status.remaining} atendimento(s) para ganhar 1 grátis.`
    ].join('\n');
  }

  if (message === '7') {
    return startManage(session, context);
  }

  if (message.includes('remarcar')) {
    return startManage(session, context, 'reschedule');
  }

  if (message === 'cancelar' || message.includes('cancelar agendamento') || message.includes('cancelar meu horario')) {
    return startManage(session, context, 'cancel');
  }

  if (message === '1' || message.includes('agendar') || message.includes('marcar horario')) {
    session.step = 'awaiting_name';
    session.data = {};
    return 'Claro! Para agendar, qual é o seu nome completo?';
  }

  if (message === '2' || message.includes('servico') || message.includes('preco') || message.includes('valor')) {
    return [
      'Estes são os nossos serviços:',
      '',
      servicesList(),
      '',
      'Para agendar, responda 1.'
    ].join('\n');
  }

  if (message === '3' || message.includes('horario de atendimento') || message.includes('funcionamento')) {
    return `Nosso horário de atendimento é ${business.hours}. Para agendar, responda 1.`;
  }

  if (message === '4' || message.includes('endereco') || message.includes('pagamento') || message.includes('onde fica')) {
    return [
      `Endereço: ${business.address}.`,
      `Formas de pagamento: ${business.payment}.`
    ].join('\n');
  }

  if (message === '5' || message.includes('atendente') || message.includes('humano')) {
    return 'Certo. Num sistema real, eu transferiria esta conversa para um atendente humano e avisaria a equipe.';
  }

  if (message === '6' || message.includes('meus agendamentos')) {
    const appointments = futureAppointments(context);
    if (!appointments.length) {
      return 'Você não tem agendamentos futuros confirmados neste número. Para agendar, responda 1.';
    }
    return [
      'Seus agendamentos confirmados:',
      '',
      ...appointments.map((item) => `• ${appointmentLine(item)}`)
    ].join('\n');
  }

  return `Não entendi ainda, mas posso ajudar com agendamento e informações.\n\n${menuText()}`;
}
