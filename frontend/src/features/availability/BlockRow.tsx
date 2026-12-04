import { Button } from '../../components/ui/Button'
import { TableCell } from '../../components/ui/Table'
import type { AvailabilityBlock } from '../../lib/availability'
import { formatLocalDate, formatTimeOfDay, localIsoDate } from '../../lib/time'

interface BlockRowProps {
  block: AvailabilityBlock
  /** Escrita é da administração e do próprio profissional (RF-041/042);
   *  a recepção só consulta (RF-043) — sem ações na linha. */
  canManage: boolean
  /** Requisição de exclusão em curso para este registro. */
  busy: boolean
  /** Painel de confirmação aberto nesta linha. */
  expanded: boolean
  /** Abre/fecha o painel de confirmação da exclusão. */
  onToggleExpand: () => void
  /** Vai para a tela de edição do bloqueio. */
  onEdit: () => void
  /** Executa a exclusão confirmada. */
  onDelete: () => void
}

/**
 * Uma linha da lista de bloqueios pontuais, com a confirmação de
 * exclusão expandida na própria linha (mesmo padrão do `PeriodRow`).
 *
 * Os horários são os do fuso da clínica. Bloqueio que atravessa a
 * meia-noite é exibido com as duas datas — sem isso a linha mentiria
 * sobre o que está bloqueado.
 */
export function BlockRow({
  block,
  canManage,
  busy,
  expanded,
  onToggleExpand,
  onEdit,
  onDelete,
}: BlockRowProps) {
  const sameDay = localIsoDate(block.startAt) === localIsoDate(block.endAt)
  const dateLabel = formatLocalDate(block.startAt)
  const schedule = sameDay
    ? `${formatTimeOfDay(block.startAt)}–${formatTimeOfDay(block.endAt)}`
    : `${dateLabel} ${formatTimeOfDay(block.startAt)} – ` +
      `${formatLocalDate(block.endAt)} ${formatTimeOfDay(block.endAt)}`
  const panelId = `confirm-delete-${block.id}`

  return (
    <>
      <tr className="border-b border-line">
        <TableCell className="whitespace-nowrap">{dateLabel}</TableCell>
        <TableCell className="whitespace-nowrap tabular-nums">
          {schedule}
        </TableCell>
        {canManage ? (
          <TableCell>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Editar bloqueio de ${dateLabel}`}
                disabled={busy}
                onClick={onEdit}
              >
                Editar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Excluir bloqueio de ${dateLabel}`}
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
                Excluir o bloqueio de {dateLabel} ({schedule})?
              </p>
              <p className="mt-1 text-sm text-muted">
                Os horários voltam a estar disponíveis para novos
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
                  Manter bloqueio
                </Button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  )
}
