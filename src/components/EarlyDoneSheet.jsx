import { CalendarCheck, Check, Clock } from 'lucide-react'
import { useState } from 'react'
import { useData } from '../context/DataContext'
import { formatBRL, formatDayLabel, toISODate } from '../lib/format'
import { endTime } from '../lib/schedule'
import { useSaving } from '../lib/useSaving'
import { Avatar, Button, Card, Field, Sheet, inputClass } from './ui'

/** "Concluir hoje", "Concluir ontem", "Concluir em sáb., 19 de dez." */
const doneLabel = (iso) => {
  const label = formatDayLabel(iso)
  return label === 'Hoje' || label === 'Ontem' ? `Concluir ${label.toLowerCase()}` : `Concluir em ${label}`
}

/**
 * Concluir um atendimento marcado para depois de hoje. Pergunta em que dia ele
 * foi feito de verdade (a Ana às vezes adianta uma cliente), para o valor
 * entrar no faturamento do dia certo e o horário futuro ficar livre.
 */
export default function EarlyDoneSheet({ appointment, onClose }) {
  const { services, update } = useData()
  const [saving, run] = useSaving()
  const today = toISODate()
  const [date, setDate] = useState(today)
  const valid = date && date <= today

  const confirm = async () => {
    if (!valid) return
    await run(async () => {
      await update('appointments', appointment.id, { date, done: true })
      onClose()
    })
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Em que dia foi feito?"
      footer={
        <div className="space-y-2">
          <Button className="w-full" onClick={confirm} disabled={saving || !valid}>
            <Check size={18} strokeWidth={3} /> {saving ? 'Salvando…' : doneLabel(date || today)}
          </Button>
          <Button variant="ghost" className="w-full text-sm" onClick={onClose}>
            Cancelar
          </Button>
        </div>
      }
    >
      <Card className="flex items-center gap-3 p-4">
        <Avatar name={appointment.clientName} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{appointment.clientName}</p>
          <p className="text-sm text-muted">{appointment.items.map((i) => i.name).join(' + ')}</p>
          <p className="mt-1 flex items-center gap-1 text-xs font-bold text-primary">
            <CalendarCheck size={12} /> {formatDayLabel(appointment.date)}
            <Clock size={12} className="ml-1" /> {appointment.time}–{endTime(appointment, services)}
          </p>
        </div>
        <span className="shrink-0 font-display font-semibold text-primary">{formatBRL(appointment.total)}</span>
      </Card>
      <p className="mt-3 px-1 text-sm text-muted">
        Este atendimento está marcado para {formatDayLabel(appointment.date).toLowerCase()}, que ainda não chegou.
        Escolha o dia em que ele foi feito: o valor entra no faturamento desse dia.
      </p>
      <div className="mt-4">
        <Field label="Feito em" hint={valid ? undefined : 'Escolha hoje ou um dia que já passou.'}>
          <input type="date" className={inputClass} value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  )
}
