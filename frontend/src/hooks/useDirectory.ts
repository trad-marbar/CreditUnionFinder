import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchDirectory,
  type DirectoryResponse,
  type FetchLike,
} from '../api/directory'
import {
  DEFAULT_STATE,
  REQUEST_TIMEOUT_MS,
  SEARCH_DEBOUNCE_MS,
  type DirectoryFilters,
  type DirectoryState,
} from '../domain/catalog'
import {
  clampSearchInput,
  parseDirectoryState,
  serializeDirectoryState,
} from '../domain/url-state'

export type DirectoryStatus = 'loading' | 'success' | 'error'

export interface UseDirectoryOptions {
  apiBaseUrl: string
  fetchImpl?: FetchLike
  debounceMs?: number
  timeoutMs?: number
}

export interface DirectoryController {
  state: DirectoryState
  status: DirectoryStatus
  data: DirectoryResponse | null
  error: unknown
  updateFilters: (patch: Partial<DirectoryFilters>) => void
  clearFilters: () => void
  setPage: (page: number) => void
  retry: () => void
}

type SettledResult =
  | { key: string; outcome: 'success'; data: DirectoryResponse }
  | { key: string; outcome: 'error'; error: unknown }

export function useDirectory(options: UseDirectoryOptions): DirectoryController {
  const {
    apiBaseUrl,
    fetchImpl,
    debounceMs = SEARCH_DEBOUNCE_MS,
    timeoutMs = REQUEST_TIMEOUT_MS,
  } = options

  const [state, setState] = useState<DirectoryState>(() =>
    parseDirectoryState(window.location.search),
  )
  const [requestState, setRequestState] = useState<DirectoryState>(state)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<SettledResult | null>(null)
  const lastSentRef = useRef(state.search.trim())
  const abortRef = useRef<AbortController | null>(null)
  const requestKey = `${serializeDirectoryState(requestState)}#${attempt}`
  const settled = result?.key === requestKey ? result : null
  const status: DirectoryStatus = settled ? (settled.outcome === 'error' ? 'error' : 'success') : 'loading'
  const data = settled?.outcome === 'success' ? settled.data : null
  const error = settled?.outcome === 'error' ? settled.error : null

  useEffect(() => {
    const query = serializeDirectoryState(state)
    const { pathname, hash } = window.location
    window.history.replaceState(null, '', `${pathname}${query ? `?${query}` : ''}${hash}`)
  }, [state])

  useEffect(() => {
    abortRef.current?.abort()
    const normalizedSearch = state.search.trim()

    if (normalizedSearch === lastSentRef.current) {
      setRequestState(state)
      return
    }

    const timer = window.setTimeout(() => {
      lastSentRef.current = normalizedSearch
      setRequestState(state)
    }, debounceMs)

    return () => window.clearTimeout(timer)
  }, [state, debounceMs])

  useEffect(() => {
    const controller = new AbortController()
    abortRef.current = controller

    void fetchDirectory(requestState, {
      apiBaseUrl,
      fetchImpl,
      signal: controller.signal,
      timeoutMs,
    })
      .then((payload) => {
        if (controller.signal.aborted) return

        if (payload.meta.total_pages > 0 && payload.meta.page > payload.meta.total_pages) {
          setState((current) =>
            current.page === payload.meta.page ? { ...current, page: 1 } : current,
          )
          return
        }

        setResult({ key: requestKey, outcome: 'success', data: payload })
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        if (caught instanceof DOMException && caught.name === 'AbortError') return
        setResult({ key: requestKey, outcome: 'error', error: caught })
      })

    return () => {
      controller.abort()
      if (abortRef.current === controller) abortRef.current = null
    }
  }, [requestState, requestKey, apiBaseUrl, fetchImpl, timeoutMs])

  const updateFilters = useCallback((patch: Partial<DirectoryFilters>) => {
    setState((current) => ({
      search: patch.search !== undefined ? clampSearchInput(patch.search) : current.search,
      state: patch.state !== undefined ? patch.state : current.state,
      assets: patch.assets !== undefined ? patch.assets : current.assets,
      page: 1,
    }))
  }, [])

  const clearFilters = useCallback(() => {
    setState((current) =>
      current.search === '' && current.state === '' && current.assets === 'all' && current.page === 1
        ? current
        : { ...DEFAULT_STATE },
    )
  }, [])

  const setPage = useCallback(
    (page: number) => {
      const totalPages = data?.meta.total_pages ?? 0
      if (!Number.isInteger(page) || page < 1 || page > totalPages) return
      setState((current) => (current.page === page ? current : { ...current, page }))
    },
    [data],
  )

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  return { state, status, data, error, updateFilters, clearFilters, setPage, retry }
}
