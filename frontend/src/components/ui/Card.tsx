import type { HTMLAttributes } from 'react'
import { cx } from '../../lib/cx'

type CardProps = HTMLAttributes<HTMLDivElement>

/**
 * Superfície de conteúdo. A borda separa; a sombra só dá profundidade
 * (token `--shadow-card`, nível 1 de elevação).
 */
export function Card({ className, ...rest }: CardProps) {
  return (
    <div
      className={cx(
        'rounded-xl border border-line bg-surface shadow-card',
        className,
      )}
      {...rest}
    />
  )
}
