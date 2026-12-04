import { Brand } from '../../components/ui/Brand'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import type { ToastTone } from '../../components/ui/Toast'
import { ROLE_LABELS, type SessionUser } from '../../lib/auth'
import { ChangePasswordForm } from './ChangePasswordForm'

interface BlockedPageProps {
  user: SessionUser
  onSignOut: () => void
  /** Mensagens temporárias de resultado (RF-095) vêm da raiz. */
  notify: (tone: ToastTone, message: string) => void
  /** `204` confirmado: `mustChangePassword` cai e a área interna abre. */
  onPasswordChanged: () => void
}

/**
 * Conta com `mustChangePassword` (RF-013, CA-001): o usuário autentica,
 * mas não acessa as demais funcionalidades enquanto não trocar a senha.
 *
 * A troca é feita aqui mesmo — sem redirecionar nem esconder o motivo.
 * Ao confirmar, a trava sai e a área interna é apresentada.
 */
export function BlockedPage({
  user,
  onSignOut,
  notify,
  onPasswordChanged,
}: BlockedPageProps) {
  function handleChanged() {
    notify('success', 'Senha alterada. Você já pode continuar.')
    onPasswordChanged()
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Brand size="lg" />
        </div>

        <Card className="p-6 sm:p-8">
          <h1 className="text-xl text-ink">Troca de senha obrigatória</h1>
          <p className="mt-3 text-sm text-muted">
            Olá, {user.name}. Sua senha foi temporariamente redefinida por um
            administrador. Defina uma nova para continuar.
          </p>

          <div className="mt-6">
            <ChangePasswordForm
              submitLabel="Definir nova senha"
              onChanged={handleChanged}
            />
          </div>

          <Button
            variant="secondary"
            onClick={onSignOut}
            className="mt-6 w-full"
          >
            Sair da conta
          </Button>
        </Card>

        <p className="mt-6 text-center text-xs text-muted">
          Conectado como {ROLE_LABELS[user.role].toLowerCase()}
        </p>
      </div>
    </main>
  )
}
