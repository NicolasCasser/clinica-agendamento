import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import {
  Table,
  TableHeader,
  TableHeaderCell,
} from '../../components/ui/Table'
import { TextField } from '../../components/ui/TextField'
import type { ToastTone } from '../../components/ui/Toast'
import { isApiError, toUserMessage } from '../../lib/api'
import type { SessionUser } from '../../lib/auth'
import {
  listProfessionals,
  setProfessionalActive,
  type PaginatedProfessionals,
  type Professional,
} from '../../lib/professionals'
import { ProfessionalEdit } from './ProfessionalEdit'
import { ProfessionalForm } from './ProfessionalForm'
import { ProfessionalRow } from './ProfessionalRow'

type ListStatus = 'loading' | 'ready' | 'error'

interface ProfessionalsPageProps {
  /** Papel da sessão: a lista é aberta a todos (o servidor autentica),
   *  mas cadastro, edição e ativação são do administrador (RF-017/018). */
  role: SessionUser['role']
  /** Saída oferecida junto com a nova tentativa: o servidor pode ter
   *  recusado a sessão (401/403) e a única saída é entrar de novo. */
  onSignOut: () => void
  /** Mensagens temporárias de resultado (RF-095) — a pilha fica na raiz. */
  notify: (tone: ToastTone, message: string) => void
}

/**
 * Diretório de profissionais (RF-017 cadastro, RF-018 manutenção,
 * RF-019 duração padrão).
 *
 * Comportamentos — os mesmos do diretório de pacientes, porque a
 * restrição do servidor é a mesma:
 * - Pesquisa por nome; a requisição só sai ao submeter o formulário
 *   (botão ou Enter), não a cada tecla.
 * - Estados de carregamento, vazio e erro com nova tentativa
 *   (RF-097, RF-099); o texto do erro vem de `toUserMessage` (RF-096).
 * - Paginação de 20 em 20, definida pelo servidor (RNF-014).
 * - Um único effect abortável concentra as requisições: trocar de
 *   página ou termo cancela a anterior, e resposta atrasada nunca
 *   sobrescreve uma mais nova.
 *
 * Manutenção: edição de nome/duração em sub-vista; ativação em um
 * clique; desativação com confirmação que **expandindo a linha** — e
 * recusada pelo servidor com `409` quando há agendamentos futuros
 * (CA-003), com a frase de pendências exibida no banner.
 */
export function ProfessionalsPage({
  role,
  onSignOut,
  notify,
}: ProfessionalsPageProps) {
  /** Esconder é conforto; quem autoriza continua sendo o servidor. */
  const canManage = role === 'administrator'
  /** Sub-vistas: substituem a lista dentro da mesma seção. */
  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list')
  /** Registro sendo editado, como está na lista (só com `mode === 'edit'`). */
  const [editing, setEditing] = useState<Professional | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  /** Bump para repetir a mesma consulta (pesquisa idêntica, nova tentativa). */
  const [reload, setReload] = useState(0)

  /** Linha com o painel de confirmação aberto. */
  const [expandedId, setExpandedId] = useState<string | null>(null)
  /** Registro cuja requisição está em curso (uma por vez). */
  const [actionBusy, setActionBusy] = useState<string | null>(null)
  /** Falha da última ação de linha, anunciada acima da tabela. */
  const [actionError, setActionError] = useState<string | null>(null)

  /** Foco de volta no título ao retornar de um formulário (teclado/leitor). */
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnToListRef = useRef(false)

  /** Resposta da última consulta concluída. `null` = nenhuma ainda. */
  const [settled, setSettled] = useState<{
    key: string
    data: PaginatedProfessionals | null
    error: string | null
  } | null>(null)

  /**
   * Chave identifica a consulta atual (página + termo + recarga). Enquanto
   * não houver resposta com essa chave, a consulta está em curso — o
   * estado é derivado, não escrito dentro do effect.
   */
  const requestKey = `${page}|${search}|${reload}`
  const current = settled?.key === requestKey ? settled : null
  const loading = current === null
  const status: ListStatus = loading
    ? 'loading'
    : current.error !== null
      ? 'error'
      : 'ready'

  useEffect(() => {
    const controller = new AbortController()

    listProfessionals({ page, search }, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        setSettled({ key: requestKey, data, error: null })
      })
      .catch((cause: unknown) => {
        // Cancelamento do próprio effect (troca de página/pesquisa):
        // não é falha nem estado novo.
        if (controller.signal.aborted) {
          return
        }
        // `data: null` em erro: a lista anterior não deve ser apresentada
        // como se fosse o resultado da consulta que falhou.
        setSettled({ key: requestKey, data: null, error: toUserMessage(cause) })
      })

    return () => controller.abort()
    // `requestKey` já embute `page`, `search` e `reload`; eles aparecem
    // na lista porque o effect os lê diretamente no corpo.
  }, [requestKey, page, search])

  // Retorno de um formulário: o foco volta ao título para o teclado e o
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

  /**
   * Sucesso do cadastro (só após o `201` — RF-098). A lista reabre
   * filtrada pelo nome do novo registro, para que quem acabou de criar
   * veja o resultado sem procurar.
   */
  function handleCreated(professional: Professional) {
    notify('success', 'Profissional cadastrado.')

    setSearchInput(professional.name)
    setSearch(professional.name)
    setPage(1)
    setReload((value) => value + 1)
    setMode('list')
    returnToListRef.current = true
  }

  function handleCancelCreate() {
    setMode('list')
    returnToListRef.current = true
  }

  function handleEdit(professional: Professional) {
    setEditing(professional)
    setMode('edit')
  }

  /** Sucesso da edição (só após o `200` — RF-098). */
  function handleSaved() {
    // Mantém o recorte atual e recarrega: o nome pode ter saído da
    // pesquisa e o registro pode ter mudado de página — a lista volta
    // a refletir o estado do servidor.
    setReload((value) => value + 1)
    setEditing(null)
    setMode('list')
    returnToListRef.current = true
  }

  function handleCancelEdit() {
    setEditing(null)
    setMode('list')
    returnToListRef.current = true
  }

  /**
   * Ativação/desativação confirmada: a lista fica velha, então a próxima
   * exibição recarrega. A falha mantém o painel aberto — `409` chega com
   * a frase do servidor (versão velha ou agendamentos futuros, RF-024).
   *
   * Em conflito a lista também recarrega: é ela que carrega a `version`
   * usada na próxima tentativa, e reenviar a velha falharia igual.
   */
  async function handleSetActive(professional: Professional, isActive: boolean) {
    setActionError(null)
    setActionBusy(professional.id)

    try {
      await setProfessionalActive(professional.id, isActive, professional.version)

      notify(
        'success',
        isActive
          ? `${professional.name} reativado.`
          : `${professional.name} desativado.`,
      )

      setExpandedId(null)
      setReload((value) => value + 1)
    } catch (cause: unknown) {
      setActionError(toUserMessage(cause))

      if (isApiError(cause) && cause.kind === 'conflict') {
        setReload((value) => value + 1)
      }
    } finally {
      setActionBusy(null)
    }
  }

  const result = settled?.data ?? null
  const error = current?.error ?? null
  const professionals = result?.data ?? []
  const meta = result?.meta
  const hasTerm = search.length > 0
  const showTable = status !== 'error' && professionals.length > 0
  const showEmpty = status === 'ready' && professionals.length === 0

  // Sub-vistas: o formulário substitui a lista dentro da mesma seção.
  if (mode === 'create') {
    return (
      <ProfessionalForm
        onCreated={handleCreated}
        onCancel={handleCancelCreate}
      />
    )
  }

  if (mode === 'edit' && editing) {
    return (
      <ProfessionalEdit
        professional={editing}
        notify={notify}
        onSaved={handleSaved}
        onCancel={handleCancelEdit}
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
            Profissionais
          </h1>
          <p className="mt-1 text-sm text-muted">
            Cadastre os profissionais e defina a duração padrão de cada
            atendimento.
          </p>
        </div>
        {canManage ? (
          <Button onClick={() => setMode('create')}>Novo profissional</Button>
        ) : null}
      </div>

      <form
        onSubmit={handleSearch}
        noValidate
        className="mt-6 flex flex-wrap items-center gap-3"
      >
        <TextField
          label="Pesquisa"
          name="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Nome do profissional"
          hint="Pesquisa por nome, de qualquer parte."
          className="w-full sm:max-w-sm"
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
            lista vazia que ainda não significa "sem profissionais". */}
        {status === 'loading' && !result ? (
          <div
            role="status"
            className="flex items-center justify-center gap-3 px-4 py-12 sm:px-6"
          >
            <Spinner />
            <span className="text-sm text-muted">
              Carregando profissionais…
            </span>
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
            <p className="text-sm text-ink">
              {hasTerm
                ? 'Nenhum profissional corresponde à pesquisa.'
                : 'Nenhum profissional cadastrado.'}
            </p>
            {hasTerm ? (
              <p className="mt-1 text-sm text-muted">
                Tente outro nome, ou limpe a pesquisa.
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted">
                O cadastro define a duração padrão dos atendimentos.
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

            <Table caption="Lista de profissionais">
              <TableHeader>
                <TableHeaderCell className="min-w-48">
                  Nome
                </TableHeaderCell>
                <TableHeaderCell className="min-w-32">
                  Duração padrão
                </TableHeaderCell>
                <TableHeaderCell>Situação</TableHeaderCell>
                {canManage ? (
                  <TableHeaderCell>Ações</TableHeaderCell>
                ) : null}
              </TableHeader>
              <tbody>
                {professionals.map((professional) => (
                  <ProfessionalRow
                    key={professional.id}
                    professional={professional}
                    canManage={canManage}
                    busy={actionBusy === professional.id}
                    expanded={expandedId === professional.id}
                    onToggleExpand={() =>
                      setExpandedId((value) =>
                        value === professional.id ? null : professional.id,
                      )
                    }
                    onEdit={() => handleEdit(professional)}
                    onSetActive={(isActive) =>
                      handleSetActive(professional, isActive)
                    }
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
                  {meta.total === 1 ? 'profissional' : 'profissionais'} ·
                  página {meta.page} de {Math.max(meta.totalPages, 1)}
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
