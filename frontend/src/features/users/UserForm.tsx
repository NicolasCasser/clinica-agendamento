import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { TextField } from '../../components/ui/TextField'
import { toUserMessage } from '../../lib/api'
import type { UserRole } from '../../lib/auth'
import { createUser, type UserAccount } from '../../lib/users'
import {
  hasAccountErrors,
  ROLE_OPTIONS,
  validateAccount,
  type AccountErrors,
} from './validation'

interface UserFormProps {
  /** Chamado só após o `201` do servidor (RF-098). */
  onCreated: (user: UserAccount) => void
  /** Volta para a lista sem criar nada. */
  onCancel: () => void
}

/**
 * Formulário de criação de conta (RF-003 — só o administrador cria).
 *
 * Comportamentos:
 * - Validação local em pt-BR espelhando o `CreateUserDto` (RF-092);
 *   o servidor continua decidindo (RF-098).
 * - A senha é temporária por definição: a conta nasce com
 *   `mustChangePassword = true` (RF-013), então o rótulo já avisa.
 * - Falha preserva todos os valores na tela (RF-100) e habilita nova
 *   tentativa manual (RF-099); nada vai a armazenamento local (RNF-013).
 * - Envio duplo bloqueado enquanto a requisição está em curso (RNF-012).
 */
export function UserForm({ onCreated, onCancel }: UserFormProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState('')
  const [errors, setErrors] = useState<AccountErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const roleRef = useRef<HTMLSelectElement>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validateAccount({ name, email, password, role })
    setErrors(fieldErrors)
    setFormError(null)

    if (hasAccountErrors(fieldErrors)) {
      if (fieldErrors.name) {
        nameRef.current?.focus()
      } else if (fieldErrors.email) {
        emailRef.current?.focus()
      } else if (fieldErrors.password) {
        passwordRef.current?.focus()
      } else {
        roleRef.current?.focus()
      }
      return
    }

    setSubmitting(true)

    // Os valores são capturados pelo estado: se a requisição falhar, a
    // tela permanece preenchida (RF-100).
    createUser({ name, email, password, role: role as UserRole })
      .then((user) => {
        onCreated(user)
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
          <h1 className="text-2xl text-ink">Nova conta</h1>
          <p className="mt-1 text-sm text-muted">
            A conta nasce com troca obrigatória de senha no primeiro acesso.
          </p>
        </div>
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Voltar para a lista
        </Button>
      </div>

      <Card className="mt-6 p-6">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4"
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
            ref={nameRef}
            label="Nome"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={errors.name}
            autoComplete="off"
            placeholder="Ana Souza"
            maxLength={150}
            autoFocus
            required
          />

          <TextField
            ref={emailRef}
            label="E-mail"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
            hint="Será usado para entrar no sistema."
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            required
          />

          <TextField
            ref={passwordRef}
            label="Senha temporária"
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
            hint="De 8 a 72 caracteres. Informe esta senha ao usuário — ele deverá trocá-la no primeiro acesso."
            autoComplete="new-password"
            required
          />

          <Select
            ref={roleRef}
            label="Papel"
            name="role"
            value={role}
            onChange={(event) => setRole(event.target.value)}
            options={ROLE_OPTIONS}
            error={errors.role}
            hint="O papel define o que a pessoa enxerga e pode fazer."
            className="max-w-xs"
            required
          />

          <div className="mt-1">
            <Button type="submit" loading={submitting}>
              Criar conta
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
