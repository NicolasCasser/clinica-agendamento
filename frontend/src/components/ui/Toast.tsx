import { cx } from '../../lib/cx'

export type ToastTone = 'success' | 'danger' | 'neutral'

export interface ToastItem {
  id: string
  tone: ToastTone
  message: string
}

interface ToastProps {
  tone: ToastTone
  message: string
  onDismiss: () => void
}

const TONES: Record<ToastTone, { shell: string; dot: string }> = {
  success: { shell: 'border-success-200', dot: 'bg-success-600' },
  danger: { shell: 'border-danger-200', dot: 'bg-danger-600' },
  neutral: { shell: 'border-line', dot: 'bg-brand-600' },
}

export function Toast({ tone, message, onDismiss }: ToastProps) {
  const palette = TONES[tone]

  return (
    <div
      className={cx(
        'pointer-events-auto flex w-full max-w-sm items-start gap-3',
        'rounded-lg border bg-surface p-4 shadow-raised',
        palette.shell,
      )}
    >
      <span
        aria-hidden="true"
        className={cx('mt-1.5 size-2 shrink-0 rounded-full', palette.dot)}
      />

      <p className="flex-1 text-sm leading-relaxed text-ink">{message}</p>

      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fechar aviso"
        className="-mt-1 -mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-(--duration-fast) ease-soft hover:bg-neutral-100 hover:text-ink"
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="size-4">
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  )
}

interface ToastStackProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

/**
 * Pilha de mensagens temporárias (RF-095, RNF-015): aparecem, somem sozinhas
 * e podem ser fechadas à mão. Não há central de notificações — este é o
 * destino único delas.
 */
export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) {
    return null
  }

  return (
    <div
      role="status"
      className="pointer-events-none fixed top-4 right-4 left-4 z-50 flex flex-col items-end gap-2 sm:left-auto sm:w-full sm:max-w-sm"
    >
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          tone={toast.tone}
          message={toast.message}
          onDismiss={() => onDismiss(toast.id)}
        />
      ))}
    </div>
  )
}
