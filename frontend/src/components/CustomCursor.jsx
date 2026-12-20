import { useEffect, useRef } from 'react';

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], label[for], input[type="checkbox"], input[type="file"], .project-card-clickable, .ai-bot-launcher, .ai-suggestion-chip';
const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea, select, [contenteditable="true"]';

export default function CustomCursor() {
  const dotRef = useRef(null);
  const ringRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reducedMotion) return;

    document.documentElement.classList.add('has-custom-cursor');

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let lastTime = 0;
    let rafId = 0;

    const setHoverState = (target) => {
      if (!(target instanceof Element)) return;
      const isText = Boolean(target.closest(TEXT_INPUT_SELECTOR));
      const interactiveEl = isText ? null : target.closest(INTERACTIVE_SELECTOR);
      const isInteractive = Boolean(interactiveEl);
      const isCard = isInteractive && Boolean(interactiveEl.closest('.project-card-clickable'));

      dot.classList.toggle('is-hidden', isText);
      ring.classList.toggle('is-hidden', isText);
      ring.classList.toggle('is-hover', isInteractive);
      ring.classList.toggle('is-card-hover', isCard);
      dot.classList.toggle('is-hover', isInteractive);
    };

    const tick = (now) => {
      const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 60;
      lastTime = now;

      const factor = 1 - Math.exp(-22 * dt);
      ringX += (mouseX - ringX) * factor;
      ringY += (mouseY - ringY) * factor;

      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;

      if (Math.abs(mouseX - ringX) > 0.08 || Math.abs(mouseY - ringY) > 0.08) {
        rafId = requestAnimationFrame(tick);
      } else {
        ringX = mouseX;
        ringY = mouseY;
        ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
        lastTime = 0;
        rafId = 0;
      }
    };

    const schedule = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const onMove = (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        visible = true;
        ringX = mouseX;
        ringY = mouseY;
        dot.classList.add('is-visible');
        ring.classList.add('is-visible');
      }
      setHoverState(e.target);
      schedule();
    };

    const onDown = () => {
      ring.classList.add('is-pressed');
      dot.classList.add('is-pressed');
    };

    const onUp = () => {
      ring.classList.remove('is-pressed');
      dot.classList.remove('is-pressed');
    };

    const hideCursor = () => {
      visible = false;
      lastTime = 0;
      dot.classList.remove('is-visible', 'is-pressed');
      ring.classList.remove('is-visible', 'is-pressed');
    };

    const onScroll = () => {
      const belowHero = window.scrollY > window.innerHeight * 0.48;
      ring.classList.toggle('is-dev-zone', belowHero);
      dot.classList.toggle('is-dev-zone', belowHero);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    window.addEventListener('blur', hideCursor);
    document.addEventListener('mouseleave', hideCursor);

    return () => {
      document.documentElement.classList.remove('has-custom-cursor');
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('blur', hideCursor);
      document.removeEventListener('mouseleave', hideCursor);
    };
  }, []);

  return (
    <>
      <div ref={ringRef} className="custom-cursor-ring" aria-hidden="true">
        <span className="custom-cursor-ring-inner" />
      </div>
      <div ref={dotRef} className="custom-cursor-dot" aria-hidden="true">
        <span className="custom-cursor-dot-inner" />
      </div>
    </>
  );
}
