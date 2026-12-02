export interface CredentialErrors {
  email?: string
  password?: string
}

// Heurística de ergonomia: o backend continua sendo quem valida
// (RF-060, RF-098). Alinhado ao @IsEmail do LoginDto.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Validação local de login, só para não mandar o usuário ao servidor com
 * campo vazio ou e-mail malformado. As mensagens saem em pt-BR (RF-092).
 */
export function validateCredentials(
  email: string,
  password: string,
): CredentialErrors {
  const errors: CredentialErrors = {}
  const trimmedEmail = email.trim()

  if (trimmedEmail.length === 0) {
    errors.email = 'Informe o e-mail.'
  } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Informe um e-mail válido.'
  }

  if (password.length === 0) {
    errors.password = 'Informe a senha.'
  } else if (password.length < 8) {
    // PASSWORD_MIN_LENGTH = 8 no backend: nenhuma conta tem senha menor.
    errors.password = 'A senha deve ter pelo menos 8 caracteres.'
  }

  return errors
}

export function hasCredentialErrors(errors: CredentialErrors): boolean {
  return errors.email !== undefined || errors.password !== undefined
}
