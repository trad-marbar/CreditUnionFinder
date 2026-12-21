import type { DirectoryResponse } from '../api/directory'
import type { DirectoryFilters } from '../domain/catalog'
import { formatResultSummary } from '../domain/formatters'
import type { DirectoryStatus } from '../hooks/useDirectory'
import { CreditUnionCard } from './CreditUnionCard'
import { EmptyState } from './EmptyState'
import { ErrorState } from './ErrorState'
import { LoadingState } from './LoadingState'
import { Pagination } from './Pagination'

interface ResultsSectionProps {
  status: DirectoryStatus
  data: DirectoryResponse | null
  filters: DirectoryFilters
  hasActiveFilters: boolean
  onRetry: () => void
  onClear: () => void
  onPageChange: (page: number) => void
}

export function ResultsSection({
  status,
  data,
  filters,
  onRetry,
  onClear,
  onPageChange,
}: ResultsSectionProps) {
  const hasResults = status === 'success' && data !== null && data.meta.total > 0

  return (
    <section
      className="results shell"
      id="directory-results"
      aria-labelledby="directory-heading"
      aria-busy={status === 'loading'}
    >
      <div className="results__header">
        <div>
          <p className="section-kicker">
            <span className="section-kicker__dot" aria-hidden="true" />
            The directory
          </p>
          <h2 id="directory-heading">Credit unions</h2>
        </div>

        {hasResults ? (
          <div className="results__meta">
            <p className="results__summary" role="status" aria-live="polite" aria-atomic="true">
              {formatResultSummary(data.meta)}
            </p>
            <p className="results__sort">
              Sorted by name
              <span className="results__sort-icon" aria-hidden="true">
                A–Z
              </span>
            </p>
          </div>
        ) : null}
      </div>

      {status === 'loading' ? <LoadingState /> : null}
      {status === 'error' ? <ErrorState onRetry={onRetry} /> : null}
      {status === 'success' && data !== null && data.meta.total === 0 ? (
        <EmptyState filters={filters} onClear={onClear} />
      ) : null}
      {hasResults ? (
        <>
          <ul className="card-grid" aria-label="Credit unions">
            {data.data.map((creditUnion, index) => (
              <li key={creditUnion.id}>
                <CreditUnionCard
                  creditUnion={creditUnion}
                  ordinal={(data.meta.page - 1) * data.meta.per_page + index + 1}
                />
              </li>
            ))}
          </ul>
          <Pagination
            page={data.meta.page}
            totalPages={data.meta.total_pages}
            onPageChange={onPageChange}
          />
        </>
      ) : null}
    </section>
  )
}
