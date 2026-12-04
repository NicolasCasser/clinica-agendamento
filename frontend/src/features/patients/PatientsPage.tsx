import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Spinner } from '../../components/ui/Spinner'
import {
  Table,
  TableCell,
  TableHeader,
  TableHeaderCell,
} from '../../components/ui/Table'
import { TextField } from '../../components/ui/TextField'
import type { ToastTone } from '../../components/ui/Toast'
import { toUserMessage } from '../../lib/api'
import {
  formatPhone,
  listPatients,
  type PaginatedPatients,
  type Patient,
  type PatientCreationResult,
} from '../../lib/patients'
import { PatientEdit } from './PatientEdit'
import { PatientForm } from './PatientForm'

type ListStatus = 'loading' | 'ready' | 'error'

interface PatientsPageProps {
  /** Saída oferecida junto com a nova tentativa: o servidor pode ter
   *  recusado a sessão (401/403) e a única saída é entrar de novo. */
  onSignOut: () => void
  /** Mensagens temporárias de resultado (RF-095) — a pilha fica na raiz. */
  notify: (tone: ToastTone, message: string) => void
}

/**
 * Diretório de pacientes (RF-027, RF-029 — pesquisa antes do cadastro).
 *
 * Comportamentos:
 * - Pesquisa por nome ou telefone; a requisição só sai ao submeter o
 *   formulário (botão ou Enter), não a cada tecla.
 * - Estados de carregamento, vazio e erro com nova tentativa
 *   (RF-097, RF-099); o texto do erro vem de `toUserMessage` (RF-096).
 * - Paginação de 20 em 20, definida pelo servidor (RNF-014).
 * - Um único effect abortável concentra as requisições: trocar de
 *   página ou termo cancela a anterior, e resposta atrasada nunca
 *   sobrescreve uma mais nova.
 */
export function PatientsPage({ onSignOut, notify }: PatientsPageProps) {
  /** `create` e `edit` substituem a lista — mesma seção de navegação. */
  const [mode, setMode] = useState<'list' | 'create' | 'edit'>('list')
  /** Registro aberto para edição; só existe com `mode === 'edit'`. */
  const [editing, setEditing] = useState<Patient | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  /** Bump para repetir a mesma consulta (pesquisa idêntica, nova tentativa). */
  const [reload, setReload] = useState(0)

  /** Foco de volta no título ao retornar do formulário (teclado/leitor). */
  const headingRef = useRef<HTMLHeadingElement>(null)
  const returnToListRef = useRef(false)

  /** Resposta da última consulta concluída. `null` = nenhuma ainda. */
  const [settled, setSettled] = useState<{
    key: string
    data: PaginatedPatients | null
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

    listPatients({ page, search }, controller.signal)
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

  /**
   * Sucesso do cadastro (só após o `201` — RF-098).
   *
   * A lista reabre filtrada pelo telefone do novo registro: sem
   * duplicidade o usuário vê o que acabou de criar; com duplicidade
   * (RF-030) o possível cadastro existente aparece ao lado, e o filtro
   * é a "verificação" pedida sem bloquear nada (RF-031).
   */
  function handleCreated(result: PatientCreationResult) {
    const phone = formatPhone(result.patient.phone)

    notify('success', 'Paciente cadastrado.')

    if (result.duplicatePhoneWarning) {
      notify(
        'neutral',
        'Telefone já cadastrado em outro paciente. A lista foi aberta com esse telefone para conferência.',
      )
    }

    setSearchInput(phone)
    setSearch(phone)
    setPage(1)
    setReload((value) => value + 1)
    setMode('list')
    returnToListRef.current = true
  }

  function handleCancelCreate() {
    setMode('list')
    returnToListRef.current = true
  }

  function handleEdit(patient: Patient) {
    setEditing(patient)
    setMode('edit')
  }

  /**
   * Alteração confirmada pelo servidor (edição ou ativação): a lista
   * fica velha, então a próxima exibição recarrega. O foco volta ao
   * título pelo mesmo caminho do retorno do cadastro.
   */
  function handleChanged() {
    setReload((value) => value + 1)
  }

  function handleCancelEdit() {
    setEditing(null)
    setMode('list')
    returnToListRef.current = true
  }

  /**
   * `settled` guarda a última resposta concluída (mesmo que de uma
   * consulta anterior): durante a atualização ela continua na tela, sem
   * piscar para uma área vazia. Só a mensagem de erro é filtrada pela
   * chave — erro antigo não reaparece em consulta nova.
   */
  const result = settled?.data ?? null
  const error = current?.error ?? null
  const patients = result?.data ?? []
  const meta = result?.meta
  const hasTerm = search.length > 0
  const showTable = status !== 'error' && patients.length > 0
  const showEmpty = status === 'ready' && patients.length === 0

  // Sub-vistas: o formulário substitui a lista dentro da mesma seção.
  if (mode === 'create') {
    return <PatientForm onCreated={handleCreated} onCancel={handleCancelCreate} />
  }

  if (mode === 'edit' && editing) {
    return (
      <PatientEdit
        patient={editing}
        notify={notify}
        onChanged={handleChanged}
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
            Pacientes
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pesquise por nome ou telefone antes de cadastrar um paciente novo.
          </p>
        </div>
        <Button onClick={() => setMode('create')}>Novo paciente</Button>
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
          placeholder="Nome ou telefone"
          hint="Telefone pode ser digitado com ou sem formatação."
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
        {/* Primeira carga: substitui a área inteira para não mostrar
            lista vazia que ainda não significa "sem pacientes". */}
        {status === 'loading' && !result ? (
          <div
            role="status"
            className="flex items-center justify-center gap-3 px-4 py-12"
          >
            <Spinner />
            <span className="text-sm text-muted">Carregando pacientes…</span>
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
              <Button
                onClick={() => setReload((value) => value + 1)}
              >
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
                ? 'Nenhum paciente corresponde à pesquisa.'
                : 'Nenhum paciente cadastrado.'}
            </p>
            {hasTerm ? (
              <p className="mt-1 text-sm text-muted">
                Tente outro nome ou telefone, ou limpe a pesquisa.
              </p>
            ) : null}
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

            <Table caption="Lista de pacientes">
              <TableHeader>
                <TableHeaderCell className="min-w-48">Nome</TableHeaderCell>
                <TableHeaderCell className="min-w-40">
                  Telefone
                </TableHeaderCell>
                <TableHeaderCell className="min-w-56">
                  E-mail
                </TableHeaderCell>
                <TableHeaderCell>Situação</TableHeaderCell>
                <TableHeaderCell>Ações</TableHeaderCell>
              </TableHeader>
              <tbody>
                {patients.map((patient) => (
                  <tr
                    key={patient.id}
                    className="border-b border-line last:border-b-0"
                  >
                    <TableCell emphasis>{patient.fullName}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {formatPhone(patient.phone)}
                    </TableCell>
                    <TableCell>
                      {patient.email ?? (
                        <span aria-label="sem e-mail">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge tone={patient.isActive ? 'success' : 'neutral'}>
                        {patient.isActive ? 'Ativo' : 'Inativo'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {/* Nome no rótulo: quem navega por lista de botões
                          ouve qual paciente a ação se refere. */}
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Editar ${patient.fullName}`}
                        onClick={() => handleEdit(patient)}
                      >
                        Editar
                      </Button>
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </Table>

            {meta ? (
              <nav
                aria-label="Paginação"
                className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3"
              >
                <p className="text-xs text-muted">
                  {meta.total} {meta.total === 1 ? 'paciente' : 'pacientes'} ·
                  página {meta.page} de {Math.max(meta.totalPages, 1)}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={meta.page <= 1}
                    onClick={() => setPage((value) => value - 1)}
                  >
                    Anterior
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={meta.page >= meta.totalPages}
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
