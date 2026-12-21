import { AlertIcon, RefreshIcon } from './icons'

interface ErrorStateProps {
  onRetry: () => void
}

export function ErrorState({ onRetry }: ErrorStateProps) {
  return (
    <div className="state-panel error-state" role="alert">
      <div className="state-panel__art state-panel__art--error" aria-hidden="true">
        <AlertIcon width="40" height="40" />
      </div>
      <p className="state-panel__kicker">A small detour</p>
      <h3 className="state-panel__title">We couldn't load credit unions</h3>
      <p className="state-panel__copy">
        The directory is temporarily unavailable. Check your connection and try again in a
        moment.
      </p>
      <button className="button button--primary" type="button" onClick={onRetry}>
        Try again
        <RefreshIcon width="18" height="18" />
      </button>
    </div>
  )
}
