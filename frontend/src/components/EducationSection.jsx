import { GraduationCap } from 'lucide-react';
import useRevealOnScroll from '../hooks/useRevealOnScroll';

export default function EducationSection({ education, educations, sectionNumber }) {
  const [sectionRef, visible] = useRevealOnScroll(0.08);
  const rawItems =
    Array.isArray(educations) && educations.length > 0
      ? educations
      : education
        ? [education]
        : [];
  const items = rawItems.filter(
    (item) => item && (item.degree || item.college || (item.coreSubjects || []).length > 0)
  );

  if (items.length === 0) return null;

  return (
    <section
      id="education"
      ref={sectionRef}
      className={`section section-transparent reveal-section ${visible ? 'is-visible' : ''}`}
    >
      <div className="container">
        <div className="section-header">
          <div>
            <p className="section-eyebrow">{sectionNumber} / Academic Foundation</p>
            <h2 className="section-title">Education</h2>
          </div>
        </div>

        <div className="education-stack">
          {items.map((item, eIdx) => {
            const numericCgpa = Number.parseFloat(item.cgpa);
            const shouldShowCgpa =
              item.showCgpa &&
              item.cgpa &&
              (!Number.isNaN(numericCgpa) ? numericCgpa >= 7.5 || item.showCgpa : true);

            return (
              <div
                key={item.id || eIdx}
                className="education-transparent reveal-item"
                style={{ '--reveal-delay': `${Math.min(eIdx * 75, 250)}ms` }}
              >
                <div className="education-top">
                  <div>
                    <h3 className="education-degree">{item.degree}</h3>
                    <p className="education-college">{item.college}</p>
                  </div>

                  <div className="education-metrics">
                    {item.graduationYear && (
                      <span className="metric-badge metric-badge-neutral">
                        <GraduationCap size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                        {item.graduationYear}
                      </span>
                    )}
                    {shouldShowCgpa && (
                      <span className="metric-badge">CGPA / Score: {item.cgpa}</span>
                    )}
                  </div>
                </div>

                {item.coreSubjects && item.coreSubjects.length > 0 && (
                  <>
                    <div className="core-subjects-label">Core Coursework</div>
                    <div className="core-subjects-grid" data-count={item.coreSubjects.length}>
                      {item.coreSubjects.map((subject, idx) => (
                        <div key={`${subject}-${idx}`} className="core-subject-item">
                          <span className="core-subject-num">
                            #{String(idx + 1).padStart(2, '0')}
                          </span>
                          <span>{subject}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
