import { Award, ExternalLink } from 'lucide-react';
import useRevealOnScroll from '../hooks/useRevealOnScroll';
import { safeHref } from '../utils/safeHref';

export default function CertificationsSection({ certifications, sectionNumber }) {
  const [sectionRef, visible] = useRevealOnScroll(0.08);
  if (!certifications || certifications.length === 0) return null;

  return (
    <section
      id="certifications"
      ref={sectionRef}
      className={`section section-transparent reveal-section ${visible ? 'is-visible' : ''}`}
    >
      <div className="container">
        <div className="section-header">
          <div>
            <p className="section-eyebrow">{sectionNumber} / Verified Credentials</p>
            <h2 className="section-title">Certifications</h2>
          </div>
          <p className="section-desc">
            Industry-recognized technical credentials validating cloud, API, and backend engineering fundamentals.
          </p>
        </div>

        <div
          className="certifications-transparent-grid"
          data-count={certifications.length}
        >
          {certifications.map((cert, idx) => (
            <article
              key={cert.id || idx}
              className="certification-row reveal-item"
              style={{ '--reveal-delay': `${Math.min(idx * 70, 280)}ms` }}
            >
              <div className="certification-top">
                <div className="certification-issuer-row">
                  <span className="certification-icon" aria-hidden="true">
                    <Award size={15} />
                  </span>
                  <span className="certification-issuer">{cert.issuer}</span>
                </div>
                {cert.date && (
                  <span className="certification-date">{cert.date}</span>
                )}
              </div>

              <h3 className="certification-title">{cert.title}</h3>

              <div className="certification-bottom">
                {cert.credentialId ? (
                  <span className="certification-id">ID: {cert.credentialId}</span>
                ) : (
                  <span />
                )}

                {safeHref(cert.url) && (
                  <a
                    href={safeHref(cert.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm"
                  >
                    <ExternalLink size={13} />
                    Verify
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
