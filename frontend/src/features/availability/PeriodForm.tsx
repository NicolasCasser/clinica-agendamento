import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { TextField } from '../../components/ui/TextField'
import { isApiError, toUserMessage } from '../../lib/api'
import {
  createAvailability,
  getAvailability,
  updateAvailability,
  WEEKDAYS,
  weekdayLabel,
  type RecurringAvailability,
  type WeekDayName,
} from '../../lib/availability'
import {
  firstPeriodError,
  validatePeriod,
  type PeriodErrors,
} from './validation'

interface PeriodFormProps {
  professionalId: string
  /** Nome exibido no subtítulo: o formulário substitui a lista inteira. */
  professionalName: string
  /** Período em edição; ausente = criação. */
  period?: RecurringAvailability
  /** Chamado só após `201`/`200` do servidor (RF-098). */
  onSaved: () => void
  /** Volta para a lista sem salvar. */
  onCancel: () => void
  /** O registro sumiu do servidor durante a recarga do `409`. */
  onGone: () => void
}

/**
 * Criação e edição de um período recorrente (RF-039, RF-041/042).
 *
 * Mesma estrutura do `ProfessionalEdit`: os valores vêm do registro da
 * lista, e um `409` mostra a frase do servidor com a opção de
 * recarregar — a recarga renova a `version` e substitui o que foi
 * digitado, que é o que o conflito de concorrência pede. Num `409` de
 * sobreposição ou de agendamento afetado (RF-047) os valores não estão
 * desatualizados: quem ajusta é o usuário, e o botão de recarga fica
 * como alternativa, não como caminho.
 */
export function PeriodForm({
  professionalId,
  professionalName,
  period,
  onSaved,
  onCancel,
  onGone,
}: PeriodFormProps) {
  /** Registro mais recente conhecido — só muda pelo servidor. */
  const [record, setRecord] = useState<RecurringAvailability | null>(
    period ?? null,
  )
  const [weekday, setWeekday] = useState(period?.weekday ?? '')
  const [startTime, setStartTime] = useState(period?.startTime ?? '')
  const [endTime, setEndTime] = useState(period?.endTime ?? '')
  const [errors, setErrors] = useState<PeriodErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  /** `409` na edição: a retentativa recarrega em vez de reenviar. */
  const [conflict, setConflict] = useState<string | null>(null)
  const [reloading, setReloading] = useState(false)

  const weekdayRef = useRef<HTMLSelectElement>(null)
  const startRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLInputElement>(null)

  function focusFirstError(field: keyof PeriodErrors) {
    if (field === 'weekday') {
      weekdayRef.current?.focus()
    } else if (field === 'startTime') {
      startRef.current?.focus()
    } else {
      endRef.current?.focus()
    }
  }

  /**
   * Busca o período atual: renova a `version` e substitui o que foi
   * digitado pelos dados do servidor — é o que o `409` de concorrência
   * pede. Se o registro não existir mais, a lista reassume.
   */
  function handleReload() {
    if (reloading || !record) {
      return
    }

    setReloading(true)

    getAvailability(professionalId)
      .then((fresh) => {
        const current = fresh.recurringAvailabilities.find(
          (item) => item.id === record.id,
        )

        if (!current) {
          onGone()
          return
        }

        setRecord(current)
        setWeekday(current.weekday)
        setStartTime(current.startTime)
        setEndTime(current.endTime)
        setErrors({})
        setFormError(null)
        setConflict(null)
      })
      .catch((cause: unknown) => {
        setConflict(toUserMessage(cause))
      })
      .finally(() => setReloading(false))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validatePeriod({ weekday, startTime, endTime })
    setErrors(fieldErrors)
    setFormError(null)
    setConflict(null)

    const first = firstPeriodError(fieldErrors)
    if (first) {
      focusFirstError(first)
      return
    }

    setSubmitting(true)

    // Os valores são capturados pelo estado: se a requisição falhar, a
    // tela permanece preenchida (RF-100).
    const input = {
      weekday: weekday as WeekDayName,
      startTime,
      endTime,
    }
    const operation = record
      ? updateAvailability(professionalId, record.id, {
          ...input,
          version: record.version,
        })
      : createAvailability(professionalId, input)

    operation
      .then(() => {
        onSaved()
      })
      .catch((cause: unknown) => {
        // `409` com registro: pode ser versão velha — a recarga está
        // disponível. Sem registro (criação) a frase vai ao banner comum.
        if (isApiError(cause) && cause.kind === 'conflict' && record) {
          setConflict(toUserMessage(cause))
        } else {
          setFormError(toUserMessage(cause))
        }
        setSubmitting(false)
      })
  }

  const weekdayOptions = record
    ? WEEKDAYS.map((day) => ({ value: day.value, label: day.label }))
    : [
        { value: '', label: 'Selecione o dia da semana…' },
        ...WEEKDAYS.map((day) => ({ value: day.value, label: day.label })),
      ]

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink">
            {record ? 'Editar período de disponibilidade' : 'Novo período de disponibilidade'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {record
              ? `${professionalName} · ${weekdayLabel(record.weekday)}, ${record.startTime}–${record.endTime}.`
              : `${professionalName} · escolha o dia e o horário em que atende.`}
          </p>
        </div>
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Voltar para a lista
        </Button>
      </div>

      <Card className="mt-6 p-6">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {conflict ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              <span>{conflict}</span>
              <Button
                variant="secondary"
                size="sm"
                loading={reloading}
                onClick={handleReload}
              >
                Recarregar dados do servidor
              </Button>
            </div>
          ) : null}

          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              {formError}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              ref={weekdayRef}
              label="Dia da semana"
              name="weekday"
              value={weekday}
              onChange={(event) => setWeekday(event.target.value)}
              options={weekdayOptions}
              error={errors.weekday}
              className="sm:col-span-2"
              required
            />

            <TextField
              ref={startRef}
              label="Horário inicial"
              name="startTime"
              type="time"
              value={startTime}
              onChange={(event) => setStartTime(event.target.value)}
              error={errors.startTime}
              required
            />

            <TextField
              ref={endRef}
              label="Horário final"
              name="endTime"
              type="time"
              value={endTime}
              onChange={(event) => setEndTime(event.target.value)}
              error={errors.endTime}
              hint="Precisa ser posterior ao inicial."
              required
            />
          </div>

          <div className="mt-1 flex flex-wrap gap-2">
            <Button type="submit" loading={submitting}>
              {record ? 'Salvar alterações' : 'Criar período'}
            </Button>
            <Button variant="ghost" onClick={onCancel} disabled={submitting}>
              Cancelar
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
