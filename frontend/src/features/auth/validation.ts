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

export interface PasswordChangeInput {
  currentPassword: string
  newPassword: string
  confirmation: string
}

export interface PasswordChangeErrors {
  currentPassword?: string
  newPassword?: string
  confirmation?: string
}

// PASSWORD_MIN_LENGTH = 8 e PASSWORD_MAX_LENGTH = 72 no backend.
const PASSWORD_MIN = 8
const PASSWORD_MAX = 72

/**
 * Validação local da troca de senha, espelhando o `ChangePasswordDto`
 * (RF-092): senha atual obrigatória, nova de 8 a 72 caracteres.
 *
 * A confirmação não existe no DTO — é proteção da interface contra
 * digitação errada, porque não há recuperação por e-mail no MVP
 * (RF-016): um erro aqui só seria resolvido por um administrador.
 */
export function validatePasswordChange(
  input: PasswordChangeInput,
): PasswordChangeErrors {
  const errors: PasswordChangeErrors = {}

  if (input.currentPassword.length === 0) {
    errors.currentPassword = 'Informe a senha atual.'
  } else if (input.currentPassword.length > PASSWORD_MAX) {
    errors.currentPassword = `A senha atual deve ter no máximo ${PASSWORD_MAX} caracteres.`
  }

  if (input.newPassword.length === 0) {
    errors.newPassword = 'Informe a nova senha.'
  } else if (input.newPassword.length < PASSWORD_MIN) {
    errors.newPassword = `A nova senha deve ter pelo menos ${PASSWORD_MIN} caracteres.`
  } else if (input.newPassword.length > PASSWORD_MAX) {
    errors.newPassword = `A nova senha deve ter no máximo ${PASSWORD_MAX} caracteres.`
  }

  // Só compara quando os dois lados têm valor: o resto é erro de campo,
  // não de coincidência.
  if (input.confirmation.length === 0) {
    errors.confirmation = 'Repita a nova senha.'
  } else if (
    input.newPassword.length >= PASSWORD_MIN &&
    input.confirmation !== input.newPassword
  ) {
    errors.confirmation = 'As senhas não coincidem.'
  }

  return errors
}

export function hasPasswordChangeErrors(errors: PasswordChangeErrors): boolean {
  return (
    errors.currentPassword !== undefined ||
    errors.newPassword !== undefined ||
    errors.confirmation !== undefined
  )
}
