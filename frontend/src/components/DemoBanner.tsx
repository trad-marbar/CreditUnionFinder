export function DemoBanner() {
  return (
    <aside className="demo-banner" role="note" aria-label="Demo data notice">
      <div className="demo-banner__inner">
        <span className="demo-banner__tag">
          <span className="demo-banner__dot" aria-hidden="true" />
          Demo data
        </span>
        <span className="demo-banner__text">Sample credit unions, not live NCUA records.</span>
      </div>
    </aside>
  )
}
