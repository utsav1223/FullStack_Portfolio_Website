import { useState } from 'react';
import { ArrowUpRight, ExternalLink, Layers } from 'lucide-react';
import ProjectModal from './ProjectModal';

export default function CustomSections({ customSections = [], startNumber = 7 }) {
  const [selected, setSelected] = useState(null);

  if (!Array.isArray(customSections) || customSections.length === 0) {
    return null;
  }

  return (
    <>
      {customSections.map((section, sIdx) => {
        const items = section.items || [];
        if (items.length === 0 && !section.subtitle) return null;

        const numLabel = String(startNumber + sIdx).padStart(2, '0');
        const sectionId = `custom-${section.id || sIdx}`;
        const isCards = section.layout === 'cards';

        return (
          <section
            key={section.id || sIdx}
            id={sectionId}
            className="section section-transparent"
          >
            <div className="container">
              <div className="section-header">
                <div>
                  <p className="section-eyebrow">
                    {numLabel} / {section.eyebrow || section.title}
                  </p>
                  <h2 className="section-title">{section.title}</h2>
                </div>
                {section.subtitle && (
                  <p className="section-desc">{section.subtitle}</p>
                )}
              </div>

              {isCards ? (
                <div className="projects-grid">
                  {items.map((item, iIdx) => {
                    const modalPayload = {
                      title: item.title,
                      subtitle: item.subtitle,
                      overview: item.description,
                      imageUrl: item.imageUrl,
                      techStack: item.tags || [],
                      highlights: item.bullets || [],
                      liveUrl: item.linkUrl || '',
                    };

                    return (
                      <article
                        key={item.id || iIdx}
                        className="project-card project-card-clickable"
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelected({ project: modalPayload, index: iIdx })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelected({ project: modalPayload, index: iIdx });
                          }
                        }}
                      >
                        <div className="project-card-media project-card-media--slate">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.title}
                              className="project-card-img"
                            />
                          ) : (
                            <div className="project-media-grid-bg" aria-hidden="true" />
                          )}

                          <div className="project-media-overlay">
                            <span className="project-media-num">
                              {item.badge || `#${String(iIdx + 1).padStart(2, '0')}`}
                            </span>
                            <span className="project-media-open-hint">
                              Inspect <ArrowUpRight size={13} />
                            </span>
                          </div>

                          {!item.imageUrl && (
                            <div className="project-media-content">
                              <span className="project-media-kicker">
                                <Layers size={12} aria-hidden="true" />
                                {item.category || section.title}
                              </span>
                              <div className="project-media-title">{item.title}</div>
                            </div>
                          )}
                        </div>

                        <div className="project-card-body">
                          <div>
                            <h3 className="project-title">{item.title}</h3>
                            {item.subtitle && (
                              <p className="project-subtitle">{item.subtitle}</p>
                            )}
                          </div>

                          {item.description && (
                            <p className="achievement-desc" style={{ marginTop: 0 }}>
                              {item.description}
                            </p>
                          )}

                          {item.tags && item.tags.length > 0 && (
                            <div className="tech-pills">
                              {item.tags.map((tag, tIdx) => (
                                <span key={`${tag}-${tIdx}`} className="tech-pill">
                                  {tag}
                                </span>
                              ))}
                            </div>
                          )}

                          {item.bullets && item.bullets.length > 0 && (
                            <ul className="impact-list">
                              {item.bullets.slice(0, 3).map((b, bIdx) => (
                                <li key={bIdx}>{b}</li>
                              ))}
                            </ul>
                          )}

                          <div
                            className="project-links"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {item.linkUrl && (
                              <a
                                href={item.linkUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn-primary btn-sm"
                              >
                                <ExternalLink size={13} />
                                {item.linkLabel || 'Open Link'}
                              </a>
                            )}
                            <button
                              type="button"
                              className="btn btn-sm project-details-btn"
                              onClick={() => setSelected({ project: modalPayload, index: iIdx })}
                            >
                              View Details
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="achievements-transparent-grid">
                  {items.map((item, iIdx) => (
                    <article key={item.id || iIdx} className="achievement-row">
                      <div>
                        <div className="achievement-meta">
                          <span className="achievement-category">
                            {item.category || section.title}
                          </span>
                          {item.badge && (
                            <span className="achievement-metric">{item.badge}</span>
                          )}
                        </div>
                        <h3 className="achievement-title">{item.title}</h3>
                        {item.subtitle && (
                          <p className="project-subtitle" style={{ marginTop: '0.2rem' }}>
                            {item.subtitle}
                          </p>
                        )}
                        {item.description && (
                          <p className="achievement-desc">{item.description}</p>
                        )}
                        {item.bullets && item.bullets.length > 0 && (
                          <ul className="impact-list" style={{ marginTop: '0.65rem' }}>
                            {item.bullets.map((b, bIdx) => (
                              <li key={bIdx}>{b}</li>
                            ))}
                          </ul>
                        )}
                        {item.tags && item.tags.length > 0 && (
                          <div className="tech-pills" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
                            {item.tags.map((tag, tIdx) => (
                              <span key={`${tag}-${tIdx}`} className="tech-pill">
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {item.linkUrl && (
                        <div>
                          <a
                            href={item.linkUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-sm"
                          >
                            <ExternalLink size={13} />
                            {item.linkLabel || 'View Details'}
                          </a>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        );
      })}

      <ProjectModal
        project={selected?.project}
        index={selected?.index}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
