import {
  REQUEST_TIMEOUT_MS,
  US_STATES,
  isKnownState,
  stateName,
} from '../domain/catalog'
import type { FetchLike } from './directory'

export interface StateOption {
  code: string
  name: string
  count?: number
}

export interface FetchFacetsOptions {
  apiBaseUrl: string
  signal?: AbortSignal
  fetchImpl?: FetchLike
  timeoutMs?: number
}

export const FALLBACK_STATE_OPTIONS: ReadonlyArray<StateOption> = US_STATES.map(({ code, name }) => ({
  code,
  name,
}))

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

export function parseStateFacets(value: unknown): StateOption[] | null {
  if (!isRecord(value)) return null

  let collection: unknown
  if ('states' in value) {
    collection = value.states
  } else if (isRecord(value.data) && 'states' in value.data) {
    collection = value.data.states
  } else {
    return null
  }

  const options = new Map<string, StateOption>()

  if (Array.isArray(collection)) {
    for (const raw of collection) {
      if (typeof raw === 'string') {
        if (isKnownState(raw) && !options.has(raw)) {
          options.set(raw, { code: raw, name: stateName(raw) ?? raw })
        }
        continue
      }
      if (!isRecord(raw)) continue

      const code = typeof raw.value === 'string' ? raw.value : typeof raw.code === 'string' ? raw.code : ''
      if (!isKnownState(code)) continue

      const label =
        (typeof raw.label === 'string' && raw.label.trim()) ||
        (typeof raw.name === 'string' && raw.name.trim()) ||
        stateName(code) ||
        code
      const count = isNonNegativeInteger(raw.count) ? raw.count : undefined
      if (!options.has(code)) {
        options.set(code, count === undefined ? { code, name: label } : { code, name: label, count })
      }
    }
  } else if (isRecord(collection)) {
    for (const [code, rawCount] of Object.entries(collection)) {
      if (isKnownState(code) && isNonNegativeInteger(rawCount)) {
        options.set(code, { code, name: stateName(code) ?? code, count: rawCount })
      }
    }
  } else {
    return null
  }

  if (options.size === 0) return null
  return Array.from(options.values()).sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export async function fetchStateFacets(options: FetchFacetsOptions): Promise<StateOption[] | null> {
  const {
    apiBaseUrl,
    signal,
    fetchImpl = fetch,
    timeoutMs = REQUEST_TIMEOUT_MS,
  } = options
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
    const url = `${apiBaseUrl.replace(/\/+$/, '')}/v1/facets`
    const response = await fetchImpl(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    })
    if (!response.ok || timedOut || signal?.aborted) return null
    const payload: unknown = await response.json()
    if (timedOut || signal?.aborted) return null
    return parseStateFacets(payload)
  } catch {
    return null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onExternalAbort)
  }
}
