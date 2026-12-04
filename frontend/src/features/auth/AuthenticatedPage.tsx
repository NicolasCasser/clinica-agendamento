import { useState } from 'react'
import type { ToastTone } from '../../components/ui/Toast'
import type { SessionUser } from '../../lib/auth'
import { AgendaPage } from '../agenda/AgendaPage'
import { AvailabilityPage } from '../availability/AvailabilityPage'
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

/**
 * Pós-login: escolhe a vista atual e a renderiza dentro do `AppShell`
 * (RF-093, RF-094). A navegação é estado local — sem roteador no MVP.
 */
export function AuthenticatedPage({
  user,
  onSignOut,
  notify,
}: AuthenticatedPageProps) {
  const [view, setView] = useState<ShellView>('agenda')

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
  } else if (view === 'availability') {
    content = (
      <AvailabilityPage
        role={user.role}
        currentUserId={user.id}
        onSignOut={onSignOut}
        notify={notify}
      />
    )
  } else if (view === 'password') {
    content = <PasswordPage notify={notify} />
  } else {
    // Vista inicial: a agenda do dia (RF-065 a RF-071). O nome e o
    // papel do usuário já aparecem no cabeçalho do shell — aqui não
    // se repetem.
    content = (
      <AgendaPage role={user.role} onSignOut={onSignOut} notify={notify} />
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
