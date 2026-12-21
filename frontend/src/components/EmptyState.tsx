import { ASSET_TIERS, stateName, type DirectoryFilters } from '../domain/catalog'
import { XIcon } from './icons'

interface EmptyStateProps {
  filters: DirectoryFilters
  onClear: () => void
}

function activeFilterLabels(filters: DirectoryFilters): string[] {
  const labels: string[] = []
  const search = filters.search.trim()
  if (search) labels.push(`“${search}”`)
  if (filters.state) labels.push(stateName(filters.state) ?? filters.state)
  if (filters.assets !== 'all') {
    const tier = ASSET_TIERS.find((option) => option.value === filters.assets)
    if (tier) labels.push(tier.label)
  }
  return labels
}

function EmptyIllustration() {
  return (
    <svg className="empty-art" viewBox="0 0 280 210" aria-hidden="true" focusable="false">
      <circle cx="122" cy="106" r="88" fill="var(--citron)" />
      <circle cx="220" cy="45" r="13" fill="var(--forest)" />
      <path
        d="M38 163c42-24 66-3 100-23 30-18 60-27 103-48"
        fill="none"
        stroke="var(--forest)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray="2 9"
        opacity=".55"
      />
      <g transform="rotate(-7 122 106)">
        <rect
          x="64"
          y="66"
          width="122"
          height="92"
          rx="17"
          fill="var(--paper)"
          stroke="var(--forest)"
          strokeWidth="3"
        />
        <rect x="81" y="85" width="54" height="8" rx="4" fill="var(--forest)" />
        <rect x="81" y="104" width="80" height="6" rx="3" fill="#9db0a5" />
        <rect x="81" y="119" width="62" height="6" rx="3" fill="#9db0a5" />
        <circle cx="156" cy="131" r="7" fill="var(--citron)" />
      </g>
      <circle
        cx="196"
        cy="119"
        r="31"
        fill="var(--paper)"
        stroke="var(--forest)"
        strokeWidth="6"
      />
      <path
        d="m219 143 28 28"
        stroke="var(--forest)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M44 64c1.2-8 5-11.8 13-13-8-1.2-11.8-5-13-13-1.2 8-5 11.8-13 13 8 1.2 11.8 5 13 13Z"
        fill="var(--forest)"
      />
      <path
        d="M231 170c.9-6 3.8-8.9 9.8-9.8-6-.9-8.9-3.8-9.8-9.8-.9 6-3.8 8.9-9.8 9.8 6 .9 8.9 3.8 9.8 9.8Z"
        fill="var(--clay)"
      />
    </svg>
  )
}

export function EmptyState({ filters, onClear }: EmptyStateProps) {
  const labels = activeFilterLabels(filters)

  return (
    <div className="state-panel empty-state" role="status" aria-live="polite" aria-atomic="true">
      <p className="sr-only">0 credit unions found.</p>
      <div className="state-panel__art">
        <EmptyIllustration />
      </div>
      <p className="state-panel__kicker">Nothing in this corner of the map</p>
      <h3 className="state-panel__title">No credit unions found</h3>
      <p className="state-panel__copy">
        We couldn't find any credit unions matching your filters. Try a different search,
        state, or asset size.
      </p>
      {labels.length > 0 ? (
        <p className="empty-state__active">
          <span>Active filters</span>
          <span className="empty-state__chips">
            {labels.map((label) => (
              <span className="empty-chip" key={label}>
                {label}
              </span>
            ))}
          </span>
        </p>
      ) : null}
      <button className="button button--primary" type="button" onClick={onClear}>
        <XIcon width="18" height="18" />
        Clear all filters
      </button>
    </div>
  )
}
