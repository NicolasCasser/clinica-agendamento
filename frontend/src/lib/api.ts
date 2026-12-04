/**
 * Cliente HTTP da API ConsultaFácil.
 *
 * Contratos de referência: `docs/api.md` (envelope de erro único) e
 * `docs/requisitos.md` RF-096–RF-099, RNF-008–RNF-012.
 *
 * Princípios aplicados aqui:
 * - RF-098: nada é devolvido como sucesso sem resposta do servidor.
 * - RF-096/RNF-008: o que sai deste arquivo já está em português e sem
 *   detalhe técnico interno; a interface pode exibir direto.
 * - RNF-009/RF-097: rede fora do ar vira `ApiError` de tipo `unavailable`,
 *   nunca exceção genérica nem falha silenciosa.
 */

const API_BASE = '/api'

export type ApiErrorKind =
  /** Sem resposta do servidor: rede, origem ou proxy indisponível. */
  | 'unavailable'
  /** 401: credenciais, token ou sessão. */
  | 'unauthorized'
  /** 403: papel sem permissão ou troca de senha pendente. */
  | 'forbidden'
  /** 400/422: dados inválidos. */
  | 'validation'
  /** 404: recurso inexistente. */
  | 'not-found'
  /** 409: conflito de unicidade, versão, sobreposição ou transição. */
  | 'conflict'
  /** 5xx: o servidor respondeu, mas não processou. */
  | 'server'
  /** Qualquer outra falha não classificada. */
  | 'unknown'

/** Mensagens de reserva. Sempre compreensíveis, nunca técnicas (RF-096). */
const FALLBACK_MESSAGES: Record<ApiErrorKind, string> = {
  unavailable:
    'Não foi possível confirmar a operação. Verifique a conexão com o servidor e tente novamente.',
  unauthorized: 'Credenciais ou sessão inválidas. Entre novamente.',
  forbidden: 'Você não tem permissão para realizar esta operação.',
  validation: 'Verifique os dados informados e tente novamente.',
  'not-found': 'Registro não encontrado.',
  conflict: 'A operação conflita com um registro já existente.',
  server: 'O servidor não pôde processar a solicitação. Tente novamente.',
  unknown: 'Não foi possível confirmar a operação.',
}

export interface ApiErrorOptions {
  cause?: unknown
}

/**
 * Erro pronto para exibição. `messages` é a lista de frases que a interface
 * deve mostrar — já em pt-BR e já segura para o usuário.
 */
export class ApiError extends Error {
  readonly kind: ApiErrorKind
  /** Status HTTP, ou `null` quando a requisição nem chegou ao servidor. */
  readonly status: number | null
  readonly messages: string[]

  constructor(
    kind: ApiErrorKind,
    messages: string[],
    status: number | null = null,
    options?: ApiErrorOptions,
  ) {
    const safeMessages = messages.length > 0 ? messages : [FALLBACK_MESSAGES[kind]]

    super(safeMessages[0], options)

    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.messages = safeMessages
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError
}

/** Frase única para exibir quando só cabe uma (toast, banner de erro). */
export function toUserMessage(value: unknown): string {
  if (isApiError(value)) {
    return value.messages[0]
  }
  return FALLBACK_MESSAGES.unknown
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** `meta` do envelope paginado de listas (`docs/api.md`, RNF-014). */
export interface PageMeta {
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface RequestOptions {
  method?: HttpMethod
  body?: unknown
  /** `null` força uma requisição anônima (login), ignorando a sessão. */
  token?: string | null
  signal?: AbortSignal
}

/* -----------------------------------------------------------------------
   Sessão em memória

   O token não é gravado em localStorage/sessionStorage: o MVP não tem
   persistência de sessão entre recargas (RNF-013 proíbe armazenamento
   local persistente de formulários; manter token só em memória mantém a
   decisão conservadora até a etapa de sessão ser definida).
   ----------------------------------------------------------------------- */

let accessToken: string | null = null

export function setAccessToken(token: string | null): void {
  accessToken = token
}

export function getAccessToken(): string | null {
  return accessToken
}

/* -----------------------------------------------------------------------
   Requisição
   ----------------------------------------------------------------------- */

type ErrorEnvelope = {
  message?: string | string[]
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 400 || status === 422) return 'validation'
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  if (status === 409) return 'conflict'
  if (status === 502 || status === 503 || status === 504) return 'unavailable'
  if (status >= 500) return 'server'
  return 'unknown'
}

function readEnvelope(payload: unknown): ErrorEnvelope {
  if (typeof payload !== 'object' || payload === null) {
    return {}
  }

  const candidate = payload as { message?: unknown }

  if (typeof candidate.message === 'string') {
    return { message: candidate.message }
  }

  if (
    Array.isArray(candidate.message) &&
    candidate.message.every((item) => typeof item === 'string')
  ) {
    return { message: candidate.message }
  }

  return {}
}

function toApiError(status: number, payload: unknown): ApiError {
  const kind = kindForStatus(status)

  // O status já diz o que o usuário precisa saber; a mensagem interna do
  // servidor pode conter detalhe técnico (RF-096, RNF-008).
  if (kind === 'unavailable' || kind === 'server') {
    return new ApiError(kind, [], status)
  }

  const { message } = readEnvelope(payload)

  // Lista de validação vem do class-validator em inglês e exporia texto fora
  // do padrão da interface (RF-092). A validação de campos é feita em
  // português na camada de interface; aqui fica a frase de rodapé.
  if (typeof message === 'string' && message.trim().length > 0) {
    return new ApiError(kind, [message], status)
  }

  return new ApiError(kind, [], status)
}

async function readPayload(response: Response): Promise<unknown> {
  const contentType = response.headers.get('Content-Type') ?? ''

  if (!contentType.includes('application/json')) {
    // Página de erro de proxy ou corpo vazio: nunca exibir ao usuário.
    return undefined
  }

  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/**
 * Executa uma chamada à API e devolve o corpo em JSON.
 *
 * Lança `ApiError` sempre — nunca rejeição sem classe — para que a interface
 * consiga distinguir "o servidor disse que não" de "não cheguei no servidor".
 * Abortos do chamador (`signal`) são repassados sem conversão.
 */
export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, token = accessToken, signal } = options

  const headers = new Headers({ Accept: 'application/json' })
  if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  let response: Response

  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      throw cause
    }
    // Sem resposta: rede, backend parado ou origem bloqueada (RNF-009).
    throw new ApiError('unavailable', [], null, { cause })
  }

  if (response.status === 204 || response.status === 205) {
    return undefined as T
  }

  const payload = await readPayload(response)

  if (!response.ok) {
    throw toApiError(response.status, payload)
  }

  if (payload === undefined) {
    // 2xx sem JSON: contrato violado, não é sucesso utilizável (RF-098).
    throw new ApiError('server', [], response.status)
  }

  return payload as T
}
