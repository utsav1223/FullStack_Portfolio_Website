import { useEffect, useState } from 'react';

/**
 * RimlessGlassesOverlay — Minimalist, crystal-clear rimless titanium glasses
 * fitted mathematically to the exact eye coordinates of ScrollCanvas frame-001
 * across desktop (1920x1080) and phone (1080x1920) aspect ratios.
 *
 * Flip ENABLE_RIMLESS_GLASSES = false in App.jsx or revert this commit to roll back.
 */
function computeRimlessLayout(viewportW, viewportH) {
  const isPortrait = viewportW < viewportH;
  const imgAspect = isPortrait ? 1080 / 1920 : 1920 / 1080;
  const viewAspect = viewportW / Math.max(1, viewportH);

  let drawW;
  let drawH;
  if (viewAspect > imgAspect) {
    drawW = viewportW;
    drawH = viewportW / imgAspect;
  } else {
    drawH = viewportH;
    drawW = viewportH * imgAspect;
  }

  const drawX = (viewportW - drawW) * 0.5;
  const drawY = (viewportH - drawH) * 0.5;

  // Measured directly from pixel-grid alignment on Desktop_video & Phone_zip frame-001
  const anchorX = isPortrait ? 0.496 : 0.495;
  const anchorY = isPortrait ? 0.376 : 0.414;
  const widthRatio = isPortrait ? 0.535 : 0.224;

  const width = drawW * widthRatio;
  const height = width * (108 / 420);
  const left = drawX + drawW * anchorX;
  const top = drawY + drawH * anchorY;

  return { left, top, width, height };
}

export default function RimlessGlassesOverlay() {
  const [layout, setLayout] = useState(() =>
    typeof window !== 'undefined'
      ? computeRimlessLayout(window.innerWidth, window.innerHeight)
      : { left: 0, top: 0, width: 0, height: 0 }
  );
  const [scrollOpacity, setScrollOpacity] = useState(1);

  useEffect(() => {
    const updateAll = () => {
      setLayout(computeRimlessLayout(window.innerWidth, window.innerHeight));
      setScrollOpacity(Math.max(0, Math.min(1, 1 - window.scrollY / 90)));
    };

    const onScroll = () => {
      setScrollOpacity(Math.max(0, Math.min(1, 1 - window.scrollY / 90)));
    };

    updateAll();
    window.addEventListener('resize', updateAll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', updateAll);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (scrollOpacity <= 0.01 || layout.width <= 0) {
    return null;
  }

  return (
    <div
      className="rimless-glasses-layer"
      style={{
        opacity: scrollOpacity,
        transform: `translate3d(${layout.left.toFixed(1)}px, ${layout.top.toFixed(1)}px, 0) translate(-50%, -50%)`,
        width: `${layout.width.toFixed(1)}px`,
        height: `${layout.height.toFixed(1)}px`,
      }}
      aria-hidden="true"
    >
      <svg
        className="rimless-glasses-svg"
        viewBox="0 0 420 108"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Crystal-clear anti-reflective glass coating (keeps eyes 100% sharp) */}
          <linearGradient id="crystalGlassLeft" x1="24" y1="14" x2="186" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#94e2ff" stopOpacity="0.14" />
            <stop offset="48%" stopColor="#ffffff" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.11" />
          </linearGradient>
          <linearGradient id="crystalGlassRight" x1="234" y1="14" x2="396" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--accent-bright)" stopOpacity="0.1" />
            <stop offset="52%" stopColor="#ffffff" stopOpacity="0.03" />
            <stop offset="100%" stopColor="#94e2ff" stopOpacity="0.13" />
          </linearGradient>
          {/* Polished rimless glass bevel edge catch */}
          <linearGradient id="bevelEdge" x1="0" y1="14" x2="420" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e2f4ff" stopOpacity="0.46" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#e2f4ff" stopOpacity="0.46" />
          </linearGradient>
          {/* Brushed titanium hardware (bridge & slim temple hinges) */}
          <linearGradient id="titaniumMetal" x1="0" y1="36" x2="420" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="28%" stopColor="#cbd5e1" />
            <stop offset="50%" stopColor="#94a3b8" />
            <stop offset="72%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          {/* Soft diagonal AR glare streak */}
          <linearGradient id="arReflection" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Left & Right Rimless Crystal Lenses (rounded architectural optical shape) */}
        <path
          d="M 38 14 H 172 C 181 14 186 19 186 28 V 74 C 186 90 171 98 148 98 H 60 C 37 98 24 88 24 72 V 28 C 24 19 29 14 38 14 Z"
          fill="url(#crystalGlassLeft)"
          stroke="url(#bevelEdge)"
          strokeWidth="1.15"
        />
        <path
          d="M 248 14 H 382 C 391 14 396 19 396 28 V 72 C 396 88 383 98 360 98 H 272 C 249 98 234 90 234 74 V 28 C 234 19 239 14 248 14 Z"
          fill="url(#crystalGlassRight)"
          stroke="url(#bevelEdge)"
          strokeWidth="1.15"
        />

        {/* Delicate diagonal anti-reflective glare across upper corners */}
        <path d="M 46 17 L 82 17 L 54 88 L 36 82 Z" fill="url(#arReflection)" opacity="0.55" />
        <path d="M 258 17 L 292 17 L 264 88 L 246 82 Z" fill="url(#arReflection)" opacity="0.5" />

        {/* Subtle translucent nose pads resting cleanly beside nasal bridge */}
        <ellipse cx="189" cy="54" rx="4.2" ry="9.5" fill="rgba(226, 232, 240, 0.28)" stroke="rgba(255,255,255,0.35)" strokeWidth="0.7" />
        <ellipse cx="231" cy="54" rx="4.2" ry="9.5" fill="rgba(226, 232, 240, 0.28)" stroke="rgba(255,255,255,0.35)" strokeWidth="0.7" />

        {/* Titanium rimless nose bridge arch & screw pins */}
        <path
          d="M 183 41 C 197 34 223 34 237 41"
          stroke="url(#titaniumMetal)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="M 184 41 L 188 50" stroke="url(#titaniumMetal)" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M 236 41 L 232 50" stroke="url(#titaniumMetal)" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="181" cy="41" r="1.7" fill="#e2e8f0" />
        <circle cx="239" cy="41" r="1.7" fill="#e2e8f0" />

        {/* Slim rimless titanium temple arms & micro pin mounts */}
        <path d="M 4 37 L 27 40" stroke="url(#titaniumMetal)" strokeWidth="2.3" strokeLinecap="round" />
        <path d="M 416 37 L 393 40" stroke="url(#titaniumMetal)" strokeWidth="2.3" strokeLinecap="round" />
        <circle cx="28" cy="40" r="1.8" fill="#e2e8f0" />
        <circle cx="392" cy="40" r="1.8" fill="#e2e8f0" />
      </svg>
    </div>
  );
}
