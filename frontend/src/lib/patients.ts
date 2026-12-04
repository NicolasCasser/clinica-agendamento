/**
 * Pacientes — camada de dados.
 *
 * Contrato: `GET /patients` (`docs/api.md`), RF-027/RF-029 (consulta e
 * pesquisa). A lista vem paginada com 20 registros por página (RNF-014)
 * e ordenada por nome no servidor.
 */
import { ApiError, request, type PageMeta } from './api'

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

export interface PaginatedPatients {
  data: Patient[]
  meta: PageMeta
}

export interface PatientListParams {
  page?: number
  /** Nome ou telefone (o servidor separa os dígitos para a busca telefônica). */
  search?: string
  /** Filtra por estado no servidor (`isActive=true|false`). */
  isActive?: boolean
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

  if (params.isActive !== undefined) {
    query.set('isActive', String(params.isActive))
  }

  return request<PaginatedPatients>(`/patients?${query.toString()}`, { signal })
}

/**
 * Todos os pacientes **ativos**, varrendo as páginas (RNF-014: 20 por
 * página).
 *
 * O formulário de agendamento precisa das opções inteiras de uma vez —
 * só paciente ativo pode ser agendado (RF-057), e o filtro viaja ao
 * servidor em vez de ser escondido depois na interface.
 */
export async function listAllActivePatients(
  signal?: AbortSignal,
): Promise<Patient[]> {
  const all: Patient[] = []

  for (let page = 1; ; page += 1) {
    const result = await listPatients({ page, isActive: true }, signal)
    all.push(...result.data)

    if (page >= result.meta.totalPages) {
      break
    }
  }

  return all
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

export interface CreatePatientInput {
  fullName: string
  /** Pode vir formatado; a formatação é removida aqui (regra do servidor). */
  phone: string
  /** String vazia equivale a ausência — o campo é opcional. */
  email: string
}

export interface PatientCreationResult {
  patient: Patient
  /** Telefone já cadastrado em outro paciente (RF-030). Informativo:
   *  o cadastro não é bloqueado (RF-031). */
  duplicatePhoneWarning: boolean
}

/**
 * Cadastra um paciente (`POST /patients`, RF-026).
 *
 * A duplicidade de telefone é devolvida junto com o próprio `201`: o
 * servidor avisa sem recusar. Quem decide exibir o alerta é a interface.
 */
export async function createPatient(
  input: CreatePatientInput,
): Promise<PatientCreationResult> {
  const email = input.email.trim()

  const data = await request<PatientCreationResult>('/patients', {
    method: 'POST',
    body: {
      fullName: input.fullName.trim(),
      phone: input.phone.replace(/\D/g, ''),
      ...(email.length > 0 ? { email } : {}),
    },
  })

  // Resposta 201 fora do contrato: não dá para considerar criado (RF-098).
  if (typeof data?.patient?.id !== 'string') {
    throw new ApiError('server', [], 201)
  }

  return {
    patient: data.patient,
    duplicatePhoneWarning: data.duplicatePhoneWarning === true,
  }
}

/**
 * Consulta um paciente (`GET /patients/:id`).
 *
 * Usada para recarregar o registro após um conflito de versão (`409`):
 * sem uma fonte nova de `version`, toda nova tentativa falharia.
 */
export async function getPatient(
  id: string,
  signal?: AbortSignal,
): Promise<Patient> {
  const data = await request<Patient>(`/patients/${id}`, { signal })

  // Resposta 200 fora do contrato: não dá para considerar o registro.
  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}

export interface UpdatePatientInput {
  fullName: string
  /** Pode vir formatado; a formatação é removida aqui. */
  phone: string
  /** String vazia ou `null` remove o e-mail — regra do PATCH
   *  (docs/api.md). Mesma convenção do `createPatient`. */
  email: string | null
}

/**
 * Atualiza dados cadastrais (`PATCH /patients/:id`, RF-028).
 *
 * `version` é obrigatório: em conflito o servidor responde `409` com
 * frase pt-BR pronta para exibir. Papéis administrador e recepcionista.
 */
export async function updatePatient(
  id: string,
  input: UpdatePatientInput,
  version: number,
): Promise<Patient> {
  const email = input.email?.trim() ?? ''

  const data = await request<Patient>(`/patients/${id}`, {
    method: 'PATCH',
    body: {
      fullName: input.fullName.trim(),
      phone: input.phone.replace(/\D/g, ''),
      email: email.length > 0 ? email : null,
      version,
    },
  })

  // Resposta 200 fora do contrato: não dá para considerar salvo (RF-098).
  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}

/**
 * Ativa ou inativa um paciente (`PATCH /patients/:id/active`, RF-032).
 *
 * A inativação pode ser recusada com `409` enquanto houver agendamentos
 * futuros `scheduled` (RF-035) — a frase vem do servidor em pt-BR.
 */
export async function setPatientActive(
  id: string,
  isActive: boolean,
  version: number,
): Promise<Patient> {
  const data = await request<Patient>(`/patients/${id}/active`, {
    method: 'PATCH',
    body: { isActive, version },
  })

  if (typeof data?.id !== 'string') {
    throw new ApiError('server', [], 200)
  }

  return data
}
