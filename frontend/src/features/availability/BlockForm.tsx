import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/TextField'
import { isApiError, toUserMessage } from '../../lib/api'
import {
  createBlock,
  getAvailability,
  timeToMinutes,
  updateBlock,
  type AvailabilityBlock,
} from '../../lib/availability'
import {
  formatLocalDate,
  formatTimeOfDay,
  instantFromLocalMinutes,
  localIsoDate,
} from '../../lib/time'
import {
  firstBlockError,
  validateBlock,
  type BlockErrors,
} from './validation'

interface BlockFormProps {
  professionalId: string
  /** Nome exibido no subtítulo: o formulário substitui a lista inteira. */
  professionalName: string
  /** Bloqueio em edição; ausente = criação. */
  block?: AvailabilityBlock
  /** Chamado só após `201`/`200` do servidor (RF-098). */
  onSaved: () => void
  /** Volta para a lista sem salvar. */
  onCancel: () => void
  /** O registro sumiu do servidor durante a recarga do `409`. */
  onGone: () => void
}

/**
 * Criação e edição de um bloqueio pontual (RF-040, RF-041/042).
 *
 * O formulário pede **data e horários do dia** — o servidor aceita um
 * bloqueio que atravesse a meia-noite, mas aceitar aqui viraria
 * ambiguidade (o horário final "menor" seria amanhã ou um erro de
 * digitação?). Quem precisa bloquear a madrugada faz dois bloqueios, e
 * a dica no campo diz isso.
 *
 * Os horários são da clínica: `instantFromLocalMinutes` monta o
 * instante no fuso operacional, o mesmo caminho inverso da exibição
 * (`formatTimeOfDay`).
 */
export function BlockForm({
  professionalId,
  professionalName,
  block,
  onSaved,
  onCancel,
  onGone,
}: BlockFormProps) {
  /** Registro mais recente conhecido — só muda pelo servidor. */
  const [record, setRecord] = useState<AvailabilityBlock | null>(block ?? null)
  const [date, setDate] = useState(block ? localIsoDate(block.startAt) : '')
  const [startTime, setStartTime] = useState(
    block ? formatTimeOfDay(block.startAt) : '',
  )
  const [endTime, setEndTime] = useState(
    block ? formatTimeOfDay(block.endAt) : '',
  )
  const [errors, setErrors] = useState<BlockErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  /** `409` na edição: a retentativa recarrega em vez de reenviar. */
  const [conflict, setConflict] = useState<string | null>(null)
  const [reloading, setReloading] = useState(false)

  const dateRef = useRef<HTMLInputElement>(null)
  const startRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLInputElement>(null)

  function focusFirstError(field: keyof BlockErrors) {
    if (field === 'date') {
      dateRef.current?.focus()
    } else if (field === 'startTime') {
      startRef.current?.focus()
    } else {
      endRef.current?.focus()
    }
  }

  /**
   * Busca o bloqueio atual: renova a `version` e substitui o que foi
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
        const current = fresh.blocks.find((item) => item.id === record.id)

        if (!current) {
          onGone()
          return
        }

        setRecord(current)
        setDate(localIsoDate(current.startAt))
        setStartTime(formatTimeOfDay(current.startAt))
        setEndTime(formatTimeOfDay(current.endAt))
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

    const fieldErrors = validateBlock({ date, startTime, endTime })
    setErrors(fieldErrors)
    setFormError(null)
    setConflict(null)

    const first = firstBlockError(fieldErrors)
    if (first) {
      focusFirstError(first)
      return
    }

    setSubmitting(true)

    // Os valores são capturados pelo estado: se a requisição falhar, a
    // tela permanece preenchida (RF-100). A validação já garantiu os
    // formatos, então `timeToMinutes` devolve minutos.
    const input = {
      startAt: instantFromLocalMinutes(
        date,
        timeToMinutes(startTime) as number,
      ).toISOString(),
      endAt: instantFromLocalMinutes(
        date,
        timeToMinutes(endTime) as number,
      ).toISOString(),
    }
    const operation = record
      ? updateBlock(professionalId, record.id, {
          ...input,
          version: record.version,
        })
      : createBlock(professionalId, input)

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

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink">
            {record ? 'Editar bloqueio' : 'Novo bloqueio'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {record
              ? `${professionalName} · ${formatLocalDate(record.startAt)}, ${formatTimeOfDay(record.startAt)}–${formatTimeOfDay(record.endAt)}.`
              : `${professionalName} · tire um dia ou horário específico da agenda.`}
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
            <TextField
              ref={dateRef}
              label="Data"
              name="date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              error={errors.date}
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
              hint="De um mesmo dia. Depois da meia-noite, faça outro bloqueio."
              required
            />
          </div>

          <div className="mt-1 flex flex-wrap gap-2">
            <Button type="submit" loading={submitting}>
              {record ? 'Salvar alterações' : 'Criar bloqueio'}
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
