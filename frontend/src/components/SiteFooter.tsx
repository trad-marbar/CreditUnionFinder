import { BrandMark } from './icons'

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell site-footer__inner">
        <div className="site-footer__brand">
          <a className="brand brand--light" href="/" aria-label="Credit Union Finder home">
            <BrandMark tone="light" />
            <span className="brand__name">
              Credit Union <em>Finder</em>
            </span>
          </a>
          <p>Find a financial home that answers to its members.</p>
        </div>
        <p className="site-footer__fine">
          Independent directory. Not affiliated with or endorsed by the NCUA.
        </p>
      </div>
    </footer>
  )
}
