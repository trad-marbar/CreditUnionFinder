import { BrandMark } from './icons'

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="shell site-header__inner">
        <a className="brand" href="/" aria-label="Credit Union Finder home">
          <BrandMark />
          <span className="brand__name">
            Credit Union <em>Finder</em>
          </span>
        </a>
        <p className="site-header__meta">
          <span className="site-header__dot" aria-hidden="true" />
          U.S. directory
        </p>
      </div>
    </header>
  )
}
