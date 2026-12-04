/**
 * Relógio da clínica: fuso operacional e formatação de dias e horas.
 *
 * O servidor filtra a agenda por **dia local** em `America/Sao_Paulo`
 * (`OPERATIONAL_TIME_ZONE` no backend, `docs/api.md`), então "hoje" e
 * os horários exibidos têm de usar o mesmo fuso — quem abrir a tela
 * fora dele veria outro dia. Por isso o fuso é nomeado aqui, igual ao
 * do servidor, em vez de assumir o do navegador.
 */

export const OPERATIONAL_TIME_ZONE = 'America/Sao_Paulo'

// `en-CA` formata como AAAA-MM-DD, o mesmo formato do filtro do servidor.
const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: OPERATIONAL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const titleFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: OPERATIONAL_TIME_ZONE,
})

/** Dia de hoje (`AAAA-MM-DD`), no fuso da clínica — a data da agenda. */
export function todayIsoDate(): string {
  return dayFormatter.format(new Date())
}

/**
 * Soma dias a um `AAAA-MM-DD`.
 *
 * A conta é feita em UTC puro (`Date.UTC`), sem depender do fuso de
 * quem executa: `2026-01-31 + 1` vira `2026-02-01`, inclusive no fim
 * de mês e de ano.
 */
export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + days))

  return date.toISOString().slice(0, 10)
}

/**
 * "Sábado, 5 de dezembro de 2026" — título do dia na agenda.
 *
 * A data é montada ao meio-dia UTC para não cair na vizinhança de
 * outra virada de dia, e formatada em UTC porque o valor já é local.
 * O resultado vem com a inicial minúscula em pt-BR, e o título da
 * tela é frase — daí a primeira letra maiúscula.
 */
export function formatDayTitle(isoDate: string): string {
  const title = titleFormatter.format(new Date(`${isoDate}T12:00:00Z`))

  return title.charAt(0).toUpperCase() + title.slice(1)
}

/** "10:00" — hora de uma data-hora ISO, no fuso da clínica. */
export function formatTimeOfDay(iso: string): string {
  return timeFormatter.format(new Date(iso))
}
