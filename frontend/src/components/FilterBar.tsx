import type { StateOption } from '../api/facets'
import {
  ASSET_TIERS,
  SEARCH_MAX_LENGTH,
  stateName,
  type AssetTier,
  type DirectoryFilters,
} from '../domain/catalog'
import { ChevronDownIcon, SearchIcon, XIcon } from './icons'

interface FilterBarProps {
  filters: DirectoryFilters
  stateOptions: ReadonlyArray<StateOption>
  onChange: (patch: Partial<DirectoryFilters>) => void
  onClear: () => void
  busy: boolean
}

export function FilterBar({
  filters,
  stateOptions,
  onChange,
  onClear,
  busy,
}: FilterBarProps) {
  const selectedStateMissing =
    filters.state !== '' && !stateOptions.some((option) => option.code === filters.state)
  const options: ReadonlyArray<StateOption> = selectedStateMissing
    ? [
        ...stateOptions,
        { code: filters.state, name: stateName(filters.state) ?? filters.state },
      ]
    : stateOptions

  const activeCount =
    (filters.search.trim() ? 1 : 0) + (filters.state ? 1 : 0) + (filters.assets !== 'all' ? 1 : 0)

  return (
    <form
      className="filter-panel"
      role="search"
      aria-label="Filter credit unions"
      aria-busy={busy}
      onSubmit={(event) => event.preventDefault()}
    >
      <div className="filter-panel__intro">
        <p className="filter-panel__kicker">Find your fit</p>
        <p className="filter-panel__hint">
          Search by name or city, then narrow by place and size.
        </p>
      </div>

      <div className="filter-panel__fields">
        <div className="field field--search">
          <label htmlFor="directory-search">Search by name or city</label>
          <div className="search-control">
            <SearchIcon className="search-control__icon" width="19" height="19" />
            <input
              id="directory-search"
              name="q"
              type="search"
              value={filters.search}
              onChange={(event) => onChange({ search: event.target.value })}
              placeholder="Try a name or city"
              maxLength={SEARCH_MAX_LENGTH}
              autoComplete="off"
              spellCheck={false}
            />
            {filters.search.length > 0 ? (
              <button
                className="search-control__clear"
                type="button"
                aria-label="Clear search"
                onClick={() => onChange({ search: '' })}
              >
                <XIcon width="16" height="16" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="field">
          <label htmlFor="state-filter">State</label>
          <div className="select-control">
            <select
              id="state-filter"
              name="state"
              value={filters.state}
              onChange={(event) => onChange({ state: event.target.value })}
            >
              <option value="">All states</option>
              {options.map((option) => (
                <option value={option.code} key={option.code}>
                  {option.count === undefined ? option.name : `${option.name} (${option.count})`}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="select-control__icon" width="18" height="18" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="asset-filter">Asset size</label>
          <div className="select-control">
            <select
              id="asset-filter"
              name="assets"
              value={filters.assets}
              onChange={(event) => onChange({ assets: event.target.value as AssetTier })}
            >
              {ASSET_TIERS.map((tier) => (
                <option value={tier.value} key={tier.value}>
                  {tier.label}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="select-control__icon" width="18" height="18" />
          </div>
        </div>
      </div>

      <div className="filter-panel__footer">
        <p className="filter-panel__active" aria-live="polite">
          {activeCount === 0
            ? 'Showing the full directory'
            : `${activeCount} ${activeCount === 1 ? 'filter' : 'filters'} active`}
        </p>
        <button
          className="filter-panel__clear"
          type="button"
          onClick={onClear}
          disabled={activeCount === 0}
        >
          <XIcon width="16" height="16" />
          Clear all filters
        </button>
      </div>
    </form>
  )
}
