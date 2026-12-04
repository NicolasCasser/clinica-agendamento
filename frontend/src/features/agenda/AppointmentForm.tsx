import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Select, type SelectOption } from '../../components/ui/Select'
import { TextField } from '../../components/ui/TextField'
import { toUserMessage } from '../../lib/api'
import {
  buildSlots,
  getAvailability,
  type ProfessionalAvailability,
} from '../../lib/availability'
import {
  createAppointment,
  listScheduledByDay,
  type Appointment,
} from '../../lib/appointments'
import { listAllActivePatients, type Patient } from '../../lib/patients'
import {
  listAllProfessionals,
  type Professional,
} from '../../lib/professionals'
import { todayIsoDate } from '../../lib/time'
import {
  hasAppointmentErrors,
  validateAppointment,
  type AppointmentErrors,
} from './validation'

interface AppointmentFormProps {
  /** Chamado só após o `201` do servidor (RF-098). */
  onCreated: (appointment: Appointment) => void
  /** Volta para a agenda sem criar nada. */
  onCancel: () => void
}

/**
 * Formulário de criação de agendamento (RF-050 a RF-064).
 *
 * Comportamentos:
 * - O horário é **escolha entre os oferecidos**, nunca campo livre
 *   (RF-053): os slots saem da disponibilidade do profissional, menos
 *   bloqueios e agendamentos já `scheduled` do dia, com o passo da
 *   duração padrão (`lib/availability`). O servidor valida tudo de
 *   novo na criação (RF-060) — e é ele que recusa com `409`.
 * - Só pacientes e profissionais **ativos** entram nas listas
 *   (RF-056, RF-057), filtrados no servidor; a pesquisa de paciente é
 *   local, sobre a lista já carregada.
 * - Validação local em pt-BR (RF-092); falha preserva os valores
 *   (RF-100) e habilita nova tentativa manual (RF-099); nada vai a
 *   armazenamento local (RNF-013) e o envio duplo fica bloqueado
 *   enquanto a requisição está em curso (RNF-012).
 *
 * Exige papel `administrator` ou `receptionist` (RF-050) — a agenda só
 * oferece o botão a esses papéis, e o servidor recusa mesmo assim.
 */
export function AppointmentForm({ onCreated, onCancel }: AppointmentFormProps) {
  const [patientQuery, setPatientQuery] = useState('')
  const [patientId, setPatientId] = useState('')
  const [professionalId, setProfessionalId] = useState('')
  const [date, setDate] = useState(() => todayIsoDate())
  const [startAt, setStartAt] = useState('')
  const [errors, setErrors] = useState<AppointmentErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const patientRef = useRef<HTMLSelectElement>(null)
  const professionalRef = useRef<HTMLSelectElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const slotRef = useRef<HTMLSelectElement>(null)

  /**
   * Dados auxiliares (pacientes ativos + profissionais ativos): o
   * formulário só faz sentido com as duas listas, então elas são
   * carregadas juntas e a falha de qualquer uma bloqueia o envio com
   * um único aviso e uma única nova tentativa.
   *
   * `settled` guarda a última resposta concluída sob a chave da
   * tentativa: trocar a chave (`auxReload`) zera o estado derivado —
   * carregando de novo — sem escrever `setState` dentro do efeito.
   */
  const [auxSettled, setAuxSettled] = useState<{
    key: string
    data: { patients: Patient[]; professionals: Professional[] } | null
    error: string | null
  } | null>(null)
  const [auxReload, setAuxReload] = useState(0)

  const auxKey = String(auxReload)
  const auxCurrent = auxSettled?.key === auxKey ? auxSettled : null
  const auxLoading = auxCurrent === null
  const auxError = auxCurrent?.error ?? null
  const aux = auxCurrent?.data ?? null

  useEffect(() => {
    const controller = new AbortController()

    Promise.all([
      listAllActivePatients(controller.signal),
      listAllProfessionals({ isActive: true }, controller.signal),
    ])
      .then(([patients, professionals]) => {
        if (controller.signal.aborted) {
          return
        }
        setAuxSettled({
          key: auxKey,
          data: { patients, professionals },
          error: null,
        })
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setAuxSettled({ key: auxKey, data: null, error: toUserMessage(cause) })
      })

    return () => controller.abort()
  }, [auxKey])

  /**
   * Horários do par profissional + data: a disponibilidade (regras e
   * bloqueios) e a agenda já `scheduled` do dia viajam juntos — os dois
   * são necessários para a mesma lista de opções.
   */
  const [slotsSettled, setSlotsSettled] = useState<{
    key: string
    availability: ProfessionalAvailability | null
    busy: Appointment[] | null
    error: string | null
  } | null>(null)
  const [slotsReload, setSlotsReload] = useState(0)

  const slotsKey =
    professionalId && date ? `${professionalId}|${date}|${slotsReload}` : ''
  const slotsCurrent =
    slotsKey !== '' && slotsSettled?.key === slotsKey ? slotsSettled : null
  const slotsLoading =
    professionalId !== '' && date !== '' && slotsCurrent === null
  const slotsError = slotsCurrent?.error ?? null

  useEffect(() => {
    // Sem profissional ou sem data não há o que consultar; o estado
    // guardado fica ignorado porque a chave derivada não bate.
    if (!slotsKey) {
      return
    }

    const controller = new AbortController()

    Promise.all([
      getAvailability(professionalId, controller.signal),
      listScheduledByDay(professionalId, date, controller.signal),
    ])
      .then(([availability, busy]) => {
        if (controller.signal.aborted) {
          return
        }
        setSlotsSettled({ key: slotsKey, availability, busy, error: null })
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setSlotsSettled({
          key: slotsKey,
          availability: null,
          busy: null,
          error: toUserMessage(cause),
        })
      })

    return () => controller.abort()
    // `slotsKey` embute os demais valores; eles aparecem na lista
    // porque o effect os lê diretamente no corpo.
  }, [slotsKey, professionalId, date, slotsReload])

  const professional =
    aux?.professionals.find((item) => item.id === professionalId) ?? null
  const durationMinutes = professional?.defaultAppointmentDurationMinutes ?? 0

  const slots =
    slotsCurrent?.availability && durationMinutes > 0
      ? buildSlots({
          availability: slotsCurrent.availability,
          date,
          durationMinutes,
          busy: slotsCurrent.busy ?? [],
        })
      : []

  /**
   * Horário só como escolha válida: o que não estiver na lista atual
   * (ex.: o dia mudou sob o formulário) conta como não escolhido, e a
   * validação cobra de novo.
   */
  const chosenStartAt = slots.some((slot) => slot.startAt === startAt)
    ? startAt
    : ''

  const needle = patientQuery.trim().toLowerCase()
  const digits = needle.replace(/\D/g, '')
  const visiblePatients = (aux?.patients ?? []).filter((patient) => {
    // A escolha permanece visível mesmo com a pesquisa escondendo o nome.
    if (patient.id === patientId) {
      return true
    }
    return (
      patient.fullName.toLowerCase().includes(needle) ||
      (digits.length > 0 && patient.phone.includes(digits))
    )
  })

  const patientOptions: SelectOption[] = [
    {
      value: '',
      label: auxLoading ? 'Carregando pacientes…' : 'Selecione o paciente',
    },
    ...visiblePatients.map((patient) => ({
      value: patient.id,
      label: patient.fullName,
    })),
  ]

  const professionalOptions: SelectOption[] = [
    {
      value: '',
      label: auxLoading
        ? 'Carregando profissionais…'
        : 'Selecione o profissional',
    },
    ...(aux?.professionals ?? []).map((item) => ({
      value: item.id,
      label: item.name,
    })),
  ]

  const slotDisabled =
    !professionalId ||
    !date ||
    slotsLoading ||
    slotsError !== null ||
    slots.length === 0

  const slotOptions: SelectOption[] = [
    {
      value: '',
      label: !professionalId
        ? 'Selecione o profissional'
        : !date
          ? 'Selecione a data'
          : slotsLoading
            ? 'Carregando horários…'
            : slotsError !== null
              ? 'Horários indisponíveis'
              : slots.length === 0
                ? 'Nenhum horário neste dia'
                : 'Selecione o horário',
    },
    ...slots.map((slot) => ({ value: slot.startAt, label: slot.label })),
  ]

  const slotHint = !professionalId
    ? 'Escolha o profissional para ver os horários disponíveis.'
    : !date
      ? 'Escolha a data para ver os horários disponíveis.'
      : slotsLoading
        ? 'Consultando a disponibilidade do profissional…'
        : slotsError !== null
          ? 'Não foi possível carregar os horários.'
          : slots.length === 0
            ? date < todayIsoDate()
              ? 'Datas passadas não recebem agendamentos.'
              : 'Nenhum horário disponível nesta data. Tente outro dia.'
            : 'O término é calculado pela duração padrão do profissional.'

  /**
   * Trocou o par profissional + data: a lista de horários é outra, e
   * a escolha anterior não deve sobreviver a ela (o que se exibe e o
   * que se envia é sempre `chosenStartAt`, já conferido contra a lista
   * atual).
   */
  function handleProfessionalChange(value: string) {
    setProfessionalId(value)
    setStartAt('')
  }

  function handleDateChange(value: string) {
    setDate(value)
    setStartAt('')
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validateAppointment({
      patientId,
      professionalId,
      date,
      startAt: chosenStartAt,
      // Carregando ainda não é "sem horário": a mensagem certa é a
      // de que falta escolher, não a de outro dia.
      hasSlots: slots.length > 0 || slotsLoading,
    })
    setErrors(fieldErrors)
    setFormError(null)

    if (hasAppointmentErrors(fieldErrors)) {
      if (fieldErrors.patientId) {
        patientRef.current?.focus()
      } else if (fieldErrors.professionalId) {
        professionalRef.current?.focus()
      } else if (fieldErrors.date) {
        dateRef.current?.focus()
      } else {
        slotRef.current?.focus()
      }
      return
    }

    setSubmitting(true)

    // Os valores vêm do estado: se a requisição falhar, a tela
    // permanece preenchida (RF-100).
    createAppointment({
      patientId,
      professionalId,
      startAt: chosenStartAt,
    })
      .then((appointment) => {
        onCreated(appointment)
      })
      .catch((cause: unknown) => {
        // Frase do servidor em pt-BR (disponibilidade, sobreposição,
        // registro inativo) ou a reserva de `toUserMessage`.
        setFormError(toUserMessage(cause))
        setSubmitting(false)
      })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink">Novo agendamento</h1>
          <p className="mt-1 text-sm text-muted">
            Escolha o paciente, o profissional, a data e um dos horários
            oferecidos.
          </p>
        </div>
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Voltar para a agenda
        </Button>
      </div>

      <Card className="mt-6 p-6">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
        >
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              {formError}
            </div>
          ) : null}

          {auxError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              <span>{auxError}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setAuxReload((value) => value + 1)}
              >
                Tentar novamente
              </Button>
            </div>
          ) : null}

          {slotsError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              <span>{slotsError}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSlotsReload((value) => value + 1)}
              >
                Tentar novamente
              </Button>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Pesquisar paciente"
              name="patientSearch"
              value={patientQuery}
              onChange={(event) => setPatientQuery(event.target.value)}
              placeholder="Nome ou telefone"
              autoComplete="off"
              maxLength={150}
            />

            <Select
              ref={patientRef}
              label="Paciente"
              name="patientId"
              value={patientId}
              onChange={(event) => setPatientId(event.target.value)}
              options={patientOptions}
              error={errors.patientId}
              disabled={aux === null}
              required
              autoFocus
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              ref={professionalRef}
              label="Profissional"
              name="professionalId"
              value={professionalId}
              onChange={(event) =>
                handleProfessionalChange(event.target.value)
              }
              options={professionalOptions}
              error={errors.professionalId}
              hint={
                professional
                  ? `Cada atendimento leva ${professional.defaultAppointmentDurationMinutes} minutos.`
                  : undefined
              }
              disabled={aux === null}
              required
            />

            <TextField
              ref={dateRef}
              label="Data"
              type="date"
              name="date"
              value={date}
              onChange={(event) => handleDateChange(event.target.value)}
              error={errors.date}
              min={todayIsoDate()}
              required
            />
          </div>

          <Select
            ref={slotRef}
            label="Horário de início"
            name="startAt"
            value={chosenStartAt}
            onChange={(event) => setStartAt(event.target.value)}
            options={slotOptions}
            error={errors.startAt}
            hint={slotHint}
            disabled={slotDisabled}
            required
          />

          <div className="mt-1">
            <Button type="submit" loading={submitting}>
              Criar agendamento
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
