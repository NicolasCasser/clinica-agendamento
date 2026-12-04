import { Button } from '../../components/ui/Button'
import { TableCell } from '../../components/ui/Table'
import {
  weekdayLabel,
  type RecurringAvailability,
} from '../../lib/availability'

interface PeriodRowProps {
  period: RecurringAvailability
  /** Escrita é da administração e do próprio profissional (RF-041/042);
   *  a recepção só consulta (RF-043) — sem ações na linha. */
  canManage: boolean
  /** Requisição de exclusão em curso para este registro. */
  busy: boolean
  /** Painel de confirmação aberto nesta linha. */
  expanded: boolean
  /** Abre/fecha o painel de confirmação da exclusão. */
  onToggleExpand: () => void
  /** Vai para a tela de edição do período. */
  onEdit: () => void
  /** Executa a exclusão confirmada. */
  onDelete: () => void
}

/**
 * Uma linha da lista de períodos recorrentes, com a confirmação de
 * exclusão expandida na própria linha — mesmo padrão do `UserRow` e do
 * `ProfessionalRow`: nada sai da tela, não há modal e o contexto da
 * lista continua visível.
 *
 * Os rótulos dos botões trazem o dia e o horário: quem navega por
 * lista de botões ouve a qual período a ação se refere.
 */
export function PeriodRow({
  period,
  canManage,
  busy,
  expanded,
  onToggleExpand,
  onEdit,
  onDelete,
}: PeriodRowProps) {
  const description = `${weekdayLabel(period.weekday)}, ${period.startTime}–${period.endTime}`
  const panelId = `confirm-delete-${period.id}`

  return (
    <>
      <tr className="border-b border-line">
        <TableCell emphasis>{weekdayLabel(period.weekday)}</TableCell>
        <TableCell className="whitespace-nowrap tabular-nums">
          {period.startTime}–{period.endTime}
        </TableCell>
        {canManage ? (
          <TableCell>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Editar período ${description}`}
                disabled={busy}
                onClick={onEdit}
              >
                Editar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Excluir período ${description}`}
                aria-expanded={expanded}
                aria-controls={panelId}
                disabled={busy}
                onClick={onToggleExpand}
              >
                Excluir
              </Button>
            </div>
          </TableCell>
        ) : null}
      </tr>

      {expanded ? (
        <tr className="border-b border-line">
          <td
            colSpan={canManage ? 3 : 2}
            className="bg-neutral-50 px-4 py-4 sm:px-6"
          >
            <div id={panelId} className="max-w-xl">
              <p className="text-sm font-semibold text-ink">
                Excluir o período de {weekdayLabel(period.weekday).toLowerCase()} (
                {period.startTime}–{period.endTime})?
              </p>
              <p className="mt-1 text-sm text-muted">
                Os horários deste dia deixam de ser oferecidos em novos
                agendamentos.
              </p>
              <p className="mt-2 text-sm text-muted">
                Se a exclusão afetar um agendamento futuro, o sistema recusa
                com um aviso e nada é alterado.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  loading={busy}
                  onClick={onDelete}
                >
                  Confirmar exclusão
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={onToggleExpand}
                >
                  Manter período
                </Button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  )
}
