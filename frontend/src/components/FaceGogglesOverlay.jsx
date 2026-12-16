import { useEffect, useState } from 'react';

/**
 * FaceGogglesOverlay — Places sleek cyber/AR developer goggles aligned
 * mathematically to ScrollCanvas frame-001 eye coordinates across all
 * desktop & mobile aspect ratios, fading out smoothly once scrolling starts.
 *
 * Toggle ENABLE_FACE_GOGGLES in App.jsx or revert this commit to roll back.
 */
function computeGogglesLayout(viewportW, viewportH) {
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

  // Measured from photos_zip/ezgif-frame-001.jpg (1920x1080) & phone_photo/ezgif-frame-001.jpg (1080x1920)
  const anchorX = isPortrait ? 0.505 : 0.493;
  const anchorY = isPortrait ? 0.382 : 0.375;
  const widthRatio = isPortrait ? 0.655 : 0.224;

  const width = drawW * widthRatio;
  const height = width * 0.34;
  const left = drawX + drawW * anchorX;
  const top = drawY + drawH * anchorY;

  return { left, top, width, height };
}

export default function FaceGogglesOverlay() {
  const [layout, setLayout] = useState(() =>
    typeof window !== 'undefined'
      ? computeGogglesLayout(window.innerWidth, window.innerHeight)
      : { left: 0, top: 0, width: 0, height: 0 }
  );
  const [scrollOpacity, setScrollOpacity] = useState(1);

  useEffect(() => {
    const updateMetrics = () => {
      setLayout(computeGogglesLayout(window.innerWidth, window.innerHeight));
      const fade = Math.max(0, Math.min(1, 1 - window.scrollY / 95));
      setScrollOpacity(fade);
    };

    const onScroll = () => {
      const fade = Math.max(0, Math.min(1, 1 - window.scrollY / 95));
      setScrollOpacity(fade);
    };

    updateMetrics();
    window.addEventListener('resize', updateMetrics, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('resize', updateMetrics);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  if (scrollOpacity <= 0.01 || layout.width <= 0) {
    return null;
  }

  return (
    <div
      className="face-goggles-layer"
      style={{
        opacity: scrollOpacity,
        transform: `translate3d(${layout.left.toFixed(1)}px, ${layout.top.toFixed(1)}px, 0) translate(-50%, -50%)`,
        width: `${layout.width.toFixed(1)}px`,
        height: `${layout.height.toFixed(1)}px`,
      }}
      aria-hidden="true"
    >
      <svg
        className="face-goggles-svg"
        viewBox="0 0 420 144"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Semi-transparent polarized smoke lens tint */}
          <linearGradient id="lensSmokeLeft" x1="18" y1="20" x2="176" y2="122" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#091522" stopOpacity="0.88" />
            <stop offset="55%" stopColor="#0e1726" stopOpacity="0.78" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.22" />
          </linearGradient>
          <linearGradient id="lensSmokeRight" x1="244" y1="20" x2="402" y2="122" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="45%" stopColor="#141124" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#070b14" stopOpacity="0.9" />
          </linearGradient>
          {/* Matte graphite metallic frame */}
          <linearGradient id="frameTitanium" x1="0" y1="16" x2="420" y2="128" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#262b38" />
            <stop offset="35%" stopColor="#0e1118" />
            <stop offset="50%" stopColor="#32394a" />
            <stop offset="70%" stopColor="#0d1017" />
            <stop offset="100%" stopColor="#252936" />
          </linearGradient>
          {/* Accent edge highlight */}
          <linearGradient id="accentTrim" x1="12" y1="24" x2="408" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.7" />
            <stop offset="50%" stopColor="var(--accent)" stopOpacity="0.9" />
            <stop offset="100%" stopColor="var(--accent-bright)" stopOpacity="0.75" />
          </linearGradient>
          {/* Diagonal glossy specular reflection */}
          <linearGradient id="lensGlare" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.26" />
            <stop offset="45%" stopColor="#ffffff" stopOpacity="0.05" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle drop shadow under frame onto bridge & cheeks */}
        <ellipse cx="104" cy="84" rx="82" ry="44" fill="#000000" fillOpacity="0.45" />
        <ellipse cx="316" cy="84" rx="82" ry="44" fill="#000000" fillOpacity="0.45" />

        {/* Temple arms tucking cleanly toward ears */}
        <path
          d="M 16 42 L 2 48 L 4 62 L 22 58 Z"
          fill="#0c0f16"
          stroke="#272e3f"
          strokeWidth="1.5"
        />
        <path
          d="M 404 42 L 418 48 L 416 62 L 398 58 Z"
          fill="#0c0f16"
          stroke="#272e3f"
          strokeWidth="1.5"
        />

        {/* Nose bridge & double-bar cyber brow */}
        <path
          d="M 176 34 C 194 27 226 27 244 34 L 236 52 C 222 46 198 46 184 52 Z"
          fill="url(#frameTitanium)"
          stroke="#353d4f"
          strokeWidth="1.5"
        />
        <path
          d="M 28 24 C 130 16 290 16 392 24"
          stroke="url(#accentTrim)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Left frame & dark lens */}
        <path
          d="M 18 36 C 24 24 62 20 120 22 C 166 23 186 30 189 48 C 192 78 176 118 134 126 C 84 134 34 118 22 86 C 15 68 14 48 18 36 Z"
          fill="url(#frameTitanium)"
          stroke="#3b4358"
          strokeWidth="2.4"
        />
        <path
          d="M 28 42 C 33 32 66 29 118 30 C 158 31 175 37 178 52 C 180 78 166 110 130 117 C 85 125 43 111 32 84 C 26 68 24 52 28 42 Z"
          fill="url(#lensSmokeLeft)"
          stroke="rgba(56, 189, 248, 0.35)"
          strokeWidth="1.2"
        />
        {/* Left glossy glare streak */}
        <path
          d="M 46 38 L 92 36 L 62 110 L 38 96 Z"
          fill="url(#lensGlare)"
        />
        <path
          d="M 104 36 L 122 36 L 94 114 L 78 114 Z"
          fill="url(#lensGlare)"
          opacity="0.65"
        />

        {/* Right frame & dark lens */}
        <path
          d="M 402 36 C 396 24 358 20 300 22 C 254 23 234 30 231 48 C 228 78 244 118 286 126 C 336 134 386 118 398 86 C 405 68 406 48 402 36 Z"
          fill="url(#frameTitanium)"
          stroke="#3b4358"
          strokeWidth="2.4"
        />
        <path
          d="M 392 42 C 387 32 354 29 302 30 C 262 31 245 37 242 52 C 240 78 254 110 290 117 C 335 125 377 111 388 84 C 394 68 396 52 392 42 Z"
          fill="url(#lensSmokeRight)"
          stroke="rgba(var(--accent-rgb), 0.4)"
          strokeWidth="1.2"
        />
        {/* Right glossy glare streak */}
        <path
          d="M 262 37 L 306 36 L 276 111 L 254 98 Z"
          fill="url(#lensGlare)"
        />
        {/* Subtle developer AR HUD detail in right corner of lens */}
        <path d="M 358 44 L 376 44 L 376 58" stroke="var(--accent-bright)" strokeWidth="1.8" strokeLinecap="round" opacity="0.72" />
        <circle cx="366" cy="52" r="2.2" fill="var(--accent-bright)" opacity="0.85" />
      </svg>
    </div>
  );
}
