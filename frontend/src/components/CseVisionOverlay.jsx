import { useEffect, useRef, useState } from 'react';
import { ScanEye, Sparkles, EyeOff } from 'lucide-react';

/**
 * CseVisionOverlay — Lando-Norris-inspired cursor/touch spotlight reveal tailored
 * for a B.Tech CSE student & Full-Stack / AI Engineer.
 *
 * Self-contained & cleanly rollbackable: flip ENABLE_CSE_VISION in App.jsx or
 * revert the commit cleanly.
 */
const FACE_CSE_CALLOUTS = [
  {
    slot: 'tl',
    title: 'Web Development',
    detail: 'MERN · React · Next · Node.js',
  },
  {
    slot: 'tr',
    title: 'DSA & Problem Solving',
    detail: 'C++ · Graphs · Trees · DP',
  },
  {
    slot: 'bl',
    title: 'System Design & APIs',
    detail: 'REST · Auth · Scalable Cloud',
  },
  {
    slot: 'br',
    title: 'Core CS & AI',
    detail: 'OS · DBMS · CN · OOP · Byte AI',
  },
];

const CODE_TOKENS = [
  { x: '9%', y: '18%', text: 'const stack = ["Web Dev", "DSA", "AI"];' },
  { x: '74%', y: '18%', text: 'time: O(log n) // optimal' },
  { x: '8%', y: '68%', text: 'SELECT * FROM core_cs WHERE cgpa >= 8;' },
  { x: '71%', y: '70%', text: 'git push origin main // 200 OK' },
];

export default function CseVisionOverlay() {
  const layerRef = useRef(null);
  const ringRef = useRef(null);
  const coordsRef = useRef(null);

  // 'scan'        = default smooth face sweep + instant hover/touch handoff over face
  // 'interactive' = hover/touch over face only
  // 'off'         = disabled
  const [mode, setMode] = useState('scan');
  const [heroVisible, setHeroVisible] = useState(true);
  const [isTouchViewport, setIsTouchViewport] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(hover: none), (pointer: coarse)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(hover: none), (pointer: coarse)');
    const onChange = () => setIsTouchViewport(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    const ring = ringRef.current;
    if (!layer || !ring) return undefined;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileInit = window.innerWidth <= 900;
    const state = {
      tx: window.innerWidth * 0.5,
      ty: window.innerHeight * (isMobileInit ? 0.25 : 0.36),
      cx: window.innerWidth * 0.5,
      cy: window.innerHeight * (isMobileInit ? 0.25 : 0.36),
      targetOpacity: mode === 'scan' ? 1 : 0,
      opacity: mode === 'scan' ? 1 : 0,
      pointerOverFace: false,
      lastTime: 0,
      rafId: 0,
      inHero: window.scrollY < window.innerHeight * 0.72,
    };

    const setHeroFlag = () => {
      const nextInHero = window.scrollY < window.innerHeight * 0.72;
      if (nextInHero !== state.inHero) {
        state.inHero = nextInHero;
        setHeroVisible(nextInHero);
        if (!nextInHero) {
          state.targetOpacity = 0;
          schedule();
        } else if (mode === 'scan') {
          state.targetOpacity = 1;
          schedule();
        }
      }
    };

    const applyVars = () => {
      const finalOpacity = state.inHero && mode !== 'off' ? state.opacity : 0;
      layer.style.setProperty('--vx', `${state.cx.toFixed(1)}px`);
      layer.style.setProperty('--vy', `${state.cy.toFixed(1)}px`);
      layer.style.setProperty('--v-opacity', finalOpacity.toFixed(3));
      ring.style.transform = `translate3d(${state.cx.toFixed(1)}px, ${state.cy.toFixed(1)}px, 0)`;
      ring.style.opacity = finalOpacity.toFixed(3);
      if (coordsRef.current) {
        coordsRef.current.textContent = `X:${Math.round(state.cx)} Y:${Math.round(state.cy)}`;
      }
    };

    const tick = (now) => {
      state.rafId = 0;
      const dt = state.lastTime ? Math.min((now - state.lastTime) / 1000, 0.05) : 1 / 60;
      state.lastTime = now;

      if (mode === 'scan' && state.inHero) {
        if (!state.pointerOverFace && !reducedMotion) {
          const w = window.innerWidth;
          const h = window.innerHeight;
          const t = now * 0.00135;
          const spreadX = w <= 900 ? w * 0.14 : w * 0.085;
          const spreadY = h < 700 ? h * 0.05 : h * 0.065;
          state.tx = w * 0.5 + Math.sin(t) * spreadX;
          state.ty = h * (w <= 900 ? 0.25 : 0.36) + Math.sin(t * 2) * spreadY;
        }
        state.targetOpacity = 1;
      }

      const posEase = reducedMotion ? 1 : 1 - Math.exp(-14 * dt);
      const opEase = reducedMotion ? 1 : 1 - Math.exp(-11 * dt);
      state.cx += (state.tx - state.cx) * posEase;
      state.cy += (state.ty - state.cy) * posEase;
      const goalOpacity = state.inHero && mode !== 'off' ? state.targetOpacity : 0;
      state.opacity += (goalOpacity - state.opacity) * opEase;

      applyVars();

      const keepAnimating =
        (mode === 'scan' && state.inHero && (!reducedMotion || state.pointerOverFace)) ||
        Math.abs(state.tx - state.cx) > 0.35 ||
        Math.abs(state.ty - state.cy) > 0.35 ||
        Math.abs(goalOpacity - state.opacity) > 0.01;

      if (keepAnimating) {
        state.rafId = requestAnimationFrame(tick);
      } else {
        state.lastTime = 0;
      }
    };

    function schedule() {
      if (!state.rafId) {
        state.rafId = requestAnimationFrame(tick);
      }
    }

    const isFaceHotspot = (x, y, target) => {
      if (target instanceof Element) {
        const blocked = target.closest(
          'a, button, input, textarea, select, .navbar, .mobile-nav-drawer, .hero-left, .hero-right, .hero-index-bar, .ai-panel, .ai-bot-launcher, .theme-picker-root, .drawer-backdrop, .modal-backdrop'
        );
        if (blocked) return false;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (w <= 900) {
        return x >= w * 0.1 && x <= w * 0.9 && y >= h * 0.08 && y <= h * 0.46;
      }
      return x >= w * 0.31 && x <= w * 0.69 && y >= h * 0.11 && y <= h * 0.78;
    };

    const onPointerMove = (e) => {
      if (mode === 'off' || !state.inHero || e.pointerType === 'touch') return;
      const inside = isFaceHotspot(e.clientX, e.clientY, e.target);
      state.pointerOverFace = inside;
      if (inside) {
        state.tx = e.clientX;
        state.ty = e.clientY;
        state.targetOpacity = 1;
      } else if (mode === 'interactive') {
        state.targetOpacity = 0;
      }
      schedule();
    };

    const onPointerDown = (e) => {
      if (mode === 'off' || !state.inHero) return;
      const inside = isFaceHotspot(e.clientX, e.clientY, e.target);
      state.pointerOverFace = inside;
      if (inside) {
        state.tx = e.clientX;
        state.ty = e.clientY;
        state.targetOpacity = 1;
      } else if (mode === 'interactive') {
        state.targetOpacity = 0;
      }
      schedule();
    };

    const onTouchMove = (e) => {
      if (mode === 'off' || !state.inHero || !e.touches?.[0]) return;
      const touch = e.touches[0];
      const inside = isFaceHotspot(touch.clientX, touch.clientY, e.target);
      state.pointerOverFace = inside;
      if (inside) {
        state.tx = touch.clientX;
        state.ty = touch.clientY;
        state.targetOpacity = 1;
      } else if (mode === 'interactive') {
        state.targetOpacity = 0;
      }
      schedule();
    };

    const onTouchEnd = () => {
      state.pointerOverFace = false;
      if (mode === 'scan') schedule();
    };

    const onLeave = () => {
      state.pointerOverFace = false;
      if (mode === 'interactive') {
        state.targetOpacity = 0;
      }
      if (mode !== 'off') schedule();
    };

    if (mode === 'scan') {
      state.targetOpacity = 1;
      applyVars();
      schedule();
    } else if (mode === 'off') {
      state.targetOpacity = 0;
      applyVars();
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('scroll', setHeroFlag, { passive: true });
    window.addEventListener('resize', setHeroFlag, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      if (state.rafId) cancelAnimationFrame(state.rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('scroll', setHeroFlag);
      window.removeEventListener('resize', setHeroFlag);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [mode]);

  const cycleMode = () => {
    setMode((prev) => {
      if (prev === 'scan') return 'interactive';
      if (prev === 'interactive') return 'off';
      return 'scan';
    });
  };

  return (
    <>
      <div
        ref={layerRef}
        className={`cse-vision-layer ${mode === 'off' ? 'is-disabled' : ''}`}
        aria-hidden="true"
      >
        <div className="cse-vision-grid" />
        <div className="cse-vision-scanlines" />

        <svg
          className="cse-vision-visor-svg"
          viewBox="0 0 1200 800"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id="cseVisorStroke" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#38bdf8" stopOpacity="0.95" />
              <stop offset="100%" stopColor="var(--accent-bright)" stopOpacity="0.95" />
            </linearGradient>
            <radialGradient id="cseFaceGlow" cx="50%" cy="38%" r="36%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.12" />
              <stop offset="100%" stopColor="transparent" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="1200" height="800" fill="url(#cseFaceGlow)" />

          <g className="cse-svg-arcs" fill="none" stroke="url(#cseVisorStroke)">
            <circle cx="600" cy="300" r="195" strokeWidth="1.2" strokeDasharray="8 10" opacity="0.58" />
            <circle cx="600" cy="300" r="245" strokeWidth="1" strokeDasharray="3 14" opacity="0.42" />
            <path d="M 380 205 L 405 180 L 445 180" strokeWidth="2" opacity="0.88" />
            <path d="M 820 205 L 795 180 L 755 180" strokeWidth="2" opacity="0.88" />
            <path d="M 380 395 L 405 420 L 445 420" strokeWidth="2" opacity="0.88" />
            <path d="M 820 395 L 795 420 L 755 420" strokeWidth="2" opacity="0.88" />
          </g>

          <g fill="rgba(8, 12, 22, 0.44)" stroke="url(#cseVisorStroke)" strokeWidth="2.4">
            <polygon points="482,256 575,256 584,284 562,306 492,306 474,282" />
            <polygon points="625,256 718,256 726,282 708,306 638,306 616,284" />
            <path d="M 575 270 L 625 270" fill="none" strokeWidth="2.5" />
            <path d="M 474 274 L 420 264 L 385 288" fill="none" strokeWidth="1.6" />
            <path d="M 726 274 L 780 264 L 815 288" fill="none" strokeWidth="1.6" />
          </g>

          <g fontFamily="JetBrains Mono, monospace" fontSize="11.5" fontWeight="700" fill="#e2f4ff" opacity="0.96">
            <text x="498" y="285">WEB DEV</text>
            <text x="641" y="285">DSA · O(1)</text>
          </g>

          <g fill="none" stroke="url(#cseVisorStroke)" strokeWidth="1.5" opacity="0.72">
            <path d="M 474 345 L 415 395 L 330 395 L 290 435" />
            <path d="M 726 345 L 785 395 L 870 395 L 910 435" />
            <path d="M 545 435 L 545 505 L 470 555" />
            <path d="M 655 435 L 655 505 L 730 555" />
            <path d="M 600 445 L 600 615" strokeDasharray="5 7" />
          </g>

          <g fill="var(--accent-bright)">
            <circle cx="415" cy="395" r="4" />
            <circle cx="785" cy="395" r="4" />
            <circle cx="290" cy="435" r="4.5" />
            <circle cx="910" cy="435" r="4.5" />
            <circle cx="470" cy="555" r="4" />
            <circle cx="730" cy="555" r="4" />
          </g>
        </svg>

        {/* Crisp HTML HUD callout pills centered around the face portrait */}
        <div className="cse-face-hud-cluster">
          <div className="cse-face-core-banner">B.TECH CSE // WEB DEV · DSA · AI</div>
          {FACE_CSE_CALLOUTS.map((item) => (
            <div key={item.slot} className={`cse-face-callout cse-face-callout--${item.slot}`}>
              <span className="cse-callout-title">{item.title}</span>
              <span className="cse-callout-detail">{item.detail}</span>
            </div>
          ))}
        </div>

        <div className="cse-vision-tokens">
          {CODE_TOKENS.map((item) => (
            <span
              key={item.text}
              className="cse-code-token"
              style={{ left: item.x, top: item.y }}
            >
              {item.text}
            </span>
          ))}
        </div>
      </div>

      <div
        ref={ringRef}
        className={`cse-vision-lens-ring ${mode === 'off' ? 'is-disabled' : ''}`}
        aria-hidden="true"
      >
        <span className="cse-lens-tag">WEB DEV · DSA</span>
        <span ref={coordsRef} className="cse-lens-coords">
          X:0 Y:0
        </span>
      </div>

      {heroVisible && (
        <button
          type="button"
          className={`cse-vision-pill ${mode !== 'off' ? 'is-active' : ''}`}
          onClick={cycleMode}
          title="Switch CSE X-Ray spotlight mode (Hover / Auto Scan / Off)"
          aria-label={`CSE X-Ray mode: ${mode}. Click to switch.`}
        >
          {mode === 'off' ? (
            <EyeOff size={13} />
          ) : mode === 'scan' ? (
            <Sparkles size={13} />
          ) : (
            <ScanEye size={13} />
          )}
          <span>
            {mode === 'scan'
              ? 'CSE X-Ray · Live Face Scan'
              : mode === 'interactive'
                ? isTouchViewport
                  ? 'Touch Face · CSE X-Ray'
                  : 'Hover Face · Only'
                : 'CSE X-Ray · Off'}
          </span>
        </button>
      )}
    </>
  );
}
