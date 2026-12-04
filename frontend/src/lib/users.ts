/**
 * Contas de usuário — camada de dados.
 *
 * Contratos: `GET /users`, `POST /users`, `POST /users/:id/reset-password`
 * e `PATCH /users/:id/active` (`docs/api.md`). Todas as rotas exigem papel
 * `administrator` (RF-003): a interface apenas não oferece o acesso aos
 * demais papéis (RF-004) — quem decide é sempre o servidor.
 */
import { ApiError, request } from './api'
import type { UserRole } from './auth'

/** Um registro de `UserResponse`. */
export interface UserAccount {
  id: string
  name: string
  email: string
  role: UserRole
  isActive: boolean
  /** Conta criada ou com senha redefinida e ainda não trocada (RF-013). */
  mustChangePassword: boolean
}

/**
 * Lista as contas (`GET /users`), ordenadas por nome no servidor.
 *
 * Ao contrário dos pacientes, a rota devolve um array simples — sem
 * paginação nem pesquisa. O número de contas de uma clínica não é "lista
 * longa" (RNF-014); se um dia for, a paginação entra no servidor, não
 * aqui.
 */
export async function listUsers(signal?: AbortSignal): Promise<UserAccount[]> {
  const data = await request<UserAccount[]>('/users', { signal })

  // Resposta 200 fora do contrato: não dá para apresentar como lista.
  if (!Array.isArray(data)) {
    throw new ApiError('server', [], 200)
  }

  return data
}

export interface CreateUserInput {
  name: string
  email: string
  /** 8 a 72 caracteres — `PASSWORD_MIN_LENGTH`/`MAX` no servidor. */
  password: string
  role: UserRole
}

/**
 * Cria uma conta (`POST /users`, RF-003).
 *
 * A conta nasce ativa e com `mustChangePassword = true`: a senha enviada
 * é de uso único e será trocada no primeiro acesso (RF-013). Por isso a
 * interface trata o campo como senha temporária.
 *
 * E-mail já cadastrado responde `409` com frase pt-BR pronta para exibir.
 */
export async function createUser(input: CreateUserInput): Promise<UserAccount> {
  const data = await request<UserAccount>('/users', {
    method: 'POST',
    body: {
      name: input.name.trim(),
      email: input.email.trim(),
      password: input.password,
      role: input.role,
    },
  })

  // Resposta 201 fora do contrato: não dá para considerar criada (RF-098).
  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 201)
  }

  return data
}

/**
 * Ativa ou desativa uma conta (`PATCH /users/:id/active`, RF-006/RF-007).
 *
 * Ao desativar, o servidor encerra todas as sessões da conta (RF-009) e
 * grava a auditoria — por isso a interface confirma antes. Não há
 * `version` nesta rota: sem versão não há conflito, e o `409` de paciente
 * não se aplica aqui.
 */
export async function setUserActive(
  id: string,
  isActive: boolean,
): Promise<UserAccount> {
  const data = await request<UserAccount>(`/users/${id}/active`, {
    method: 'PATCH',
    body: { isActive },
  })

  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}

/**
 * Redefine a senha com uma temporária (`POST /users/:id/reset-password`,
 * RF-012) e marca a troca obrigatória no primeiro acesso (RF-013).
 *
 * Resposta `204` sem corpo: o próprio status é a confirmação (RF-098),
 * não há dado a conferir.
 */
export async function resetUserPassword(
  id: string,
  temporaryPassword: string,
): Promise<void> {
  await request<void>(`/users/${id}/reset-password`, {
    method: 'POST',
    body: { temporaryPassword },
  })
}
