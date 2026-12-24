import { useEffect, useRef, useState } from 'react';

const DESKTOP_CONFIG = {
  count: 192,
  dir: 'Desktop_video',
  maxDpr: 1.5,
  concurrency: 8,
};

const PHONE_CONFIG = {
  count: 192,
  dir: 'Phone_zip',
  maxDpr: 1.25,
  concurrency: 6,
};

const getIsPortrait = () =>
  typeof window !== 'undefined' && window.innerWidth < window.innerHeight;

function buildPriorityOrder(frameCount, startFrame) {
  const seen = new Uint8Array(frameCount);
  const order = [];
  const push = (idx) => {
    if (idx >= 0 && idx < frameCount && !seen[idx]) {
      seen[idx] = 1;
      order.push(idx);
    }
  };

  push(startFrame);
  push(0);
  push(frameCount - 1);

  for (const step of [8, 4, 2, 1]) {
    for (let i = 0; i < frameCount; i += step) {
      push(i);
    }
  }
  return order;
}

export default function ScrollCanvas({ onProgress, background }) {
  const canvasRef = useRef(null);
  const scrimRef = useRef(null);
  const progressCbRef = useRef(onProgress);
  progressCbRef.current = onProgress;

  const [isPortrait, setIsPortrait] = useState(getIsPortrait);

  const bgMode = background?.mode || 'scroll-frames';
  const overlayAlpha = Math.min(0.9, Math.max(0, Number(background?.overlayOpacity ?? 48) / 100));
  const blurPx = Math.min(16, Math.max(0, Number(background?.blurPx ?? 0)));
  const resolvedCustomImage = isPortrait
    ? background?.mobileImageUrl || background?.imageUrl || ''
    : background?.imageUrl || background?.mobileImageUrl || '';
  const useCustomImage = bgMode === 'custom-image' && Boolean(resolvedCustomImage);
  const useStudioGradient = bgMode === 'studio-gradient' || (bgMode === 'custom-image' && !resolvedCustomImage);

  useEffect(() => {
    const checkOrientation = () => {
      const next = getIsPortrait();
      setIsPortrait((prev) => (prev !== next ? next : prev));
    };
    window.addEventListener('resize', checkOrientation, { passive: true });
    return () => window.removeEventListener('resize', checkOrientation);
  }, []);

  useEffect(() => {
    if (!useCustomImage && !useStudioGradient) return undefined;
    const updateProgressOnly = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const p = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      if (scrimRef.current) {
        const scrollDim = Math.min(0.42, (window.scrollY / Math.max(300, window.innerHeight * 0.7)) * 0.42);
        scrimRef.current.style.setProperty('--scroll-dim', scrollDim.toFixed(3));
      }
      if (progressCbRef.current) progressCbRef.current(p);
    };
    const ro = new ResizeObserver(updateProgressOnly);
    ro.observe(document.body);
    window.addEventListener('scroll', updateProgressOnly, { passive: true });
    window.addEventListener('resize', updateProgressOnly, { passive: true });
    updateProgressOnly();
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', updateProgressOnly);
      window.removeEventListener('resize', updateProgressOnly);
    };
  }, [useCustomImage, useStudioGradient]);

  useEffect(() => {
    if (useCustomImage || useStudioGradient) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    if (!ctx) return undefined;

    const cfg = isPortrait ? PHONE_CONFIG : DESKTOP_CONFIG;
    const frameCount = cfg.count;
    const framePath = (index) =>
      `/${cfg.dir}/ezgif-frame-${String(index + 1).padStart(3, '0')}.jpg`;

    const frames = new Array(frameCount);
    const ready = new Uint8Array(frameCount);
    const queued = new Uint8Array(frameCount);

    let width = 0;
    let height = 0;
    let maxScrollCache = 0;
    let targetProgress = 0;
    let currentProgress = 0;
    let lastDrawnResolved = -1;
    let lastDrawnW = 0;
    let lastDrawnH = 0;
    let lastTime = performance.now();
    let rafId = 0;
    let disposed = false;

    const abortController = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const canUseBitmap = typeof createImageBitmap === 'function';

    function measureMaxScroll() {
      maxScrollCache = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function computeProgress() {
      return maxScrollCache > 0
        ? Math.min(1, Math.max(0, window.scrollY / maxScrollCache))
        : 0;
    }

    function updateScrollTarget() {
      targetProgress = computeProgress();
      if (scrimRef.current) {
        const scrollDim = Math.min(0.42, (window.scrollY / Math.max(300, window.innerHeight * 0.7)) * 0.42);
        scrimRef.current.style.setProperty('--scroll-dim', scrollDim.toFixed(3));
      }
      if (progressCbRef.current) {
        progressCbRef.current(targetProgress);
      }
      scheduleRender();
    }

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, cfg.maxDpr);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      measureMaxScroll();
      lastDrawnResolved = -1;
      updateScrollTarget();
    }

    function findNearestReady(index) {
      if (ready[index]) return index;
      for (let offset = 1; offset < frameCount; offset++) {
        if (index - offset >= 0 && ready[index - offset]) return index - offset;
        if (index + offset < frameCount && ready[index + offset]) return index + offset;
      }
      return -1;
    }

    function drawImageCover(img) {
      if (!img) return;
      const imgW = img.naturalWidth || img.width;
      const imgH = img.naturalHeight || img.height;
      if (!imgW || !imgH) return;

      const imgAspect = imgW / imgH;
      const viewAspect = width / height;

      let drawW;
      let drawH;
      if (viewAspect > imgAspect) {
        drawW = width;
        drawH = width / imgAspect;
      } else {
        drawH = height;
        drawW = height * imgAspect;
      }

      const x = (width - drawW) * 0.5;
      const y = (height - drawH) * 0.5;

      ctx.drawImage(img, x, y, drawW, drawH);
    }

    function drawFrame(exactFrame) {
      const targetIdx = Math.min(frameCount - 1, Math.max(0, Math.round(exactFrame)));
      const resolved = findNearestReady(targetIdx);
      if (resolved === -1) return;

      if (resolved === lastDrawnResolved && width === lastDrawnW && height === lastDrawnH) {
        return;
      }

      drawImageCover(frames[resolved]);
      lastDrawnResolved = resolved;
      lastDrawnW = width;
      lastDrawnH = height;
    }

    function render(now) {
      rafId = 0;
      if (disposed) return;

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) < 0.0005) {
        currentProgress = targetProgress;
      } else {
        const ease = 1 - Math.exp(-26 * dt);
        currentProgress += diff * ease;
      }

      drawFrame(currentProgress * (frameCount - 1));

      if (currentProgress !== targetProgress) {
        rafId = requestAnimationFrame(render);
      }
    }

    function scheduleRender() {
      if (!rafId && !disposed) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    }

    async function loadFrame(index) {
      if (disposed || ready[index]) return;
      const url = framePath(index);

      if (canUseBitmap) {
        try {
          const res = await fetch(url, abortController ? { signal: abortController.signal } : undefined);
          if (!res.ok || disposed) return;
          const blob = await res.blob();
          if (disposed) return;
          const bitmap = await createImageBitmap(blob);
          if (disposed) {
            bitmap.close?.();
            return;
          }
          frames[index] = bitmap;
          ready[index] = 1;
          if (Math.abs(targetProgress * (frameCount - 1) - index) < 4 || lastDrawnResolved === -1) {
            lastDrawnResolved = -1;
            scheduleRender();
          }
          return;
        } catch {
          if (disposed) return;
        }
      }

      await new Promise((resolve) => {
        if (disposed) {
          resolve();
          return;
        }
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        frames[index] = img;
        const done = () => {
          if (!disposed) {
            ready[index] = 1;
            if (Math.abs(targetProgress * (frameCount - 1) - index) < 4 || lastDrawnResolved === -1) {
              lastDrawnResolved = -1;
              scheduleRender();
            }
          }
          resolve();
        };
        img.onload = done;
        img.onerror = resolve;
      });
    }

    async function preloadFrames() {
      const initialIndex = Math.min(
        frameCount - 1,
        Math.round(computeProgress() * (frameCount - 1))
      );
      queued[initialIndex] = 1;
      await loadFrame(initialIndex);

      const priorityQueue = buildPriorityOrder(frameCount, initialIndex);
      let cursor = 0;

      function pickNextIndex() {
        // Prioritize frames near the user's current scroll section first
        const focusIdx = Math.min(frameCount - 1, Math.round(targetProgress * (frameCount - 1)));
        for (let offset = 0; offset <= 8; offset++) {
          const right = focusIdx + offset;
          if (right < frameCount && !queued[right]) {
            queued[right] = 1;
            return right;
          }
          const left = focusIdx - offset;
          if (left >= 0 && !queued[left]) {
            queued[left] = 1;
            return left;
          }
        }
        while (cursor < priorityQueue.length) {
          const candidate = priorityQueue[cursor++];
          if (!queued[candidate]) {
            queued[candidate] = 1;
            return candidate;
          }
        }
        return -1;
      }

      async function worker() {
        while (!disposed) {
          const idx = pickNextIndex();
          if (idx === -1) break;
          await loadFrame(idx);
        }
      }

      await Promise.all(Array.from({ length: cfg.concurrency }, worker));
    }

    measureMaxScroll();
    currentProgress = computeProgress();
    targetProgress = currentProgress;

    const resizeObserver = new ResizeObserver(() => {
      measureMaxScroll();
      updateScrollTarget();
    });
    resizeObserver.observe(document.body);

    window.addEventListener('scroll', updateScrollTarget, { passive: true });
    window.addEventListener('resize', resizeCanvas, { passive: true });

    resizeCanvas();
    preloadFrames();

    return () => {
      disposed = true;
      abortController?.abort();
      if (rafId) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('scroll', updateScrollTarget);
      window.removeEventListener('resize', resizeCanvas);
      for (const frame of frames) {
        if (frame && typeof frame.close === 'function') {
          frame.close();
        }
      }
    };
  }, [isPortrait, useCustomImage, useStudioGradient]);

  const filterStyle = blurPx > 0 ? `blur(${blurPx}px)` : undefined;

  return (
    <>
      <div className="scroll-canvas-layer" aria-hidden="true">
        {useCustomImage ? (
          <img
            src={resolvedCustomImage}
            alt=""
            className="scroll-bg-custom-img"
            style={{
              filter: filterStyle,
              transform: blurPx > 0 ? 'scale(1.04)' : undefined,
            }}
          />
        ) : useStudioGradient ? (
          <div
            className="scroll-bg-gradient"
            style={{
              background: `radial-gradient(circle at 75% 22%, rgba(var(--accent-rgb), 0.24), transparent 52%), radial-gradient(circle at 20% 78%, rgba(56, 189, 248, 0.12), transparent 54%), linear-gradient(160deg, ${background?.gradientTop || '#08090d'} 0%, ${background?.gradientBottom || '#111524'} 100%)`,
            }}
          />
        ) : (
          <canvas
            ref={canvasRef}
            className="scroll-canvas"
            style={{
              filter: filterStyle,
              transform: blurPx > 0 ? 'scale(1.03)' : undefined,
            }}
          />
        )}
      </div>
      <div
        ref={scrimRef}
        className="scroll-scrim"
        style={{ '--scrim-opacity': overlayAlpha.toFixed(2) }}
        aria-hidden="true"
      />
    </>
  );
}
