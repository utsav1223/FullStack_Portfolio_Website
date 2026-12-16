import { ExternalLink } from 'lucide-react';
import useRevealOnScroll from '../hooks/useRevealOnScroll';
import { safeHref } from '../utils/safeHref';

export default function AchievementsSection({ achievements, sectionNumber }) {
  const [sectionRef, visible] = useRevealOnScroll(0.08);
  if (!achievements || achievements.length === 0) return null;

  return (
    <section
      id="achievements"
      ref={sectionRef}
      className={`section section-transparent reveal-section ${visible ? 'is-visible' : ''}`}
    >
      <div className="container">
        <div className="section-header">
          <div>
            <p className="section-eyebrow">{sectionNumber} / High-Signal Proof</p>
            <h2 className="section-title">Achievements &amp; Coding Profiles</h2>
          </div>
        </div>

        <div className="achievements-transparent-grid" data-count={achievements.length}>
          {achievements.map((item, idx) => (
            <article
              key={item.id || idx}
              className="achievement-row reveal-item"
              style={{ '--reveal-delay': `${Math.min(idx * 70, 280)}ms` }}
            >
              <div>
                <div className="achievement-meta">
                  <span className="achievement-category">{item.category}</span>
                  {item.metric && (
                    <span className="achievement-metric">{item.metric}</span>
                  )}
                </div>
                <h3 className="achievement-title">{item.title}</h3>
                {item.description && (
                  <p className="achievement-desc">{item.description}</p>
                )}
              </div>

              {safeHref(item.url) && (
                <div>
                  <a
                    href={safeHref(item.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    <ExternalLink size={13} />
                    Verify Profile
                  </a>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
