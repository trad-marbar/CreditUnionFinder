import { describe, expect, it, vi } from 'vitest'
import {
  DirectoryRequestError,
  buildDirectoryUrl,
  fetchDirectory,
  parseCreditUnion,
  parseDirectoryResponse,
} from '../../src/api/directory'
import { DEFAULT_STATE, type DirectoryState } from '../../src/domain/catalog'
import {
  SAMPLE_CREDIT_UNIONS,
  abortable,
  directoryPayload,
  jsonResponse,
  rawCreditUnion,
  rawCreditUnions,
} from '../helpers'

describe('directory API client', () => {
  it('CUF-01 builds the default first-page request with sort, page and per_page', () => {
    expect(buildDirectoryUrl('/api', DEFAULT_STATE)).toBe(
      '/api/v1/credit-unions?sort=name&page=1&per_page=9',
    )
    expect(buildDirectoryUrl('https://api.example.com/api/', DEFAULT_STATE)).toBe(
      'https://api.example.com/api/v1/credit-unions?sort=name&page=1&per_page=9',
    )
  })

  it('CUF-08 builds q from the trimmed search, capped at 80 code points, and always resets through state', () => {
    const longTerm = '  ' + 'a'.repeat(95) + '  '
    const url = new URL(
      buildDirectoryUrl('/api', { ...DEFAULT_STATE, search: longTerm, page: 1 }),
      'http://localhost',
    )
    expect(url.searchParams.get('q')).toBe('a'.repeat(80))
    expect(url.searchParams.get('page')).toBe('1')
    expect(url.searchParams.get('sort')).toBe('name')
    expect(url.searchParams.get('per_page')).toBe('9')

    const trimmed = new URL(
      buildDirectoryUrl('/api', { ...DEFAULT_STATE, search: '  Portland  ' }),
      'http://localhost',
    )
    expect(trimmed.searchParams.get('q')).toBe('Portland')
    expect(Array.from(trimmed.searchParams.entries())).toEqual([
      ['q', 'Portland'],
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
  })

  it('CUF-10 CUF-11 maps state and every asset tier to the real min_assets/max_assets parameters', () => {
    const entriesFor = (overrides: Partial<DirectoryState>) =>
      Array.from(
        new URL(
          buildDirectoryUrl('/api', { ...DEFAULT_STATE, ...overrides }),
          'http://localhost',
        ).searchParams.entries(),
      )

    expect(entriesFor({ state: 'CA', assets: 'all' })).toEqual([
      ['state', 'CA'],
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
    expect(entriesFor({ assets: 'under-100m' })).toEqual([
      ['max_assets', '99999999'],
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
    expect(entriesFor({ assets: '100m-500m' })).toEqual([
      ['min_assets', '100000000'],
      ['max_assets', '499999999'],
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
    expect(entriesFor({ assets: '500m-1b' })).toEqual([
      ['min_assets', '500000000'],
      ['max_assets', '999999999'],
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
    expect(entriesFor({ assets: 'over-1b' })).toEqual([
      ['min_assets', '1000000000'],
      ['sort', 'name'],
      ['page', '1'],
      ['per_page', '9'],
    ])
  })

  it('CUF-01 parses a valid data and meta envelope into normalized credit unions', () => {
    const raw = rawCreditUnion(0, {
      total_assets: 168_400_000_000,
      members_count: 13_000_000,
      avg_rating: 4.8,
      ratings_count: 350,
      membership_field: 'Military',
      languages: ['es', 'vi'],
    })
    const parsed = parseDirectoryResponse(directoryPayload([raw]), { page: 1, perPage: 9 })

    expect(parsed).toEqual({
      data: [
        {
          id: String(raw.id),
          name: raw.name,
          city: raw.hq_city,
          state: raw.hq_state,
          totalAssets: 168_400_000_000,
          members: 13_000_000,
          avgRating: 4.8,
          ratingsCount: 350,
          membershipField: 'Military',
          languages: ['es', 'vi'],
        },
      ],
      meta: { page: 1, per_page: 9, total: 1, total_pages: 1 },
    })
  })

  it('CUF-02 normalizes Go CreditUnionSummary fields and ignores extra backend fields', () => {
    const raw = {
      ...rawCreditUnion(1, {
        members_count: 1234,
        avg_rating: 4.25,
        ratings_count: 12,
        membership_field: 'Employer',
        languages: ['es', 'ko'],
      }),
      charter_code: 'MOCK-90000',
      location: { lat: 45.5, lng: -122.6 },
      distance_km: 3.4,
    }

    expect(parseCreditUnion(raw)).toEqual({
      id: String(raw.id),
      name: raw.name,
      city: raw.hq_city,
      state: raw.hq_state,
      totalAssets: raw.total_assets,
      members: 1234,
      avgRating: 4.25,
      ratingsCount: 12,
      membershipField: 'Employer',
      languages: ['es', 'ko'],
    })
  })

  it('CUF-02 rejects missing or wrongly typed card fields', () => {
    const base = SAMPLE_CREDIT_UNIONS[0]
    const invalidItems: unknown[] = [
      null,
      {},
      { ...base, id: '101' },
      { ...base, id: 0 },
      { ...base, id: 1.5 },
      { ...base, id: -4 },
      { ...base, name: '   ' },
      { ...base, hq_city: 42 },
      { ...base, hq_state: 'Maine' },
      { ...base, hq_state: 'ca' },
      { ...base, total_assets: -1 },
      { ...base, total_assets: 1.5 },
      { ...base, total_assets: '1425000000' },
      { ...base, members_count: -3 },
      { ...base, members_count: 12.5 },
      { ...base, members_count: '86420' },
      { ...base, avg_rating: -0.1 },
      { ...base, avg_rating: 5.1 },
      { ...base, avg_rating: '4.6' },
      { ...base, avg_rating: Number.NaN },
      { ...base, ratings_count: -1 },
      { ...base, ratings_count: 1.5 },
      { ...base, membership_field: '' },
      { ...base, membership_field: 3 },
      { ...base, languages: 'es' },
      { ...base, languages: ['es', 42] },
      { ...base, languages: undefined },
    ]

    for (const item of invalidItems) {
      expect(parseCreditUnion(item)).toBeNull()
    }
  })

  it('CUF-01 CUF-03 validates the data/meta envelope and page count', () => {
    const items = rawCreditUnions(9)
    const valid = directoryPayload(items, { total: 54 })
    expect(parseDirectoryResponse(valid, { page: 1, perPage: 9 })?.data).toHaveLength(9)

    // A full-looking page with a wrong declared total or page count is not accepted.
    expect(parseDirectoryResponse({ ...valid, meta: { ...valid.meta, total_pages: 5 } }, { page: 1, perPage: 9 })).toBeNull()
    expect(parseDirectoryResponse({ ...valid, meta: { ...valid.meta, total: 54, total_pages: 6 }, data: [] }, { page: 1, perPage: 9 })).toBeNull()
    expect(parseDirectoryResponse(directoryPayload(items, { total: 54 }), { page: 2, perPage: 9 })).toBeNull()
    expect(parseDirectoryResponse({ data: items.slice(0, 8), meta: { page: 1, per_page: 9, total: 54, total_pages: 6 } }, { page: 1, perPage: 9 })).toBeNull()
    expect(parseDirectoryResponse({ data: items, meta: { page: 1, per_page: 10, total: 54, total_pages: 6 } }, { page: 1, perPage: 9 })).toBeNull()
    expect(parseDirectoryResponse({ ...valid, data: [{ ...items[0], id: 0 }] }, { page: 1, perPage: 9 })).toBeNull()
  })

  it('CUF-03 CUF-07 accepts a consistent empty filtered set and an out-of-range page', () => {
    expect(parseDirectoryResponse(directoryPayload([], { total: 0 }), { page: 1, perPage: 9 })).toEqual({
      data: [],
      meta: { page: 1, per_page: 9, total: 0, total_pages: 0 },
    })

    const outOfRange = parseDirectoryResponse(
      directoryPayload([], { page: 7, per_page: 9, total: 54 }),
      { page: 7, perPage: 9 },
    )
    expect(outOfRange?.data).toEqual([])
    expect(outOfRange?.meta).toEqual({ page: 7, per_page: 9, total: 54, total_pages: 6 })
  })

  it('CUF-05 maps a non-2xx response to an http DirectoryRequestError with its status', async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse({ error: { code: 'internal_error', message: 'down', details: {} } }, 503),
    )

    await expect(
      fetchDirectory(DEFAULT_STATE, { apiBaseUrl: '/api', fetchImpl }),
    ).rejects.toMatchObject({
      name: 'DirectoryRequestError',
      kind: 'http',
      status: 503,
    })
    expect(fetchImpl).toHaveBeenCalledWith(
      '/api/v1/credit-unions?sort=name&page=1&per_page=9',
      expect.objectContaining({
        method: 'GET',
        headers: { Accept: 'application/json' },
      }),
    )
  })

  it('CUF-05 maps a network rejection to a network DirectoryRequestError', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })

    await expect(
      fetchDirectory(DEFAULT_STATE, { apiBaseUrl: '/api', fetchImpl }),
    ).rejects.toMatchObject({ kind: 'network' })
  })

  it('CUF-05 aborts a request with no response after the 10-second default timeout', async () => {
    vi.useFakeTimers()
    try {
      const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
        abortable(new Promise<Response>(() => undefined), init?.signal),
      )
      const outcome = fetchDirectory(DEFAULT_STATE, { apiBaseUrl: '/api', fetchImpl }).then(
        () => null,
        (error: unknown) => error,
      )
      let settled = false
      void outcome.then(() => {
        settled = true
      })

      await vi.advanceTimersByTimeAsync(9_999)
      expect(settled).toBe(false)

      await vi.advanceTimersByTimeAsync(1)
      const error = await outcome
      expect(error).toBeInstanceOf(DirectoryRequestError)
      expect(error).toMatchObject({ kind: 'timeout' })
    } finally {
      vi.useRealTimers()
    }
  })

  it('CUF-05 maps unreadable JSON and schema mismatches to invalid-response errors', async () => {
    const unreadable = vi.fn(async () => new Response('not-json', { status: 200 }))
    await expect(
      fetchDirectory(DEFAULT_STATE, { apiBaseUrl: '/api', fetchImpl: unreadable }),
    ).rejects.toMatchObject({ kind: 'invalid-response' })

    const inconsistent = vi.fn(async () =>
      jsonResponse({ data: [], meta: { page: 1, per_page: 9, total: 54, total_pages: 6 } }),
    )
    await expect(
      fetchDirectory(DEFAULT_STATE, { apiBaseUrl: '/api', fetchImpl: inconsistent }),
    ).rejects.toMatchObject({ kind: 'invalid-response' })

    const malformedItem = vi.fn(async () =>
      jsonResponse({
        data: [{ ...rawCreditUnion(0), total_assets: '250000000' }],
        meta: { page: 1, per_page: 9, total: 1, total_pages: 1 },
      }),
    )
    await expect(
      fetchDirectory(DEFAULT_STATE, { apiBaseUrl: '/api', fetchImpl: malformedItem }),
    ).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('CUF-05 CUF-13 propagates caller abort without turning it into an error state', async () => {
    const controller = new AbortController()
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) =>
      abortable(new Promise<Response>(() => undefined), init?.signal),
    )
    const pending = fetchDirectory(DEFAULT_STATE, {
      apiBaseUrl: '/api',
      fetchImpl,
      signal: controller.signal,
    })

    controller.abort()

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })
})
