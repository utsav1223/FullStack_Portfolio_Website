import { useEffect, useState } from 'react';
import { ArrowRight, Lock, Menu, X } from 'lucide-react';

export default function Navbar({
  fullName,
  hasSkills = true,
  hasExperience,
  hasProjects = true,
  hasEducation = true,
  hasCertifications,
  hasAchievements = true,
  customSections = [],
  onOpenAdmin,
}) {
  const [activeId, setActiveId] = useState('top');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const customNavItems = (customSections || [])
    .filter((sec) => sec && sec.showInNav !== false && sec.title)
    .map((sec, idx) => ({
      id: `custom-${sec.id || idx}`,
      label: sec.navLabel || sec.title,
    }));

  const navItems = [
    { id: 'top', label: 'Home' },
    ...(hasSkills ? [{ id: 'skills', label: 'Skills' }] : []),
    ...(hasExperience ? [{ id: 'experience', label: 'Experience' }] : []),
    ...(hasProjects ? [{ id: 'projects', label: 'Projects' }] : []),
    ...(hasEducation ? [{ id: 'education', label: 'Education' }] : []),
    ...(hasCertifications ? [{ id: 'certifications', label: 'Certifications' }] : []),
    ...(hasAchievements ? [{ id: 'achievements', label: 'Achievements' }] : []),
    ...customNavItems,
  ];

  useEffect(() => {
    const ids = [...navItems.map((n) => n.id), 'contact'];
    let rafId = 0;

    const updateActiveSection = () => {
      rafId = 0;
      const elements = ids
        .map((id) => ({ id, el: document.getElementById(id) }))
        .filter((item) => Boolean(item.el));

      if (elements.length === 0) return;

      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 12;
      if (atBottom) {
        setActiveId(elements[elements.length - 1].id);
        return;
      }

      const anchorY = Math.min(window.innerHeight * 0.34, 240);
      let currentId = elements[0].id;

      for (const { id, el } of elements) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY) {
          currentId = id;
        } else {
          break;
        }
      }

      setActiveId(currentId);
      setScrolled(window.scrollY > 24);
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [hasSkills, hasExperience, hasProjects, hasEducation, hasCertifications, hasAchievements, customSections]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  return (
    <>
      <header className={`navbar ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="container navbar-inner">
          <a href="#top" className="nav-brand">
            {fullName || 'Portfolio'}
          </a>

          <nav className="nav-links" aria-label="Primary navigation">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`nav-link ${activeId === item.id ? 'is-active' : ''}`}
                aria-current={activeId === item.id ? 'page' : undefined}
                onClick={() => setActiveId(item.id)}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="nav-edit-btn"
              onClick={onOpenAdmin}
            >
              <Lock size={12} aria-hidden="true" />
              Manage
            </button>

            <a href="#contact" className="cta-pill nav-desktop-cta">
              <span>Get in touch</span>
              <span className="cta-pill-circle" aria-hidden="true">
                <ArrowRight size={14} />
              </span>
            </a>

            <button
              type="button"
              className="nav-mobile-toggle"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
      </header>

      <div
        className={`nav-drawer-backdrop ${mobileOpen ? 'is-open' : ''}`}
        aria-hidden={!mobileOpen}
        onClick={() => setMobileOpen(false)}
      >
        <nav
          className={`nav-drawer-panel ${mobileOpen ? 'is-open' : ''}`}
          aria-label="Mobile navigation"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="nav-drawer-header">
            <span className="nav-brand">{fullName || 'Portfolio'}</span>
            <button
              type="button"
              className="nav-drawer-close"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
            >
              <X size={18} />
            </button>
          </div>

          <div className="nav-drawer-links">
            {navItems.map((item, idx) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={`nav-drawer-link ${activeId === item.id ? 'is-active' : ''}`}
                tabIndex={mobileOpen ? 0 : -1}
                onClick={() => setMobileOpen(false)}
              >
                <span className="nav-drawer-num">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span>{item.label}</span>
              </a>
            ))}
            <a
              href="#contact"
              className={`nav-drawer-link ${activeId === 'contact' ? 'is-active' : ''}`}
              tabIndex={mobileOpen ? 0 : -1}
              onClick={() => setMobileOpen(false)}
            >
              <span className="nav-drawer-num">
                {String(navItems.length + 1).padStart(2, '0')}
              </span>
              <span>Contact</span>
            </a>
          </div>

          <div className="nav-drawer-footer">
            <button
              type="button"
              className="btn"
              style={{ width: '100%' }}
              tabIndex={mobileOpen ? 0 : -1}
              onClick={() => {
                setMobileOpen(false);
                onOpenAdmin();
              }}
            >
              <Lock size={14} aria-hidden="true" />
              Manage Portfolio
            </button>

            <a
              href="#contact"
              className="cta-pill"
              style={{ width: '100%', justifyContent: 'space-between' }}
              tabIndex={mobileOpen ? 0 : -1}
              onClick={() => setMobileOpen(false)}
            >
              <span>Get in touch</span>
              <span className="cta-pill-circle" aria-hidden="true">
                <ArrowRight size={14} />
              </span>
            </a>
          </div>
        </nav>
      </div>
    </>
  );
}
