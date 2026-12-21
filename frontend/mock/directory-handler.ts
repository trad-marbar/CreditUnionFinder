import { isKnownState } from '../src/domain/catalog'
import { sampleCreditUnions } from './credit-unions'

export interface MockResponse {
  status: number
  body: unknown
}

const ALLOWED_PARAMS = new Set([
  'q',
  'state',
  'min_assets',
  'max_assets',
  'sort',
  'page',
  'per_page',
])

function failure(status: number, code: string, message: string): MockResponse {
  return { status, body: { error: { code, message, details: {} } } }
}

function parseNonNegativeInteger(value: string): number | null {
  if (!/^\d+$/.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null
}

export function handleDirectoryRequest(url: URL): MockResponse {
  const params = url.searchParams

  for (const key of new Set(params.keys())) {
    if (!ALLOWED_PARAMS.has(key)) {
      return failure(400, 'invalid_parameters', `Unsupported query parameter: ${key}`)
    }
    if (params.getAll(key).length > 1) {
      return failure(400, 'invalid_parameters', `Query parameter repeated: ${key}`)
    }
  }

  const rawSearch = params.get('q')
  let search = ''
  if (rawSearch !== null) {
    const trimmed = rawSearch.trim()
    if (trimmed.length > 100) {
      return failure(400, 'invalid_parameters', 'q must be at most 100 characters')
    }
    search = trimmed.toLocaleLowerCase('en-US')
  }

  const rawState = params.get('state')
  if (rawState !== null && !isKnownState(rawState)) {
    return failure(400, 'invalid_parameters', 'state must be a supported two-letter code')
  }

  const rawMinAssets = params.get('min_assets')
  const rawMaxAssets = params.get('max_assets')
  let minAssets: number | null = null
  let maxAssets: number | null = null
  if (rawMinAssets !== null) {
    minAssets = parseNonNegativeInteger(rawMinAssets)
    if (minAssets === null) {
      return failure(400, 'invalid_parameters', 'min_assets must be a non-negative integer')
    }
  }
  if (rawMaxAssets !== null) {
    maxAssets = parseNonNegativeInteger(rawMaxAssets)
    if (maxAssets === null) {
      return failure(400, 'invalid_parameters', 'max_assets must be a non-negative integer')
    }
  }
  if (minAssets !== null && maxAssets !== null && minAssets > maxAssets) {
    return failure(400, 'invalid_parameters', 'min_assets must not exceed max_assets')
  }

  const rawSort = params.get('sort')
  if (rawSort !== null && rawSort !== 'name') {
    return failure(400, 'invalid_parameters', 'The demo endpoint supports only sort=name')
  }

  const rawPage = params.get('page')
  let page = 1
  if (rawPage !== null) {
    if (!/^[1-9]\d{0,4}$/.test(rawPage) || Number(rawPage) > 10000) {
      return failure(400, 'invalid_parameters', 'page must be an integer between 1 and 10000')
    }
    page = Number(rawPage)
  }

  const rawPerPage = params.get('per_page')
  let perPage = 9
  if (rawPerPage !== null) {
    if (!/^[1-9]\d{0,2}$/.test(rawPerPage) || Number(rawPerPage) > 100) {
      return failure(400, 'invalid_parameters', 'per_page must be an integer between 1 and 100')
    }
    perPage = Number(rawPerPage)
  }

  const filtered = sampleCreditUnions
    .filter((creditUnion) => {
      if (rawState !== null && creditUnion.hq_state !== rawState) return false
      if (minAssets !== null && creditUnion.total_assets < minAssets) return false
      if (maxAssets !== null && creditUnion.total_assets > maxAssets) return false
      if (search) {
        const haystack =
          `${creditUnion.name.toLocaleLowerCase('en-US')} ${creditUnion.hq_city.toLocaleLowerCase('en-US')}`
        if (!haystack.includes(search)) return false
      }
      return true
    })
    .sort((a, b) => {
      const byName = a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })
      return byName !== 0 ? byName : a.id - b.id
    })

  const total = filtered.length
  const totalPages = total === 0 ? 0 : Math.ceil(total / perPage)
  const offset = (page - 1) * perPage
  const data = filtered.slice(offset, offset + perPage)

  return {
    status: 200,
    body: {
      data,
      meta: {
        page,
        per_page: perPage,
        total,
        total_pages: totalPages,
      },
    },
  }
}

export function handleFacetsRequest(): MockResponse {
  const counts = new Map<string, number>()
  const membershipCounts = new Map<string, number>()
  let minAssets = Number.POSITIVE_INFINITY
  let maxAssets = 0

  for (const creditUnion of sampleCreditUnions) {
    counts.set(creditUnion.hq_state, (counts.get(creditUnion.hq_state) ?? 0) + 1)
    membershipCounts.set(
      creditUnion.membership_field,
      (membershipCounts.get(creditUnion.membership_field) ?? 0) + 1,
    )
    minAssets = Math.min(minAssets, creditUnion.total_assets)
    maxAssets = Math.max(maxAssets, creditUnion.total_assets)
  }

  const states = Array.from(counts, ([value, count]) => ({
    value,
    count,
  })).sort((a, b) => a.value.localeCompare(b.value, 'en'))

  const membershipFields = Array.from(membershipCounts, ([value, count]) => ({
    value,
    count,
  })).sort((a, b) => a.value.localeCompare(b.value, 'en'))

  return {
    status: 200,
    body: {
      data: {
        states,
        languages: [],
        product_categories: [],
        membership_fields: membershipFields,
        asset_range: {
          min: Number.isFinite(minAssets) ? minAssets : 0,
          max: maxAssets,
        },
      },
    },
  }
}
