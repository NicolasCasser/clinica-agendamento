/**
 * Validação local dos formulários de disponibilidade (RF-060, RF-092).
 *
 * As mesmas regras do servidor, com frases em pt-BR: a interface avisa
 * antes do envio e o servidor continua sendo quem valida de verdade —
 * aqui só evita a viagem inútil e devolve o foco ao primeiro campo com
 * erro. As comparações de horário são lexicográficas: o formato
 * `HH:mm` é sempre de dois dígitos, então `"08:00" < "12:00"` é a
 * mesma conta em minutos.
 *
 * O formato também é conferido aqui porque a montagem do payload
 * depende dele: um horário fora do padrão viraria `null` de
 * `timeToMinutes` e um dia fora do padrão quebraria a conversão para
 * instante.
 */
import { timeToMinutes } from '../../lib/availability'

export interface PeriodErrors {
  weekday?: string
  startTime?: string
  endTime?: string
}

export interface BlockErrors {
  date?: string
  startTime?: string
  endTime?: string
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function checkStartTime(value: string, errors: { startTime?: string }): void {
  if (!value) {
    errors.startTime = 'Informe o horário inicial.'
  } else if (timeToMinutes(value) === null) {
    errors.startTime = 'Informe o horário no formato HH:mm.'
  }
}

function checkEndTime(value: string, errors: { endTime?: string }): void {
  if (!value) {
    errors.endTime = 'Informe o horário final.'
  } else if (timeToMinutes(value) === null) {
    errors.endTime = 'Informe o horário no formato HH:mm.'
  }
}

function checkOrder(
  startTime: string,
  endTime: string,
  errors: { startTime?: string; endTime?: string },
): void {
  if (!errors.startTime && !errors.endTime && endTime <= startTime) {
    errors.endTime = 'O horário final deve ser posterior ao horário inicial.'
  }
}

export function validatePeriod(input: {
  weekday: string
  startTime: string
  endTime: string
}): PeriodErrors {
  const errors: PeriodErrors = {}

  if (!input.weekday) {
    errors.weekday = 'Escolha o dia da semana.'
  }
  checkStartTime(input.startTime, errors)
  checkEndTime(input.endTime, errors)
  checkOrder(input.startTime, input.endTime, errors)

  return errors
}

export function validateBlock(input: {
  date: string
  startTime: string
  endTime: string
}): BlockErrors {
  const errors: BlockErrors = {}

  if (!input.date) {
    errors.date = 'Informe a data do bloqueio.'
  } else if (!ISO_DATE.test(input.date)) {
    errors.date = 'Informe a data no formato AAAA-MM-DD.'
  }
  checkStartTime(input.startTime, errors)
  checkEndTime(input.endTime, errors)
  checkOrder(input.startTime, input.endTime, errors)

  return errors
}

/** Primeiro campo com erro, na ordem dos campos na tela (foco). */
export function firstPeriodError(
  errors: PeriodErrors,
): keyof PeriodErrors | null {
  if (errors.weekday) return 'weekday'
  if (errors.startTime) return 'startTime'
  if (errors.endTime) return 'endTime'
  return null
}

/** Primeiro campo com erro, na ordem dos campos na tela (foco). */
export function firstBlockError(
  errors: BlockErrors,
): keyof BlockErrors | null {
  if (errors.date) return 'date'
  if (errors.startTime) return 'startTime'
  if (errors.endTime) return 'endTime'
  return null
}
