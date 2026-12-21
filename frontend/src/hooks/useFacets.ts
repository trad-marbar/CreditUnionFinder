import { useEffect, useState } from 'react'
import {
  FALLBACK_STATE_OPTIONS,
  fetchStateFacets,
  type StateOption,
} from '../api/facets'
import type { FetchLike } from '../api/directory'
import { REQUEST_TIMEOUT_MS } from '../domain/catalog'

export interface UseFacetsOptions {
  apiBaseUrl: string
  fetchImpl?: FetchLike
  timeoutMs?: number
}

export interface FacetsController {
  stateOptions: ReadonlyArray<StateOption>
  fromFacets: boolean
}

export function useFacets(options: UseFacetsOptions): FacetsController {
  const {
    apiBaseUrl,
    fetchImpl,
    timeoutMs = REQUEST_TIMEOUT_MS,
  } = options
  const [stateOptions, setStateOptions] = useState<ReadonlyArray<StateOption>>(FALLBACK_STATE_OPTIONS)
  const [fromFacets, setFromFacets] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    void fetchStateFacets({ apiBaseUrl, fetchImpl, signal: controller.signal, timeoutMs }).then(
      (facets) => {
        if (controller.signal.aborted || !facets) return
        setStateOptions(facets)
        setFromFacets(true)
      },
    )

    return () => controller.abort()
  }, [apiBaseUrl, fetchImpl, timeoutMs])

  return { stateOptions, fromFacets }
}
