import { useRef, useState, type FormEvent } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/TextField'
import type { ToastTone } from '../../components/ui/Toast'
import { isApiError, toUserMessage } from '../../lib/api'
import {
  formatPhone,
  getPatient,
  setPatientActive,
  updatePatient,
  type Patient,
} from '../../lib/patients'
import {
  hasPatientErrors,
  validatePatient,
  type PatientErrors,
} from './validation'

interface PatientEditProps {
  patient: Patient
  notify: (tone: ToastTone, message: string) => void
  /** Algo mudou no servidor: a lista precisa recarregar ao voltar. */
  onChanged: () => void
  /** Volta para a lista sem alterações pendentes. */
  onCancel: () => void
}

/** Conflito (`409`): a frase do servidor já é pt-BR e aciona o que falta. */
function ConflictNotice({
  message,
  hint,
  reloading,
  onReload,
}: {
  message: string
  /** Só faz sentido quando há valores digitados a substituir. */
  hint?: string
  reloading: boolean
  onReload: () => void
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-warning-200 bg-warning-50 px-3 py-2.5 text-sm text-warning-700"
    >
      <p>{message}</p>
      {hint ? <p className="mt-1 text-xs">{hint}</p> : null}
      <Button
        variant="secondary"
        size="sm"
        className="mt-2"
        loading={reloading}
        onClick={onReload}
      >
        Recarregar dados do servidor
      </Button>
    </div>
  )
}

/**
 * Edição de paciente (RF-028) e ativação/inativação (RF-032) numa tela só.
 *
 * Comportamentos:
 * - Validação local em pt-BR espelhando o `UpdatePatientDto` (RF-092);
 *   o servidor continua decidindo (RF-098).
 * - Falha preserva os valores na tela (RF-100) e habilita nova tentativa
 *   manual (RF-099); nada vai a armazenamento local (RNF-013).
 * - Envio duplo bloqueado durante a requisição (RNF-012).
 * - `version` obrigatório nos dois PATCH: em `409` o servidor devolve a
 *   frase pronta e a interface oferece o recarregamento, sem o qual toda
 *   nova tentativa falharia com a mesma versão velha.
 * - Inativação exige confirmação explícita (ação destrutiva); a reativação
 *   não é destrutiva e acontece num clique.
 */
export function PatientEdit({
  patient,
  notify,
  onChanged,
  onCancel,
}: PatientEditProps) {
  const [record, setRecord] = useState(patient)

  const [fullName, setFullName] = useState(patient.fullName)
  const [phone, setPhone] = useState(formatPhone(patient.phone))
  const [email, setEmail] = useState(patient.email ?? '')
  const [errors, setErrors] = useState<PatientErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [confirming, setConfirming] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  /** Um único conflito por vez, apontando o cartão que precisa dele. */
  const [conflict, setConflict] = useState<{
    scope: 'form' | 'action'
    message: string
  } | null>(null)
  const [reloading, setReloading] = useState(false)

  const fullNameRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)

  /**
   * Busca o registro atual: renova a `version` e, no formulário, substitui
   * o que foi digitado pelos dados do servidor (o `409` pede exatamente
   * isso). A lista não é afetada — quem a recarrega é o retorno à tela.
   */
  function handleReload() {
    if (reloading) {
      return
    }

    const scope = conflict?.scope ?? 'form'
    setReloading(true)

    getPatient(record.id)
      .then((fresh) => {
        setRecord(fresh)
        setFullName(fresh.fullName)
        setPhone(formatPhone(fresh.phone))
        setEmail(fresh.email ?? '')
        setErrors({})
        setFormError(null)
        setActionError(null)
        setConflict(null)
        notify('neutral', 'Dados atualizados com o servidor.')
      })
      .catch((cause: unknown) => {
        setConflict({ scope, message: toUserMessage(cause) })
      })
      .finally(() => setReloading(false))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validatePatient({ fullName, phone, email })
    setErrors(fieldErrors)
    setFormError(null)
    setConflict(null)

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
    updatePatient(record.id, { fullName, phone, email }, record.version)
      .then((updated) => {
        setRecord(updated)
        onChanged()
        notify('success', 'Dados do paciente atualizados.')
      })
      .catch((cause: unknown) => {
        if (isApiError(cause) && cause.kind === 'conflict') {
          setConflict({ scope: 'form', message: toUserMessage(cause) })
        } else {
          setFormError(toUserMessage(cause))
        }
        setSubmitting(false)
      })
  }

  function handleToggleActive(isActive: boolean) {
    // RNF-012: um toque duplo não dispara duas requisições.
    if (toggling) {
      return
    }

    setToggling(true)
    setActionError(null)
    setConflict(null)

    setPatientActive(record.id, isActive, record.version)
      .then((updated) => {
        setRecord(updated)
        setConfirming(false)
        onChanged()
        notify('success', isActive ? 'Paciente reativado.' : 'Paciente inativado.')
      })
      .catch((cause: unknown) => {
        // O `409` cobre duas causas: versão velha e agendamentos futuros
        // (RF-035). Em ambas o recarregamento destrava a próxima tentativa.
        if (isApiError(cause) && cause.kind === 'conflict') {
          setConflict({ scope: 'action', message: toUserMessage(cause) })
        } else {
          setActionError(toUserMessage(cause))
        }
      })
      .finally(() => setToggling(false))
  }

  const formConflict =
    conflict?.scope === 'form' ? conflict.message : null
  const actionConflict =
    conflict?.scope === 'action' ? conflict.message : null

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink">Editar paciente</h1>
          <p className="mt-1 text-sm text-muted">{record.fullName}</p>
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

          {formConflict ? (
            <ConflictNotice
              message={formConflict}
              hint="Recarregar substitui o que está digitado pelos dados atuais do servidor."
              reloading={reloading}
              onReload={handleReload}
            />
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
            hint="Deixe em branco para remover o e-mail."
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
          />

          <div className="mt-1">
            <Button type="submit" loading={submitting}>
              Salvar alterações
            </Button>
          </div>
        </form>
      </Card>

      <Card className="mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">
              Situação do cadastro
            </h2>
            <p className="mt-1 text-sm text-muted">
              {record.isActive
                ? 'Aparece nas opções de novos agendamentos.'
                : 'Não aparece em novos agendamentos. O histórico é preservado.'}
            </p>
          </div>
          <Badge tone={record.isActive ? 'success' : 'neutral'}>
            {record.isActive ? 'Ativo' : 'Inativo'}
          </Badge>
        </div>

        {actionError ? (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
          >
            {actionError}
          </div>
        ) : null}

        {actionConflict ? (
          <div className="mt-4">
            <ConflictNotice
              message={actionConflict}
              reloading={reloading}
              onReload={handleReload}
            />
          </div>
        ) : null}

        <div className="mt-4">
          {record.isActive ? (
            <>
              <Button
                variant="secondary"
                aria-expanded={confirming}
                aria-controls="confirm-inactivate"
                onClick={() => setConfirming((value) => !value)}
                disabled={toggling}
              >
                Inativar paciente
              </Button>

              {confirming ? (
                <div
                  id="confirm-inactivate"
                  className="mt-3 rounded-lg border border-line bg-neutral-50 p-4"
                >
                  <p className="text-sm font-semibold text-ink">
                    Inativar este paciente?
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    Ele deixará de aparecer nas opções de novos agendamentos.
                    O histórico de agendamentos é preservado.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      variant="danger"
                      loading={toggling}
                      onClick={() => handleToggleActive(false)}
                    >
                      Confirmar inativação
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={toggling}
                      onClick={() => setConfirming(false)}
                    >
                      Manter ativo
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <Button
              variant="secondary"
              loading={toggling}
              onClick={() => handleToggleActive(true)}
            >
              Reativar paciente
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
