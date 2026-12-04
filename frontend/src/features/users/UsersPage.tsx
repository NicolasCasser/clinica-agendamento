import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import {
  Table,
  TableHeader,
  TableHeaderCell,
} from '../../components/ui/Table'
import type { ToastTone } from '../../components/ui/Toast'
import { toUserMessage } from '../../lib/api'
import {
  listUsers,
  setUserActive,
  type UserAccount,
} from '../../lib/users'
import { UserForm } from './UserForm'
import { UserReset } from './UserReset'
import { UserRow } from './UserRow'

type ListStatus = 'loading' | 'ready' | 'error'

interface UsersPageProps {
  /** Conta autenticada: a interface avisa antes de desativar a si mesma. */
  currentUserId: string
  /** Saída oferecida junto com a nova tentativa: o servidor pode ter
   *  recusado a sessão (401/403) e a única saída é entrar de novo. */
  onSignOut: () => void
  /** Mensagens temporárias de resultado (RF-095) — a pilha fica na raiz. */
  notify: (tone: ToastTone, message: string) => void
}

/**
 * Contas de usuário (RF-003, RF-006, RF-007, RF-012).
 *
 * Comportamentos:
 * - Lista simples ordenada pelo servidor: a rota não tem pesquisa nem
 *   paginação, e o volume de contas de uma clínica não as exige.
 * - Desativação exige confirmação (encerra sessões — RF-009); reativação
 *   não é destrutiva e acontece em um clique.
 * - Estados de carregamento, vazio e erro com nova tentativa
 *   (RF-097, RF-099); o texto do erro vem de `toUserMessage` (RF-096).
 * - Um único effect abortável concentra a requisição da lista.
 */
export function UsersPage({
  currentUserId,
  onSignOut,
  notify,
}: UsersPageProps) {
  /** `create` e `reset` substituem a lista — mesma seção de navegação. */
  const [mode, setMode] = useState<'list' | 'create' | 'reset'>('list')
  /** Conta cuja senha será redefinida; só existe com `mode === 'reset'`. */
  const [resetting, setResetting] = useState<UserAccount | null>(null)
  /** Bump para repetir a mesma consulta (nova tentativa, após ações). */
  const [reload, setReload] = useState(0)

  /** Linha com o painel de confirmação aberto. */
  const [expandedId, setExpandedId] = useState<string | null>(null)
  /** Conta cuja requisição está em curso (uma por vez). */
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  /** Falha da última ação de linha, anunciada acima da tabela. */
  const [actionError, setActionError] = useState<string | null>(null)

  /** Foco de volta no título ao retornar de um formulário (teclado/leitor). */
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnToListRef = useRef(false)

  /** Resposta da última consulta concluída. `null` = nenhuma ainda. */
  const [settled, setSettled] = useState<{
    key: string
    data: UserAccount[] | null
    error: string | null
  } | null>(null)

  /**
   * Chave identifica a consulta atual (só a recarga muda). Enquanto não
   * houver resposta com essa chave, a consulta está em curso — o estado
   * é derivado, não escrito dentro do effect.
   */
  const requestKey = String(reload)
  const current = settled?.key === requestKey ? settled : null
  const loading = current === null
  const status: ListStatus = loading
    ? 'loading'
    : current.error !== null
      ? 'error'
      : 'ready'

  useEffect(() => {
    const controller = new AbortController()

    listUsers(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        setSettled({ key: requestKey, data, error: null })
      })
      .catch((cause: unknown) => {
        // Cancelamento do próprio effect: não é falha nem estado novo.
        if (controller.signal.aborted) {
          return
        }
        // `data: null` em erro: a lista anterior não deve ser apresentada
        // como se fosse o resultado da consulta que falhou.
        setSettled({ key: requestKey, data: null, error: toUserMessage(cause) })
      })

    return () => controller.abort()
    // `requestKey` já embute `reload`; ele aparece na lista porque o
    // effect o lê diretamente no corpo.
  }, [requestKey])

  // Retorno do formulário: o foco volta ao título para o teclado e o
  // leitor de tela não começar do topo da página.
  useEffect(() => {
    if (returnToListRef.current && mode === 'list') {
      returnToListRef.current = false
      headingRef.current?.focus()
    }
  }, [mode])

  function handleCreated() {
    notify('success', 'Conta criada.')
    setReload((value) => value + 1)
    setMode('list')
    returnToListRef.current = true
  }

  function handleCancelCreate() {
    setMode('list')
    returnToListRef.current = true
  }

  function handleReset(account: UserAccount) {
    setResetting(account)
    setMode('reset')
  }

  function handleResetDone() {
    setReload((value) => value + 1)
    setResetting(null)
    setMode('list')
    returnToListRef.current = true
  }

  function handleCancelReset() {
    setResetting(null)
    setMode('list')
    returnToListRef.current = true
  }

  /**
   * Ativação/desativação confirmada: a lista fica velha, então a próxima
   * exibição recarrega. A falha mantém o painel aberto — a nova tentativa
   * é o mesmo botão, sem reabrir nada.
   */
  async function handleSetActive(account: UserAccount, isActive: boolean) {
    setActionError(null)
    setActionBusy(account.id)

    try {
      await setUserActive(account.id, isActive)

      notify(
        'success',
        isActive
          ? `Conta de ${account.name} reativada.`
          : `Conta de ${account.name} desativada. As sessões abertas foram encerradas.`,
      )

      setExpandedId(null)
      setReload((value) => value + 1)
    } catch (cause: unknown) {
      setActionError(toUserMessage(cause))
    } finally {
      setActionBusy(null)
    }
  }

  const result = settled?.data ?? null
  const error = current?.error ?? null
  const accounts = result ?? []
  const showTable = status !== 'error' && accounts.length > 0
  const showEmpty = status === 'ready' && accounts.length === 0

  // Sub-vistas: o formulário substitui a lista dentro da mesma seção.
  if (mode === 'create') {
    return <UserForm onCreated={handleCreated} onCancel={handleCancelCreate} />
  }

  if (mode === 'reset' && resetting) {
    return (
      <UserReset
        account={resetting}
        notify={notify}
        onReset={handleResetDone}
        onCancel={handleCancelReset}
      />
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
            Usuários
          </h1>
          <p className="mt-1 text-sm text-muted">
            Contas de acesso ao sistema. Somente administradores criam e
            gerenciam contas.
          </p>
        </div>
        <Button onClick={() => setMode('create')}>Nova conta</Button>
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
            lista vazia que ainda não significa "sem contas". */}
        {status === 'loading' && !result ? (
          <div
            role="status"
            className="flex items-center justify-center gap-3 px-4 py-12 sm:px-6"
          >
            <Spinner />
            <span className="text-sm text-muted">Carregando contas…</span>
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
            <p className="text-sm text-ink">Nenhuma conta cadastrada.</p>
            <p className="mt-1 text-sm text-muted">
              Crie a conta para que a pessoa possa entrar no sistema.
            </p>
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

            <Table caption="Lista de contas de usuário">
              <TableHeader>
                <TableHeaderCell className="min-w-44">
                  Nome
                </TableHeaderCell>
                <TableHeaderCell className="min-w-56">
                  E-mail
                </TableHeaderCell>
                <TableHeaderCell>Papel</TableHeaderCell>
                <TableHeaderCell className="min-w-44">
                  Situação
                </TableHeaderCell>
                <TableHeaderCell>Ações</TableHeaderCell>
              </TableHeader>
              <tbody>
                {accounts.map((account) => (
                  <UserRow
                    key={account.id}
                    account={account}
                    isSelf={account.id === currentUserId}
                    busy={actionBusy === account.id}
                    expanded={expandedId === account.id}
                    onToggleExpand={() =>
                      setExpandedId((value) =>
                        value === account.id ? null : account.id,
                      )
                    }
                    onReset={() => handleReset(account)}
                    onSetActive={(isActive) =>
                      handleSetActive(account, isActive)
                    }
                  />
                ))}
              </tbody>
            </Table>

            <p className="border-t border-line px-4 py-3 text-xs text-muted sm:px-6">
              {accounts.length}{' '}
              {accounts.length === 1 ? 'conta' : 'contas'}
            </p>
          </>
        ) : null}
      </Card>
    </div>
  )
}
