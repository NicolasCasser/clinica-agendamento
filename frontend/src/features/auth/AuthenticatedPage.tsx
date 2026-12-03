import { useState } from 'react'
import { Card } from '../../components/ui/Card'
import { ROLE_LABELS, type SessionUser } from '../../lib/auth'
import { AppShell, type ShellView } from '../shell/AppShell'
import { PatientsPage } from '../patients/PatientsPage'

interface AuthenticatedPageProps {
  user: SessionUser
  onSignOut: () => void
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName
}

/**
 * Pós-login: escolhe a vista atual e a renderiza dentro do `AppShell`
 * (RF-093, RF-094). A navegação é estado local — sem roteador no MVP.
 */
export function AuthenticatedPage({
  user,
  onSignOut,
}: AuthenticatedPageProps) {
  const [view, setView] = useState<ShellView>('home')

  return (
    <AppShell
      user={user}
      view={view}
      onViewChange={setView}
      onSignOut={onSignOut}
    >
      {view === 'patients' ? (
        <PatientsPage onSignOut={onSignOut} />
      ) : (
        <div>
          <h1 className="text-2xl text-ink">Olá, {firstName(user.name)}</h1>
          <p className="mt-1 text-sm text-muted">
            Você está conectado como {ROLE_LABELS[user.role].toLowerCase()}.
          </p>

          <Card className="mt-6 p-6">
            <h2 className="text-base text-ink">Bem-vindo ao ConsultaFácil</h2>
            <p className="mt-2 text-sm text-muted">
              Use a navegação no topo para abrir a área de pacientes. As
              áreas de agenda e agendamentos entram nas próximas etapas da
              interface.
            </p>
          </Card>
        </div>
      )}
    </AppShell>
  )
}
