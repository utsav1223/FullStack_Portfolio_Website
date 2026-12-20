import { useEffect, useRef } from 'react';
import { Code2 } from 'lucide-react';

/**
 * SectionDevelopCursor — Automatically wakes up on scroll after the Home Hero
 * and glides a glowing "Builder Cursor" across each post-hero section's header
 * and cards, visually compiling/developing each block as it enters the viewport.
 *
 * Flip ENABLE_SECTION_DEVELOPER = false in App.jsx to disable cleanly.
 */
function getSectionLabel(sectionEl) {
  const titleEl = sectionEl.querySelector('.section-title, .projects-hero-title, .footer-cta-title');
  const raw = titleEl?.textContent?.replace(/\s+/g, ' ').trim();
  if (raw) {
    return raw.length > 22 ? `${raw.slice(0, 20)}...` : raw;
  }
  return sectionEl.id ? `<${sectionEl.id} />` : 'Section';
}

export default function SectionDevelopCursor() {
  const cursorRef = useRef(null);
  const labelRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    const cursorEl = cursorRef.current;
    const labelEl = labelRef.current;
    if (!cursorEl || !labelEl) return undefined;

    let activeRaf = 0;
    let hideTimer = 0;
    let disposed = false;
    const developedSet = new WeakSet();
    const cardTimers = new Set();

    const clearPending = () => {
      if (activeRaf) {
        cancelAnimationFrame(activeRaf);
        activeRaf = 0;
      }
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = 0;
      }
      cardTimers.forEach((id) => clearTimeout(id));
      cardTimers.clear();
    };

    const runBuildSequence = (sectionEl) => {
      if (disposed || !sectionEl) return;
      clearPending();

      const headerEl = sectionEl.querySelector(
        '.section-header, .projects-hero-header, .footer-cta-band'
      );
      const itemNodes = Array.from(
        sectionEl.querySelectorAll(
          '.reveal-item, .exp-stat-card, .exp-company-header, .exp-card'
        )
      ).slice(0, 6);

      const targets = [headerEl, ...itemNodes].filter(Boolean);
      if (targets.length === 0) return;

      const label = getSectionLabel(sectionEl);
      labelEl.textContent = `Developing ${label}`;
      cursorEl.classList.add('is-active');

      const waypoints = targets.map((node, idx) => {
        const rect = node.getBoundingClientRect();
        const badgeReserve = window.innerWidth < 640 ? 156 : 190;
        const clampedTop = Math.max(74, Math.min(window.innerHeight - 64, rect.top + Math.min(34, rect.height * 0.25)));
        const clampedLeft = Math.max(
          18,
          Math.min(
            window.innerWidth - badgeReserve,
            rect.left + (idx === 0 ? Math.min(220, rect.width * 0.3) : Math.min(130, rect.width * 0.38))
          )
        );
        return { x: clampedLeft, y: clampedTop, node };
      });

      const totalDuration = Math.min(1050, Math.max(520, waypoints.length * 165));
      const startTime = performance.now();
      let stampedCount = 0;

      const step = (now) => {
        if (disposed) return;
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / totalDuration);

        const segFloat = progress * Math.max(1, waypoints.length - 1);
        const segIdx = Math.min(waypoints.length - 1, Math.floor(segFloat));
        const nextIdx = Math.min(waypoints.length - 1, segIdx + 1);
        const localT = segFloat - segIdx;
        const smoothT = localT * localT * (3 - 2 * localT);

        const from = waypoints[segIdx];
        const to = waypoints[nextIdx];
        const x = from.x + (to.x - from.x) * smoothT;
        const y = from.y + (to.y - from.y) * smoothT;

        cursorEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;

        // Pulse each card with a brief build highlight right as cursor visits it
        const targetIndex = Math.min(waypoints.length - 1, Math.floor(progress * waypoints.length));
        while (stampedCount <= targetIndex) {
          const targetNode = waypoints[stampedCount]?.node;
          if (targetNode) {
            targetNode.classList.add('is-cursor-built');
            const tid = window.setTimeout(() => {
              targetNode.classList.remove('is-cursor-built');
              cardTimers.delete(tid);
            }, 650);
            cardTimers.add(tid);
          }
          stampedCount += 1;
        }

        if (progress < 1) {
          activeRaf = requestAnimationFrame(step);
        } else {
          activeRaf = 0;
          hideTimer = window.setTimeout(() => {
            cursorEl.classList.remove('is-active');
          }, 260);
        }
      };

      activeRaf = requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const section = entry.target;
          if (!entry.isIntersecting) {
            developedSet.delete(section);
            section.classList.remove('is-section-developed');
            continue;
          }
          if (developedSet.has(section)) continue;
          developedSet.add(section);
          section.classList.add('is-section-developed');
          runBuildSequence(section);
          break;
        }
      },
      { threshold: 0.06, rootMargin: '-24px 0px -56px 0px' }
    );

    const observeSections = () => {
      const nodes = document.querySelectorAll('.content-sections section, footer.footer');
      nodes.forEach((sec) => observer.observe(sec));
    };

    observeSections();

    // Observe dynamic custom sections / async portfolio mount
    const mutObserver = new MutationObserver(() => {
      observeSections();
    });
    const shell = document.querySelector('.content-sections');
    if (shell) {
      mutObserver.observe(shell, { childList: true, subtree: false });
    }

    // Also update local card mouse coordinates for subtle blueprint rim glow while hovering cards
    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      const target = e.target instanceof Element ? e.target : null;
      const card = target?.closest(
        '.project-card, .skill-transparent-col, .education-transparent, .achievement-row, .certification-row, .exp-card, .exp-stat-card'
      );
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--card-mx', `${(e.clientX - rect.left).toFixed(1)}px`);
      card.style.setProperty('--card-my', `${(e.clientY - rect.top).toFixed(1)}px`);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      disposed = true;
      clearPending();
      observer.disconnect();
      mutObserver.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, []);

  return (
    <div ref={cursorRef} className="dev-builder-cursor" aria-hidden="true">
      <span className="dev-builder-pointer" />
      <span className="dev-builder-badge">
        <Code2 size={12} />
        <span ref={labelRef}>Developing section</span>
      </span>
    </div>
  );
}
