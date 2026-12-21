import { useCallback } from 'react'
import type { FetchLike } from './api/directory'
import { DemoBanner } from './components/DemoBanner'
import { FilterBar } from './components/FilterBar'
import { Hero } from './components/Hero'
import { ResultsSection } from './components/ResultsSection'
import { SiteFooter } from './components/SiteFooter'
import { SiteHeader } from './components/SiteHeader'
import { readConfig, type AppConfig } from './config'
import { useDirectory } from './hooks/useDirectory'
import { useFacets } from './hooks/useFacets'

interface AppProps {
  config?: AppConfig
  fetchImpl?: FetchLike
  debounceMs?: number
  timeoutMs?: number
}

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export default function App({
  config = readConfig(import.meta.env),
  fetchImpl,
  debounceMs,
  timeoutMs,
}: AppProps) {
  const directory = useDirectory({
    apiBaseUrl: config.apiBaseUrl,
    fetchImpl,
    debounceMs,
    timeoutMs,
  })
  const { stateOptions } = useFacets({
    apiBaseUrl: config.apiBaseUrl,
    fetchImpl,
    timeoutMs,
  })

  const { state } = directory
  const hasActiveFilters =
    state.search.trim() !== '' || state.state !== '' || state.assets !== 'all'

  const handlePageChange = useCallback(
    (page: number) => {
      directory.setPage(page)
      const results = document.getElementById('directory-results')
      if (results && typeof results.scrollIntoView === 'function') {
        results.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'start',
        })
      }
    },
    [directory],
  )

  return (
    <div className="app">
      {config.demoMode ? <DemoBanner /> : null}
      <a className="skip-link" href="#directory-results">
        Skip to results
      </a>
      <SiteHeader />
      <main>
        <Hero />
        <div className="shell filter-shell">
          <FilterBar
            filters={state}
            stateOptions={stateOptions}
            onChange={directory.updateFilters}
            onClear={directory.clearFilters}
            busy={directory.status === 'loading'}
          />
        </div>
        <ResultsSection
          status={directory.status}
          data={directory.data}
          filters={state}
          hasActiveFilters={hasActiveFilters}
          onRetry={directory.retry}
          onClear={directory.clearFilters}
          onPageChange={handlePageChange}
        />
      </main>
      <SiteFooter />
    </div>
  )
}
