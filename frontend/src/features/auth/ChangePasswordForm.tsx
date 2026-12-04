import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/TextField'
import { toUserMessage } from '../../lib/api'
import { changePassword } from '../../lib/auth'
import {
  hasPasswordChangeErrors,
  validatePasswordChange,
  type PasswordChangeErrors,
} from './validation'

interface ChangePasswordFormProps {
  /** Rótulo do envio; muda conforme o contexto (obrigatória ou não). */
  submitLabel: string
  /** Chamado só após o `204` do servidor (RF-098). */
  onChanged: () => void
}

/**
 * Troca de senha (`POST /auth/change-password`, RF-013 e RF-015).
 *
 * Comportamentos:
 * - Validação local em pt-BR espelhando o `ChangePasswordDto` (RF-092);
 *   o servidor continua decidindo (RF-098).
 * - Confirmação da nova senha é proteção da interface: sem recuperação
 *   por e-mail (RF-016), um erro aqui deixaria a conta inacessível.
 * - Falha preserva os campos (RF-100) e habilita nova tentativa manual
 *   (RF-099); nada vai a armazenamento local (RNF-013).
 * - Envio duplo bloqueado durante a requisição (RNF-012).
 * - Os campos usam `current-password`/`new-password` para o gestor de
 *   senhas do navegador reconhecer o papel de cada um.
 */
export function ChangePasswordForm({
  submitLabel,
  onChanged,
}: ChangePasswordFormProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState<PasswordChangeErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const currentRef = useRef<HTMLInputElement>(null)
  const newRef = useRef<HTMLInputElement>(null)
  const confirmationRef = useRef<HTMLInputElement>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validatePasswordChange({
      currentPassword,
      newPassword,
      confirmation,
    })
    setErrors(fieldErrors)
    setFormError(null)

    if (hasPasswordChangeErrors(fieldErrors)) {
      if (fieldErrors.currentPassword) {
        currentRef.current?.focus()
      } else if (fieldErrors.newPassword) {
        newRef.current?.focus()
      } else {
        confirmationRef.current?.focus()
      }
      return
    }

    setSubmitting(true)

    // Os valores são capturados pelo estado: se a requisição falhar, a
    // tela permanece preenchida (RF-100).
    changePassword(currentPassword, newPassword)
      .then(() => {
        // Senhas não ficam na tela depois do sucesso.
        setCurrentPassword('')
        setNewPassword('')
        setConfirmation('')
        setErrors({})
        onChanged()
      })
      .catch((cause: unknown) => {
        setFormError(toUserMessage(cause))
        setSubmitting(false)
      })
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {formError ? (
        <div
          role="alert"
          className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
        >
          {formError}
        </div>
      ) : null}

      <TextField
        ref={currentRef}
        label="Senha atual"
        name="currentPassword"
        type="password"
        value={currentPassword}
        onChange={(event) => setCurrentPassword(event.target.value)}
        error={errors.currentPassword}
        autoComplete="current-password"
        autoFocus
        required
      />

      <TextField
        ref={newRef}
        label="Nova senha"
        name="newPassword"
        type="password"
        value={newPassword}
        onChange={(event) => setNewPassword(event.target.value)}
        error={errors.newPassword}
        hint="De 8 a 72 caracteres."
        autoComplete="new-password"
        required
      />

      <TextField
        ref={confirmationRef}
        label="Repita a nova senha"
        name="confirmation"
        type="password"
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        error={errors.confirmation}
        autoComplete="new-password"
        required
      />

      <div className="mt-1">
        <Button type="submit" loading={submitting} className="w-full">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
