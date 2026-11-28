/**
 * Global touch-style click/drag-to-scroll enhancer with gentle release inertia.
 * Touch devices use native compositor panning (`pointerType === 'touch'`), while
 * mouse/pen pointers can grab and pan any scrollable container smoothly without
 * visible scrollbars.
 */

const DRAG_THRESHOLD_PX = 6;
const IGNORE_SELECTOR =
  'input, textarea, select, option, [contenteditable="true"], [role="slider"], audio, video, [draggable="true"], [data-no-drag-scroll]';

let isInstalled = false;

function isOverflowScrollable(overflow: string, scrollSize: number, clientSize: number, isRoot: boolean): boolean {
  if (scrollSize <= clientSize + 1) return false;
  if (isRoot) return overflow !== 'hidden';
  return overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay';
}

function findScrollTargets(startEl: Element | null): {
  xTarget: HTMLElement | null;
  yTarget: HTMLElement | null;
} {
  let xTarget: HTMLElement | null = null;
  let yTarget: HTMLElement | null = null;
  let curr: Element | null = startEl;
  const docEl = document.documentElement;
  const body = document.body;

  while (curr) {
    if (curr instanceof HTMLElement) {
      const isRoot = curr === docEl || curr === body;
      const style = window.getComputedStyle(curr);
      if (!yTarget && isOverflowScrollable(style.overflowY, curr.scrollHeight, curr.clientHeight, isRoot)) {
        yTarget = curr;
      }
      if (!xTarget && isOverflowScrollable(style.overflowX, curr.scrollWidth, curr.clientWidth, isRoot)) {
        xTarget = curr;
      }
      if (xTarget && yTarget) break;
    }
    curr = curr.parentElement;
  }

  const scrollingEl = document.scrollingElement;
  if (scrollingEl instanceof HTMLElement) {
    const style = window.getComputedStyle(scrollingEl);
    if (!yTarget && isOverflowScrollable(style.overflowY, scrollingEl.scrollHeight, scrollingEl.clientHeight, true)) {
      yTarget = scrollingEl;
    }
    if (!xTarget && isOverflowScrollable(style.overflowX, scrollingEl.scrollWidth, scrollingEl.clientWidth, true)) {
      xTarget = scrollingEl;
    }
  }

  return { xTarget, yTarget };
}

export function installTouchDragScroll(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined' || isInstalled) {
    return () => {};
  }
  isInstalled = true;

  let active = false;
  let isDragging = false;
  let pointerId = -1;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastTime = 0;
  let vx = 0;
  let vy = 0;
  let startScrollLeft = 0;
  let startScrollTop = 0;
  let xTarget: HTMLElement | null = null;
  let yTarget: HTMLElement | null = null;
  let momentumRafId = 0;
  let clickSuppressTimer: ReturnType<typeof setTimeout> | null = null;

  const stopMomentum = () => {
    if (momentumRafId) {
      window.cancelAnimationFrame(momentumRafId);
      momentumRafId = 0;
    }
  };

  const suppressNextClick = () => {
    const handler = (ev: MouseEvent) => {
      ev.preventDefault();
      ev.stopPropagation();
    };
    window.addEventListener('click', handler, { capture: true, once: true });
    if (clickSuppressTimer) clearTimeout(clickSuppressTimer);
    clickSuppressTimer = setTimeout(() => {
      window.removeEventListener('click', handler, { capture: true });
      clickSuppressTimer = null;
    }, 80);
  };

  const startMomentum = (scrollXEl: HTMLElement | null, scrollYEl: HTMLElement | null, initVx: number, initVy: number) => {
    let curVx = initVx;
    let curVy = initVy;
    let prevTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(Math.max(now - prevTime, 8), 32);
      prevTime = now;
      const decay = Math.pow(0.92, dt / 16);
      curVx *= decay;
      curVy *= decay;

      if (scrollXEl && Math.abs(curVx) > 0.02) {
        scrollXEl.scrollLeft -= curVx * dt;
      }
      if (scrollYEl && Math.abs(curVy) > 0.02) {
        scrollYEl.scrollTop -= curVy * dt;
      }

      if (Math.hypot(curVx, curVy) > 0.04) {
        momentumRafId = window.requestAnimationFrame(step);
      } else {
        momentumRafId = 0;
      }
    };

    momentumRafId = window.requestAnimationFrame(step);
  };

  const onPointerDown = (e: PointerEvent) => {
    stopMomentum();
    if (e.button !== 0 || e.pointerType === 'touch' || e.shiftKey) return;

    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest(IGNORE_SELECTOR)) return;

    const targets = findScrollTargets(target);
    if (!targets.xTarget && !targets.yTarget) return;

    active = true;
    isDragging = false;
    pointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    lastX = e.clientX;
    lastY = e.clientY;
    lastTime = performance.now();
    vx = 0;
    vy = 0;
    xTarget = targets.xTarget;
    yTarget = targets.yTarget;
    startScrollLeft = xTarget ? xTarget.scrollLeft : 0;
    startScrollTop = yTarget ? yTarget.scrollTop : 0;
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!active || e.pointerId !== pointerId) return;

    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (!isDragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      isDragging = true;
      document.body.classList.add('is-drag-scrolling');
      window.getSelection()?.removeAllRanges();
    }

    if (xTarget) xTarget.scrollLeft = startScrollLeft - dx;
    if (yTarget) yTarget.scrollTop = startScrollTop - dy;

    const now = performance.now();
    const dt = now - lastTime;
    if (dt > 0) {
      const instVx = (e.clientX - lastX) / dt;
      const instVy = (e.clientY - lastY) / dt;
      vx = vx * 0.4 + instVx * 0.6;
      vy = vy * 0.4 + instVy * 0.6;
      lastX = e.clientX;
      lastY = e.clientY;
      lastTime = now;
    }
  };

  const finishDrag = (e: PointerEvent) => {
    if (!active || e.pointerId !== pointerId) return;
    const wasDragging = isDragging;
    const releaseXTarget = xTarget;
    const releaseYTarget = yTarget;
    const staleDeltaMs = performance.now() - lastTime;

    active = false;
    isDragging = false;
    pointerId = -1;
    xTarget = null;
    yTarget = null;
    document.body.classList.remove('is-drag-scrolling');

    if (wasDragging) {
      suppressNextClick();
      if (staleDeltaMs < 80 && Math.hypot(vx, vy) > 0.25) {
        startMomentum(releaseXTarget, releaseYTarget, vx, vy);
      }
    }
  };

  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', finishDrag, { passive: true });
  window.addEventListener('pointercancel', finishDrag, { passive: true });
  window.addEventListener('wheel', stopMomentum, { passive: true });

  return () => {
    stopMomentum();
    if (clickSuppressTimer) clearTimeout(clickSuppressTimer);
    document.body.classList.remove('is-drag-scrolling');
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', finishDrag);
    window.removeEventListener('pointercancel', finishDrag);
    window.removeEventListener('wheel', stopMomentum);
    isInstalled = false;
  };
}
