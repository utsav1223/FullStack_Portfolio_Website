export default function PortfolioSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading portfolio">
      <section className="hero-section">
        <div className="container">
          <div className="hero-split">
            <div className="hero-left">
              <div className="loading-status-pill">
                <span className="loading-spinner" aria-hidden="true" />
                <span>Loading portfolio...</span>
              </div>

              <div className="skeleton-line skeleton-eyebrow" />
              <div className="skeleton-line skeleton-title" />
              <div className="skeleton-line skeleton-title-short" />
              <div className="skeleton-line skeleton-pill-wide" />

              <div className="skeleton-row">
                <div className="skeleton-pill" />
                <div className="skeleton-pill" />
                <div className="skeleton-pill" />
              </div>
            </div>

            <div className="hero-center-spacer" aria-hidden="true" />

            <div className="hero-right">
              <div className="skeleton-line skeleton-statement" />
              <div className="skeleton-line skeleton-statement-sub" />
              <div className="skeleton-line skeleton-summary" />
              <div className="skeleton-line skeleton-summary-short" />
            </div>
          </div>

          <div className="hero-index-bar" aria-hidden="true">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="skeleton-index-item">
                <div className="skeleton-line skeleton-index-line" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-transparent" aria-hidden="true">
        <div className="container">
          <div className="skeleton-line skeleton-eyebrow" style={{ marginBottom: '0.8rem' }} />
          <div className="skeleton-line skeleton-section-title" style={{ marginBottom: '2rem' }} />
          <div className="skeleton-cards-grid">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="skeleton-card">
                <div className="skeleton-line skeleton-card-title" />
                <div className="skeleton-line skeleton-card-body" />
                <div className="skeleton-line skeleton-card-body-short" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
