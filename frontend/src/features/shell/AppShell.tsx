import type { ReactNode } from 'react'
import { Brand } from '../../components/ui/Brand'
import { Button } from '../../components/ui/Button'
import { cx } from '../../lib/cx'
import { ROLE_LABELS, type SessionUser } from '../../lib/auth'

/** Telas disponíveis nesta etapa do pós-login. */
export type ShellView =
  | 'agenda'
  | 'patients'
  | 'professionals'
  | 'availability'
  | 'password'
  | 'users'

interface ShellNavItem {
  view: ShellView
  label: string
  /** Papéis que enxergam o item. Profissionais não navegam o diretório
   *  geral de pacientes (RF-037) — o item nem é oferecido (RF-004). */
  roles: Array<SessionUser['role']>
}

const ALL_ROLES: Array<SessionUser['role']> = [
  'administrator',
  'receptionist',
  'professional',
]

const NAV_ITEMS: ShellNavItem[] = [
  // A agenda do dia é a tela inicial para todo papel (RF-065 a RF-067):
  // administração e recepção consultam todas as agendas, o profissional
  // recebe do servidor só a própria (RF-067).
  { view: 'agenda', label: 'Agenda', roles: ALL_ROLES },
  { view: 'patients', label: 'Pacientes', roles: ['administrator', 'receptionist'] },
  // A lista é aberta a qualquer sessão autenticada (`GET /professionals`);
  // cadastro e manutenção são do servidor para o administrador (RF-017).
  { view: 'professionals', label: 'Profissionais', roles: ALL_ROLES },
  // Disponibilidade: o administrador gerencia a de qualquer profissional
  // (RF-041), o profissional só a própria (RF-042) e a recepção apenas
  // consulta (RF-043). O item é oferecido a todos; o servidor separa o
  // que cada papel pode ler e escrever.
  { view: 'availability', label: 'Disponibilidade', roles: ALL_ROLES },
  // RF-003: só o administrador cria e gerencia contas; a rota do
  // servidor também exige esse papel, o item apenas não é oferecido.
  { view: 'users', label: 'Usuários', roles: ['administrator'] },
  // RF-015: todo usuário autenticado altera a própria senha.
  { view: 'password', label: 'Senha', roles: ALL_ROLES },
]

interface AppShellProps {
  user: SessionUser
  view: ShellView
  onViewChange: (view: ShellView) => void
  onSignOut: () => void
  children: ReactNode
}

/**
 * Moldura autenticada (RF-093, RF-094): marca, navegação conforme o
 * papel, identificação do usuário e saída. O conteúdo de cada tela é
 * passado por `children`.
 *
 * A navegação é estado local, sem roteador — o MVP não tem dependência
 * de roteamento e as telas são poucas.
 */
export function AppShell({
  user,
  view,
  onViewChange,
  onSignOut,
  children,
}: AppShellProps) {
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role))

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* `flex-wrap`: em 360 px os itens quebram linha em vez de
           *  estourar a largura (§6, "cabeçalho quebra linha sem
           *  esconder nada"). */}
          <div className="flex flex-wrap items-center gap-6">
            <Brand size="sm" />

            <nav aria-label="Seções" className="flex flex-wrap items-center gap-1">
              {visibleItems.map((item) => (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => onViewChange(item.view)}
                  aria-current={view === item.view ? 'page' : undefined}
                  className={cx(
                    'rounded-lg px-3 py-2 text-sm font-medium',
                    'transition-colors duration-(--duration-fast) ease-soft',
                    view === item.view
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-muted hover:bg-neutral-50 hover:text-ink',
                  )}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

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

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        {children}
      </main>
    </div>
  )
}
