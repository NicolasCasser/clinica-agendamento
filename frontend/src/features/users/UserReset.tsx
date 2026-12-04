import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/TextField'
import type { ToastTone } from '../../components/ui/Toast'
import { toUserMessage } from '../../lib/api'
import { resetUserPassword, type UserAccount } from '../../lib/users'
import {
  hasResetPasswordErrors,
  validateTemporaryPassword,
  type ResetPasswordErrors,
} from './validation'

interface UserResetProps {
  account: UserAccount
  /** Mensagens temporárias de resultado (RF-095) — a pilha fica na raiz. */
  notify: (tone: ToastTone, message: string) => void
  /** Chamado só após o `204` do servidor (RF-098). */
  onReset: () => void
  /** Volta para a lista sem redefinir nada. */
  onCancel: () => void
}

/**
 * Redefinição administrativa de senha (RF-012) — a única via de
 * recuperação do MVP, porque não há redefinição por e-mail (RF-016).
 *
 * A nova senha é temporária por regra do servidor: `mustChangePassword`
 * volta a `true` e a pessoa troca no primeiro acesso (RF-013). Por isso
 * o rótulo e a explicação dizem isso antes do envio, não depois.
 *
 * - Falha preserva o valor digitado (RF-100) e habilita nova tentativa
 *   manual (RF-099); nada vai a armazenamento local (RNF-013).
 * - Envio duplo bloqueado durante a requisição (RNF-012).
 */
export function UserReset({
  account,
  notify,
  onReset,
  onCancel,
}: UserResetProps) {
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [errors, setErrors] = useState<ResetPasswordErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const passwordRef = useRef<HTMLInputElement>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validateTemporaryPassword(temporaryPassword)
    setErrors(fieldErrors)
    setFormError(null)

    if (hasResetPasswordErrors(fieldErrors)) {
      passwordRef.current?.focus()
      return
    }

    setSubmitting(true)

    // O valor fica no estado: se a requisição falhar, ele permanece na
    // tela (RF-100).
    resetUserPassword(account.id, temporaryPassword)
      .then(() => {
        notify(
          'success',
          `Senha de ${account.name} redefinida. Ela será trocada no primeiro acesso.`,
        )
        onReset()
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
          <h1 className="text-2xl text-ink">Redefinir senha</h1>
          <p className="mt-1 text-sm text-muted">
            {account.name} · {account.email}
          </p>
        </div>
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Voltar para a lista
        </Button>
      </div>

      <Card className="mt-6 max-w-md p-6">
        <p className="text-sm text-muted">
          A senha atual deixa de valer. A nova é temporária: {account.name}{' '}
          deverá trocá-la ao entrar.
        </p>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-5 flex flex-col gap-4"
        >
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              {formError}
            </div>
          ) : null}

          <TextField
            ref={passwordRef}
            label="Senha temporária"
            name="temporaryPassword"
            type="password"
            value={temporaryPassword}
            onChange={(event) => setTemporaryPassword(event.target.value)}
            error={errors.temporaryPassword}
            hint="De 8 a 72 caracteres."
            autoComplete="new-password"
            autoFocus
            required
          />

          <div className="mt-1">
            <Button type="submit" loading={submitting}>
              Redefinir senha
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
