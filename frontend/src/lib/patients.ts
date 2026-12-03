/**
 * Pacientes — camada de dados.
 *
 * Contrato: `GET /patients` (`docs/api.md`), RF-027/RF-029 (consulta e
 * pesquisa). A lista vem paginada com 20 registros por página (RNF-014)
 * e ordenada por nome no servidor.
 */
import { request } from './api'

/** Um registro de `PatientResponse`. */
export interface Patient {
  id: string
  fullName: string
  /** Dígitos, sem formatação — a apresentação é feita por `formatPhone`. */
  phone: string
  email: string | null
  isActive: boolean
  version: number
  createdAt: string
  updatedAt: string
}

/** `meta` do envelope paginado. */
export interface PageMeta {
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface PaginatedPatients {
  data: Patient[]
  meta: PageMeta
}

export interface PatientListParams {
  page?: number
  /** Nome ou telefone (o servidor separa os dígitos para a busca telefônica). */
  search?: string
}

/**
 * Lista/pesquisa pacientes (`GET /patients`).
 *
 * Papéis administrador e recepcionista; o profissional recebe 403 do
 * servidor (RF-037) — a interface apenas não oferece o acesso (RF-004).
 */
export async function listPatients(
  params: PatientListParams = {},
  signal?: AbortSignal,
): Promise<PaginatedPatients> {
  const query = new URLSearchParams()
  query.set('page', String(Math.max(1, params.page ?? 1)))

  const search = params.search?.trim()
  if (search) {
    // 150 é o limite do DTO no servidor; cortar aqui evita 400 por excesso.
    query.set('search', search.slice(0, 150))
  }

  return request<PaginatedPatients>(`/patients?${query.toString()}`, { signal })
}

/**
 * Telefone armazenado como dígitos → apresentação pt-BR.
 * Tamanhos fora de 10/11 dígitos são devolvidos como estão (não mascara
 * um dado que veio fora do padrão).
 */
export function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')

  if (digits.length === 11) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }

  return raw
}
