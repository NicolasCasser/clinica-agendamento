import { Card } from '../../components/ui/Card'
import type { ToastTone } from '../../components/ui/Toast'
import { ChangePasswordForm } from './ChangePasswordForm'

interface PasswordPageProps {
  /** Mensagens temporárias de resultado (RF-095) — a pilha fica na raiz. */
  notify: (tone: ToastTone, message: string) => void
}

/**
 * Alteração da própria senha pelo usuário autenticado (RF-015).
 *
 * Diferente do `BlockedPage`, aqui a troca é opcional: a conta já tem
 * acesso e o usuário vem pela navegação. O mesmo formulário serve aos
 * dois contextos — só mudam o rótulo do envio e o que acontece depois.
 */
export function PasswordPage({ notify }: PasswordPageProps) {
  return (
    <div>
      <h1 className="text-2xl text-ink">Senha</h1>
      <p className="mt-1 text-sm text-muted">
        Informe a senha atual para definir uma nova.
      </p>

      <Card className="mt-6 max-w-md p-6">
        <ChangePasswordForm
          submitLabel="Alterar senha"
          onChanged={() => notify('success', 'Senha alterada.')}
        />
      </Card>
    </div>
  )
}
