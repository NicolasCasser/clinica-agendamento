/**
 * Validação local do cadastro de paciente.
 *
 * Heurística de ergonomia: o backend continua sendo quem valida
 * (RF-026, RF-098). As regras espelham o `CreatePatientDto`
 * (1–150 no nome, 8–11 dígitos no telefone, e-mail válido até 254)
 * para que um `400` do servidor seja raro — e, quando vier, a frase
 * do servidor em inglês não chegue à tela (RF-092).
 *
 * Mensagens sempre em pt-BR (RF-092, RF-096).
 */

export interface PatientInput {
  fullName: string
  phone: string
  email: string
}

export interface PatientErrors {
  fullName?: string
  phone?: string
  email?: string
}

// Mesma heurística do login: fronteira de ergonomia, não de segurança.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validatePatient(input: PatientInput): PatientErrors {
  const errors: PatientErrors = {}

  const fullName = input.fullName.trim()
  if (fullName.length === 0) {
    errors.fullName = 'Informe o nome do paciente.'
  } else if (fullName.length > 150) {
    errors.fullName = 'O nome deve ter no máximo 150 caracteres.'
  }

  const rawPhone = input.phone.trim()
  const digits = rawPhone.replace(/\D/g, '')
  if (digits.length === 0) {
    // Dígito nenhum com campo preenchido é lixo digitado, não omissão:
    // a mesma frase de faixa serve melhor que "Informe o telefone".
    errors.phone =
      rawPhone.length === 0
        ? 'Informe o telefone.'
        : 'O telefone deve conter entre 8 e 11 dígitos.'
  } else if (digits.length < 8 || digits.length > 11) {
    // Frase idêntica à do backend, para não duplicar vocabulário.
    errors.phone = 'O telefone deve conter entre 8 e 11 dígitos.'
  }

  const email = input.email.trim()
  if (email.length > 0) {
    if (email.length > 254) {
      errors.email = 'O e-mail deve ter no máximo 254 caracteres.'
    } else if (!EMAIL_PATTERN.test(email)) {
      errors.email = 'Informe um e-mail válido.'
    }
  }

  return errors
}

export function hasPatientErrors(errors: PatientErrors): boolean {
  return (
    errors.fullName !== undefined ||
    errors.phone !== undefined ||
    errors.email !== undefined
  )
}
