/**
 * Agendamentos — camada de dados.
 *
 * Contratos: `POST /appointments`, `GET /appointments`,
 * `PATCH /appointments/:id/cancel` e `PATCH /appointments/:id/complete`
 * (`docs/api.md`). Quem pode o quê é decisão do servidor: criar é de
 * administração e recepção (RF-050), cancelar é de administração e
 * recepção (RF-072/RF-073), concluir é de administração e do próprio
 * profissional (RF-081/RF-082). Aqui fica só o repasse — e a lista é
 * filtrada e ordenada pelo servidor (RF-065–RF-071).
 */
import { ApiError, request, type PageMeta } from './api'

export type AppointmentStatus = 'scheduled' | 'cancelled' | 'completed'

/** Um registro de `AppointmentResponse`. */
export interface Appointment {
  id: string
  patientId: string
  patientName: string
  professionalId: string
  professionalName: string
  /** Data-hora ISO em UTC; a exibição usa o fuso da clínica (`lib/time`). */
  startAt: string
  endAt: string
  status: AppointmentStatus
  cancelledAt: string | null
  cancelledByUserId: string | null
  completedAt: string | null
  completedByUserId: string | null
  createdAt: string
  updatedAt: string
}

export interface PaginatedAppointments {
  data: Appointment[]
  meta: PageMeta
}

export interface AppointmentListParams {
  page?: number
  /** Dia local da clínica (`AAAA-MM-DD`) — o filtro da agenda do dia. */
  date?: string
  status?: AppointmentStatus
  professionalId?: string
  /** Pesquisa por nome de paciente ou profissional, até 150 caracteres. */
  search?: string
}

/**
 * Lista agendas (`GET /appointments`), autenticado.
 *
 * A ordenação é do servidor: início ascendente, então a lista já vem
 * como a ordem do dia. Paginação de 20 em 20 (RNF-014).
 *
 * Um profissional só recebe a própria agenda — o servidor ignora ou
 * recusa (`403`) outro `professionalId`; por isso a interface nem
 * oferece o filtro a esse papel.
 */
export async function listAppointments(
  params: AppointmentListParams = {},
  signal?: AbortSignal,
): Promise<PaginatedAppointments> {
  const query = new URLSearchParams()
  query.set('page', String(Math.max(1, params.page ?? 1)))

  if (params.date) {
    query.set('date', params.date)
  }
  if (params.status) {
    query.set('status', params.status)
  }
  if (params.professionalId) {
    query.set('professionalId', params.professionalId)
  }

  const search = params.search?.trim()
  if (search) {
    // 150 é o limite do DTO no servidor; cortar aqui evita 400 por excesso.
    query.set('search', search.slice(0, 150))
  }

  return request<PaginatedAppointments>(`/appointments?${query.toString()}`, {
    signal,
  })
}

export interface CreateAppointmentInput {
  patientId: string
  professionalId: string
  /** Instante inicial em ISO 8601; o término é do servidor (RF-052). */
  startAt: string
}

/**
 * Cria um agendamento (`POST /appointments`, RF-050).
 *
 * Só administração e recepção: o servidor recusa outros papéis com
 * `403`, e a interface nem oferece o formulário (RF-004). Os erros de
 * negócio já saem em pt-BR do serviço — passado, inativo, indisponível,
 * sobreposição (RF-055 a RF-059) — e podem ir direto à tela.
 */
export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<Appointment> {
  const data = await request<Appointment>('/appointments', {
    method: 'POST',
    body: input,
  })

  // Resposta fora do contrato: não dá para considerar criado (RF-098).
  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 201)
  }

  return data
}

/**
 * Agendamentos ainda `scheduled` de um profissional num dia, varrendo
 * as páginas (RNF-014).
 *
 * O formulário usa para não oferecer horário já ocupado (RF-059) — o
 * servidor recusa a sobreposição do mesmo jeito; isto é só ergonomia.
 */
export async function listScheduledByDay(
  professionalId: string,
  date: string,
  signal?: AbortSignal,
): Promise<Appointment[]> {
  const all: Appointment[] = []

  for (let page = 1; ; page += 1) {
    const result = await listAppointments(
      { page, date, professionalId, status: 'scheduled' },
      signal,
    )
    all.push(...result.data)

    if (page >= result.meta.totalPages) {
      break
    }
  }

  return all
}

/**
 * Cancela um agendamento (`PATCH /appointments/:id/cancel`, RF-072/073).
 *
 * Não tem corpo: o servidor registra quem cancelou e quando, e devolve
 * o registro já com `status = "cancelled"`. `409` quando ele não está
 * mais `scheduled` — a frase, em pt-BR, vem do servidor.
 */
export async function cancelAppointment(id: string): Promise<Appointment> {
  const data = await request<Appointment>(`/appointments/${id}/cancel`, {
    method: 'PATCH',
  })

  // Resposta fora do contrato: não dá para considerar cancelado (RF-098).
  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}

/**
 * Conclui um agendamento (`PATCH /appointments/:id/complete`,
 * RF-081/082). Também sem corpo.
 *
 * Não há reabertura na interface (RF-078): a conclusão é terminal, e
 * é por isso que a tela confirma antes de enviar.
 */
export async function completeAppointment(id: string): Promise<Appointment> {
  const data = await request<Appointment>(`/appointments/${id}/complete`, {
    method: 'PATCH',
  })

  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}
