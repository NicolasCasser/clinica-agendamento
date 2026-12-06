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
 *
 * O card ocupa a largura do conteúdo, como as demais telas, e o
 * formulário fica numa coluna de leitura confortável à esquerda; à
 * direita, um painel curto explica por que a senha atual e a repetição
 * são pedidas (não há recuperação por e-mail — RF-016). Em telas
 * estreitas o painel desce para baixo do formulário.
 */
export function PasswordPage({ notify }: PasswordPageProps) {
  return (
    <div>
      <h1 className="text-2xl text-ink">Senha</h1>
      <p className="mt-1 text-sm text-muted">
        Informe a senha atual para definir uma nova.
      </p>

      <Card className="mt-6 p-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
          <ChangePasswordForm
            submitLabel="Alterar senha"
            onChanged={() => notify('success', 'Senha alterada.')}
          />

          <aside className="lg:border-l lg:border-line lg:pl-8">
            <h2 className="text-sm font-semibold text-ink">
              Sobre a troca de senha
            </h2>
            <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-sm text-muted">
              <li>
                A senha atual confirma que é você quem está alterando.
              </li>
              <li>
                A nova senha é pedida duas vezes porque não há recuperação
                por e-mail: um erro de digitação deixaria a conta
                inacessível.
              </li>
              <li>A sessão continua ativa depois da troca.</li>
            </ul>
          </aside>
        </div>
      </Card>
    </div>
  )
}
