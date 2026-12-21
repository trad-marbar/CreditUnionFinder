const SKELETON_CARDS = Array.from({ length: 9 }, (_, index) => index)

export function LoadingState() {
  return (
    <div className="loading-state">
      <p className="status-line" role="status">
        <span className="spinner" aria-hidden="true" />
        Loading credit unions…
      </p>
      <div className="card-grid skeleton-grid" aria-hidden="true">
        {SKELETON_CARDS.map((index) => (
          <div className="cu-card cu-card--skeleton" key={index}>
            <div className="skeleton-row skeleton-row--top">
              <span className="skeleton skeleton--tiny" />
              <span className="skeleton skeleton--circle" />
            </div>
            <span className="skeleton skeleton--title" />
            <span className="skeleton skeleton--subtitle" />
            <div className="skeleton-stats">
              <span className="skeleton skeleton--stat" />
              <span className="skeleton skeleton--stat" />
              <span className="skeleton skeleton--stat" />
            </div>
            <span className="skeleton skeleton--button" />
          </div>
        ))}
      </div>
    </div>
  )
}
