/**
 * Validação local da criação de conta e da redefinição de senha.
 *
 * Heurística de ergonomia: o backend continua sendo quem valida
 * (RF-003, RF-098). As regras espelham o `CreateUserDto` e o
 * `ResetPasswordDto` (nome 1–150, e-mail válido até 254, senha 8–72)
 * para que um `400` do servidor seja raro — e, quando vier, a frase
 * do servidor em inglês não chegue à tela (RF-092).
 *
 * Mensagens sempre em pt-BR (RF-092, RF-096).
 */
import { ROLE_LABELS, type UserRole } from '../../lib/auth'

export interface AccountInput {
  name: string
  email: string
  password: string
  /** Valor técnico do papel; vazio enquanto nada foi escolhido. */
  role: string
}

export interface AccountErrors {
  name?: string
  email?: string
  password?: string
  role?: string
}

// Mesma heurística do login: fronteira de ergonomia, não de segurança.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// PASSWORD_MIN_LENGTH = 8 e PASSWORD_MAX_LENGTH = 72 no backend.
const PASSWORD_MIN = 8
const PASSWORD_MAX = 72

/**
 * Opções do campo de papel, derivadas dos rótulos que o cabeçalho já
 * usa — um só vocabulário para os papéis (RF-004) em toda a interface.
 */
export const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = (
  Object.keys(ROLE_LABELS) as UserRole[]
).map((role) => ({ value: role, label: ROLE_LABELS[role] }))

export function validateAccount(input: AccountInput): AccountErrors {
  const errors: AccountErrors = {}

  const name = input.name.trim()
  if (name.length === 0) {
    errors.name = 'Informe o nome.'
  } else if (name.length > 150) {
    errors.name = 'O nome deve ter no máximo 150 caracteres.'
  }

  const email = input.email.trim()
  if (email.length === 0) {
    errors.email = 'Informe o e-mail.'
  } else if (email.length > 254) {
    errors.email = 'O e-mail deve ter no máximo 254 caracteres.'
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Informe um e-mail válido.'
  }

  if (input.password.length === 0) {
    errors.password = 'Informe a senha.'
  } else if (input.password.length < PASSWORD_MIN) {
    errors.password = `A senha deve ter pelo menos ${PASSWORD_MIN} caracteres.`
  } else if (input.password.length > PASSWORD_MAX) {
    errors.password = `A senha deve ter no máximo ${PASSWORD_MAX} caracteres.`
  }

  if (input.role.length === 0) {
    errors.role = 'Selecione o papel.'
  } else if (!(input.role in ROLE_LABELS)) {
    // Papel fora dos três suportados: o servidor recusaria com 400.
    errors.role = 'Selecione um papel válido.'
  }

  return errors
}

export function hasAccountErrors(errors: AccountErrors): boolean {
  return (
    errors.name !== undefined ||
    errors.email !== undefined ||
    errors.password !== undefined ||
    errors.role !== undefined
  )
}

export interface ResetPasswordErrors {
  temporaryPassword?: string
}

/**
 * Valida a senha temporária da redefinição administrativa (RF-012),
 * espelhando o `ResetPasswordDto`.
 */
export function validateTemporaryPassword(value: string): ResetPasswordErrors {
  if (value.length === 0) {
    return { temporaryPassword: 'Informe a senha temporária.' }
  }
  if (value.length < PASSWORD_MIN) {
    return {
      temporaryPassword: `A senha deve ter pelo menos ${PASSWORD_MIN} caracteres.`,
    }
  }
  if (value.length > PASSWORD_MAX) {
    return {
      temporaryPassword: `A senha deve ter no máximo ${PASSWORD_MAX} caracteres.`,
    }
  }
  return {}
}

export function hasResetPasswordErrors(errors: ResetPasswordErrors): boolean {
  return errors.temporaryPassword !== undefined
}
