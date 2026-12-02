import { useRef, useState, type FormEvent } from 'react'
import { Brand } from '../../components/ui/Brand'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/TextField'
import { toUserMessage } from '../../lib/api'
import { login, type SessionUser } from '../../lib/auth'
import {
  hasCredentialErrors,
  validateCredentials,
  type CredentialErrors,
} from './validation'

interface LoginPageProps {
  onAuthenticated: (user: SessionUser) => void
}

/**
 * Tela de entrada do sistema (CA-001).
 *
 * Comportamentos exigidos:
 * - RF-060/RF-098: a validação local é ergonomia; o servidor decide.
 * - RF-100: falha preserva e-mail e senha na tela.
 * - RNF-012: envio duplo bloqueado enquanto a requisição está em curso.
 * - RNF-013: nada é gravado em armazenamento local do navegador.
 * - RF-097/RF-099: indisponibilidade vira aviso com nova tentativa manual.
 */
export function LoginPage({ onAuthenticated }: LoginPageProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<CredentialErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validateCredentials(email, password)
    setErrors(fieldErrors)
    setFormError(null)

    if (hasCredentialErrors(fieldErrors)) {
      if (fieldErrors.email) {
        emailRef.current?.focus()
      } else {
        passwordRef.current?.focus()
      }
      return
    }

    setSubmitting(true)

    // Os valores são capturados aqui: se a requisição falhar, o estado
    // continua intacto na tela (RF-100).
    const submittedEmail = email.trim()

    login(submittedEmail, password)
      .then((user) => {
        onAuthenticated(user)
      })
      .catch((error: unknown) => {
        setFormError(toUserMessage(error))
        setSubmitting(false)
      })
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Brand size="lg" />
          <p className="text-sm text-muted">
            Agendamento de consultas da clínica
          </p>
        </div>

        <Card className="p-6 sm:p-8">
          <h1 className="text-xl text-ink">Entrar</h1>
          <p className="mt-1 text-sm text-muted">
            Use o e-mail e a senha da sua conta.
          </p>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-6 flex flex-col gap-4"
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
              ref={emailRef}
              label="E-mail"
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={errors.email}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="nome@clinica.example"
              autoFocus
              required
            />

            <TextField
              ref={passwordRef}
              label="Senha"
              type="password"
              name="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
              autoComplete="current-password"
              required
            />

            <Button type="submit" loading={submitting} className="mt-1 w-full">
              Entrar
            </Button>
          </form>
        </Card>

        <p className="mt-6 text-center text-xs text-muted">
          ConsultaFácil · uso interno da equipe
        </p>
      </div>
    </main>
  )
}
