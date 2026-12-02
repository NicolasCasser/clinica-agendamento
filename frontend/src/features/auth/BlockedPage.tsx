import { Brand } from '../../components/ui/Brand'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ROLE_LABELS, type SessionUser } from '../../lib/auth'

interface BlockedPageProps {
  user: SessionUser
  onSignOut: () => void
}

/**
 * Conta com `mustChangePassword` (RF-013, CA-001): o usuário autentica,
 * mas não acessa as demais funcionalidades enquanto não trocar a senha.
 */
export function BlockedPage({ user, onSignOut }: BlockedPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <Brand size="lg" />
        </div>

        <Card className="p-6 sm:p-8">
          <h1 className="text-xl text-ink">Troca de senha obrigatória</h1>
          <p className="mt-3 text-sm text-muted">
            Olá, {user.name}. A senha da sua conta foi temporariamente
            redefinida por um administrador. Para continuar, é preciso
            definir uma nova senha.
          </p>
          <p className="mt-3 text-sm text-muted">
            Esta troca está sendo concluída e ficará disponível em seguida.
            Por enquanto, você pode encerrar a sessão e tentar mais tarde.
          </p>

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
