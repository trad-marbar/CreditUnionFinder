export type PageItem = number | 'ellipsis'

export function getPageItems(current: number, totalPages: number): PageItem[] {
  if (!Number.isInteger(totalPages) || totalPages <= 0) return []
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1)
  if (totalPages <= 7) return pages

  if (current <= 4) return [1, 2, 3, 4, 5, 'ellipsis', totalPages]
  if (current >= totalPages - 3) {
    return [1, 'ellipsis', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  }

  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', totalPages]
}
