import { useRef, useState, type FormEvent } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { TextField } from '../../components/ui/TextField'
import type { ToastTone } from '../../components/ui/Toast'
import { isApiError, toUserMessage } from '../../lib/api'
import {
  getProfessional,
  updateProfessional,
  type Professional,
} from '../../lib/professionals'
import {
  DURATION_MAX,
  DURATION_MIN,
  hasProfessionalErrors,
  validateProfessional,
  type ProfessionalErrors,
} from './validation'

interface ProfessionalEditProps {
  /** Registro como está na lista: nada é lido antes de editar. */
  professional: Professional
  /** Mensagens temporárias de resultado (RF-095). */
  notify: (tone: ToastTone, message: string) => void
  /** Chamado só após o `200` do servidor (RF-098). */
  onSaved: (professional: Professional) => void
  /** Volta para a lista sem salvar. */
  onCancel: () => void
}

/**
 * Edição de um profissional (RF-018, RF-019) — nome e duração padrão.
 *
 * **A conta de acesso não aparece aqui, de propósito.** O `PATCH` do
 * profissional não aceita `userId`: o vínculo é imutável depois do
 * cadastro, e um campo desativado só convidaria à pergunta "por que não
 * posso mudar?". Quem precisa trocar a conta inativa o cadastro e
 * vincula a nova.
 *
 * O registro vem da lista (mesmo padrão do `PatientEdit`): não há tela
 * de carregamento, e o servidor é consultado só quando o `409` pede a
 * versão atual — aí os campos são substituídos pelos dados frescos, o
 * `409` de concorrência (RF-060) não tem como se repetir.
 */
export function ProfessionalEdit({
  professional,
  notify,
  onSaved,
  onCancel,
}: ProfessionalEditProps) {
  /** Registro mais recente conhecido — só muda pelo servidor. */
  const [record, setRecord] = useState(professional)
  const [name, setName] = useState(professional.name)
  const [duration, setDuration] = useState(
    String(professional.defaultAppointmentDurationMinutes),
  )
  const [errors, setErrors] = useState<ProfessionalErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  /** `409`: a retentativa recarrega do servidor em vez de reenviar. */
  const [conflict, setConflict] = useState<string | null>(null)
  const [reloading, setReloading] = useState(false)

  const nameRef = useRef<HTMLInputElement>(null)
  const durationRef = useRef<HTMLInputElement>(null)

  /**
   * Busca o registro atual: renova a `version` e substitui o que foi
   * digitado pelos dados do servidor — o `409` pede exatamente isso.
   * A lista não é afetada: quem a recarrega é o retorno à tela.
   */
  function handleReload() {
    if (reloading) {
      return
    }

    setReloading(true)

    getProfessional(record.id)
      .then((fresh) => {
        setRecord(fresh)
        setName(fresh.name)
        setDuration(String(fresh.defaultAppointmentDurationMinutes))
        setErrors({})
        setFormError(null)
        setConflict(null)
        notify('neutral', 'Dados atualizados com o servidor.')
      })
      .catch((cause: unknown) => {
        setConflict(toUserMessage(cause))
      })
      .finally(() => setReloading(false))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    // RNF-012: nada é reenviado automaticamente nem durante um envio.
    if (submitting) {
      return
    }

    const fieldErrors = validateProfessional({
      name,
      duration,
      // A conta não é editável: o campo não existe neste formulário.
      userId: 'none',
    })
    setErrors({ name: fieldErrors.name, duration: fieldErrors.duration })
    setFormError(null)
    setConflict(null)

    if (hasProfessionalErrors({ ...fieldErrors, userId: undefined })) {
      if (fieldErrors.name) {
        nameRef.current?.focus()
      } else {
        durationRef.current?.focus()
      }
      return
    }

    setSubmitting(true)

    // Os valores são capturados pelo estado: se a requisição falhar, a
    // tela permanece preenchida (RF-100).
    updateProfessional(record.id, {
      name,
      defaultAppointmentDurationMinutes: Number(duration),
      version: record.version,
    })
      .then((updated) => {
        setRecord(updated)
        notify('success', 'Profissional atualizado.')
        onSaved(updated)
      })
      .catch((cause: unknown) => {
        // `409` = versão velha: a retentativa recarrega em vez de
        // reenviar a mesma versão, que falharia de novo.
        if (isApiError(cause) && cause.kind === 'conflict') {
          setConflict(toUserMessage(cause))
        } else {
          setFormError(toUserMessage(cause))
        }
        setSubmitting(false)
      })
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl text-ink">Editar profissional</h1>
          <p className="mt-1 text-sm text-muted">
            {record.name} · a conta de acesso não pode ser alterada depois do
            cadastro.
          </p>
        </div>
        <Button variant="ghost" onClick={onCancel} disabled={submitting}>
          Voltar para a lista
        </Button>
      </div>

      <Card className="mt-6 p-6">
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          {conflict ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-3 rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              <span>
                {conflict} Os dados abaixo podem estar desatualizados —
                recarregue antes de tentar de novo.
              </span>
              <Button
                variant="secondary"
                size="sm"
                loading={reloading}
                onClick={handleReload}
              >
                Recarregar dados do servidor
              </Button>
            </div>
          ) : null}

          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2.5 text-sm text-danger-700"
            >
              {formError}
            </div>
          ) : null}

          <p className="text-sm text-muted">
            {record.userId === null ? (
              <>
                <Badge tone="neutral">Sem conta de acesso</Badge>{' '}
                Este profissional não tem login no sistema.
              </>
            ) : (
              <>
                <Badge tone="success">Conta vinculada</Badge>{' '}
                A pessoa entra no sistema com a conta criada em Usuários.
              </>
            )}
          </p>

          <TextField
            ref={nameRef}
            label="Nome"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={errors.name}
            autoComplete="off"
            maxLength={150}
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

          <div className="mt-1 flex flex-wrap gap-2">
            <Button type="submit" loading={submitting}>
              Salvar alterações
            </Button>
            <Button variant="ghost" onClick={onCancel} disabled={submitting}>
              Cancelar
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
