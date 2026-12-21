import { describe, expect, it } from 'vitest'
import { DEFAULT_STATE, type DirectoryState } from '../../src/domain/catalog'
import {
  clampSearchInput,
  parseDirectoryState,
  serializeDirectoryState,
} from '../../src/domain/url-state'

describe('shareable directory URL state', () => {
  it('CUF-14 parses all supported parameters and serializes canonical values in a stable order', () => {
    expect(
      parseDirectoryState('?q=%20Portland%20&state=ME&assets=100m-500m&page=3&utm_source=ignored'),
    ).toEqual({ search: 'Portland', state: 'ME', assets: '100m-500m', page: 3 })

    expect(
      serializeDirectoryState({ search: '  Portland  ', state: 'ME', assets: '100m-500m', page: 3 }),
    ).toBe('q=Portland&state=ME&assets=100m-500m&page=3')
    expect(serializeDirectoryState({ ...DEFAULT_STATE, search: 'Harborlight' })).toBe('q=Harborlight')
    expect(serializeDirectoryState({ ...DEFAULT_STATE, state: 'CA', page: 2 })).toBe('state=CA&page=2')
    expect(serializeDirectoryState({ ...DEFAULT_STATE, assets: 'over-1b' })).toBe('assets=over-1b')
    expect(serializeDirectoryState(DEFAULT_STATE)).toBe('')
    expect(parseDirectoryState('')).toEqual(DEFAULT_STATE)
    expect(parseDirectoryState('?state=DC&assets=under-100m&page=10000')).toEqual({
      search: '',
      state: 'DC',
      assets: 'under-100m',
      page: 10000,
    })
    expect(parseDirectoryState('?state=PR&q=' + 'a'.repeat(80)).search).toHaveLength(80)
  })

  it('CUF-15 replaces unsupported state, asset, q and page values with safe defaults', () => {
    const invalidCases: Array<[string, DirectoryState]> = [
      ['?state=ZZ', { ...DEFAULT_STATE }],
      ['?state=ca', { ...DEFAULT_STATE }],
      ['?state=California', { ...DEFAULT_STATE }],
      ['?assets=bogus', { ...DEFAULT_STATE }],
      ['?assets=ALL', { ...DEFAULT_STATE }],
      ['?q=%20%20%20', { ...DEFAULT_STATE }],
      ['?q=' + 'a'.repeat(81), { ...DEFAULT_STATE }],
      ['?page=0', { ...DEFAULT_STATE }],
      ['?page=-2', { ...DEFAULT_STATE }],
      ['?page=abc', { ...DEFAULT_STATE }],
      ['?page=1.5', { ...DEFAULT_STATE }],
      ['?page=10001', { ...DEFAULT_STATE }],
      ['?page=0002', { ...DEFAULT_STATE }],
      ['?page=2.0', { ...DEFAULT_STATE }],
    ]

    for (const [search, expected] of invalidCases) {
      expect(parseDirectoryState(search)).toEqual(expected)
    }
  })

  it('CUF-15 drops only invalid fields while preserving valid fields and normalizes a mixed URL', () => {
    expect(
      parseDirectoryState('?q=Portland&state=ZZ&assets=over-1b&page=0'),
    ).toEqual({ search: 'Portland', state: '', assets: 'over-1b', page: 1 })
    expect(
      parseDirectoryState('?q=' + 'b'.repeat(81) + '&state=CA&assets=nope&page=3'),
    ).toEqual({ search: '', state: 'CA', assets: 'all', page: 3 })
  })

  it('CUF-08 CUF-14 caps programmatic and serialized search values at 80 code points', () => {
    expect(clampSearchInput('a'.repeat(90))).toHaveLength(80)
    const emoji = '😀'.repeat(85)
    expect(Array.from(clampSearchInput(emoji))).toHaveLength(80)
    const serialized = serializeDirectoryState({ ...DEFAULT_STATE, search: 'x'.repeat(90) })
    expect(new URLSearchParams(serialized).get('q')).toBe('x'.repeat(80))
  })
})
