import { describe, expect, it, vi } from 'vitest'
import {
  FALLBACK_STATE_OPTIONS,
  fetchStateFacets,
  parseStateFacets,
} from '../../src/api/facets'
import { US_STATES } from '../../src/domain/catalog'
import { facetsPayload, jsonResponse } from '../helpers'

describe('state facets', () => {
  it('CUF-10 parses the preferred data.states shape with counts and sorts by state name', () => {
    const parsed = parseStateFacets(facetsPayload())
    expect(parsed).toEqual([
      { code: 'CA', name: 'California', count: 18 },
      { code: 'ME', name: 'Maine', count: 4 },
    ])
  })

  it('CUF-10 resolves missing labels from the catalog for the actual Go facets shape', () => {
    expect(
      parseStateFacets({
        data: {
          states: [
            { value: 'ME', count: 4 },
            { value: 'CA', count: 18 },
          ],
          languages: [],
          product_categories: [],
          membership_fields: [],
          asset_range: { min: 100, max: 1000 },
        },
      }),
    ).toEqual([
      { code: 'CA', name: 'California', count: 18 },
      { code: 'ME', name: 'Maine', count: 4 },
    ])
  })

  it('CUF-10 accepts top-level states, code/name keys, catalog labels and bare codes', () => {
    expect(
      parseStateFacets({
        states: [
          { code: 'TX', name: 'Texas', count: 3 },
          'CA',
          { value: 'ME', count: 2 },
          { value: 'ZZ', label: 'Unknown', count: 99 },
          { value: 'WA', count: -1 },
          null,
        ],
      }),
    ).toEqual([
      { code: 'CA', name: 'California' },
      { code: 'ME', name: 'Maine', count: 2 },
      { code: 'TX', name: 'Texas', count: 3 },
      { code: 'WA', name: 'Washington' },
    ])
  })

  it('CUF-10 accepts a code-to-count map under data.states and removes duplicates', () => {
    expect(
      parseStateFacets({
        data: { states: { WA: 7, NY: 2, CA: 'many', XX: 4 } },
      }),
    ).toEqual([
      { code: 'NY', name: 'New York', count: 2 },
      { code: 'WA', name: 'Washington', count: 7 },
    ])

    expect(
      parseStateFacets({
        data: {
          states: [
            { value: 'CA', label: 'California', count: 1 },
            { value: 'CA', label: 'Duplicate', count: 99 },
          ],
        },
      }),
    ).toEqual([{ code: 'CA', name: 'California', count: 1 }])
  })

  it('CUF-10 rejects unusable facets payloads so the hook keeps the fallback catalog', () => {
    expect(parseStateFacets(null)).toBeNull()
    expect(parseStateFacets({ data: { languages: [] } })).toBeNull()
    expect(parseStateFacets({ data: { states: [] } })).toBeNull()
    expect(parseStateFacets({ states: [{ value: 'ZZ', label: 'Nowhere', count: 3 }] })).toBeNull()
    expect(parseStateFacets('states')).toBeNull()
  })

  it('CUF-10 exposes the 50 states, DC and Puerto Rico as the fallback options without counts', () => {
    expect(FALLBACK_STATE_OPTIONS).toHaveLength(52)
    expect(FALLBACK_STATE_OPTIONS.map((option) => option.code)).toContain('DC')
    expect(FALLBACK_STATE_OPTIONS.map((option) => option.code)).toContain('PR')
    expect(FALLBACK_STATE_OPTIONS.every((option) => option.count === undefined)).toBe(true)
    expect(FALLBACK_STATE_OPTIONS.map((option) => option.code)).toEqual(
      US_STATES.map((state) => state.code),
    )
  })

  it('CUF-10 fetches /v1/facets and returns null on non-2xx or invalid JSON', async () => {
    const success = vi.fn(async () => jsonResponse(facetsPayload()))
    const parsed = await fetchStateFacets({ apiBaseUrl: '/api', fetchImpl: success })
    expect(parsed).toEqual([
      { code: 'CA', name: 'California', count: 18 },
      { code: 'ME', name: 'Maine', count: 4 },
    ])
    expect(success).toHaveBeenCalledWith(
      '/api/v1/facets',
      expect.objectContaining({ method: 'GET', headers: { Accept: 'application/json' } }),
    )

    const failing = vi.fn(async () =>
      jsonResponse({ error: { code: 'INTERNAL_ERROR', message: 'down', details: {} } }, 500),
    )
    await expect(fetchStateFacets({ apiBaseUrl: '/api', fetchImpl: failing })).resolves.toBeNull()

    const malformed = vi.fn(async () => new Response('not-json', { status: 200 }))
    await expect(fetchStateFacets({ apiBaseUrl: '/api', fetchImpl: malformed })).resolves.toBeNull()
  })
})
