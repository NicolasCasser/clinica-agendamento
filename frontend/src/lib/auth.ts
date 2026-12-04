import { ApiError, request, setAccessToken } from './api'

/**
 * Autenticação e sessão do ConsultaFácil.
 *
 * Contratos: `POST /auth/login`, `POST /auth/logout` e `GET /auth/me`
 * (`docs/api.md`). O token vive só em memória nesta etapa.
 */

/** Valores conforme a API — identificadores técnicos em inglês (AGENTS.md §4). */
export type UserRole = 'administrator' | 'receptionist' | 'professional'

export interface SessionUser {
  id: string
  name: string
  email: string
  role: UserRole
  isActive: boolean
  mustChangePassword: boolean
}

/** Papel exibido ao usuário (RF-093, RF-092). */
export const ROLE_LABELS: Record<UserRole, string> = {
  administrator: 'Administrador',
  receptionist: 'Recepcionista',
  professional: 'Profissional',
}

interface LoginResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
  user: SessionUser
}

/**
 * Autentica. Qualquer falha (401, rede, conflito) é `ApiError` e o token
 * anterior permanece intacto — o formulário pode ser reenviado à mão
 * (RF-099) sem que a interface finja sucesso (RF-098).
 */
export async function login(
  email: string,
  password: string,
): Promise<SessionUser> {
  const data = await request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: { email, password },
    token: null,
  })

  if (typeof data?.accessToken !== 'string' || data.accessToken.length === 0) {
    // Resposta 200 fora do contrato: não dá para considerar autenticado.
    throw new ApiError('server', [], 200)
  }

  setAccessToken(data.accessToken)
  return data.user
}

/**
 * Encerra a sessão no servidor.
 *
 * O token só é apagado depois da confirmação: em falha de comunicação o
 * usuário continua autenticado e pode tentar de novo (RF-099). Um 401
 * significa que o servidor respondeu dizendo que a sessão já não vale —
 * nesse caso limpa localmente e conclui.
 */
export async function logout(): Promise<void> {
  try {
    await request<void>('/auth/logout', { method: 'POST' })
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthorized') {
      setAccessToken(null)
      return
    }
    throw error
  }

  setAccessToken(null)
}

/** Recupera o usuário da sessão atual (`GET /auth/me`). */
export async function getCurrentUser(): Promise<SessionUser> {
  return request<SessionUser>('/auth/me')
}

/**
 * Altera a senha do usuário autenticado (`POST /auth/change-password`).
 *
 * Resposta `204` sem corpo: o próprio status é a confirmação (RF-098),
 * não há dado a conferir. Segundo o contrato o servidor atualiza a senha
 * e `mustChangePassword`, então quem chama pode liberar a área interna
 * (RF-013) sem nova consulta.
 *
 * Disponível a todo papel autenticado (RF-015) — inclusive com a troca
 * obrigatória pendente, que é justamente o caso em que a rota é a única
 * permitida.
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  await request<void>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  })
}
