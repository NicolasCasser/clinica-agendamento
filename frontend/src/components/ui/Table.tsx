import type { ReactNode } from 'react'
import { cx } from '../../lib/cx'

interface TableProps {
  /** Descrição da tabela para leitores de tela (obrigatória: a tabela
   *  não tem rótulo visível próprio quando a página já tem título). */
  caption: string
  children: ReactNode
  className?: string
}

/**
 * Tabela de listagem. A borda separa; não usa sombra (nível 1 só em card).
 *
 * Em telas estreitas a tabela rola horizontalmente dentro do próprio
 * contêiner em vez de espremer as colunas (RNF-001).
 */
export function Table({ caption, children, className }: TableProps) {
  return (
    <div className="w-full overflow-x-auto">
      <table
        aria-label={caption}
        className={cx('w-full border-collapse text-sm', className)}
      >
        {children}
      </table>
    </div>
  )
}

interface TableHeaderProps {
  children: ReactNode
}

/** Cabeçalho: rótulos em `muted`, peso 600, alinhados ao conteúdo. */
export function TableHeader({ children }: TableHeaderProps) {
  return (
    <thead>
      <tr className="border-b border-line">{children}</tr>
    </thead>
  )
}

interface TableCellProps {
  children: ReactNode
  /** `true` na primeira coluna: peso 600 e `ink` (valor principal da linha). */
  emphasis?: boolean
  className?: string
}

export function TableCell({
  children,
  emphasis = false,
  className,
}: TableCellProps) {
  return (
    <td
      className={cx(
        'px-4 py-3 align-middle',
        emphasis ? 'font-semibold text-ink' : 'text-muted',
        className,
      )}
    >
      {children}
    </td>
  )
}

interface TableHeaderCellProps {
  children: ReactNode
  className?: string
}

export function TableHeaderCell({
  children,
  className,
}: TableHeaderCellProps) {
  return (
    <th
      scope="col"
      className={cx(
        'px-4 py-3 text-left text-xs font-semibold text-muted',
        className,
      )}
    >
      {children}
    </th>
  )
}
