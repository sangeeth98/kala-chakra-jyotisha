// Hover-Scroll Topbar Profile Switcher Roller (Bike-Odometer Vertical Tape Style)
// Displays the active person's Name instead of "Birth & Map":
// - Hover + Mouse Wheel OR Vertical Touch Drag rolls smoothly across all saved profiles
//   with a gradient-faded vertical tape unfurling below the topbar
// - Clicking opens the Profile Manager (Edit current / + Add unlimited profiles / Delete)

import {clamp} from '../engine/ephemeris.js';

export function createProfileRoller(container, {onSwitchProfile, onOpenManager, compact = false}) {
  const wrap = document.createElement('div');
  wrap.className = `prof-roller ${compact ? 'prof-roller-compact' : ''}`;
  wrap.innerHTML = `
    <div class="prof-pill" role="button" tabindex="0" data-kbd="P" data-kbd-pos="bottom" aria-keyshortcuts="p" aria-label="Active profile — hover and scroll to switch, click to edit or add profiles (Key P)">
      <span class="prof-avatar" aria-hidden="true"></span>
      <span class="prof-meta">
        <span class="prof-name"></span>
        <span class="prof-count" hidden></span>
      </span>
      <span class="prof-cue" aria-hidden="true">⇅</span>
      <div class="prof-tape" aria-hidden="true"></div>
    </div>
  `;
  container.appendChild(wrap);

  const pill = wrap.querySelector('.prof-pill');
  const avatarEl = wrap.querySelector('.prof-avatar');
  const nameEl = wrap.querySelector('.prof-name');
  const countEl = wrap.querySelector('.prof-count');
  const cueEl = wrap.querySelector('.prof-cue');
  const tapeEl = wrap.querySelector('.prof-tape');

  let profiles = [];
  let activeId = null;
  let isRolling = false;
  let hideTimer = null;
  let wheelAccum = 0;

  function activeIdx() {
    const i = profiles.findIndex((p) => p.id === activeId);
    return i >= 0 ? i : 0;
  }

  function renderTape() {
    pill.classList.toggle('is-rolling', isRolling);
    if (!isRolling || !profiles.length) return;
    const idx = activeIdx();
    const rows = [];
    for (let off = -3; off <= 3; off++) {
      const p = profiles[idx + off];
      if (!p) {
        rows.push(`<div class="odo-tape-row empty" data-dim="${Math.abs(off)}"></div>`);
      } else {
        const yr = p.date ? p.date.slice(0, 4) : '';
        const city = (p.placeName || '').split(',')[0].trim();
        rows.push(`
          <div class="odo-tape-row ${off === 0 ? 'active' : ''}" data-dim="${Math.abs(off)}">
            <span class="odo-tape-txt">${p.name}</span>
            <span class="odo-tape-sub">${yr}${city ? ` · ${city}` : ''}</span>
          </div>
        `);
      }
    }
    tapeEl.innerHTML = rows.join('');
  }

  function openTape(autoHideMs = 0) {
    clearTimeout(hideTimer);
    isRolling = true;
    renderTape();
    if (autoHideMs > 0) {
      hideTimer = setTimeout(() => {
        isRolling = false;
        renderTape();
      }, autoHideMs);
    }
  }

  function closeTape(delayMs = 0) {
    clearTimeout(hideTimer);
    if (delayMs <= 0) {
      isRolling = false;
      renderTape();
    } else {
      hideTimer = setTimeout(() => {
        isRolling = false;
        renderTape();
      }, delayMs);
    }
  }

  function stepProfile(dir) {
    if (profiles.length < 2 || !dir) return;
    const idx = activeIdx();
    const nextIdx = clamp(idx + dir, 0, profiles.length - 1);
    if (nextIdx !== idx) {
      onSwitchProfile(profiles[nextIdx].id);
    }
  }

  function update(nextProfiles, nextActiveId) {
    profiles = nextProfiles || [];
    activeId = nextActiveId;
    const idx = activeIdx();
    const cur = profiles[idx];
    if (!cur) return;
    const initials = cur.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || 'P';
    avatarEl.textContent = initials;
    nameEl.textContent = cur.name;
    if (profiles.length > 1) {
      countEl.hidden = false;
      countEl.textContent = `${idx + 1}/${profiles.length}`;
      cueEl.textContent = '⇅';
      pill.title = `${cur.name} (${idx + 1} of ${profiles.length}) — Scroll to switch profiles · Click to edit or add`;
    } else {
      countEl.hidden = true;
      cueEl.textContent = '＋';
      pill.title = `${cur.name} — Click to edit profile or add more profiles`;
    }
    if (isRolling) renderTape();
  }

  // Hover + Mouse Wheel rolls cleanly between saved profiles
  pill.addEventListener(
    'wheel',
    (e) => {
      if (profiles.length < 2) return;
      e.preventDefault();
      wheelAccum += e.deltaY;
      if (Math.abs(wheelAccum) >= 24) {
        const dir = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        stepProfile(dir);
      }
      openTape(880);
    },
    {passive: false},
  );

  // Touch/Pointer vertical drag rolls profiles; clean click opens Profile Manager
  let drag = null;
  let suppressClick = false;
  pill.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    drag = {lastY: e.clientY, startY: e.clientY, accum: 0, moved: false};
    suppressClick = false;
    try { pill.setPointerCapture(e.pointerId); } catch {}
  });

  pill.addEventListener('pointermove', (e) => {
    if (!drag || profiles.length < 2) return;
    const dy = e.clientY - drag.lastY;
    drag.lastY = e.clientY;
    drag.accum += dy;
    if (Math.abs(e.clientY - drag.startY) > 7) {
      drag.moved = true;
      suppressClick = true;
      openTape(0);
    }
    const stepPx = 24;
    while (Math.abs(drag.accum) >= stepPx) {
      const dir = drag.accum < 0 ? 1 : -1;
      drag.accum += drag.accum < 0 ? stepPx : -stepPx;
      stepProfile(dir);
    }
    if (drag.moved) renderTape();
  });

  const endDrag = () => {
    if (!drag) return;
    const wasDrag = drag.moved;
    drag = null;
    if (wasDrag) closeTape(160);
  };
  pill.addEventListener('pointerup', endDrag);
  pill.addEventListener('pointercancel', () => {
    drag = null;
    suppressClick = false;
    closeTape(0);
  });

  pill.addEventListener('click', () => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    closeTape(0);
    onOpenManager();
  });

  // Keyboard support: Enter/Space opens manager, ArrowUp/Down switches profiles
  pill.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpenManager();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      if (profiles.length > 1) {
        e.preventDefault();
        stepProfile(1);
        openTape(900);
      }
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      if (profiles.length > 1) {
        e.preventDefault();
        stepProfile(-1);
        openTape(900);
      }
    }
  });

  return {
    el: wrap,
    update,
    close: () => closeTape(0),
    isRolling: () => isRolling,
  };
}
