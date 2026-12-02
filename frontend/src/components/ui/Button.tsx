import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { cx } from '../../lib/cx'
import { Spinner } from './Spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = ação principal da tela; secondary = ação de apoio;
   *  ghost = ação discreta; danger = ação destrutiva (cancelar, desativar). */
  variant?: ButtonVariant
  size?: ButtonSize
  /** Mostra o spinner, esconde ícones e bloqueia novos cliques.
   *  Vira `aria-busy` no elemento. */
  loading?: boolean
  iconStart?: ReactNode
  iconEnd?: ReactNode
}

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg font-semibold ' +
  'transition-colors duration-(--duration-fast) ease-soft ' +
  'disabled:opacity-50 aria-disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800',
  secondary:
    'border border-line-control bg-surface text-ink hover:bg-neutral-50 active:bg-neutral-100',
  ghost: 'text-brand-700 hover:bg-brand-50 active:bg-brand-100',
  danger: 'bg-danger-600 text-white hover:bg-danger-700 active:bg-danger-800',
}

// md = 44px, alvo mínimo de toque confortável (RNF-001, tablets e celulares).
const SIZES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-4 text-sm',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  iconStart,
  iconEnd,
  className,
  disabled,
  type = 'button',
  onClick,
  children,
  ...rest
}: ButtonProps) {
  // Durante o carregamento a rota fica `aria-disabled` e não `disabled`:
  // um botão desativado perde o foco do teclado no meio do envio, e o
  // bloqueio de reenvio (RNF-012) já acontece aqui pelo guard.
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault()
      return
    }
    onClick?.(event)
  }

  return (
    <button
      type={type}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={cx(BASE, VARIANTS[variant], SIZES[size], className)}
      {...rest}
    >
      {loading ? <Spinner size="sm" /> : iconStart}
      {children}
      {loading ? null : iconEnd}
    </button>
  )
}
