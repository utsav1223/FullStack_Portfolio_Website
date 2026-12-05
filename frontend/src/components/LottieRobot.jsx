import { useEffect, useRef } from 'react';
import lottie from 'lottie-web/build/player/lottie_light';

let cachedAnimationData = null;

export default function LottieRobot({ width = 84, height = 108, className = '' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let anim = null;
    let cancelled = false;

    const initLottie = (data) => {
      if (cancelled || !el) return;
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: !prefersReduced,
        autoplay: !prefersReduced,
        animationData: data,
      });
      if (prefersReduced) {
        anim.goToAndStop(0, true);
      }
    };

    if (cachedAnimationData) {
      initLottie(cachedAnimationData);
    } else {
      fetch('/Ai%20Robot%20Vector%20Art.json')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) {
            cachedAnimationData = data;
            initLottie(data);
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      if (anim) anim.destroy();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ width, height, pointerEvents: 'none' }}
      aria-hidden="true"
    />
  );
}
