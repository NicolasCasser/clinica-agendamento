import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { TextField } from '../../components/ui/TextField'
import { toUserMessage } from '../../lib/api'
import {
  createProfessional,
  listLinkableAccounts,
  type Professional,
} from '../../lib/professionals'
import type { UserAccount } from '../../lib/users'
import {
  DURATION_MAX,
  DURATION_MIN,
  hasProfessionalErrors,
  NO_ACCOUNT,
  validateProfessional,
  type ProfessionalErrors,
} from './validation'

type AccountsStatus = 'loading' | 'ready' | 'error'

interface ProfessionalFormProps {
  /** Chamado só após o `201` do servidor (RF-098). */
  onCreated: (professional: Professional) => void
  /** Volta para a lista sem criar nada. */
  onCancel: () => void
}

/**
 * Formulário de cadastro de profissional (RF-017, RF-019).
 *
 * **Conta de acesso é escolha de uma só vez.** O `PATCH` do profissional
 * não aceita `userId`, então um registro criado sem conta nunca ganha
 * conta depois (RF-005/RF-022). Por isso o campo de conta:
 *
 * - começa **desabilitado** e só recebe as opções quando o servidor as
 *   devolve — a escolha que não tem volta nunca é feita às cegas;
 * - exige uma seleção explícita, inclusive a de ficar sem conta: sair
 *   com o campo intocado seria decidir por omissão;
 * - não oferece contas já vinculadas (o servidor as recusaria com `409`,
 *   sem dizer em qual profissional).
 *
 * Nome e duração não esperam a lista: são editáveis desde o início, mas
 * a submissão só libera quando as opções de conta chegaram — o envio não
 * pode acontecer com o campo de conta ainda sem escolher.
 *
 * Demais comportamentos: validação local em pt-BR espelhando o DTO
 * (RF-092), falha preserva os valores (RF-100), nova tentativa manual
 * (RF-099), nada em armazenamento local (RNF-013) e envio duplo
 * bloqueado (RNF-012).
 */
export function ProfessionalForm({
  onCreated,
  onCancel,
}: ProfessionalFormProps) {
  const [name, setName] = useState('')
  const [duration, setDuration] = useState('')
  const [userId, setUserId] = useState('')
  const [errors, setErrors] = useState<ProfessionalErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const nameRef = useRef<HTMLInputElement>(null)
  const durationRef = useRef<HTMLInputElement>(null)
  const userIdRef = useRef<HTMLSelectElement>(null)

  /**
   * Contas elegíveis. O estado guarda só a última resposta concluída;
   * o `loading` é derivado da chave, não escrito no effect (que não
   * pode chamar `setState` sincronamente).
   */
  const [accountsSettled, setAccountsSettled] = useState<{
    key: string
    data: UserAccount[] | null
    error: string | null
  } | null>(null)
  const [accountsReload, setAccountsReload] = useState(0)

  const accountsKey = String(accountsReload)
  const accountsCurrent =
    accountsSettled?.key === accountsKey ? accountsSettled : null
  const accountsLoading = accountsCurrent === null
  const accountsError = accountsLoading ? null : accountsCurrent.error
  const linkableAccounts = accountsCurrent?.data ?? []
  const accountsStatus: AccountsStatus = accountsLoading
    ? 'loading'
    : accountsError !== null
      ? 'error'
      : 'ready'

  useEffect(() => {
    const controller = new AbortController()

    listLinkableAccounts(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) {
          return
        }
        setAccountsSettled({ key: accountsKey, data, error: null })
      })
      .catch((cause: unknown) => {
        // Cancelamento do próprio effect: não é falha nem estado novo.
        if (controller.signal.aborted) {
          return
        }
        // `data: null` em erro: uma lista velha não pode ser oferecida
        // como se fosse a da consulta que falhou.
        setAccountsSettled({
          key: accountsKey,
          data: null,
          error: toUserMessage(cause),
        })
      })

    return () => controller.abort()
    // `accountsKey` embute `accountsReload`.
  }, [accountsKey])

  const hasOptions = linkableAccounts.length > 0

  const accountOptions = [
    { value: '', label: 'Selecione uma conta de acesso' },
    { value: NO_ACCOUNT, label: 'Sem conta de acesso' },
    ...linkableAccounts.map((account) => ({
      value: account.id,
      label: `${account.name} (${account.email})`,
    })),
  ]

  const accountHint = accountsLoading
    ? 'Carregando contas de acesso…'
    : accountsError !== null
      ? 'A lista de contas não pôde ser carregada. Você ainda pode cadastrar sem conta de acesso, ou tentar de novo.'
      : hasOptions
        ? 'O vínculo é feito apenas no cadastro e não pode ser alterado depois.'
        : 'Nenhuma conta com papel profissional disponível. Crie a conta em Usuários antes de cadastrar o profissional.'

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    // Enquanto as opções de conta não chegam, a escolha ainda não pode
    // ser feita — submeter agora seria decidir sem ver.
    if (submitting || accountsLoading) {
      return
    }

    const fieldErrors = validateProfessional({ name, duration, userId })
    setErrors(fieldErrors)
    setFormError(null)

    if (hasProfessionalErrors(fieldErrors)) {
      if (fieldErrors.name) {
        nameRef.current?.focus()
      } else if (fieldErrors.duration) {
        durationRef.current?.focus()
      } else {
        userIdRef.current?.focus()
      }
      return
    }

    setSubmitting(true)

    // Os valores são capturados pelo estado: se a requisição falhar, a
    // tela permanece preenchida (RF-100).
    createProfessional({
      name,
      defaultAppointmentDurationMinutes: Number(duration),
      userId: userId === NO_ACCOUNT ? null : userId,
    })
      .then((professional) => {
        onCreated(professional)
      })
      .catch((cause: unknown) => {
        setFormError(toUserMessage(cause))
        setSubmitting(false)
      })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink">Novo profissional</h1>
          <p className="mt-1 text-sm text-muted">
            O vínculo com a conta de acesso só pode ser feito neste cadastro.
          </p>
        </div>
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Voltar para a lista
        </Button>
      </div>

      <Card className="mt-6 p-6">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              {formError}
            </div>
          ) : null}

          {accountsStatus === 'error' ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              <span>{accountsError}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setAccountsReload((value) => value + 1)}
                disabled={submitting}
              >
                Tentar novamente
              </Button>
            </div>
          ) : null}

          <TextField
            ref={nameRef}
            label="Nome"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={errors.name}
            autoComplete="off"
            placeholder="Dra. Ana Souza"
            maxLength={150}
            autoFocus
            required
          />

          <TextField
            ref={durationRef}
            label="Duração padrão do atendimento"
            name="duration"
            type="number"
            inputMode="numeric"
            min={DURATION_MIN}
            max={DURATION_MAX}
            step={1}
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            error={errors.duration}
            hint={`Em minutos, de ${DURATION_MIN} a ${DURATION_MAX}. Define o intervalo de cada atendimento na agenda.`}
            className="max-w-xs"
            required
          />

          <Select
            ref={userIdRef}
            label="Conta de acesso"
            name="userId"
            value={userId}
            onChange={(event) => setUserId(event.target.value)}
            options={accountOptions}
            error={errors.userId}
            hint={accountHint}
            className="max-w-md"
            disabled={accountsLoading}
            required
          />

          <div className="mt-1">
            {/* `loading` já bloqueia o clique pelo guard do componente —
                o campo de conta ainda sem opções é o mesmo bloqueio. */}
            <Button type="submit" loading={submitting || accountsLoading}>
              Cadastrar profissional
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
