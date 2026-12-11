// Modern Web Guidance Motion & View Transitions Helpers
// - runViewTransition(): progressive enhancement around document.startViewTransition()
//   for static/non-canvas surfaces (e.g. Combos lenses), skipping any stale transition.
// - animatePanelEnter(): zero-blocking 60fps compositor-only (transform + opacity)
//   spring glide for live-canvas Cockpit drawers & view swaps so pointer events and the
//   60fps 3D Orrery canvas are never frozen or swallowed.

let activeTransition = null;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function focusSafely(focusTarget) {
  if (!focusTarget) return;
  const el = typeof focusTarget === 'function' ? focusTarget() : focusTarget;
  if (el && typeof el.focus === 'function') {
    try { el.focus({preventScroll: true}); } catch {}
  }
}

export function animatePanelEnter(el, dir = 'fade') {
  if (!el || prefersReducedMotion() || typeof el.animate !== 'function') return;
  const from =
    dir === 'forward'
      ? {opacity: 0, transform: 'translate3d(20px, 0, 0)'}
      : dir === 'back'
        ? {opacity: 0, transform: 'translate3d(-20px, 0, 0)'}
        : dir === 'zoom'
          ? {opacity: 0, transform: 'translate3d(0, 12px, 0) scale(0.985)'}
          : {opacity: 0, transform: 'translate3d(0, 6px, 0)'};
  try {
    el.animate([from, {opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)'}], {
      duration: 240,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'none',
    });
  } catch {}
}

export function runViewTransition(updateFn, {dir = 'fade', focusTarget = null, animateEl = null} = {}) {
  if (prefersReducedMotion() || typeof document === 'undefined' || !document.startViewTransition || animateEl) {
    updateFn();
    if (animateEl) {
      const target = typeof animateEl === 'function' ? animateEl() : animateEl;
      animatePanelEnter(target, dir);
    }
    focusSafely(focusTarget);
    return;
  }

  if (activeTransition) {
    try { activeTransition.skipTransition(); } catch {}
    activeTransition = null;
  }

  document.documentElement.dataset.vt = dir;
  let vt;
  try {
    vt = document.startViewTransition(() => {
      updateFn();
    });
  } catch {
    delete document.documentElement.dataset.vt;
    updateFn();
    focusSafely(focusTarget);
    return;
  }

  activeTransition = vt;
  vt.finished.finally(() => {
    if (activeTransition === vt) activeTransition = null;
    delete document.documentElement.dataset.vt;
    focusSafely(focusTarget);
  });
}
