import { useEffect, useRef, useState } from 'react';
import { Code2, Cpu } from 'lucide-react';

/**
 * PortraitDevAura — Tasteful studio rim-lighting, precision viewfinder frame,
 * and B.Tech CSE developer badges flanking Utsav's portrait silhouette
 * (keeps his face 100% natural and unobstructed across desktop & phone).
 *
 * Flip ENABLE_PORTRAIT_AURA = false in App.jsx or revert this commit to roll back.
 */
export default function PortraitDevAura() {
  const layerRef = useRef(null);
  const [fadeOpacity, setFadeOpacity] = useState(1);

  useEffect(() => {
    const updateScroll = () => {
      const next = Math.max(0, Math.min(1, 1 - window.scrollY / 200));
      setFadeOpacity(next);
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || typeof window === 'undefined') return undefined;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return undefined;

    const onMove = (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 18;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 14;
      layer.style.setProperty('--aura-x', `${nx.toFixed(1)}px`);
      layer.style.setProperty('--aura-y', `${ny.toFixed(1)}px`);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  if (fadeOpacity <= 0.01) return null;

  return (
    <div
      ref={layerRef}
      className="portrait-aura-layer"
      style={{ opacity: fadeOpacity }}
      aria-hidden="true"
    >
      {/* Subtle dual-tone studio backlight matching portrait cyan + accent lighting */}
      <div className="portrait-aura-glow" />

      {/* Clean viewfinder frame framing portrait space without touching face */}
      <div className="portrait-frame-box">
        <span className="portrait-corner portrait-corner--tl" />
        <span className="portrait-corner portrait-corner--tr" />
        <span className="portrait-corner portrait-corner--bl" />
        <span className="portrait-corner portrait-corner--br" />

        <div className="portrait-shoulder-chip portrait-shoulder-chip--left">
          <Code2 size={12} />
          <span>Full-Stack · MERN</span>
        </div>

        <div className="portrait-shoulder-chip portrait-shoulder-chip--right">
          <Cpu size={12} />
          <span>DSA · B.Tech CSE</span>
        </div>
      </div>
    </div>
  );
}
