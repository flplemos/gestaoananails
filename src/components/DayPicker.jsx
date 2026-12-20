import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { addMonths, formatMonthKey, monthKey, toISODate } from '../lib/format'
import { Button, Sheet } from './ui'

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']

/** Dias do mês em semanas (domingo primeiro), com null nas casas vazias. */
function monthGrid(key) {
  const [y, m] = key.split('-').map(Number)
  const first = new Date(y, m - 1, 1).getDay()
  const total = new Date(y, m, 0).getDate()
  const cells = Array.from({ length: first }, () => null)
  for (let d = 1; d <= total; d++) cells.push(`${key}-${String(d).padStart(2, '0')}`)
  while (cells.length % 7) cells.push(null)
  return cells
}

/**
 * Calendário do mês para pular direto para um dia na aba Dia.
 * Pontinho cheio = tem atendimento agendado; vazado = só atendimentos já feitos.
 */
export default function DayPicker({ value, appointments, onPick, onClose }) {
  const today = toISODate()
  const [month, setMonth] = useState(() => monthKey(value))

  const marks = useMemo(() => {
    const byDay = {}
    for (const a of appointments) {
      if (monthKey(a.date) !== month) continue
      const m = (byDay[a.date] ??= { pending: 0, done: 0 })
      a.done ? m.done++ : m.pending++
    }
    return byDay
  }, [appointments, month])

  const pick = (d) => {
    onPick(d)
    onClose()
  }

  return (
    <Sheet
      open
      title="Escolher dia"
      onClose={onClose}
      footer={
        <Button variant="outline" className="w-full" onClick={() => pick(today)}>
          Ir para hoje
        </Button>
      }
    >
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setMonth((k) => addMonths(k, -1))}
          aria-label="Mês anterior"
          className="grid size-11 place-items-center rounded-full text-primary active:bg-soft"
        >
          <ChevronLeft size={20} />
        </button>
        <p className="font-display font-semibold capitalize text-primary">{formatMonthKey(month)}</p>
        <button
          type="button"
          onClick={() => setMonth((k) => addMonths(k, 1))}
          aria-label="Próximo mês"
          className="grid size-11 place-items-center rounded-full text-primary active:bg-soft"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((w, i) => (
          <span key={i} className="pb-1 text-xs font-bold text-muted">
            {w}
          </span>
        ))}
        {monthGrid(month).map((d, i) => {
          if (!d) return <span key={i} />
          const mark = marks[d]
          const selected = d === value
          const isToday = d === today
          const count = mark ? mark.pending + mark.done : 0
          return (
            <button
              key={d}
              type="button"
              onClick={() => pick(d)}
              aria-label={`${Number(d.slice(8))}${count ? `, ${count} atendimento${count > 1 ? 's' : ''}` : ''}`}
              aria-current={selected ? 'date' : undefined}
              className={`mx-auto flex size-11 flex-col items-center justify-center rounded-full font-display text-sm transition active:scale-95 ${
                selected
                  ? 'bg-primary font-bold text-on-primary'
                  : isToday
                    ? 'font-bold text-primary ring-2 ring-primary/60'
                    : d < today
                      ? 'text-muted'
                      : 'text-ink'
              }`}
            >
              {Number(d.slice(8))}
              <span
                className={`mt-0.5 size-1.5 rounded-full ${
                  !mark
                    ? 'bg-transparent'
                    : mark.pending
                      ? selected
                        ? 'bg-on-primary'
                        : 'bg-primary'
                      : selected
                        ? 'ring-1 ring-on-primary'
                        : 'ring-1 ring-primary/70'
                }`}
              />
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex justify-center gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-primary" /> agendado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full ring-1 ring-primary/70" /> só concluídos
        </span>
      </div>
    </Sheet>
  )
}
