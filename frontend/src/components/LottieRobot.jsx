import { useEffect, useRef } from 'react';
import lottie from 'lottie-web/build/player/lottie_light';

let cachedAnimationData = null;
let pendingFetch = null;

function loadRobotData() {
  if (cachedAnimationData) return Promise.resolve(cachedAnimationData);
  if (!pendingFetch) {
    pendingFetch = fetch('/Ai%20Robot%20Vector%20Art.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) cachedAnimationData = data;
        return data;
      })
      .catch(() => null);
  }
  return pendingFetch;
}

export default function LottieRobot({ width = 84, height = 108, className = '' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let anim = null;
    let observer = null;
    let cancelled = false;

    loadRobotData().then((data) => {
      if (cancelled || !el || !data) return;
      anim = lottie.loadAnimation({
        container: el,
        renderer: 'svg',
        loop: !prefersReduced,
        autoplay: !prefersReduced,
        animationData: data,
      });

      if (prefersReduced) {
        anim.goToAndStop(0, true);
        return;
      }

      if (typeof IntersectionObserver !== 'undefined') {
        observer = new IntersectionObserver(
          (entries) => {
            if (!anim) return;
            if (entries[0]?.isIntersecting) {
              anim.play();
            } else {
              anim.pause();
            }
          },
          { threshold: 0.05 }
        );
        observer.observe(el);
      }
    });

    return () => {
      cancelled = true;
      if (observer) observer.disconnect();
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
