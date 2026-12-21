import {
  ASSET_TIERS,
  MAX_PAGE,
  PAGE_SIZE,
  REQUEST_TIMEOUT_MS,
  SEARCH_MAX_LENGTH,
  type DirectoryState,
} from '../domain/catalog'

export interface CreditUnion {
  id: string
  name: string
  city: string
  state: string
  totalAssets: number
  members: number
  avgRating: number
  ratingsCount: number
  membershipField: string
  languages: string[]
}

export interface DirectoryMeta {
  page: number
  per_page: number
  total: number
  total_pages: number
}

export interface DirectoryResponse {
  data: CreditUnion[]
  meta: DirectoryMeta
}

export type DirectoryErrorKind = 'http' | 'network' | 'timeout' | 'invalid-response'

export class DirectoryRequestError extends Error {
  readonly kind: DirectoryErrorKind
  readonly status?: number

  constructor(kind: DirectoryErrorKind, message: string, status?: number, cause?: unknown) {
    super(message, { cause })
    this.name = 'DirectoryRequestError'
    this.kind = kind
    this.status = status
  }
}

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>

export interface FetchDirectoryOptions {
  apiBaseUrl: string
  signal?: AbortSignal
  fetchImpl?: FetchLike
  timeoutMs?: number
}

type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

function isPositiveInteger(value: unknown): value is number {
  return isNonNegativeInteger(value) && value >= 1
}

function normalizeSearch(value: string): string {
  return Array.from(value.trim()).slice(0, SEARCH_MAX_LENGTH).join('')
}

export function buildDirectoryUrl(apiBaseUrl: string, state: DirectoryState): string {
  const params = new URLSearchParams()
  const search = normalizeSearch(state.search)
  const tier = ASSET_TIERS.find((option) => option.value === state.assets)
  const page = Math.min(Math.max(1, Math.trunc(state.page) || 1), MAX_PAGE)

  if (search) params.set('q', search)
  if (state.state) params.set('state', state.state)
  if (tier?.minAssets !== undefined) params.set('min_assets', String(tier.minAssets))
  if (tier?.maxAssets !== undefined) params.set('max_assets', String(tier.maxAssets))
  params.set('sort', 'name')
  params.set('page', String(page))
  params.set('per_page', String(PAGE_SIZE))

  const base = apiBaseUrl.replace(/\/+$/, '')
  return `${base}/v1/credit-unions?${params.toString()}`
}

export function parseCreditUnion(raw: unknown): CreditUnion | null {
  if (!isRecord(raw)) return null
  if (typeof raw.id !== 'number' || !Number.isSafeInteger(raw.id) || raw.id <= 0) return null
  if (
    !isNonEmptyString(raw.name) ||
    !isNonEmptyString(raw.hq_city) ||
    typeof raw.hq_state !== 'string' ||
    !/^[A-Z]{2}$/.test(raw.hq_state)
  ) {
    return null
  }
  if (!isNonNegativeInteger(raw.total_assets) || !isNonNegativeInteger(raw.members_count)) return null
  if (
    typeof raw.avg_rating !== 'number' ||
    !Number.isFinite(raw.avg_rating) ||
    raw.avg_rating < 0 ||
    raw.avg_rating > 5
  ) {
    return null
  }
  if (!isNonNegativeInteger(raw.ratings_count) || !isNonEmptyString(raw.membership_field)) return null
  if (!Array.isArray(raw.languages) || !raw.languages.every((code) => typeof code === 'string')) {
    return null
  }

  return {
    id: String(raw.id),
    name: raw.name,
    city: raw.hq_city,
    state: raw.hq_state,
    totalAssets: raw.total_assets,
    members: raw.members_count,
    avgRating: raw.avg_rating,
    ratingsCount: raw.ratings_count,
    membershipField: raw.membership_field.trim(),
    languages: [...raw.languages],
  }
}

export function parseDirectoryResponse(
  value: unknown,
  expected: { page: number; perPage: number },
): DirectoryResponse | null {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.meta)) return null

  const { page, per_page, total, total_pages } = value.meta
  if (
    !isPositiveInteger(page) ||
    !isPositiveInteger(per_page) ||
    !isNonNegativeInteger(total) ||
    !isNonNegativeInteger(total_pages)
  ) {
    return null
  }
  if (page !== expected.page || per_page !== expected.perPage) return null

  const calculatedPages = total === 0 ? 0 : Math.ceil(total / per_page)
  if (total_pages !== calculatedPages) return null

  const expectedCount =
    total === 0 || page > total_pages
      ? 0
      : Math.min(per_page, total - (page - 1) * per_page)
  if (value.data.length !== expectedCount) return null

  const items: CreditUnion[] = []
  for (const raw of value.data) {
    const item = parseCreditUnion(raw)
    if (!item) return null
    items.push(item)
  }

  return {
    data: items,
    meta: { page, per_page, total, total_pages },
  }
}

export async function fetchDirectory(
  state: DirectoryState,
  options: FetchDirectoryOptions,
): Promise<DirectoryResponse> {
  const {
    apiBaseUrl,
    signal,
    fetchImpl = fetch,
    timeoutMs = REQUEST_TIMEOUT_MS,
  } = options
  const url = buildDirectoryUrl(apiBaseUrl, state)
  const controller = new AbortController()
  let timedOut = false

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const onExternalAbort = () => controller.abort()
  if (signal?.aborted) {
    controller.abort()
  } else {
    signal?.addEventListener('abort', onExternalAbort, { once: true })
  }

  try {
    let response: Response
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      })
    } catch (error) {
      if (timedOut) throw new DirectoryRequestError('timeout', 'The directory request timed out.')
      if (signal?.aborted) throw error
      throw new DirectoryRequestError(
        'network',
        'The directory request could not be completed.',
        undefined,
        error,
      )
    }

    if (!response.ok) {
      throw new DirectoryRequestError(
        'http',
        `The directory request failed with status ${response.status}.`,
        response.status,
      )
    }

    let payload: unknown
    try {
      payload = await response.json()
    } catch (error) {
      if (timedOut) throw new DirectoryRequestError('timeout', 'The directory request timed out.')
      if (signal?.aborted) throw error
      throw new DirectoryRequestError(
        'invalid-response',
        'The directory response was not valid JSON.',
        undefined,
        error,
      )
    }

    if (timedOut) throw new DirectoryRequestError('timeout', 'The directory request timed out.')
    if (signal?.aborted) throw new DOMException('The request was aborted.', 'AbortError')

    const parsed = parseDirectoryResponse(payload, { page: state.page, perPage: PAGE_SIZE })
    if (!parsed) {
      throw new DirectoryRequestError('invalid-response', 'The directory response did not match the contract.')
    }
    return parsed
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onExternalAbort)
  }
}
