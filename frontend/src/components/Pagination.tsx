import { getPageItems } from '../domain/pagination'
import { ArrowLeftIcon, ArrowRightIcon } from './icons'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

export function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null
  const pageItems = getPageItems(page, totalPages)

  return (
    <nav className="pagination" aria-label="Directory pagination">
      <button
        className="pagination__arrow"
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ArrowLeftIcon width="18" height="18" />
        <span className="pagination__label">Previous</span>
      </button>

      <div className="pagination__pages">
        {pageItems.map((item, index) =>
          item === 'ellipsis' ? (
            <span className="pagination__ellipsis" aria-hidden="true" key={`ellipsis-${index}`}>
              …
            </span>
          ) : (
            <button
              className="pagination__page"
              type="button"
              onClick={() => onPageChange(item)}
              aria-label={`Page ${item}`}
              aria-current={item === page ? 'page' : undefined}
              disabled={item === page}
              key={item}
            >
              {item}
            </button>
          ),
        )}
      </div>

      <button
        className="pagination__arrow"
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <span className="pagination__label">Next</span>
        <ArrowRightIcon width="18" height="18" />
      </button>
    </nav>
  )
}
