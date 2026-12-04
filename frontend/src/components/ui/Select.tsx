import { useId, type ComponentPropsWithRef } from 'react'
import { cx } from '../../lib/cx'

export interface SelectOption {
  value: string
  label: string
}

interface SelectProps
  extends Omit<ComponentPropsWithRef<'select'>, 'className' | 'children'> {
  /** Rótulo sempre visível, associado ao campo por `htmlFor`. */
  label: string
  /** Opções na ordem em que devem aparecer. */
  options: SelectOption[]
  /** Texto de ajuda permanente. */
  hint?: string
  /** Mensagem de erro. Ao aparecer, substitui o anúncio do hint no
   *  `aria-describedby`, porque é o que o usuário precisa ouvir. */
  error?: string
  /** Classe do bloco externo (label + campo + mensagens). */
  className?: string
}

/**
 * Escolha entre poucas opções fixas (papel de usuário, duração).
 *
 * Mesma moldura do `TextField` — rótulo visível, `hint`/`error` ligados
 * por `aria-describedby`, altura de 44 px — para o campo parecer e se
 * comportar igual aos demais da tela.
 *
 * A seta é desenhada aqui em vez de usar a do navegador: com
 * `appearance-none` o `<select>` mantém borda, raio e cor do sistema em
 * vez de trazer a aparência nativa da plataforma.
 */
export function Select({
  label,
  options,
  hint,
  error,
  required,
  id: providedId,
  className,
  ...rest
}: SelectProps) {
  const generatedId = useId()
  const id = providedId ?? generatedId
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = error ? errorId : hint ? hintId : undefined

  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-1 text-danger-600">
            *
          </span>
        ) : null}
      </label>

      <div className="relative">
        <select
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cx(
            'h-11 w-full appearance-none rounded-lg border bg-surface py-0 pl-3 pr-10 text-base text-ink',
            'transition-colors duration-(--duration-fast) ease-soft',
            'focus:border-brand-600',
            error
              ? 'border-danger-600'
              : 'border-line-control hover:border-neutral-600',
          )}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        {/* Seta desenhada: `pointer-events-none` mantém o clique no campo
            e `aria-hidden` tira o desenho do caminho do leitor de tela. */}
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 20 20"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        >
          <path
            d="m5 8 5 5 5-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {hint ? (
        <p id={hintId} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}

      {error ? (
        <p id={errorId} aria-live="polite" className="text-xs text-danger-600">
          {error}
        </p>
      ) : null}
    </div>
  )
}
