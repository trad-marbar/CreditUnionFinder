import { describe, expect, it } from 'vitest'
import {
  formatCompactCount,
  formatCompactUsd,
  formatLanguage,
  formatLanguages,
  formatRating,
  formatRatingsCount,
  formatResultSummary,
} from '../../src/domain/formatters'

describe('directory formatting', () => {
  it('CUF-02 formats assets as compact USD and members as compact en-US counts', () => {
    expect(formatCompactUsd(168_400_000_000)).toBe('$168.4B')
    expect(formatCompactUsd(1_425_000_000)).toBe('$1.4B')
    expect(formatCompactUsd(84_500_000)).toBe('$84.5M')
    expect(formatCompactUsd(950_000)).toBe('$950K')
    expect(formatCompactUsd(0)).toBe('$0')

    expect(formatCompactCount(86_420)).toBe('86.4K')
    expect(formatCompactCount(138_000)).toBe('138K')
    expect(formatCompactCount(14)).toBe('14')
  })

  it('CUF-02 formats average ratings to one decimal and counts with singular or plural nouns', () => {
    expect(formatRating(4.6)).toBe('4.6')
    expect(formatRating(4)).toBe('4.0')
    expect(formatRating(0)).toBe('0.0')
    expect(formatRatingsCount(128)).toBe('128 ratings')
    expect(formatRatingsCount(1)).toBe('1 rating')
    expect(formatRatingsCount(0)).toBe('0 ratings')
    expect(formatRatingsCount(1200)).toBe('1,200 ratings')
  })

  it('CUF-02 resolves ISO language codes to English names and joins them with a middle dot', () => {
    expect(formatLanguage('es')).toBe('Spanish')
    expect(formatLanguage('vi')).toBe('Vietnamese')
    expect(formatLanguage('pt')).toBe('Portuguese')
    expect(formatLanguage('FR')).toBe('French')
    expect(formatLanguages(['es', 'vi'])).toBe('Spanish · Vietnamese')
    expect(formatLanguages(['pt', 'es', 'pt'])).toBe('Portuguese · Spanish')
    expect(formatLanguages([])).toBe('Languages not listed')
    expect(formatLanguages(['', '  '])).toBe('Languages not listed')
  })

  it('CUF-03 formats the visible range from meta with thousands separators', () => {
    expect(formatResultSummary({ page: 1, per_page: 9, total: 1_284 })).toBe(
      'Showing 1–9 of 1,284 credit unions',
    )
    expect(formatResultSummary({ page: 2, per_page: 9, total: 54 })).toBe(
      'Showing 10–18 of 54 credit unions',
    )
    expect(formatResultSummary({ page: 6, per_page: 9, total: 54 })).toBe(
      'Showing 46–54 of 54 credit unions',
    )
  })

  it('CUF-03 uses the singular noun only when the total is one', () => {
    expect(formatResultSummary({ page: 1, per_page: 9, total: 1 })).toBe(
      'Showing 1–1 of 1 credit union',
    )
    expect(formatResultSummary({ page: 1, per_page: 9, total: 2 })).toBe(
      'Showing 1–2 of 2 credit unions',
    )
  })
})
