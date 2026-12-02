import { Brand } from '../../components/ui/Brand'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { ROLE_LABELS, type SessionUser } from '../../lib/auth'

interface AuthenticatedPageProps {
  user: SessionUser
  onSignOut: () => void
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName
}

/**
 * Estrutura pós-login: identifica o usuário e oferece a saída
 * (RF-093, RF-094). O conteúdo das demais telas entra nas próximas etapas.
 */
export function AuthenticatedPage({
  user,
  onSignOut,
}: AuthenticatedPageProps) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Brand size="sm" />

          <div className="flex items-center gap-3">
            <div className="text-right leading-tight">
              <p className="text-sm font-medium text-ink">{user.name}</p>
              <p className="text-xs text-muted">{ROLE_LABELS[user.role]}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={onSignOut}>
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="text-2xl">Olá, {firstName(user.name)}</h1>
        <p className="mt-1 text-sm text-muted">
          Você está conectado como {ROLE_LABELS[user.role].toLowerCase()}.
        </p>

        <Card className="mt-6 p-6">
          <h2 className="text-base">Bem-vindo ao ConsultaFácil</h2>
          <p className="mt-2 text-sm text-muted">
            As áreas de agenda, pacientes e agendamentos serão apresentadas
            nas próximas etapas da interface. Por enquanto, esta tela
            confirma o acesso e permite encerrar a sessão.
          </p>
        </Card>
      </main>
    </div>
  )
}
