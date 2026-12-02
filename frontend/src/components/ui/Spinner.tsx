import { cx } from '../../lib/cx'

type SpinnerSize = 'sm' | 'md'

interface SpinnerProps {
  size?: SpinnerSize
  /**
   * Quando informado, o spinner vira um anúncio acessível
   * (`role="status"`). Sem rótulo, ele fica oculto para leitores de tela
   * e o estado de carregamento é comunicado pelo elemento pai
   * (`aria-busy` no botão, `role="status"` no texto).
   */
  label?: string
  className?: string
}

const SIZES: Record<SpinnerSize, string> = {
  sm: 'size-4',
  md: 'size-6',
}

export function Spinner({ size = 'md', label, className }: SpinnerProps) {
  const hidden = label === undefined

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden={hidden ? true : undefined}
      role={hidden ? undefined : 'status'}
      aria-label={label}
      className={cx(
        // motion-functional mantém a animação viva em prefers-reduced-motion:
        // rotação de carregamento é sinal, não decoração.
        'motion-functional shrink-0 animate-spin',
        SIZES[size],
        className,
      )}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="3"
        className="opacity-25"
      />
      <path
        d="M21 12a9 9 0 0 0-9-9"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  )
}
