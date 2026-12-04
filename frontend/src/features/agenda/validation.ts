/**
 * Validação local da criação de agendamento.
 *
 * Heurística de ergonomia: o backend continua sendo quem valida
 * (RF-060, RF-098). As regras espelham o `CreateAppointmentDto` e as
 * verificações de `appointments.service.ts` — paciente, profissional,
 * data e horário entre os oferecidos — para que um `400`/`409` do
 * servidor seja raro; quando vier, a frase de negócio já está em
 * pt-BR e pode ir direto à tela.
 *
 * Mensagens sempre em pt-BR (RF-092, RF-096).
 */

export interface AppointmentInput {
  patientId: string
  professionalId: string
  /** `AAAA-MM-DD` no fuso da clínica, ou vazia. */
  date: string
  /** Horário escolhido; vazio quando nada foi escolhido. */
  startAt: string
  /** Há horários oferecidos agora para o par profissional + data. */
  hasSlots: boolean
}

export interface AppointmentErrors {
  patientId?: string
  professionalId?: string
  date?: string
  startAt?: string
}

export function hasAppointmentErrors(errors: AppointmentErrors): boolean {
  return Object.values(errors).some((message) => message !== undefined)
}

export function validateAppointment(input: AppointmentInput): AppointmentErrors {
  const errors: AppointmentErrors = {}

  if (!input.patientId) {
    errors.patientId = 'Escolha o paciente.'
  }
  if (!input.professionalId) {
    errors.professionalId = 'Escolha o profissional.'
  }
  if (!input.date) {
    errors.date = 'Escolha a data do atendimento.'
  }

  // Só cobra o horário quando já há contexto para havê-lo: sem
  // profissional ou data a lista nem existe, e a mensagem certa é a do
  // campo que falta.
  if (!input.startAt && input.professionalId && input.date) {
    errors.startAt = input.hasSlots
      ? 'Escolha o horário de início.'
      : 'Não há horário disponível para esta data. Tente outro dia.'
  }

  return errors
}
