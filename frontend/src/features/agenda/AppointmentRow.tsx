import type { BadgeTone } from '../../components/ui/Badge'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { TableCell } from '../../components/ui/Table'
import type { Appointment, AppointmentStatus } from '../../lib/appointments'
import type { SessionUser } from '../../lib/auth'
import { formatTimeOfDay } from '../../lib/time'

/** Ação de linha: cancelar ou concluir — cada uma com sua confirmação. */
export type AppointmentAction = 'cancel' | 'complete'

interface AppointmentRowProps {
  appointment: Appointment
  /** Papel da sessão, para oferecer só as ações que este papel tem:
   *  cancelar é de administração e recepção (RF-072/RF-073), concluir
   *  é de administração e do próprio profissional (RF-081/RF-082).
   *  Esconder é conforto — quem recusa continua sendo o servidor. */
  role: SessionUser['role']
  /** Requisição em curso para este agendamento. */
  busy: boolean
  /** Ação cujo painel de confirmação está aberto nesta linha. */
  expanded: AppointmentAction | null
  /** Abre/fecha o painel da ação (troca de uma para outra, ou fecha). */
  onToggleExpand: (action: AppointmentAction) => void
  /** Envia a transição confirmada. */
  onConfirm: (action: AppointmentAction) => void
}

const STATUS_BADGES: Record<
  AppointmentStatus,
  { tone: BadgeTone; label: string }
> = {
  scheduled: { tone: 'info', label: 'Agendado' },
  completed: { tone: 'success', label: 'Concluído' },
  cancelled: { tone: 'danger', label: 'Cancelado' },
}

/**
 * Uma linha da agenda do dia, com a confirmação da ação expandida na
 * própria linha — mesmo padrão de `UserRow` e `ProfessionalRow`: o
 * gatilho fica montado com `aria-expanded`/`aria-controls` e o painel
 * aparece abaixo, nada sai da tela e não há modal.
 *
 * Só agendamentos `scheduled` têm ações (o servidor recusa o resto
 * com `409`), e os dois estados terminais são **sem volta**: cancelado
 * não reativa (RF-078) e concluído não reabre — por isso os dois
 * pedem confirmação antes de enviar.
 *
 * Os rótulos trazem o nome do paciente: quem navega por lista de
 * botões ouve a qual atendimento a ação se refere.
 */
export function AppointmentRow({
  appointment,
  role,
  busy,
  expanded,
  onToggleExpand,
  onConfirm,
}: AppointmentRowProps) {
  const canCancel = role === 'administrator' || role === 'receptionist'
  const canComplete = role === 'administrator' || role === 'professional'
  const scheduled = appointment.status === 'scheduled'
  const badge = STATUS_BADGES[appointment.status]
  const panelId = `confirm-appointment-${appointment.id}`

  return (
    <>
      <tr className="border-b border-line last:border-b-0">
        <TableCell className="whitespace-nowrap tabular-nums">
          {formatTimeOfDay(appointment.startAt)}–
          {formatTimeOfDay(appointment.endAt)}
        </TableCell>
        <TableCell emphasis>{appointment.patientName}</TableCell>
        <TableCell>{appointment.professionalName}</TableCell>
        <TableCell>
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </TableCell>
        <TableCell>
          {scheduled && (canCancel || canComplete) ? (
            <div className="flex flex-wrap gap-2">
              {canComplete ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Concluir atendimento de ${appointment.patientName}`}
                  aria-expanded={expanded === 'complete'}
                  aria-controls={
                    expanded === 'complete' ? panelId : undefined
                  }
                  disabled={busy}
                  onClick={() => onToggleExpand('complete')}
                >
                  Concluir
                </Button>
              ) : null}

              {canCancel ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Cancelar agendamento de ${appointment.patientName}`}
                  aria-expanded={expanded === 'cancel'}
                  aria-controls={expanded === 'cancel' ? panelId : undefined}
                  disabled={busy}
                  onClick={() => onToggleExpand('cancel')}
                >
                  Cancelar
                </Button>
              ) : null}
            </div>
          ) : (
            <span aria-label="sem ações">—</span>
          )}
        </TableCell>
      </tr>

      {expanded && scheduled ? (
        <tr className="border-b border-line last:border-b-0">
          <td colSpan={5} className="bg-neutral-50 px-4 py-4 sm:px-6">
            <div id={panelId} className="max-w-xl">
              <p className="text-sm font-semibold text-ink">
                {expanded === 'cancel'
                  ? `Cancelar o agendamento de ${appointment.patientName}?`
                  : `Concluir o atendimento de ${appointment.patientName}?`}
              </p>
              <p className="mt-1 text-sm text-muted">
                {expanded === 'cancel'
                  ? 'O registro é preservado como cancelado e o horário volta a ficar livre. Não há reativação na interface.'
                  : 'O registro passa para concluído, com a sua identificação. Não há reabertura na interface.'}
              </p>
              {/* RF-063: o identificador interno aparece quando
                  necessário — quem confirma a transição quer saber
                  qual registro muda. É o valor cru da API, sem código
                  formatado (RF-064). */}
              <p className="mt-2 text-xs text-muted">
                Identificador do agendamento:{' '}
                <span className="tabular-nums break-all">
                  {appointment.id}
                </span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant={expanded === 'cancel' ? 'danger' : 'primary'}
                  size="sm"
                  loading={busy}
                  onClick={() => onConfirm(expanded)}
                >
                  {expanded === 'cancel'
                    ? 'Confirmar cancelamento'
                    : 'Confirmar conclusão'}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => onToggleExpand(expanded)}
                >
                  {expanded === 'cancel' ? 'Manter agendado' : 'Voltar'}
                </Button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  )
}
