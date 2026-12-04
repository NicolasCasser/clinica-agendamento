import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { Spinner } from '../../components/ui/Spinner'
import {
  Table,
  TableHeader,
  TableHeaderCell,
} from '../../components/ui/Table'
import type { ToastTone } from '../../components/ui/Toast'
import { isApiError, toUserMessage } from '../../lib/api'
import type { SessionUser } from '../../lib/auth'
import {
  deleteAvailability,
  deleteBlock,
  getAvailability,
  WEEKDAYS,
  type AvailabilityBlock,
  type ProfessionalAvailability,
  type RecurringAvailability,
} from '../../lib/availability'
import { listAllProfessionals, type Professional } from '../../lib/professionals'
import { BlockForm } from './BlockForm'
import { BlockRow } from './BlockRow'
import { PeriodForm } from './PeriodForm'
import { PeriodRow } from './PeriodRow'

type ListStatus = 'idle' | 'loading' | 'ready' | 'error'
type Mode = 'list' | 'period-create' | 'period-edit' | 'block-create' | 'block-edit'

const SAVED_MESSAGES: Record<Mode, string> = {
  list: '',
  'period-create': 'Período criado.',
  'period-edit': 'Período atualizado.',
  'block-create': 'Bloqueio criado.',
  'block-edit': 'Bloqueio atualizado.',
}

interface AvailabilityPageProps {
  /** Papel da sessão: escreve administração e o próprio profissional
   *  (RF-041/042); a recepção só consulta (RF-043). */
  role: SessionUser['role']
  /** Identifica o registro vinculado à conta do profissional (RF-042). */
  currentUserId: string
  /** Saída oferecida junto com a nova tentativa: o servidor pode ter
   *  recusado a sessão (401/403) e a única saída é entrar de novo. */
  onSignOut: () => void
  /** Mensagens temporárias de resultado (RF-095) — a pilha fica na raiz. */
  notify: (tone: ToastTone, message: string) => void
}

/**
 * Disponibilidade dos profissionais (RF-039 a RF-049): períodos
 * recorrentes e bloqueios pontuais, em duas listas da mesma tela.
 *
 * Comportamentos — os mesmos dos demais diretórios:
 * - Estados de carregamento, vazio e erro com nova tentativa
 *   (RF-097, RF-099); frases do servidor em pt-BR direto ao banner
 *   (RF-095/096).
 * - Um único effect abortável por lista; resposta atrasada nunca
 *   sobrescreve uma mais nova.
 * - Confirmação de exclusão expandida na própria linha, sem modal;
 *   `409` (versão velha, sobreposição ou agendamento afetado — RF-047)
 *   recarrega a lista e mostra a frase na banner.
 *
 * Permissões: a recepção vê tudo, sem ações (o servidor recusa com
 * `403`); o profissional vê **só o próprio registro** — a lista de
 * profissionais é aberta a qualquer sessão, e aqui ela serve para
 * achar o vínculo da conta, não para oferecer os outros.
 */
export function AvailabilityPage({
  role,
  currentUserId,
  onSignOut,
  notify,
}: AvailabilityPageProps) {
  /** Esconder é conforto; quem autoriza continua sendo o servidor. */
  const canManage = role !== 'receptionist'
  const isProfessionalRole = role === 'professional'

  /** Profissional escolhido pelo seletor (administração/recepção). */
  const [selectedId, setSelectedId] = useState('')

  /** Resposta da última consulta de profissionais concluída. */
  const [auxSettled, setAuxSettled] = useState<{
    key: string
    data: Professional[] | null
    error: string | null
  } | null>(null)
  /** Bump para repetir a consulta de profissionais (nova tentativa). */
  const [auxReload, setAuxReload] = useState(0)

  /** Resposta da última consulta de disponibilidade concluída. */
  const [availabilitySettled, setAvailabilitySettled] = useState<{
    key: string
    professionalId: string
    data: ProfessionalAvailability | null
    error: string | null
  } | null>(null)
  /** Bump para repetir a consulta de disponibilidade (pós-mutação). */
  const [availabilityReload, setAvailabilityReload] = useState(0)

  /** Sub-vistas: o formulário substitui as listas dentro da mesma seção. */
  const [mode, setMode] = useState<Mode>('list')
  const [editingPeriod, setEditingPeriod] =
    useState<RecurringAvailability | null>(null)
  const [editingBlock, setEditingBlock] = useState<AvailabilityBlock | null>(null)

  /** Linha com o painel de confirmação aberto. */
  const [expandedId, setExpandedId] = useState<string | null>(null)
  /** Registro cuja requisição está em curso (uma por vez). */
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  /** Falha da última ação de linha, anunciada acima das listas. */
  const [actionError, setActionError] = useState<string | null>(null)

  /** Foco de volta no título ao retornar de um formulário (teclado/leitor). */
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnToListRef = useRef(false)

  const auxKey = `professionals|${auxReload}`
  const auxCurrent = auxSettled?.key === auxKey ? auxSettled : null
  const auxStatus: ListStatus = auxCurrent === null
    ? 'loading'
    : auxCurrent.error !== null
      ? 'error'
      : 'ready'

  const professionals = auxCurrent?.data ?? []

  /**
   * Quem está sendo configurado. Para o profissional, é o registro
   * vinculado à própria conta (`userId`); para os demais papéis, a
   * escolha no seletor. Derivado da lista: se o registro sumir de lá,
   * a tela volta ao estado anterior sem efeito nenhum.
   */
  const professional: Professional | null =
    auxStatus !== 'ready'
      ? null
      : isProfessionalRole
        ? professionals.find((item) => item.userId === currentUserId) ?? null
        : professionals.find((item) => item.id === selectedId) ?? null

  const professionalId = professional?.id ?? null
  const professionalName = professional?.name ?? null

  const availabilityKey =
    professionalId === null ? null : `${professionalId}|${availabilityReload}`
  const availabilityCurrent =
    availabilitySettled?.key === availabilityKey ? availabilitySettled : null
  const availabilityStatus: ListStatus =
    professionalId === null
      ? 'idle'
      : availabilityCurrent === null
        ? 'loading'
        : availabilityCurrent.error !== null
          ? 'error'
          : 'ready'
  const availability = availabilityCurrent?.data ?? null

  useEffect(() => {
    const controller = new AbortController()

    listAllProfessionals({}, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        setAuxSettled({ key: auxKey, data, error: null })
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        setAuxSettled({ key: auxKey, data: null, error: toUserMessage(cause) })
      })

    return () => controller.abort()
  }, [auxKey])

  useEffect(() => {
    if (professionalId === null || availabilityKey === null) {
      return
    }

    const controller = new AbortController()

    getAvailability(professionalId, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        setAvailabilitySettled({
          key: availabilityKey,
          professionalId,
          data,
          error: null,
        })
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        // `data: null` em erro: a lista anterior não deve ser
        // apresentada como se fosse o resultado da consulta que falhou.
        setAvailabilitySettled({
          key: availabilityKey,
          professionalId,
          data: null,
          error: toUserMessage(cause),
        })
      })

    return () => controller.abort()
  }, [professionalId, availabilityKey])

  // Retorno de um formulário: o foco volta ao título para o teclado e o
  // leitor de tela não começar do topo da página.
  useEffect(() => {
    if (returnToListRef.current && mode === 'list') {
      returnToListRef.current = false
      headingRef.current?.focus()
    }
  }, [mode])

  function leaveForm() {
    setAvailabilityReload((value) => value + 1)
    setEditingPeriod(null)
    setEditingBlock(null)
    setMode('list')
    setActionError(null)
    returnToListRef.current = true
  }

  /** Sucesso da escrita (só após `201`/`200` — RF-098). */
  function handleSaved() {
    notify('success', SAVED_MESSAGES[mode])
    leaveForm()
  }

  /** O registro sumiu do servidor durante a recarga do `409`. */
  function handleGone() {
    notify('neutral', 'Este registro não existe mais.')
    leaveForm()
  }

  function handleCancelForm() {
    setEditingPeriod(null)
    setEditingBlock(null)
    setMode('list')
    returnToListRef.current = true
  }

  /**
   * Exclusão confirmada: a lista fica velha, então a próxima exibição
   * recarrega. Em `409` (versão velha, sobreposição ou agendamento
   * afetado — RF-047) e `404` (já removido) a recarga também acontece:
   * é ela que carrega a `version` da próxima tentativa, e reenviar a
   * velha falharia igual. A frase do servidor vai ao banner.
   */
  async function handleDelete(
    kind: 'period' | 'block',
    record: RecurringAvailability | AvailabilityBlock,
  ) {
    if (professionalId === null) {
      return
    }

    setActionError(null)
    setActionBusy(record.id)

    try {
      if (kind === 'period') {
        await deleteAvailability(professionalId, record.id, record.version)
      } else {
        await deleteBlock(professionalId, record.id, record.version)
      }

      notify('success', kind === 'period' ? 'Período removido.' : 'Bloqueio removido.')
      setExpandedId(null)
      setAvailabilityReload((value) => value + 1)
    } catch (cause: unknown) {
      setActionError(toUserMessage(cause))

      if (isApiError(cause) && (cause.kind === 'conflict' || cause.kind === 'not-found')) {
        setAvailabilityReload((value) => value + 1)
      }
    } finally {
      setActionBusy(null)
    }
  }

  const periods = [...(availability?.recurringAvailabilities ?? [])].sort(
    (a, b) => {
      const weekdayOrder =
        WEEKDAYS.findIndex((day) => day.value === a.weekday) -
        WEEKDAYS.findIndex((day) => day.value === b.weekday)

      return weekdayOrder !== 0
        ? weekdayOrder
        : a.startTime.localeCompare(b.startTime)
    },
  )
  const blocks = [...(availability?.blocks ?? [])].sort((a, b) =>
    a.startAt.localeCompare(b.startAt),
  )

  // Sub-vistas: o formulário substitui as listas dentro da mesma seção.
  if (mode === 'period-create' && professional) {
    return (
      <PeriodForm
        professionalId={professional.id}
        professionalName={professional.name}
        onSaved={handleSaved}
        onCancel={handleCancelForm}
        onGone={handleGone}
      />
    )
  }

  if (mode === 'period-edit' && professional && editingPeriod) {
    return (
      <PeriodForm
        professionalId={professional.id}
        professionalName={professional.name}
        period={editingPeriod}
        onSaved={handleSaved}
        onCancel={handleCancelForm}
        onGone={handleGone}
      />
    )
  }

  if (mode === 'block-create' && professional) {
    return (
      <BlockForm
        professionalId={professional.id}
        professionalName={professional.name}
        onSaved={handleSaved}
        onCancel={handleCancelForm}
        onGone={handleGone}
      />
    )
  }

  if (mode === 'block-edit' && professional && editingBlock) {
    return (
      <BlockForm
        professionalId={professional.id}
        professionalName={professional.name}
        block={editingBlock}
        onSaved={handleSaved}
        onCancel={handleCancelForm}
        onGone={handleGone}
      />
    )
  }

  const subtitle =
    professionalName !== null
      ? `${professionalName} · períodos recorrentes e bloqueios pontuais.`
      : isProfessionalRole
        ? 'Seus períodos recorrentes e bloqueios pontuais.'
        : 'Períodos recorrentes e bloqueios pontuais de cada profissional.'

  return (
    <div>
      <div>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl text-ink"
        >
          Disponibilidade
        </h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>

      {/* O profissional não escolhe: o servidor só devolve a própria
          disponibilidade, e o seletor só convidaria a tentar a alheia. */}
      {!isProfessionalRole ? (
        <div className="mt-6">
          <Select
            label="Profissional"
            name="professionalId"
            value={selectedId}
            onChange={(event) => {
              setSelectedId(event.target.value)
              setExpandedId(null)
              setActionError(null)
            }}
            options={[
              { value: '', label: 'Selecione um profissional…' },
              ...professionals.map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ]}
            hint={
              role === 'receptionist'
                ? 'A recepção consulta; alterar é com a administração ou com o próprio profissional.'
                : 'Escolha quem vai configurar períodos e bloqueios.'
            }
            className="max-w-md"
          />
        </div>
      ) : null}

      {auxStatus === 'loading' ? (
        <div
          role="status"
          className="flex items-center justify-center gap-3 px-4 py-12 sm:px-6"
        >
          <Spinner />
          <span className="text-sm text-muted">Carregando profissionais…</span>
        </div>
      ) : null}

      {auxStatus === 'error' ? (
        <div className="mt-6 flex flex-col items-start gap-4">
          <div
            role="alert"
            className="w-full rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
          >
            {auxCurrent?.error}
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setAuxReload((value) => value + 1)}>
              Tentar novamente
            </Button>
            <Button variant="ghost" onClick={onSignOut}>
              Sair
            </Button>
          </div>
        </div>
      ) : null}

      {/* Sem profissional em contexto: a tela explica o próximo passo em
          vez de mostrar duas listas vazias que não dizem por quê. */}
      {auxStatus === 'ready' && professionalId === null ? (
        <div className="mt-6">
          <p className="text-sm text-ink">
            {isProfessionalRole
              ? 'Sua conta não está vinculada a um registro profissional.'
              : 'Escolha um profissional para ver os períodos e bloqueios.'}
          </p>
          <p className="mt-1 text-sm text-muted">
            {isProfessionalRole
              ? 'Peça a um administrador para vincular a conta a um registro profissional.'
              : 'Os períodos definem os dias de atendimento; os bloqueios tiram horários pontuais da agenda.'}
          </p>
        </div>
      ) : null}

      {professionalId !== null ? (
        availabilityStatus === 'loading' ? (
          <div
            role="status"
            className="flex items-center justify-center gap-3 px-4 py-12 sm:px-6"
          >
            <Spinner />
            <span className="text-sm text-muted">
              Carregando disponibilidade…
            </span>
          </div>
        ) : availabilityStatus === 'error' ? (
          <div className="mt-6 flex flex-col items-start gap-4">
            <div
              role="alert"
              className="w-full rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              {availabilityCurrent?.error}
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => setAvailabilityReload((value) => value + 1)}
              >
                Tentar novamente
              </Button>
              <Button variant="ghost" onClick={onSignOut}>
                Sair
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-6">
            {actionError ? (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
              >
                {actionError}
              </div>
            ) : null}

            <Card className="overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    Períodos recorrentes
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">
                    Dias e horários em que {professionalName} atende.
                  </p>
                </div>
                {canManage ? (
                  <Button onClick={() => setMode('period-create')}>
                    Novo período
                  </Button>
                ) : null}
              </div>

              {periods.length === 0 ? (
                <div className="px-4 py-8 text-center sm:px-6">
                  <p className="text-sm text-ink">
                    Nenhum período de disponibilidade configurado.
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Sem períodos, a agenda não oferece novos horários para
                    este profissional.
                  </p>
                </div>
              ) : (
                <Table caption={`Períodos de ${professionalName}`}>
                  <TableHeader>
                    <TableHeaderCell className="min-w-32">
                      Dia
                    </TableHeaderCell>
                    <TableHeaderCell className="min-w-32">
                      Horário
                    </TableHeaderCell>
                    {canManage ? (
                      <TableHeaderCell>Ações</TableHeaderCell>
                    ) : null}
                  </TableHeader>
                  <tbody>
                    {periods.map((period) => (
                      <PeriodRow
                        key={period.id}
                        period={period}
                        canManage={canManage}
                        busy={actionBusy === period.id}
                        expanded={expandedId === period.id}
                        onToggleExpand={() =>
                          setExpandedId((value) =>
                            value === period.id ? null : period.id,
                          )
                        }
                        onEdit={() => {
                          setEditingPeriod(period)
                          setMode('period-edit')
                        }}
                        onDelete={() => handleDelete('period', period)}
                      />
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>

            <Card className="mt-6 overflow-hidden p-0">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    Bloqueios pontuais
                  </h2>
                  <p className="mt-0.5 text-sm text-muted">
                    Datas ou horários específicos fora da agenda.
                  </p>
                </div>
                {canManage ? (
                  <Button onClick={() => setMode('block-create')}>
                    Novo bloqueio
                  </Button>
                ) : null}
              </div>

              {blocks.length === 0 ? (
                <div className="px-4 py-8 text-center sm:px-6">
                  <p className="text-sm text-ink">
                    Nenhum bloqueio configurado.
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Use bloqueios para ausências pontuais e dias sem
                    atendimento.
                  </p>
                </div>
              ) : (
                <Table caption={`Bloqueios de ${professionalName}`}>
                  <TableHeader>
                    <TableHeaderCell className="min-w-32">
                      Data
                    </TableHeaderCell>
                    <TableHeaderCell className="min-w-32">
                      Horário
                    </TableHeaderCell>
                    {canManage ? (
                      <TableHeaderCell>Ações</TableHeaderCell>
                    ) : null}
                  </TableHeader>
                  <tbody>
                    {blocks.map((block) => (
                      <BlockRow
                        key={block.id}
                        block={block}
                        canManage={canManage}
                        busy={actionBusy === block.id}
                        expanded={expandedId === block.id}
                        onToggleExpand={() =>
                          setExpandedId((value) =>
                            value === block.id ? null : block.id,
                          )
                        }
                        onEdit={() => {
                          setEditingBlock(block)
                          setMode('block-edit')
                        }}
                        onDelete={() => handleDelete('block', block)}
                      />
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          </div>
        )
      ) : null}
    </div>
  )
}
