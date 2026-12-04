import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { TableCell } from '../../components/ui/Table'
import type { Professional } from '../../lib/professionals'

interface ProfessionalRowProps {
  professional: Professional
  /** Manutenção é do administrador (RF-017/RF-018): sem ele, a linha
   *  não oferece ações — a lista em si é aberta a qualquer sessão. */
  canManage: boolean
  /** Requisição de ativação em curso para este registro. */
  busy: boolean
  /** Painel de confirmação aberto nesta linha. */
  expanded: boolean
  /** Abre/fecha o painel de confirmação da desativação. */
  onToggleExpand: () => void
  /** Vai para a tela de edição do registro. */
  onEdit: () => void
  /** Aplica a transição confirmada (reativação direta, desativação via painel). */
  onSetActive: (isActive: boolean) => void
}

/**
 * Uma linha da lista de profissionais, com a confirmação de
 * desativação expandida na própria linha.
 *
 * Padrão idêntico ao `UserRow`: o gatilho fica montado com
 * `aria-expanded`/`aria-controls` e o painel aparece abaixo — nada sai
 * da tela, o contexto da lista continua visível e não há modal.
 * Reativação não é destrutiva, então é um clique; desativar exige
 * confirmação porque **o servidor recusa com `409` quando há
 * agendamentos futuros** (CA-003) — nesse caso a frase com a quantidade
 * de pendências aparece no banner da página e o painel segue aberto.
 *
 * Os rótulos incluem o nome: quem navega por lista de botões ouve a
 * qual pessoa a ação se refere.
 */
export function ProfessionalRow({
  professional,
  canManage,
  busy,
  expanded,
  onToggleExpand,
  onEdit,
  onSetActive,
}: ProfessionalRowProps) {
  const panelId = `confirm-deactivate-${professional.id}`

  return (
    <>
      <tr className="border-b border-line">
        <TableCell emphasis>{professional.name}</TableCell>
        <TableCell className="whitespace-nowrap tabular-nums">
          {professional.defaultAppointmentDurationMinutes} min
        </TableCell>
        <TableCell>
          <Badge tone={professional.isActive ? 'success' : 'neutral'}>
            {professional.isActive ? 'Ativo' : 'Inativo'}
          </Badge>
        </TableCell>
        {canManage ? (
          <TableCell>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Editar profissional ${professional.name}`}
                disabled={busy}
                onClick={onEdit}
              >
                Editar
              </Button>

              {professional.isActive ? (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Desativar profissional ${professional.name}`}
                  aria-expanded={expanded}
                  aria-controls={panelId}
                  disabled={busy}
                  onClick={onToggleExpand}
                >
                  Desativar
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={`Reativar profissional ${professional.name}`}
                  loading={busy}
                  onClick={() => onSetActive(true)}
                >
                  Reativar
                </Button>
              )}
            </div>
          </TableCell>
        ) : null}
      </tr>

      {expanded ? (
        <tr className="border-b border-line">
          <td colSpan={canManage ? 4 : 3} className="bg-neutral-50 px-4 py-4 sm:px-6">
            <div id={panelId} className="max-w-xl">
              <p className="text-sm font-semibold text-ink">
                Desativar {professional.name}?
              </p>
              <p className="mt-1 text-sm text-muted">
                O profissional sai das opções de novos agendamentos. O
                histórico é preservado e o registro pode ser reativado.
              </p>
              <p className="mt-2 text-sm text-muted">
                Agendamentos futuros existentes bloqueiam a desativação — o
                sistema avisa se houver.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="danger"
                  size="sm"
                  loading={busy}
                  onClick={() => onSetActive(false)}
                >
                  Confirmar desativação
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={onToggleExpand}
                >
                  Manter ativo
                </Button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  )
}
