import { useState } from 'react'
import { Card } from '../../components/ui/Card'
import type { ToastTone } from '../../components/ui/Toast'
import { ROLE_LABELS, type SessionUser } from '../../lib/auth'
import { PatientsPage } from '../patients/PatientsPage'
import { ProfessionalsPage } from '../professionals/ProfessionalsPage'
import { AppShell, type ShellView } from '../shell/AppShell'
import { UsersPage } from '../users/UsersPage'
import { PasswordPage } from './PasswordPage'

interface AuthenticatedPageProps {
  user: SessionUser
  onSignOut: () => void
  /** Mensagens temporárias de resultado (RF-095) vêm da raiz, onde fica
   *  a pilha de toasts — ela sobrevive à troca de vista. */
  notify: (tone: ToastTone, message: string) => void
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
  notify,
}: AuthenticatedPageProps) {
  const [view, setView] = useState<ShellView>('home')

  let content
  if (view === 'patients') {
    content = <PatientsPage onSignOut={onSignOut} notify={notify} />
  } else if (view === 'users') {
    content = (
      <UsersPage
        currentUserId={user.id}
        onSignOut={onSignOut}
        notify={notify}
      />
    )
  } else if (view === 'professionals') {
    content = (
      <ProfessionalsPage
        role={user.role}
        onSignOut={onSignOut}
        notify={notify}
      />
    )
  } else if (view === 'password') {
    content = <PasswordPage notify={notify} />
  } else {
    content = (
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
    )
  }

  return (
    <AppShell
      user={user}
      view={view}
      onViewChange={setView}
      onSignOut={onSignOut}
    >
      {content}
    </AppShell>
  )
}
