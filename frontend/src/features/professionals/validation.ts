/**
 * Validação local do cadastro de profissional.
 *
 * Heurística de ergonomia: o backend continua sendo quem valida
 * (RF-017, RF-098). As regras espelham o `CreateProfessionalDto`
 * (nome 1–150, duração inteira de 5 a 240 minutos) para que um `400`
 * do servidor seja raro — e, quando vier, a frase do servidor em
 * inglês não chegue à tela (RF-092).
 *
 * Mensagens sempre em pt-BR (RF-092, RF-096).
 */

export interface ProfessionalInput {
  name: string
  /** Valor do campo de duração; vazio enquanto nada foi digitado. */
  duration: string
  /** Valor do campo de conta; vazio = nada escolhido ainda. */
  userId: string
}

export interface ProfessionalErrors {
  name?: string
  duration?: string
  userId?: string
}

/** Valor do campo de conta quando o profissional ficará sem login. */
export const NO_ACCOUNT = 'none'

// MIN = 5, MAX = 240 no backend (`CreateProfessionalDto`).
export const DURATION_MIN = 5
export const DURATION_MAX = 240

export function validateProfessional(input: ProfessionalInput): ProfessionalErrors {
  const errors: ProfessionalErrors = {}

  const name = input.name.trim()
  if (name.length === 0) {
    errors.name = 'Informe o nome do profissional.'
  } else if (name.length > 150) {
    errors.name = 'O nome deve ter no máximo 150 caracteres.'
  }

  // Com `type="number"` o navegador devolve `''` para o que não é
  // número, então "vazio" e "lixo digitado" são o mesmo caso aqui.
  const raw = input.duration.trim()
  if (raw.length === 0) {
    errors.duration = 'Informe a duração padrão do atendimento.'
  } else {
    const minutes = Number(raw)
    if (!Number.isInteger(minutes) || minutes < DURATION_MIN || minutes > DURATION_MAX) {
      errors.duration = `A duração deve ser um número inteiro entre ${DURATION_MIN} e ${DURATION_MAX} minutos.`
    }
  }

  // Escolha obrigatória: o vínculo é de uma só vez (não existe edição),
  // então sair com o campo intocado seria decidir por omissão.
  if (input.userId.length === 0) {
    errors.userId = 'Selecione uma conta ou escolha "Sem conta de acesso".'
  }

  return errors
}

export function hasProfessionalErrors(errors: ProfessionalErrors): boolean {
  return (
    errors.name !== undefined ||
    errors.duration !== undefined ||
    errors.userId !== undefined
  )
}
