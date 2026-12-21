export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="shell hero__grid">
        <div className="hero__copy">
          <p className="eyebrow">
            <span className="eyebrow__line" aria-hidden="true" />
            The member-owned directory
          </p>
          <h1 id="hero-title" className="hero__title">
            Banking that
            <br />
            answers to <span className="hero__accent">you.</span>
          </h1>
          <p className="hero__lede">
            Find credit unions across the United States that answer to their members. Compare
            their size and reach, then find the one that feels like home.
          </p>
        </div>

        <div className="hero__art" aria-hidden="true">
          <div className="hero__art-disc" />
          <svg className="hero__seal" viewBox="0 0 420 420" focusable="false">
            <defs>
              <path
                id="seal-arc"
                d="M210,210 m-158,0 a158,158 0 1,1 316,0 a158,158 0 1,1 -316,0"
              />
            </defs>
            <circle cx="210" cy="210" r="202" fill="var(--forest)" />
            <circle
              cx="210"
              cy="210"
              r="186"
              fill="none"
              stroke="rgba(255,252,245,.34)"
              strokeWidth="1.5"
            />
            <circle
              cx="210"
              cy="210"
              r="128"
              fill="none"
              stroke="rgba(255,252,245,.22)"
              strokeWidth="1"
            />
            <text className="hero__seal-arc" fill="var(--citron)" fontSize="12.5">
              <textPath href="#seal-arc" startOffset="0" textLength="984" lengthAdjust="spacing">
                MEMBER OWNED • PEOPLE HELPING PEOPLE •
              </textPath>
            </text>
            <g
              textAnchor="middle"
              fill="var(--paper)"
              fontFamily="'Fraunces Variable', Georgia, serif"
              fontStyle="italic"
              fontWeight="420"
            >
              <text x="210" y="191" fontSize="58">
                people
              </text>
              <text x="210" y="246" fontSize="58">
                helping
              </text>
              <text x="210" y="303" fontSize="58" fill="var(--citron)">
                people.
              </text>
            </g>
            <g fill="var(--citron)">
              <path d="M148 323c3.2 0 5.5 2.3 5.5 5.5 0 3.8-5.5 9-5.5 9s-5.5-5.2-5.5-9c0-3.2 2.3-5.5 5.5-5.5Z" />
              <path d="M264 110c3.2 0 5.5 2.3 5.5 5.5 0 3.8-5.5 9-5.5 9s-5.5-5.2-5.5-9c0-3.2 2.3-5.5 5.5-5.5Z" />
            </g>
          </svg>
          <svg className="hero__spark hero__spark--one" viewBox="0 0 48 48" focusable="false">
            <path
              d="M24 2c1.8 12.5 7.5 18.2 20 20-12.5 1.8-18.2 7.5-20 20-1.8-12.5-7.5-18.2-20-20 12.5-1.8 18.2-7.5 20-20Z"
              fill="var(--forest)"
            />
          </svg>
          <svg className="hero__spark hero__spark--two" viewBox="0 0 32 32" focusable="false">
            <path
              d="M16 1c1.2 8.3 5 12.1 13.5 13.5C21 15.9 17.2 19.7 16 28c-1.2-8.3-5-12.1-13.5-13.5C11 13.1 14.8 9.3 16 1Z"
              fill="var(--citron)"
              stroke="var(--forest)"
              strokeWidth="1.6"
            />
          </svg>
        </div>
      </div>
    </section>
  )
}
