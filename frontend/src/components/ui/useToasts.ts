import { useCallback, useEffect, useRef, useState } from 'react'
import type { ToastItem, ToastTone } from './Toast'

// Sucesso é lido rápido; erro e conflito merecem mais tempo na tela.
const DURATION: Record<ToastTone, number> = {
  success: 4000,
  neutral: 6000,
  danger: 9000,
}

// Sem central de notificações (RNF-015): no máximo três na tela de uma vez.
const MAX_VISIBLE = 3

/**
 * Estado das mensagens temporárias de resultado (RF-095).
 *
 * Uso: `const { toasts, notify, dismiss } = useToasts()` → renderize
 * `<ToastStack toasts={toasts} onDismiss={dismiss} />` e chame
 * `notify('success', 'Agendamento criado.')` após confirmação do servidor.
 */
export function useToasts() {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timers = useRef(new Map<string, number>())
  const sequence = useRef(0)

  const dismiss = useCallback((id: string) => {
    setToasts((list) => list.filter((item) => item.id !== id))

    const timer = timers.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timers.current.delete(id)
    }
  }, [])

  const notify = useCallback((tone: ToastTone, message: string) => {
    // Contador local em vez de crypto.randomUUID: a demo pode rodar por
    // http:// fora de contexto seguro.
    sequence.current += 1
    const id = `toast-${sequence.current}`

    setToasts((list) => [...list, { id, tone, message }].slice(-MAX_VISIBLE))

    const timer = window.setTimeout(() => {
      timers.current.delete(id)
      setToasts((list) => list.filter((item) => item.id !== id))
    }, DURATION[tone])

    timers.current.set(id, timer)
  }, [])

  useEffect(() => {
    const pending = timers.current
    return () => {
      pending.forEach((timer) => window.clearTimeout(timer))
      pending.clear()
    }
  }, [])

  return { toasts, notify, dismiss }
}
