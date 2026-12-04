/**
 * Profissionais — camada de dados.
 *
 * Contratos: `GET /professionals`, `GET /professionals/:id`,
 * `POST /professionals` e `PATCH /professionals/:id` (`docs/api.md`).
 * O cadastro e a manutenção exigem papel `administrator` (RF-017,
 * RF-018); a lista é aberta a qualquer sessão autenticada.
 */
import { ApiError, request, type PageMeta } from './api'
import { listUsers, type UserAccount } from './users'

/** Um registro de `ProfessionalResponse`. */
export interface Professional {
  id: string
  /** Conta vinculada, ou `null`. Só muda no cadastro (ver abaixo). */
  userId: string | null
  name: string
  /** Duração padrão do atendimento, em minutos (RF-019). */
  defaultAppointmentDurationMinutes: number
  isActive: boolean
  version: number
  createdAt: string
  updatedAt: string
}

export interface PaginatedProfessionals {
  data: Professional[]
  meta: PageMeta
}

export interface ProfessionalListParams {
  page?: number
  /** Pesquisa por nome no servidor (`ILIKE`), até 150 caracteres. */
  search?: string
  /** Filtra por estado no servidor (`isActive=true|false`). */
  isActive?: boolean
}

/**
 * Lista/pesquisa profissionais (`GET /professionals`), ordenados por
 * nome no servidor e paginados de 20 em 20 (RNF-014).
 */
export async function listProfessionals(
  params: ProfessionalListParams = {},
  signal?: AbortSignal,
): Promise<PaginatedProfessionals> {
  const query = new URLSearchParams()
  query.set('page', String(Math.max(1, params.page ?? 1)))

  const search = params.search?.trim()
  if (search) {
    // 150 é o limite do DTO no servidor; cortar aqui evita 400 por excesso.
    query.set('search', search.slice(0, 150))
  }

  if (params.isActive !== undefined) {
    query.set('isActive', String(params.isActive))
  }

  return request<PaginatedProfessionals>(`/professionals?${query.toString()}`, {
    signal,
  })
}

/**
 * Todos os profissionais, varrendo as páginas (RNF-014: 20 por página).
 *
 * Usado pelo filtro de profissional da agenda, que precisa das opções
 * inteiras de uma vez — numa clínica são uma ou duas páginas, e o
 * `page` sempre avança enquanto `totalPages` vem do servidor.
 */
export async function listAllProfessionals(
  params: ProfessionalListParams = {},
  signal?: AbortSignal,
): Promise<Professional[]> {
  const all: Professional[] = []

  for (let page = 1; ; page += 1) {
    const result = await listProfessionals({ ...params, page }, signal)
    all.push(...result.data)

    if (page >= result.meta.totalPages) {
      break
    }
  }

  return all
}

export interface CreateProfessionalInput {
  name: string
  defaultAppointmentDurationMinutes: number
  /** Conta com papel `professional` ainda não vinculada. Omitida = sem conta. */
  userId?: string | null
}

/**
 * Cadastra um profissional (`POST /professionals`, RF-017).
 *
 * **O vínculo de conta só existe aqui.** O `PATCH` do profissional aceita
 * nome e duração, nunca `userId` — então um registro criado sem conta
 * nunca ganha conta depois (RF-005/RF-022). Isso é o que torna o campo
 * de conta uma escolha de uma só vez na interface.
 *
 * Erros do servidor, todos em pt-BR: `400` se a conta não existir ou não
 * tiver papel `professional`, `409` se ela já estiver vinculada.
 */
export async function createProfessional(
  input: CreateProfessionalInput,
): Promise<Professional> {
  const data = await request<Professional>('/professionals', {
    method: 'POST',
    body: {
      name: input.name.trim(),
      defaultAppointmentDurationMinutes: input.defaultAppointmentDurationMinutes,
      // Documentado como "UUID ou `null`": `null` deixa sem conta e o
      // servidor grava `userId = null` — mesmo que omitir o campo.
      userId: input.userId ?? null,
    },
  })

  // Resposta 201 fora do contrato: não dá para considerar criado (RF-098).
  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 201)
  }

  return data
}

export interface UpdateProfessionalInput {
  name: string
  defaultAppointmentDurationMinutes: number
  /** Versão atual do registro — exigida pelo servidor (`409` se velha). */
  version: number
}

/**
 * Consulta um profissional (`GET /professionals/:id`), autenticado.
 * Usada pela edição: os campos só aparecem com o que o servidor
 * devolveu, nunca com valores adivinhados.
 */
export function getProfessional(
  id: string,
  signal?: AbortSignal,
): Promise<Professional> {
  return request<Professional>(`/professionals/${id}`, { signal })
}

/**
 * Atualiza nome e/ou duração (`PATCH /professionals/:id`, RF-018).
 *
 * O corpo **não** aceita `userId` — o vínculo de conta é imutável depois
 * do cadastro (RF-022). `version` vai sempre: `409` significa que o
 * registro mudou desde a leitura, e a tela recarrega em vez de reenviar.
 */
export async function updateProfessional(
  id: string,
  input: UpdateProfessionalInput,
): Promise<Professional> {
  const data = await request<Professional>(`/professionals/${id}`, {
    method: 'PATCH',
    body: {
      name: input.name.trim(),
      defaultAppointmentDurationMinutes: input.defaultAppointmentDurationMinutes,
      version: input.version,
    },
  })

  // Resposta fora do contrato: não dá para considerar salvo (RF-098).
  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}

/**
 * Ativa ou desativa um profissional (`PATCH /professionals/:id/active`,
 * RF-020). Papel `administrator`.
 *
 * `version` vai sempre, como no `PATCH` do registro: `409` significa ou
 * que o registro mudou desde a leitura ou que há agendamentos futuros
 * `agendado` (RF-024) — em ambos a frase do servidor, em pt-BR com a
 * contagem, é o que a tela exibe.
 */
export async function setProfessionalActive(
  id: string,
  isActive: boolean,
  version: number,
): Promise<Professional> {
  const data = await request<Professional>(`/professionals/${id}/active`, {
    method: 'PATCH',
    body: { isActive, version },
  })

  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}

/**
 * Contas com papel `professional` que ainda podem ser vinculadas.
 *
 * `GET /users` devolve as contas sem dizer se já estão vinculadas, e não
 * existe filtro por conta em `GET /professionals` — a lista inteira de
 * profissionais é varrida para montar o conjunto dos `userId` ocupados.
 * Numa clínica são uma ou duas páginas; o custo só existe ao abrir o
 * formulário de cadastro.
 *
 * Filtrar aqui evita oferecer uma opção que o servidor recusaria com
 * `409` — e o `409` diria apenas que a conta já está em uso, sem dizer
 * em qual profissional.
 */
export async function listLinkableAccounts(
  signal?: AbortSignal,
): Promise<UserAccount[]> {
  const accounts = await listUsers(signal)
  const candidates = accounts.filter((account) => account.role === 'professional')

  if (candidates.length === 0) {
    return []
  }

  const linked = new Set<string>()

  // `page` sempre avança e `totalPages` vem do servidor a cada volta,
  // então o laço termina.
  for (let page = 1; ; page += 1) {
    const result = await listProfessionals({ page }, signal)

    for (const professional of result.data) {
      if (professional.userId) {
        linked.add(professional.userId)
      }
    }

    if (page >= result.meta.totalPages) {
      break
    }
  }

  return candidates.filter((account) => !linked.has(account.id))
}
