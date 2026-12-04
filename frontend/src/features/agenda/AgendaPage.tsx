import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Select, type SelectOption } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import {
  Table,
  TableHeader,
  TableHeaderCell,
} from '../../components/ui/Table'
import { TextField } from '../../components/ui/TextField'
import type { ToastTone } from '../../components/ui/Toast'
import { toUserMessage } from '../../lib/api'
import {
  cancelAppointment,
  completeAppointment,
  listAppointments,
  type Appointment,
  type AppointmentStatus,
  type PaginatedAppointments,
} from '../../lib/appointments'
import type { SessionUser } from '../../lib/auth'
import {
  listAllProfessionals,
  type Professional,
} from '../../lib/professionals'
import { addDays, formatDayTitle, localIsoDate, todayIsoDate } from '../../lib/time'
import { AppointmentForm } from './AppointmentForm'
import { AppointmentRow, type AppointmentAction } from './AppointmentRow'

type ListStatus = 'loading' | 'ready' | 'error'
type StatusFilter = 'all' | AppointmentStatus

/** Opções do filtro de situação, na ordem em que aparecem. */
const STATUS_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Todas as situações' },
  { value: 'scheduled', label: 'Agendados' },
  { value: 'completed', label: 'Concluídos' },
  { value: 'cancelled', label: 'Cancelados' },
]

function isAppointmentStatus(value: string): value is AppointmentStatus {
  return ['scheduled', 'completed', 'cancelled'].includes(value)
}

interface AgendaPageProps {
  /** Papel da sessão: define as ações oferecidas na linha (cancelar é
   *  de administração e recepção, concluir é de administração e do
   *  próprio profissional) e o filtro por profissional — o servidor
   *  já devolve só a agenda do profissional autenticado. */
  role: SessionUser['role']
  /** Saída oferecida junto com a nova tentativa: o servidor pode ter
   *  recusado a sessão (401/403) e a única saída é entrar de novo. */
  onSignOut: () => void
  /** Mensagens temporárias de resultado (RF-095) — a pilha fica na raiz. */
  notify: (tone: ToastTone, message: string) => void
}

/**
 * Agenda do dia (RF-065 a RF-071): a tela inicial depois do login.
 *
 * Comportamentos:
 * - Um dia por vez, no **fuso da clínica** (`lib/time`) — o mesmo que
 *   o servidor usa para filtrar, senão "hoje" não bateria.
 * - Filtros de situação, de profissional (administração e recepção) e
 *   pesquisa por nome, todos repassados ao servidor (RF-069/RF-070);
 *   a requisição só sai ao submeter, não a cada tecla.
 * - Estados de carregamento, vazio e erro com nova tentativa
 *   (RF-097, RF-099); o texto do erro vem de `toUserMessage` (RF-096).
 * - Paginação de 20 em 20, definida pelo servidor (RF-068).
 * - Um único effect abortável concentra as requisições: trocar de dia,
 *   página ou filtro cancela a anterior, e resposta atrasada nunca
 *   sobrescreve uma mais nova.
 * - Criação (RF-050) é uma sub-vista: o botão abre `AppointmentForm`
 *   no lugar da lista, e o sucesso reabre a agenda **no dia do novo
 *   agendamento** — senão a mensagem de sucesso apontaria para um dia
 *   em que o registro não aparece.
 *
 * Cancelar e concluir confirmam na própria linha e, no sucesso, a
 * lista recarrega com os mesmos filtros — é o servidor que diz o que
 * continua pertencendo àquele recorte.
 */
export function AgendaPage({ role, onSignOut, notify }: AgendaPageProps) {
  /** Esconder é conforto: quem autoriza continua sendo o servidor. */
  const canFilterByProfessional = role !== 'professional'
  /** Criar é de administração e recepção (RF-050); o servidor recusa
   *  os demais papéis com `403` mesmo assim. */
  const canCreateAppointment =
    role === 'administrator' || role === 'receptionist'

  /** `create` substitui a lista — mesma seção de navegação. */
  const [mode, setMode] = useState<'list' | 'create'>('list')

  /** Foco de volta no título ao retornar do formulário (teclado/leitor). */
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnToListRef = useRef(false)

  const [date, setDate] = useState(() => todayIsoDate())
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [professionalFilter, setProfessionalFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  /** Bump para repetir a mesma consulta (pesquisa idêntica, nova tentativa). */
  const [reload, setReload] = useState(0)

  /** Linha com o painel de confirmação aberto (agendamento + ação). */
  const [expanded, setExpanded] = useState<{
    id: string
    action: AppointmentAction
  } | null>(null)
  /** Agendamento cuja requisição está em curso (uma por vez). */
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  /** Falha da última ação de linha, anunciada acima da tabela. */
  const [actionError, setActionError] = useState<string | null>(null)

  /** Opções do filtro por profissional (`null` = ainda carregando). */
  const [professionals, setProfessionals] = useState<Professional[]>([])
  const [professionalsLoading, setProfessionalsLoading] = useState(true)

  /** Resposta da última consulta concluída. `null` = nenhuma ainda. */
  const [settled, setSettled] = useState<{
    key: string
    data: PaginatedAppointments | null
    error: string | null
  } | null>(null)

  /**
   * Chave identifica a consulta atual (página + termo + dia + filtros +
   * recarga). Enquanto não houver resposta com essa chave, a consulta
   * está em curso — o estado é derivado, não escrito dentro do effect.
   */
  const requestKey = `${page}|${search}|${date}|${statusFilter}|${professionalFilter}|${reload}`
  const current = settled?.key === requestKey ? settled : null
  const loading = current === null
  const status: ListStatus = loading
    ? 'loading'
    : current.error !== null
      ? 'error'
      : 'ready'

  useEffect(() => {
    const controller = new AbortController()

    listAppointments(
      {
        page,
        date,
        search,
        status: statusFilter === 'all' ? undefined : statusFilter,
        professionalId: professionalFilter || undefined,
      },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        setSettled({ key: requestKey, data, error: null })
      })
      .catch((cause: unknown) => {
        // Cancelamento do próprio effect (troca de dia/página/filtro):
        // não é falha nem estado novo.
        if (controller.signal.aborted) {
          return
        }
        // `data: null` em erro: a lista anterior não deve ser apresentada
        // como se fosse o resultado da consulta que falhou.
        setSettled({ key: requestKey, data: null, error: toUserMessage(cause) })
      })

    return () => controller.abort()
    // `requestKey` já embute os demais valores; eles aparecem na lista
    // porque o effect os lê diretamente no corpo.
  }, [requestKey, page, search, date, statusFilter, professionalFilter])

  // Opções do filtro por profissional: lista inteira, varrida página a
  // página. Só administração e recepção precisam — o profissional
  // autenticado recebe sempre a própria agenda do servidor.
  useEffect(() => {
    if (!canFilterByProfessional) {
      return
    }

    const controller = new AbortController()

    listAllProfessionals({}, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        setProfessionals(data)
        setProfessionalsLoading(false)
      })
      .catch(() => {
        // Filtro é conforto: sem a lista a agenda segue legível e a
        // opção "Todos os profissionais" continua verdadeira.
        if (!controller.signal.aborted) {
          setProfessionalsLoading(false)
        }
      })

    return () => controller.abort()
  }, [canFilterByProfessional])

  // Retorno do formulário: o foco volta ao título para o teclado e o
  // leitor de tela não começar do topo da página.
  useEffect(() => {
    if (returnToListRef.current && mode === 'list') {
      returnToListRef.current = false
      headingRef.current?.focus()
    }
  }, [mode])

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const term = searchInput.trim()

    if (term === search && page === 1) {
      // Mesma consulta: força nova tentativa pelo bump, sem depender do
      // effect (que não reagiria a valores iguais).
      setReload((value) => value + 1)
      return
    }

    setSearch(term)
    setPage(1)
  }

  function handleClear() {
    setSearchInput('')
    setSearch('')
    setPage(1)
  }

  function handleDateChange(event: ChangeEvent<HTMLInputElement>) {
    // Campo limpo pelo teclado: mantém o dia em exibição — a agenda
    // sempre mostra uma data completa.
    if (!event.target.value) {
      return
    }

    setDate(event.target.value)
    setPage(1)
  }

  function shiftDay(delta: number) {
    setDate((value) => addDays(value, delta))
    setPage(1)
  }

  function showToday() {
    setDate(todayIsoDate())
    setPage(1)
  }

  function handleStatusChange(event: ChangeEvent<HTMLSelectElement>) {
    // O valor vem de uma lista fechada; o que não for situação fica
    // como "todas", sem depender de conversão em ponto cego.
    setStatusFilter(isAppointmentStatus(event.target.value) ? event.target.value : 'all')
    setPage(1)
  }

  function handleToggleExpand(id: string, action: AppointmentAction) {
    setExpanded((value) =>
      value && value.id === id && value.action === action
        ? null
        : { id, action },
    )
  }

  /**
   * Transição confirmada. Sucesso fecha o painel e recarrega a lista
   * com os mesmos filtros; falha mantém o painel aberto — a nova
   * tentativa é o mesmo botão, e a frase do servidor (`409` = o
   * registro já não está agendado) vai ao banner.
   */
  async function handleConfirm(
    appointment: Appointment,
    action: AppointmentAction,
  ) {
    setActionError(null)
    setActionBusy(appointment.id)

    try {
      if (action === 'cancel') {
        await cancelAppointment(appointment.id)
      } else {
        await completeAppointment(appointment.id)
      }

      notify(
        'success',
        action === 'cancel'
          ? 'Agendamento cancelado.'
          : 'Atendimento concluído.',
      )

      setExpanded(null)
      setReload((value) => value + 1)
    } catch (cause: unknown) {
      setActionError(toUserMessage(cause))
    } finally {
      setActionBusy(null)
    }
  }

  /**
   * Sucesso da criação (só após o `201` — RF-098).
   *
   * A agenda reabre no dia do novo agendamento e **sem filtros**: com
   * filtro de situação ou de profissional o registro novo poderia
   * nascer escondido, e a mensagem de sucesso não teria nada a apontar.
   */
  function handleCreated(appointment: Appointment) {
    notify('success', 'Agendamento criado.')

    setStatusFilter('all')
    setProfessionalFilter('')
    setSearchInput('')
    setSearch('')
    setPage(1)
    setDate(localIsoDate(appointment.startAt))
    setReload((value) => value + 1)
    setMode('list')
    returnToListRef.current = true
  }

  function handleCancelCreate() {
    setMode('list')
    returnToListRef.current = true
  }

  const result = settled?.data ?? null
  const error = current?.error ?? null
  const appointments = result?.data ?? []
  const meta = result?.meta
  const hasTerm = search.length > 0
  const hasFilters =
    hasTerm || statusFilter !== 'all' || professionalFilter !== ''
  const isToday = date === todayIsoDate()
  const showTable = status !== 'error' && appointments.length > 0
  const showEmpty = status === 'ready' && appointments.length === 0

  const professionalOptions: SelectOption[] = [
    { value: '', label: 'Todos os profissionais' },
    ...professionals.map((professional) => ({
      value: professional.id,
      label: professional.name,
    })),
  ]

  const emptyMessage = hasTerm
    ? 'Nenhum agendamento corresponde à pesquisa.'
    : hasFilters
      ? 'Nenhum agendamento com os filtros atuais.'
      : isToday
        ? 'Nenhum agendamento para hoje.'
        : 'Nenhum agendamento para este dia.'

  // Sub-vista: o formulário substitui a lista dentro da mesma seção.
  if (mode === 'create') {
    return (
      <AppointmentForm onCreated={handleCreated} onCancel={handleCancelCreate} />
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl text-ink"
          >
            Agenda do dia
          </h1>
          <p className="mt-1 text-sm text-muted">{formatDayTitle(date)}</p>
        </div>
        {canCreateAppointment ? (
          <Button onClick={() => setMode('create')}>Novo agendamento</Button>
        ) : null}
      </div>

      {/* Barra do dia e filtros. Sem `hint` em nenhum campo: todos os
          blocos ficam com a mesma altura (rótulo + controle de 44 px) e
          `items-end` alinha as linhas de base dos controles e dos
          botões. Um `hint` só em um campo mudaria a altura do bloco e
          desalinhasse a linha inteira. */}
      <div className="mt-6 flex flex-wrap items-end gap-3">
        <TextField
          label="Data"
          type="date"
          name="date"
          value={date}
          onChange={handleDateChange}
          className="w-44"
        />

        <div className="flex gap-2">
          <Button
            variant="secondary"
            aria-label="Ver o dia anterior"
            onClick={() => shiftDay(-1)}
          >
            ‹
          </Button>
          <Button
            variant="secondary"
            aria-label="Ver o próximo dia"
            onClick={() => shiftDay(1)}
          >
            ›
          </Button>
          <Button variant="ghost" onClick={showToday} disabled={isToday}>
            Hoje
          </Button>
        </div>

        <form
          onSubmit={handleSearch}
          noValidate
          className="flex w-full flex-wrap items-end gap-2 sm:w-auto"
        >
          <TextField
            label="Pesquisa"
            name="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Nome do paciente ou profissional"
            className="w-full sm:w-64"
            maxLength={150}
          />
          <div className="flex gap-2">
            <Button type="submit" loading={status === 'loading'}>
              Pesquisar
            </Button>
            {hasTerm ? (
              <Button variant="ghost" onClick={handleClear}>
                Limpar
              </Button>
            ) : null}
          </div>
        </form>

        <Select
          label="Situação"
          name="status"
          value={statusFilter}
          onChange={handleStatusChange}
          options={STATUS_OPTIONS}
          className="w-48"
        />

        {canFilterByProfessional ? (
          <Select
            label="Profissional"
            name="professional"
            value={professionalFilter}
            disabled={professionalsLoading}
            onChange={(event) => {
              setProfessionalFilter(event.target.value)
              setPage(1)
            }}
            options={
              professionalsLoading
                ? [{ value: '', label: 'Carregando profissionais…' }]
                : professionalOptions
            }
            className="w-56"
          />
        ) : null}
      </div>

      <Card className="mt-6 overflow-hidden p-0">
        {actionError ? (
          <div
            role="alert"
            className="border-b border-line bg-danger-50 px-4 py-3 text-sm text-danger-700 sm:px-6"
          >
            {actionError}
          </div>
        ) : null}

        {/* Primeira carga: substitui a área inteira para não mostrar
            lista vazia que ainda não significa "sem agendamentos". */}
        {status === 'loading' && !result ? (
          <div
            role="status"
            className="flex items-center justify-center gap-3 px-4 py-12 sm:px-6"
          >
            <Spinner />
            <span className="text-sm text-muted">Carregando a agenda…</span>
          </div>
        ) : null}

        {status === 'error' ? (
          <div className="flex flex-col items-start gap-4 px-4 py-8 sm:px-6">
            <div
              role="alert"
              className="w-full rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              {error}
            </div>
            <div className="flex gap-2">
              <Button onClick={() => setReload((value) => value + 1)}>
                Tentar novamente
              </Button>
              <Button variant="ghost" onClick={onSignOut}>
                Sair
              </Button>
            </div>
          </div>
        ) : null}

        {showEmpty ? (
          <div className="px-4 py-12 text-center sm:px-6">
            <p className="text-sm text-ink">{emptyMessage}</p>
            {hasFilters ? (
              <p className="mt-1 text-sm text-muted">
                Ajuste a pesquisa ou os filtros para ver outros
                agendamentos.
              </p>
            ) : isToday ? (
              <p className="mt-1 text-sm text-muted">
                Volte para outro dia com as setas ou escolha outra data.
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted">
                Use as setas para mudar de dia, ou volte para hoje.
              </p>
            )}
          </div>
        ) : null}

        {showTable ? (
          <>
            {/* Atualização em curso mantém a lista anterior visível
                (nada some da tela) e anuncia o estado. */}
            {status === 'loading' ? (
              <div
                role="status"
                className="flex items-center justify-center gap-3 border-b border-line px-4 py-2"
              >
                <Spinner size="sm" />
                <span className="text-xs text-muted">Atualizando lista…</span>
              </div>
            ) : null}

            <Table caption="Agendamentos do dia">
              <TableHeader>
                <TableHeaderCell className="min-w-32">
                  Horário
                </TableHeaderCell>
                <TableHeaderCell className="min-w-48">
                  Paciente
                </TableHeaderCell>
                <TableHeaderCell className="min-w-40">
                  Profissional
                </TableHeaderCell>
                <TableHeaderCell>Situação</TableHeaderCell>
                <TableHeaderCell>Ações</TableHeaderCell>
              </TableHeader>
              <tbody>
                {appointments.map((appointment) => (
                  <AppointmentRow
                    key={appointment.id}
                    appointment={appointment}
                    role={role}
                    busy={actionBusy === appointment.id}
                    expanded={
                      expanded?.id === appointment.id
                        ? expanded.action
                        : null
                    }
                    onToggleExpand={(action) =>
                      handleToggleExpand(appointment.id, action)
                    }
                    onConfirm={(action) => handleConfirm(appointment, action)}
                  />
                ))}
              </tbody>
            </Table>

            {meta ? (
              <nav
                aria-label="Paginação"
                className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3"
              >
                <p className="text-xs text-muted">
                  {meta.total}{' '}
                  {meta.total === 1 ? 'agendamento' : 'agendamentos'} · página{' '}
                  {meta.page} de {Math.max(meta.totalPages, 1)}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={meta.page <= 1 || loading}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Anterior
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={meta.page >= meta.totalPages || loading}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Próxima
                  </Button>
                </div>
              </nav>
            ) : null}
          </>
        ) : null}
      </Card>
    </div>
  )
}
