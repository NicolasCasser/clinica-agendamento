import { useRef, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/TextField'
import { toUserMessage } from '../../lib/api'
import { createPatient, type PatientCreationResult } from '../../lib/patients'
import {
  hasPatientErrors,
  validatePatient,
  type PatientErrors,
} from './validation'

interface PatientFormProps {
  /** Chamado só após o `201` do servidor (RF-098), com o aviso de
   *  telefone duplicado já extraído para a tela decidir como exibir. */
  onCreated: (result: PatientCreationResult) => void
  /** Volta para a lista sem criar nada. */
  onCancel: () => void
}

/**
 * Formulário de cadastro de paciente (RF-026).
 *
 * Comportamentos:
 * - Validação local em pt-BR espelhando o DTO do servidor (RF-092);
 *   o servidor continua decidindo (RF-098).
 * - Falha preserva todos os valores na tela (RF-100) e habilita nova
 *   tentativa manual (RF-099); nada vai a armazenamento local (RNF-013).
 * - Envio duplo bloqueado enquanto a requisição está em curso (RNF-012).
 */
export function PatientForm({ onCreated, onCancel }: PatientFormProps) {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<PatientErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const fullNameRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validatePatient({ fullName, phone, email })
    setErrors(fieldErrors)
    setFormError(null)

    if (hasPatientErrors(fieldErrors)) {
      if (fieldErrors.fullName) {
        fullNameRef.current?.focus()
      } else if (fieldErrors.phone) {
        phoneRef.current?.focus()
      } else {
        emailRef.current?.focus()
      }
      return
    }

    setSubmitting(true)

    // Os valores são capturados pelo estado: se a requisição falhar, a
    // tela permanece preenchida (RF-100).
    createPatient({ fullName, phone, email })
      .then((result) => {
        onCreated(result)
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
          <h1 className="text-2xl text-ink">Novo paciente</h1>
          <p className="mt-1 text-sm text-muted">
            Pesquise antes: um mesmo telefone pode já estar cadastrado.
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
            ref={fullNameRef}
            label="Nome completo"
            name="fullName"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            error={errors.fullName}
            autoComplete="off"
            placeholder="Maria da Silva"
            maxLength={150}
            autoFocus
            required
          />

          <TextField
            ref={phoneRef}
            label="Telefone"
            name="phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            error={errors.phone}
            hint="Entre 8 e 11 dígitos, com ou sem formatação."
            autoComplete="off"
            placeholder="(53) 99999-9999"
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
            hint="Opcional."
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
          />

          <div className="mt-1">
            <Button type="submit" loading={submitting}>
              Cadastrar paciente
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
