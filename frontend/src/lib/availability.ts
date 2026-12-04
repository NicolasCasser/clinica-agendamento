/**
 * Disponibilidade — leitura dos períodos do profissional e cálculo dos
 * horários que a interface pode oferecer (RF-053).
 *
 * Contrato: `GET /professionals/:professionalId/availability`
 * (`docs/api.md`). O servidor continua validando tudo na criação
 * (RF-058 a RF-060): este cálculo espelha as regras de
 * `appointment-conflicts.service.ts` para não oferecer horário que já
 * nasce com `409` — mas a última palavra é dele.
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

/** Um período de `RecurringAvailabilityResponse`. */
export interface RecurringAvailability {
  id: string
  professionalId: string
  weekday: WeekDayName
  /** `HH:mm`. */
  startTime: string
  /** `HH:mm`. */
  endTime: string
}

/** Um bloqueio de `AvailabilityBlockResponse`. */
export interface AvailabilityBlock {
  id: string
  professionalId: string
  startAt: string
  endAt: string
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

/** `08:00` → `480`; formato fora do padrão do servidor, descartado. */
function parseTimeOfDay(value: string): number | null {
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

    const from = parseTimeOfDay(window.startTime)
    const to = parseTimeOfDay(window.endTime)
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
