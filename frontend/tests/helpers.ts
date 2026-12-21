import type { FetchLike } from '../src/api/directory'

export interface RawCreditUnion {
  id: number
  name: string
  charter_code?: string
  membership_field: string
  hq_city: string
  hq_state: string
  total_assets: number
  members_count: number
  avg_rating: number
  ratings_count: number
  languages: string[]
}

export interface RawMeta {
  page: number
  per_page: number
  total: number
  total_pages: number
}

export const SAMPLE_CREDIT_UNIONS: RawCreditUnion[] = [
  {
    id: 101,
    name: 'Harborlight Community Credit Union',
    membership_field: 'Community',
    hq_city: 'Portland',
    hq_state: 'ME',
    total_assets: 1_425_000_000,
    members_count: 86_420,
    avg_rating: 4.6,
    ratings_count: 128,
    languages: ['es', 'vi'],
  },
  {
    id: 102,
    name: 'Acorn & Elm Credit Union',
    membership_field: 'Community',
    hq_city: 'Asheville',
    hq_state: 'NC',
    total_assets: 84_500_000,
    members_count: 9_320,
    avg_rating: 4.3,
    ratings_count: 42,
    languages: [],
  },
  {
    id: 103,
    name: 'Sierra Foothills Credit Union',
    membership_field: 'Employer',
    hq_city: 'Sacramento',
    hq_state: 'CA',
    total_assets: 625_000_000,
    members_count: 41_050,
    avg_rating: 4.1,
    ratings_count: 64,
    languages: ['es', 'pt'],
  },
]

export function rawCreditUnion(
  index: number,
  overrides: Partial<RawCreditUnion> = {},
): RawCreditUnion {
  const suffix = String(index + 1).padStart(3, '0')
  return {
    id: 500 + index,
    name: `Cedar & Coast Credit Union ${suffix}`,
    charter_code: `MOCK-${500 + index}`,
    membership_field: 'Community',
    hq_city: 'Portland',
    hq_state: 'OR',
    total_assets: 250_000_000 + index * 1_000_000,
    members_count: 12_000 + index * 250,
    avg_rating: 4.2,
    ratings_count: 37 + index,
    languages: ['es'],
    ...overrides,
  }
}

export function rawCreditUnions(count: number, start = 0): RawCreditUnion[] {
  return Array.from({ length: count }, (_, index) => rawCreditUnion(start + index))
}

export function makeMeta(overrides: Partial<RawMeta> = {}): RawMeta {
  const page = overrides.page ?? 1
  const perPage = overrides.per_page ?? 9
  const total = overrides.total ?? 0
  const totalPages = total === 0 ? 0 : Math.ceil(total / perPage)
  return {
    page,
    per_page: perPage,
    total,
    total_pages: overrides.total_pages ?? totalPages,
  }
}

export function directoryPayload(items: RawCreditUnion[], meta: Partial<RawMeta> = {}) {
  const total = meta.total ?? items.length
  return {
    data: items,
    meta: makeMeta({ ...meta, total }),
  }
}

export function facetsPayload(
  states: ReadonlyArray<{ value: string; label: string; count: number }> = [
    { value: 'ME', label: 'Maine', count: 4 },
    { value: 'CA', label: 'California', count: 18 },
  ],
) {
  return {
    data: {
      states,
      languages: [],
      product_categories: [],
      membership_fields: [],
    },
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export interface FetchMockRoutes {
  directory?: (url: URL, init?: RequestInit, call?: number) => Response | Promise<Response>
  facets?: (url: URL, init?: RequestInit, call?: number) => Response | Promise<Response>
}

export interface FetchMock {
  fetchImpl: FetchLike
  calls: URL[]
  directoryCalls: URL[]
  facetsCalls: URL[]
}

export function createFetchMock(routes: FetchMockRoutes): FetchMock {
  const calls: URL[] = []
  const directoryCalls: URL[] = []
  const facetsCalls: URL[] = []

  const fetchImpl: FetchLike = async (input, init) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const url = new URL(rawUrl, 'http://localhost')
    calls.push(url)

    if (url.pathname.endsWith('/v1/facets')) {
      facetsCalls.push(url)
      if (!routes.facets) throw new Error(`Unexpected facets request: ${url.href}`)
      return routes.facets(url, init, facetsCalls.length)
    }
    if (url.pathname.endsWith('/v1/credit-unions')) {
      directoryCalls.push(url)
      if (!routes.directory) throw new Error(`Unexpected directory request: ${url.href}`)
      return routes.directory(url, init, directoryCalls.length)
    }
    throw new Error(`Unexpected request: ${url.href}`)
  }

  return { fetchImpl, calls, directoryCalls, facetsCalls }
}

export interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

export function abortable<T>(promise: Promise<T>, signal?: AbortSignal | null): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'))
      return
    }
    const onAbort = () => reject(new DOMException('The operation was aborted.', 'AbortError'))
    signal?.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal?.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (error: unknown) => {
        signal?.removeEventListener('abort', onAbort)
        reject(error)
      },
    )
  })
}

export function setTestUrl(path = '/'): void {
  window.history.replaceState(null, '', path)
}
