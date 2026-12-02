import { useId, type InputHTMLAttributes } from 'react'
import { cx } from '../../lib/cx'

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  /** Rótulo sempre visível, associado ao campo por `htmlFor`. */
  label: string
  /** Texto de ajuda permanente. */
  hint?: string
  /** Mensagem de erro. Ao aparecer, substitui o anúncio do hint
   *  no `aria-describedby`, porque é o que o usuário precisa ouvir. */
  error?: string
  /** Classe do bloco externo (label + campo + mensagens). */
  className?: string
  /** Classe do `<input>` quando for preciso ajustar o campo isoladamente. */
  inputClassName?: string
}

export function TextField({
  label,
  hint,
  error,
  required,
  id: providedId,
  className,
  inputClassName,
  ...rest
}: TextFieldProps) {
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

      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cx(
          'h-11 w-full rounded-lg border bg-surface px-3 text-base text-ink',
          'placeholder:text-muted',
          'transition-colors duration-(--duration-fast) ease-soft',
          'focus:border-brand-600',
          error
            ? 'border-danger-600'
            : 'border-line-control hover:border-neutral-600',
          inputClassName,
        )}
        {...rest}
      />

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
