import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { TableCell } from '../../components/ui/Table'
import { ROLE_LABELS } from '../../lib/auth'
import type { UserAccount } from '../../lib/users'

interface UserRowProps {
  account: UserAccount
  /** Conta autenticada: a interface avisa antes de desativar a si mesma. */
  isSelf: boolean
  /** Requisição de ativação em curso para esta conta. */
  busy: boolean
  /** Painel de confirmação aberto nesta linha. */
  expanded: boolean
  /** Abre/fecha o painel de confirmação da desativação. */
  onToggleExpand: () => void
  /** Vai para o formulário de redefinição de senha. */
  onReset: () => void
  /** Aplica a transição confirmada (reativação direta, desativação via painel). */
  onSetActive: (isActive: boolean) => void
}

/**
 * Uma linha da lista de contas, com a confirmação de desativação
 * expandida na própria linha.
 *
 * O padrão é o mesmo do `PatientEdit`, aplicado à tabela: o gatilho
 * fica montado com `aria-expanded`/`aria-controls` e o painel aparece
 * abaixo — o foco não se perde, o contexto da lista continua visível e
 * não há modal. Reativação não é destrutiva, então ela é um clique
 * direto; só a desativação (que encerra sessões — RF-009) confirma.
 *
 * Os rótulos incluem o nome da conta: quem navega por lista de botões
 * ouve a qual pessoa a ação se refere.
 */
export function UserRow({
  account,
  isSelf,
  busy,
  expanded,
  onToggleExpand,
  onReset,
  onSetActive,
}: UserRowProps) {
  const panelId = `confirm-deactivate-${account.id}`

  return (
    <>
      <tr className="border-b border-line">
        <TableCell emphasis>{account.name}</TableCell>
        <TableCell>{account.email}</TableCell>
        <TableCell className="whitespace-nowrap">
          {ROLE_LABELS[account.role]}
        </TableCell>
        <TableCell>
          <div className="flex flex-col items-start gap-1.5">
            <Badge tone={account.isActive ? 'success' : 'neutral'}>
              {account.isActive ? 'Ativo' : 'Inativo'}
            </Badge>
            {account.mustChangePassword ? (
              <Badge tone="warning">Troca de senha pendente</Badge>
            ) : null}
          </div>
        </TableCell>
        <TableCell>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              aria-label={`Redefinir senha de ${account.name}`}
              disabled={busy}
              onClick={onReset}
            >
              Redefinir senha
            </Button>

            {account.isActive ? (
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Desativar conta de ${account.name}`}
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
                aria-label={`Reativar conta de ${account.name}`}
                loading={busy}
                onClick={() => onSetActive(true)}
              >
                Reativar
              </Button>
            )}
          </div>
        </TableCell>
      </tr>

      {expanded ? (
        <tr className="border-b border-line">
          <td colSpan={5} className="bg-neutral-50 px-4 py-4 sm:px-6">
            <div id={panelId} className="max-w-xl">
              <p className="text-sm font-semibold text-ink">
                Desativar a conta de {account.name}?
              </p>
              <p className="mt-1 text-sm text-muted">
                Essa pessoa não poderá mais entrar no sistema e as sessões
                abertas serão encerradas. O histórico é preservado e a conta
                pode ser reativada.
              </p>
              {isSelf ? (
                <p className="mt-2 text-sm text-danger-700">
                  Você está desativando a própria conta e será desconectado em
                  seguida.
                </p>
              ) : null}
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
                  Manter ativa
                </Button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  )
}
