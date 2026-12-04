import { useCallback, useState, type ReactNode } from 'react'
import { ToastStack } from './components/ui/Toast'
import { useToasts } from './components/ui/useToasts'
import { AuthenticatedPage } from './features/auth/AuthenticatedPage'
import { BlockedPage } from './features/auth/BlockedPage'
import { LoginPage } from './features/auth/LoginPage'
import { toUserMessage } from './lib/api'
import { logout, type SessionUser } from './lib/auth'

/**
 * Sessão em memória (sem persistência entre recargas nesta etapa) e
 * alternância entre login, conta bloqueada por troca de senha e área
 * autenticada.
 */
export default function App() {
  const [user, setUser] = useState<SessionUser | null>(null)
  const { toasts, notify, dismiss } = useToasts()

  const handleSignOut = useCallback(async () => {
    try {
      await logout()
      setUser(null)
      notify('success', 'Sessão encerrada.')
    } catch (error: unknown) {
      // Sem confirmação do servidor não há sucesso (RF-098): o token segue
      // válido, a conta permanece aberta e a nova tentativa é manual
      // (RF-097, RF-099).
      notify('danger', toUserMessage(error))
    }
  }, [notify])

  /**
   * `204` de `POST /auth/change-password`: o contrato garante que a senha
   * e `mustChangePassword` foram atualizados, então a trava sai sem nova
   * consulta (RF-013, RF-098).
   */
  const handlePasswordChanged = useCallback(() => {
    setUser((current) =>
      current ? { ...current, mustChangePassword: false } : current,
    )
  }, [])

  let view: ReactNode
  if (!user) {
    view = <LoginPage onAuthenticated={setUser} />
  } else if (user.mustChangePassword) {
    view = (
      <BlockedPage
        user={user}
        onSignOut={handleSignOut}
        notify={notify}
        onPasswordChanged={handlePasswordChanged}
      />
    )
  } else {
    view = (
      <AuthenticatedPage
        user={user}
        onSignOut={handleSignOut}
        notify={notify}
      />
    )
  }

  return (
    <>
      {view}
      <ToastStack toasts={toasts} onDismiss={dismiss} />
    </>
  )
}
