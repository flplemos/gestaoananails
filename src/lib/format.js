const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const formatBRL = (value) => brl.format(Number(value) || 0)

export const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

const pad = (n) => String(n).padStart(2, '0')

/** Data local no formato YYYY-MM-DD (evita o deslocamento de fuso do toISOString). */
export const toISODate = (d = new Date()) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export const fromISODate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const addDays = (iso, days) => {
  const d = fromISODate(iso)
  d.setDate(d.getDate() + days)
  return toISODate(d)
}

/** "2026-10" a partir de "2026-10-11". */
export const monthKey = (iso) => iso.slice(0, 7)

export const addMonths = (key, months) => {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1 + months, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export const formatMonthKey = (key) => {
  const [y, m] = key.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

export const formatDayLabel = (iso) => {
  const today = toISODate()
  if (iso === today) return 'Hoje'
  if (iso === addDays(today, -1)) return 'Ontem'
  if (iso === addDays(today, 1)) return 'Amanhã'
  return fromISODate(iso).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  })
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1)

export const formatLongDate = (iso) =>
  capitalize(
    fromISODate(iso).toLocaleDateString('pt-BR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  )

/** Converte "84 98619-1521" em "5584986191521" para o link wa.me. */
export const whatsappNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '')
  if (!digits) return ''
  return digits.length <= 11 ? `55${digits}` : digits
}

/** "Manutenção", "Tips e Banho em gel", "Tips, Banho em gel e Esmaltação". */
const joinNames = (names) =>
  names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`

/**
 * Mensagem de confirmação do atendimento para o WhatsApp da cliente:
 * "Olá, Larissa! Tudo bem? Passando para confirmar seu horário de Manutenção hoje às 14:00. Você confirma?"
 */
export const confirmationMessage = (appointment, clientName, today = toISODate()) => {
  const first = String(clientName || '').trim().split(/\s+/)[0]
  const services = joinNames(appointment.items.map((it) => it.name))
  const when =
    appointment.date === today
      ? 'hoje'
      : appointment.date === addDays(today, 1)
        ? 'amanhã'
        : `no dia ${fromISODate(appointment.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`
  return `Olá${first ? `, ${first}` : ''}! Tudo bem? Passando para confirmar seu horário de ${services} ${when} às ${appointment.time}. Você confirma?`
}

/**
 * Aviso enviado logo após agendar (texto definido pela Ana): horário, regras de
 * atraso e desistência, e o link do local (`place`, ver BRAND).
 * *Entre asteriscos* vira negrito no WhatsApp.
 */
export const bookedMessage = (appointment, clientName, place, today = toISODate()) => {
  const first = String(clientName || '').trim().split(/\s+/)[0]
  const services = joinNames(appointment.items.map((it) => it.name))
  const date = fromISODate(appointment.date)
  const day = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const when =
    appointment.date === today
      ? `hoje, ${day}`
      : appointment.date === addDays(today, 1)
        ? `amanhã, ${day}`
        : `${date.toLocaleDateString('pt-BR', { weekday: 'long' })}, ${day}`
  return [
    `Olá${first ? `, ${first}` : ''}! Tudo bem?`,
    `Seu horário de *${services}* está confirmado para *${when}, às ${appointment.time}*.`,
    'Solicitamos que compareça no horário marcado (*tolerância de atraso de 15 minutos*). Em caso de desistência ou necessidade de reagendamento, pedimos a gentileza de avisar com *1 dia de antecedência* ou, no mínimo, *1 hora antes*.',
    place && `*Endereço:* ${place.address}\n${place.mapUrl}`,
    'Aguardamos você. ❤️❤️',
  ]
    .filter(Boolean)
    .join('\n\n')
}

const plain = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()

/**
 * Número da cliente pronto para o wa.me, ou '' quando não dá para mandar
 * mensagem: cliente genérica "Sem contato" ou número incompleto
 * (55 + DDD + 8 ou 9 dígitos).
 */
export const clientWhatsApp = (client) => {
  const wa = whatsappNumber(client?.phone)
  return /^55\d{10,11}$/.test(wa) && !plain(client.name).startsWith('sem contato') ? wa : ''
}

export const formatPhone = (phone) => {
  const d = String(phone || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return phone
}

export const initials = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
