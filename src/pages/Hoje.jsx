import { AlertCircle, CalendarDays, CalendarHeart, Check, ChevronRight, Clock } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import AppointmentSheet from '../components/AppointmentSheet'
import ConfirmDoneSheet from '../components/ConfirmDoneSheet'
import DayPicker from '../components/DayPicker'
import EarlyDoneSheet from '../components/EarlyDoneSheet'
import { Avatar, Card, Fab, PageHeader, Segmented, Stepper, WhatsAppIcon } from '../components/ui'
import { useData } from '../context/DataContext'
import { BRAND } from '../lib/brand'
import { confirmDialog } from '../lib/dialog'
import {
  addDays,
  confirmationMessage,
  formatBRL,
  formatDayLabel,
  formatLongDate,
  fromISODate,
  toISODate,
  whatsappNumber,
} from '../lib/format'
import { endTime } from '../lib/schedule'
import { useToday } from '../lib/useToday'

const sum = (list) => list.reduce((s, a) => s + Number(a.total), 0)

const groupByDate = (list) =>
  list.reduce((acc, a) => {
    ;(acc[a.date] ??= []).push(a)
    return acc
  }, {})

export default function Hoje() {
  const { appointments, update } = useData()
  const [mode, setMode] = useState('dia')
  // Virou o dia com o app aberto em segundo plano: se a tela estava em "hoje",
  // acompanha o novo dia em vez de ficar parada em ontem.
  const today = useToday()
  const [seenToday, setSeenToday] = useState(today)
  const [date, setDate] = useState(today)
  if (today !== seenToday) {
    setSeenToday(today)
    if (date === seenToday) setDate(today)
  }
  const [sheet, setSheet] = useState({ open: false, appointment: null })
  // Push "foi concluído?" abre /?concluir=<id>.
  const [params, setParams] = useSearchParams()
  const confirming = appointments.find((a) => a.id === params.get('concluir'))
  const closeConfirm = () => setParams({}, { replace: true })

  // Concluir algo marcado para depois de hoje pergunta o dia real (ver EarlyDoneSheet).
  const [early, setEarly] = useState(null)

  const toggleDone = async (a) => {
    if (!a.done && a.date > today) {
      setEarly(a)
      return
    }
    if (a.done) {
      const ok = await confirmDialog({
        title: 'Voltar para "agendado"?',
        message: `O atendimento de ${a.clientName} deixa de contar no faturamento.`,
        confirmLabel: 'Voltar para agendado',
      })
      if (!ok) return
    }
    // A falha já é avisada pelo DataContext (alert); aqui só evita rejeição solta.
    update('appointments', a.id, { done: !a.done }).catch(() => {})
  }
  const openAppointment = (a) => setSheet({ open: true, appointment: a })
  const goToDay = (d) => {
    setDate(d)
    setMode('dia')
  }

  return (
    <>
      <PageHeader title={`Olá, ${BRAND.owner}`} subtitle={formatLongDate(mode === 'dia' ? date : toISODate())} />

      <div className="space-y-4 px-5">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'dia', label: 'Dia' },
            { value: 'agenda', label: 'Agenda' },
          ]}
        />

        {mode === 'dia' ? (
          <DayView
            date={date}
            today={today}
            setDate={setDate}
            appointments={appointments}
            list={appointments.filter((a) => a.date === date)}
            onOpen={openAppointment}
            onToggle={toggleDone}
          />
        ) : (
          <AgendaView appointments={appointments} onOpen={openAppointment} onToggle={toggleDone} onDay={goToDay} />
        )}
      </div>

      <Fab data-tour="novo" label="Novo atendimento" onClick={() => setSheet({ open: true, appointment: null })} />
      <AppointmentSheet
        key={sheet.open ? (sheet.appointment?.id ?? 'new') : 'closed'}
        open={sheet.open}
        appointment={sheet.appointment}
        defaultDate={mode === 'dia' ? date : toISODate()}
        onClose={() => setSheet({ open: false, appointment: null })}
      />
      {early && <EarlyDoneSheet appointment={early} onClose={() => setEarly(null)} />}
      {confirming && (
        <ConfirmDoneSheet
          appointment={confirming}
          onClose={closeConfirm}
          onEdit={() => {
            closeConfirm()
            openAppointment(confirming)
          }}
        />
      )}
    </>
  )
}

function DayView({ date, today, setDate, appointments, list, onOpen, onToggle }) {
  const done = list.filter((a) => a.done)
  const [picking, setPicking] = useState(false)
  const step = (n) => setDate((d) => addDays(d, n))

  // Arrastar a lista para o lado troca de dia (só gesto claramente horizontal,
  // para não brigar com a rolagem da tela).
  const touch = useRef(null)
  const onTouchStart = (e) => {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY }
  }
  const onTouchEnd = (e) => {
    if (!touch.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touch.current.x
    const dy = t.clientY - touch.current.y
    touch.current = null
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) step(dx < 0 ? 1 : -1)
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Stepper
            label={formatDayLabel(date)}
            labelIcon={date === today ? undefined : CalendarDays}
            labelHint="Toque para escolher no calendário"
            onPrev={() => step(-1)}
            onNext={() => step(1)}
            onLabelClick={() => setPicking(true)}
          />
        </div>
        {/* Botão de largura fixa e sempre presente: a seta › nunca muda de lugar,
            então toques seguidos não caem nele sem querer. Em hoje abre o
            calendário; nos outros dias volta para hoje. */}
        {date === today ? (
          <button
            type="button"
            onClick={() => setPicking(true)}
            aria-label="Escolher dia no calendário"
            className="grid min-h-11 w-[4.5rem] shrink-0 place-items-center rounded-full bg-surface text-primary shadow-card transition active:scale-95"
          >
            <CalendarDays size={20} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setDate(today)}
            className="min-h-11 w-[4.5rem] shrink-0 rounded-full bg-surface font-display text-sm font-semibold text-primary shadow-card transition active:scale-95"
          >
            Hoje
          </button>
        )}
      </div>
      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} className="space-y-4">
        <SummaryCard
          tour="resumo"
          label={`Faturamento de ${formatDayLabel(date).toLowerCase()}`}
          value={formatBRL(sum(done))}
          stats={[
            ['Previsto', formatBRL(sum(list))],
            ['Atendimentos', `${done.length}/${list.length}`],
          ]}
        />
        {list.length === 0 ? (
          <Empty text="Toque no + para registrar um atendimento." />
        ) : (
          <AppointmentList list={list} onOpen={onOpen} onToggle={onToggle} />
        )}
      </div>
      {picking && (
        <DayPicker value={date} appointments={appointments} onPick={setDate} onClose={() => setPicking(false)} />
      )}
    </>
  )
}

/** Visão geral: tudo que ainda está agendado, do mais próximo ao mais distante. */
function AgendaView({ appointments, onOpen, onToggle, onDay }) {
  const today = toISODate()
  const scheduled = appointments.filter((a) => !a.done)
  // Ficaram para trás sem "Concluir": lembra a Ana de dar baixa (e entrar no faturamento).
  const overdue = scheduled.filter((a) => a.date < today)
  const upcoming = scheduled.filter((a) => a.date >= today)
  const days = Object.entries(groupByDate(upcoming))
  const next = upcoming[0]

  return (
    <>
      <SummaryCard
        label="Próximos atendimentos"
        value={upcoming.length}
        stats={[
          ['Previsto', formatBRL(sum(upcoming))],
          ['Próximo', next ? `${formatDayLabel(next.date)}, ${next.time}` : '—'],
        ]}
      />

      {overdue.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 px-1 text-xs font-bold uppercase tracking-wider text-primary">
            <AlertCircle size={14} /> Pendentes de concluir ({overdue.length})
          </h3>
          <AppointmentList list={overdue} onOpen={onOpen} onToggle={onToggle} showDate />
        </section>
      )}

      {days.length === 0 ? (
        <Empty text="Nenhum atendimento agendado daqui para frente." />
      ) : (
        days.map(([day, list]) => (
          <section key={day}>
            <button
              type="button"
              onClick={() => onDay(day)}
              className="mb-2 flex w-full items-center justify-between px-1 text-xs font-bold uppercase tracking-wider text-muted"
            >
              <span className="flex items-center gap-1">
                {formatDayLabel(day)} <ChevronRight size={14} />
              </span>
              <span>
                {list.length} · {formatBRL(sum(list))}
              </span>
            </button>
            <AppointmentList list={list} onOpen={onOpen} onToggle={onToggle} />
          </section>
        ))
      )}
    </>
  )
}

function SummaryCard({ label, value, stats, tour }) {
  return (
    <Card data-tour={tour} className="relative overflow-hidden bg-gradient-to-br from-primary to-primary-light p-5 text-on-primary animate-fade-up">
      <p className="text-sm opacity-95">{label}</p>
      <p className="mt-1 font-display text-4xl font-bold tracking-tight">{value}</p>
      <div className="mt-4 flex gap-5 text-sm">
        {stats.map(([k, v]) => (
          <div key={k}>
            <p className="opacity-90">{k}</p>
            <p className="font-display font-semibold">{v}</p>
          </div>
        ))}
      </div>
      {BRAND.watermark && (
        <img src={BRAND.watermark} alt="" className="pointer-events-none absolute -right-6 -bottom-8 size-36 opacity-15 invert brightness-200" />
      )}
    </Card>
  )
}

function Empty({ text }) {
  return (
    <Card>
      <div className="flex flex-col items-center px-6 py-10 text-center">
        <CalendarHeart className="mb-3 text-primary-light" size={32} />
        <p className="font-display font-semibold text-primary">Nenhum atendimento</p>
        <p className="mt-1 text-sm text-muted">{text}</p>
      </div>
    </Card>
  )
}

function AppointmentList({ list, onOpen, onToggle, showDate = false }) {
  const { services, clients } = useData()
  return (
    <ul className="space-y-3">
      {list.map((a, i) => (
        <li key={a.id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
          <Card className="flex items-center gap-3 p-3.5">
            <button type="button" onClick={() => onOpen(a)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <Avatar name={a.clientName} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{a.clientName}</p>
                <p className="line-clamp-2 text-sm text-muted">{a.items.map((it) => it.name).join(' + ')}</p>
                <p className="mt-0.5 flex items-center gap-1 text-xs font-bold text-primary">
                  <Clock size={12} /> {showDate && `${fromISODate(a.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · `}
                  {a.time}–{endTime(a, services)} · {formatBRL(a.total)}
                </p>
              </div>
            </button>
            <div className="flex shrink-0 items-center gap-2">
              {!a.done && <ConfirmWhatsApp appointment={a} client={clients.find((c) => c.id === a.clientId)} />}
              {/* Rótulo explícito: o círculo sozinho não deixava claro que significava "concluído". */}
              <button
                type="button"
                onClick={() => onToggle(a)}
                data-tour={a.done ? undefined : 'concluir'}
                className={`flex shrink-0 items-center gap-1 rounded-full px-3 py-2 font-display text-xs font-semibold transition active:scale-95 ${
                  a.done ? 'bg-primary text-on-primary' : 'border-2 border-primary/60 text-primary'
                }`}
              >
                {a.done ? (
                  <>
                    <Check size={14} strokeWidth={3} /> Feito
                  </>
                ) : (
                  'Concluir'
                )}
              </button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  )
}

const normalize = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase()

/**
 * Abre o WhatsApp da cliente com a mensagem de confirmação já escrita.
 * Não aparece para a cliente genérica "Sem contato" nem sem um número completo
 * (55 + DDD + 8 ou 9 dígitos).
 */
function ConfirmWhatsApp({ appointment, client }) {
  const wa = whatsappNumber(client?.phone)
  if (!wa || !/^55\d{10,11}$/.test(wa) || normalize(client.name).startsWith('sem contato')) return null
  const text = confirmationMessage(appointment, client.name)
  return (
    <a
      href={`https://wa.me/${wa}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Confirmar horário com ${client.name} no WhatsApp`}
      className="grid size-10 shrink-0 place-items-center rounded-full bg-wpp text-white shadow-[0_6px_15px_rgba(37,211,102,0.3)] transition active:scale-90 active:bg-wpp-hover"
    >
      <WhatsAppIcon size={20} />
    </a>
  )
}
