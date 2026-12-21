import {
  MAX_PAGE,
  SEARCH_MAX_LENGTH,
  isAssetTier,
  isKnownState,
  type DirectoryState,
} from './catalog'

export function clampSearchInput(value: string): string {
  return Array.from(value).slice(0, SEARCH_MAX_LENGTH).join('')
}

export function parseDirectoryState(search: string): DirectoryState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const rawSearch = (params.get('q') ?? '').trim()
  const normalizedSearch = rawSearch.length > 0 && rawSearch.length <= SEARCH_MAX_LENGTH ? rawSearch : ''

  const rawState = params.get('state') ?? ''
  const state = isKnownState(rawState) ? rawState : ''

  const rawAssets = params.get('assets') ?? ''
  const assets = isAssetTier(rawAssets) ? rawAssets : 'all'

  const rawPage = (params.get('page') ?? '').trim()
  const parsedPage = /^[1-9]\d{0,4}$/.test(rawPage) ? Number(rawPage) : 1
  const page = parsedPage >= 1 && parsedPage <= MAX_PAGE ? parsedPage : 1

  return { search: normalizedSearch, state, assets, page }
}

export function serializeDirectoryState(state: DirectoryState): string {
  const params = new URLSearchParams()
  const search = clampSearchInput(state.search.trim())

  if (search) params.set('q', search)
  if (isKnownState(state.state)) params.set('state', state.state)
  if (state.assets !== 'all' && isAssetTier(state.assets)) params.set('assets', state.assets)
  if (Number.isInteger(state.page) && state.page > 1 && state.page <= MAX_PAGE) {
    params.set('page', String(state.page))
  }

  return params.toString()
}
