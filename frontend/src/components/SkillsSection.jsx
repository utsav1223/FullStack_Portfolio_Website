import useRevealOnScroll from '../hooks/useRevealOnScroll';

export default function SkillsSection({ skills, sectionNumber }) {
  const [sectionRef, visible] = useRevealOnScroll(0.08);
  const categories = Object.entries(skills || {}).filter(
    ([, items]) => Array.isArray(items) && items.length > 0
  );

  if (categories.length === 0) return null;

  return (
    <section
      id="skills"
      ref={sectionRef}
      className={`section section-transparent reveal-section ${visible ? 'is-visible' : ''}`}
    >
      <div className="container">
        <div className="section-header">
          <div>
            <p className="section-eyebrow">{sectionNumber} / Stack Overview</p>
            <h2 className="section-title">Technical Skills</h2>
          </div>
          <p className="section-desc">
            Structured across languages, frontend, backend, databases, and cloud tooling for quick scanning.
          </p>
        </div>

        <div className="skills-transparent-grid" data-count={categories.length}>
          {categories.map(([category, items], idx) => (
            <div
              key={category}
              className="skill-transparent-col reveal-item"
              style={{ '--reveal-delay': `${Math.min(idx * 65, 320)}ms` }}
            >
              <div className="skill-category-head">
                <span className="skill-category-title">{category}</span>
                <span className="skill-count">{String(items.length).padStart(2, '0')}</span>
              </div>
              <div className="skill-chips">
                {items.map((skill, sIdx) => (
                  <span key={`${skill}-${sIdx}`} className="skill-chip">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
