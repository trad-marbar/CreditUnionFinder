import type { DirectoryMeta } from '../api/directory'

const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

const compactCount = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

const wholeNumber = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})

const ratingNumber = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

let languageNames: Intl.DisplayNames | null | undefined

function getLanguageNames(): Intl.DisplayNames | null {
  if (languageNames === undefined) {
    try {
      languageNames = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'code' })
    } catch {
      languageNames = null
    }
  }
  return languageNames
}

export function formatCompactUsd(value: number): string {
  return compactUsd.format(value)
}

export function formatCompactCount(value: number): string {
  return compactCount.format(value)
}

export function formatInteger(value: number): string {
  return wholeNumber.format(value)
}

export function formatRating(value: number): string {
  return ratingNumber.format(value)
}

export function formatRatingsCount(value: number): string {
  return `${wholeNumber.format(value)} ${value === 1 ? 'rating' : 'ratings'}`
}

export function formatLanguage(code: string): string {
  const normalized = code.trim().toLowerCase()
  if (!normalized) return ''
  try {
    const name = getLanguageNames()?.of(normalized)
    if (name && name.toLocaleLowerCase('en-US') !== normalized) return name
  } catch {
    // Fall through to the stable uppercase code.
  }
  return normalized.toUpperCase()
}

export function formatLanguages(codes: ReadonlyArray<string>): string {
  const uniqueCodes = Array.from(
    new Set(codes.map((code) => code.trim().toLowerCase()).filter(Boolean)),
  )
  if (uniqueCodes.length === 0) return 'Languages not listed'
  return uniqueCodes.map(formatLanguage).join(' · ')
}

export function formatResultSummary(
  meta: Pick<DirectoryMeta, 'page' | 'per_page' | 'total'>,
): string {
  const start = (meta.page - 1) * meta.per_page + 1
  const end = Math.min(meta.page * meta.per_page, meta.total)
  const noun = meta.total === 1 ? 'credit union' : 'credit unions'

  return `Showing ${wholeNumber.format(start)}–${wholeNumber.format(end)} of ${wholeNumber.format(meta.total)} ${noun}`
}
