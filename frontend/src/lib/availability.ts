/**
 * Disponibilidade — leitura e escrita dos períodos do profissional, e
 * cálculo dos horários que a interface pode oferecer (RF-053).
 *
 * Contrato: `GET/POST/PATCH/DELETE /professionals/:professionalId/...`
 * (`docs/api.md`). O servidor continua validando tudo (RF-045 a
 * RF-047): a leitura espelha as regras de `appointment-conflicts.
 * service.ts` para não oferecer horário que já nasce com `409`, e a
 * escrita repassa `version` para o conflito otimista — mas a última
 * palavra é dele.
 */
import { request } from './api'
import { instantFromLocalMinutes } from './time'

/** Dia da semana no enum do servidor (`WeekDay`). */
export type WeekDayName =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday'

/**
 * Dias em ordem de exibição (segunda a domingo), com o rótulo em
 * pt-BR (RF-092): a mesma lista alimenta o select do formulário e a
 * coluna da lista.
 */
export const WEEKDAYS: ReadonlyArray<{ value: WeekDayName; label: string }> =
  [
    { value: 'monday', label: 'Segunda-feira' },
    { value: 'tuesday', label: 'Terça-feira' },
    { value: 'wednesday', label: 'Quarta-feira' },
    { value: 'thursday', label: 'Quinta-feira' },
    { value: 'friday', label: 'Sexta-feira' },
    { value: 'saturday', label: 'Sábado' },
    { value: 'sunday', label: 'Domingo' },
  ]

/** Rótulo pt-BR de um dia do enum do servidor. */
export function weekdayLabel(weekday: WeekDayName): string {
  return WEEKDAYS.find((day) => day.value === weekday)?.label ?? weekday
}

/** Um período de `RecurringAvailabilityResponse`. */
export interface RecurringAvailability {
  id: string
  professionalId: string
  weekday: WeekDayName
  /** `HH:mm`. */
  startTime: string
  /** `HH:mm`. */
  endTime: string
  /** Concorrência otimista: exigida em `PATCH` e `DELETE`. */
  version: number
}

/** Um bloqueio de `AvailabilityBlockResponse`. */
export interface AvailabilityBlock {
  id: string
  professionalId: string
  startAt: string
  endAt: string
  /** Concorrência otimista: exigida em `PATCH` e `DELETE`. */
  version: number
}

export interface ProfessionalAvailability {
  recurringAvailabilities: RecurringAvailability[]
  blocks: AvailabilityBlock[]
}

/**
 * Disponibilidade de um profissional (`GET .../availability`).
 *
 * Leitura aberta a qualquer sessão autenticada — um profissional só a
 * própria (o servidor recusa as demais com `403`).
 */
export async function getAvailability(
  professionalId: string,
  signal?: AbortSignal,
): Promise<ProfessionalAvailability> {
  return request<ProfessionalAvailability>(
    `/professionals/${professionalId}/availability`,
    { signal },
  )
}

/* -----------------------------------------------------------------------
   Escrita (RF-039 a RF-043)
   ----------------------------------------------------------------------- */

export interface AvailabilityPeriodInput {
  weekday: WeekDayName
  /** `HH:mm`. */
  startTime: string
  /** `HH:mm`. */
  endTime: string
}

/** Cria um período recorrente (`POST .../availability`). */
export async function createAvailability(
  professionalId: string,
  input: AvailabilityPeriodInput,
): Promise<RecurringAvailability> {
  return request<RecurringAvailability>(
    `/professionals/${professionalId}/availability`,
    { method: 'POST', body: input },
  )
}

/**
 * Atualiza um período (`PATCH .../availability/:id`).
 *
 * A `version` vai no corpo (exigida pelo servidor): `409` quando ela
 * está velha ou quando a mudança afetaria agendamentos existentes.
 */
export async function updateAvailability(
  professionalId: string,
  availabilityId: string,
  input: AvailabilityPeriodInput & { version: number },
): Promise<RecurringAvailability> {
  return request<RecurringAvailability>(
    `/professionals/${professionalId}/availability/${availabilityId}`,
    { method: 'PATCH', body: input },
  )
}

/** Remove um período (`DELETE ...?version=`) — a versão vai na query. */
export async function deleteAvailability(
  professionalId: string,
  availabilityId: string,
  version: number,
): Promise<void> {
  await request<void>(
    `/professionals/${professionalId}/availability/${availabilityId}` +
      `?version=${version}`,
    { method: 'DELETE' },
  )
}

export interface AvailabilityBlockInput {
  /** ISO 8601, no fuso da clínica. */
  startAt: string
  /** ISO 8601, posterior ao início. */
  endAt: string
}

/** Cria um bloqueio pontual (`POST .../blocks`). */
export async function createBlock(
  professionalId: string,
  input: AvailabilityBlockInput,
): Promise<AvailabilityBlock> {
  return request<AvailabilityBlock>(
    `/professionals/${professionalId}/blocks`,
    { method: 'POST', body: input },
  )
}

/** Atualiza um bloqueio (`PATCH .../blocks/:id`) com `version` no corpo. */
export async function updateBlock(
  professionalId: string,
  blockId: string,
  input: AvailabilityBlockInput & { version: number },
): Promise<AvailabilityBlock> {
  return request<AvailabilityBlock>(
    `/professionals/${professionalId}/blocks/${blockId}`,
    { method: 'PATCH', body: input },
  )
}

/** Remove um bloqueio (`DELETE ...?version=`) — a versão vai na query. */
export async function deleteBlock(
  professionalId: string,
  blockId: string,
  version: number,
): Promise<void> {
  await request<void>(
    `/professionals/${professionalId}/blocks/${blockId}?version=${version}`,
    { method: 'DELETE' },
  )
}

/* -----------------------------------------------------------------------
   Horários oferecidos
   ----------------------------------------------------------------------- */

/** Um horário que a interface pode oferecer. */
export interface AppointmentSlot {
  /** Instante inicial em ISO 8601 — o `startAt` do `POST /appointments`. */
  startAt: string
  /** Rótulo de exibição em 24 h (`08:00`). */
  label: string
}

export interface SlotQuery {
  availability: ProfessionalAvailability
  /** Dia local da clínica (`AAAA-MM-DD`). */
  date: string
  /** Duração padrão do profissional: o passo e o tamanho do horário. */
  durationMinutes: number
  /** Agendamentos ainda `scheduled` do profissional no dia (RF-065). */
  busy?: Array<{ startAt: string; endAt: string }>
  /** Instante de referência; início `<=` agora não é oferecido (RF-055). */
  now?: Date
}

// Ordem do `Date#getUTCDay`: a data local já é calendário puro, sem fuso.
const WEEK_DAY_NAMES: WeekDayName[] = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
]

function weekDayOf(isoDate: string): WeekDayName {
  const [year, month, day] = isoDate.split('-').map(Number)

  return WEEK_DAY_NAMES[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
}

/** `480` → `08:00`. */
function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60

  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

/** `08:00` → `480`; formato fora do padrão do servidor, `null`. */
export function timeToMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value)

  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

interface Interval {
  start: number
  end: number
}

function intervalOf(startAt: string, endAt: string): Interval | null {
  const start = Date.parse(startAt)
  const end = Date.parse(endAt)

  return Number.isNaN(start) || Number.isNaN(end) ? null : { start, end }
}

/** Mesma condição do servidor: `inicioA < fimB && inicioB < fimA`. */
function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end
}

/**
 * Horários oferecidos num dia, espelhando as regras do servidor:
 *
 * - o intervalo inteiro cabe numa disponibilidade recorrente do dia da
 *   semana (RF-058);
 * - o início é múltiplo da duração contado do início da disponibilidade
 *   (RF-053) — o passo do laço já garante a conta;
 * - nada cai em bloqueio nem em agendamento `scheduled` do mesmo
 *   profissional (RF-059);
 * - início no passado não é oferecido (RF-055).
 *
 * Dia sem disponibilidade ou duração inválida devolve lista vazia: a
 * interface explica o motivo, e o servidor recusaria do mesmo jeito.
 */
export function buildSlots(query: SlotQuery): AppointmentSlot[] {
  const { availability, date, durationMinutes } = query
  const now = (query.now ?? new Date()).getTime()

  if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    return []
  }

  const weekDay = weekDayOf(date)
  const blocked = availability.blocks
    .map((block) => intervalOf(block.startAt, block.endAt))
    .filter((interval): interval is Interval => interval !== null)
  const busy = (query.busy ?? [])
    .map((appointment) => intervalOf(appointment.startAt, appointment.endAt))
    .filter((interval): interval is Interval => interval !== null)

  const slots = new Map<number, AppointmentSlot>()

  for (const window of availability.recurringAvailabilities) {
    if (window.weekday !== weekDay) {
      continue
    }

    const from = timeToMinutes(window.startTime)
    const to = timeToMinutes(window.endTime)
    if (from === null || to === null) {
      continue
    }

    for (
      let start = from;
      start + durationMinutes <= to;
      start += durationMinutes
    ) {
      const startMs = instantFromLocalMinutes(date, start).getTime()
      const interval = { start: startMs, end: startMs + durationMinutes * 60_000 }

      if (startMs <= now) {
        continue
      }
      if (blocked.some((block) => overlaps(block, interval))) {
        continue
      }
      if (busy.some((appointment) => overlaps(appointment, interval))) {
        continue
      }

      slots.set(startMs, {
        startAt: new Date(startMs).toISOString(),
        label: formatMinutes(start),
      })
    }
  }

  return [...slots.values()].sort((a, b) => a.startAt.localeCompare(b.startAt))
}
