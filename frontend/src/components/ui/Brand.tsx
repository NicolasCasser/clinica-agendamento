import { cx } from '../../lib/cx'

type BrandSize = 'sm' | 'md' | 'lg'

interface BrandProps {
  size?: BrandSize
  className?: string
}

const SIZES: Record<BrandSize, string> = {
  sm: 'text-base',
  md: 'text-xl',
  lg: 'text-2xl',
}

/**
 * Wordmark do ConsultaFácil. Tratamento puramente tipográfico, sem símbolo:
 * "Consulta" em texto principal e "Fácil" na cor da marca. O texto concatenado
 * lê "ConsultaFácil" para leitores de tela.
 */
export function Brand({ size = 'md', className }: BrandProps) {
  return (
    <span
      className={cx(
        'inline-block leading-none font-semibold tracking-tight text-ink',
        SIZES[size],
        className,
      )}
    >
      Consulta<span className="text-brand-600">Fácil</span>
    </span>
  )
}
