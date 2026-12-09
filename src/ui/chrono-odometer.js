// Mechanical Odometer Chronometer Drum (Bike-Odometer / Watch-Roller Style Time Control)
// Horizontally housed rectangle split vertically into scrollable drum columns:
//   DD | MM | YYYY | MAHA ERA | BHUKTI
// - Hover + Mouse Wheel OR Touch/Pointer Vertical Drag rolls any column smoothly
// - While active, a vertical translucent tape unfurls above & below with top/bottom gradient fade
// - On release / scroll pause, the vertical tape smoothly retracts back into the sleek drum box

import {clamp, GRAHAS, SIDEREAL_YEAR, toJulianDay} from '../engine/ephemeris.js';
import {formatMonthShort, grahaName, t} from '../i18n/index.js';

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

export function createChronoOdometer(container, {onJumpAge, onJumpDate, compact = false}) {
  const cols = compact
    ? [
        {id: 'day', label: 'DD', cls: 'odo-col-sm'},
        {id: 'month', label: 'MM', cls: 'odo-col-sm'},
        {id: 'year', label: 'YYYY', cls: 'odo-col-md'},
        {id: 'maha', label: 'ERA', cls: 'odo-col-lg'},
      ]
    : [
        {id: 'day', label: 'DD', cls: 'odo-col-sm'},
        {id: 'month', label: 'MM', cls: 'odo-col-sm'},
        {id: 'year', label: 'YYYY', cls: 'odo-col-md'},
        {id: 'maha', label: 'ERA', cls: 'odo-col-lg'},
        {id: 'bhukti', label: 'BHUKTI', cls: 'odo-col-lg'},
      ];

  const wrap = document.createElement('div');
  wrap.className = `odo-shell ${compact ? 'odo-compact' : ''}`;
  wrap.innerHTML = `
    <div class="odo-box" role="group" aria-label="Chronometer Date and Period Drum — hover and scroll or drag vertically">
      ${cols
        .map(
          (c) => `
        <div class="odo-col ${c.cls}" data-odo-col="${c.id}" tabindex="0" role="spinbutton" aria-label="Scroll ${c.label}">
          <span class="odo-k">${c.label}</span>
          <span class="odo-v" data-odo-val="${c.id}">--</span>
          <div class="odo-tape" data-odo-tape="${c.id}" aria-hidden="true"></div>
        </div>`,
        )
        .join('')}
    </div>
  `;
  container.appendChild(wrap);

  let lastState = null;
  let activeCol = null;
  let hideTimer = null;
  let wheelAccum = 0;

  // Build centered list of 7 neighboring items (-3 .. +3) for the vertical floating tape
  function buildTapeItems(colId, appState) {
    const {profile, astro, age} = appState;
    const {cal, activeDasha} = astro;
    const items = [];

    if (colId === 'year') {
      const minY = profile.birth.year;
      const maxY = profile.birth.year + 100;
      for (let off = -3; off <= 3; off++) {
        const y = cal.year + off;
        const valid = y >= minY && y <= maxY;
        items.push({
          text: valid ? String(y) : '',
          sub: valid ? `${Math.max(0, y - minY)}y` : '',
          active: off === 0,
          dim: Math.abs(off),
          disabled: !valid,
        });
      }
      return items;
    }

    if (colId === 'month') {
      for (let off = -3; off <= 3; off++) {
        let m = cal.month + off;
        let y = cal.year;
        while (m < 1) { m += 12; y--; }
        while (m > 12) { m -= 12; y++; }
        items.push({
          text: formatMonthShort(m).toUpperCase(),
          sub: y !== cal.year ? String(y).slice(2) : '',
          active: off === 0,
          dim: Math.abs(off),
        });
      }
      return items;
    }

    if (colId === 'day') {
      const tz = profile.birth.tz || 5.5;
      for (let off = -3; off <= 3; off++) {
        const dt = new Date(Date.UTC(cal.year, cal.month - 1, cal.day + off));
        const dNum = dt.getUTCDate();
        const mNum = dt.getUTCMonth();
        items.push({
          text: String(dNum).padStart(2, '0'),
          sub: mNum !== cal.month - 1 ? formatMonthShort(mNum + 1).toUpperCase() : '',
          active: off === 0,
          dim: Math.abs(off),
        });
      }
      return items;
    }

    if (colId === 'maha') {
      const dashas = profile.dashaData.dashas.filter((d) => d.startAge < 100);
      let idx = dashas.findIndex((d) => age >= d.startAge && age < d.endAge);
      if (idx < 0) idx = dashas.length - 1;
      for (let off = -3; off <= 3; off++) {
        const d = dashas[idx + off];
        if (!d) {
          items.push({text: '', sub: '', active: false, dim: Math.abs(off), disabled: true});
        } else {
          items.push({
            text: grahaName(d.lord),
            sub: `${Math.round(d.startAge)}–${Math.min(100, Math.round(d.endAge))}y`,
            color: GRAHAS[d.lord].color,
            active: off === 0,
            dim: Math.abs(off),
          });
        }
      }
      return items;
    }

    // bhukti (Antardasha within active Mahadasha)
    const maha = activeDasha.maha;
    const ads = maha.antardashas;
    let idx = ads.findIndex((a) => age >= a.startAge && age < a.endAge);
    if (idx < 0) idx = ads.length - 1;
    for (let off = -3; off <= 3; off++) {
      const a = ads[idx + off];
      if (!a) {
        items.push({text: '', sub: '', active: false, dim: Math.abs(off), disabled: true});
      } else {
        items.push({
          text: grahaName(a.subLord),
          sub: a.startDate.slice(0, 4),
          color: GRAHAS[a.subLord].color,
          active: off === 0,
          dim: Math.abs(off),
        });
      }
    }
    return items;
  }

  function renderActiveTape() {
    wrap.querySelectorAll('.odo-col').forEach((colEl) => {
      const id = colEl.dataset.odoCol;
      const isOpen = id === activeCol;
      colEl.classList.toggle('is-rolling', isOpen);
      const tapeEl = colEl.querySelector('[data-odo-tape]');
      if (!isOpen || !lastState) return;
      const items = buildTapeItems(id, lastState);
      tapeEl.innerHTML = items
        .map(
          (it) => `<div class="odo-tape-row ${it.active ? 'active' : ''} ${it.disabled ? 'empty' : ''}" data-dim="${it.dim}">
            ${it.color && it.text ? `<span class="p-dot" style="background:${it.color};width:6px;height:6px"></span>` : ''}
            <span class="odo-tape-txt">${it.text}</span>
            ${it.sub ? `<span class="odo-tape-sub">${it.sub}</span>` : ''}
          </div>`,
        )
        .join('');
    });
  }

  function openTape(colId, autoHideMs = 0) {
    clearTimeout(hideTimer);
    activeCol = colId;
    renderActiveTape();
    if (autoHideMs > 0) {
      hideTimer = setTimeout(() => {
        activeCol = null;
        renderActiveTape();
      }, autoHideMs);
    }
  }

  function closeTape(delayMs = 0) {
    clearTimeout(hideTimer);
    if (delayMs <= 0) {
      activeCol = null;
      renderActiveTape();
    } else {
      hideTimer = setTimeout(() => {
        activeCol = null;
        renderActiveTape();
      }, delayMs);
    }
  }

  // Step the given column by +1 (forward in time) or -1 (backward in time)
  function stepColumn(colId, dir) {
    if (!lastState || !dir) return;
    const {profile, astro, age} = lastState;
    const {cal, activeDasha} = astro;

    if (colId === 'year') {
      const targetY = clamp(cal.year + dir, profile.birth.year, profile.birth.year + 100);
      const maxD = daysInMonth(targetY, cal.month);
      onJumpDate(targetY, cal.month, Math.min(cal.day, maxD));
      return;
    }

    if (colId === 'month') {
      let m = cal.month + dir;
      let y = cal.year;
      while (m < 1) { m += 12; y--; }
      while (m > 12) { m -= 12; y++; }
      y = clamp(y, profile.birth.year, profile.birth.year + 100);
      const maxD = daysInMonth(y, m);
      onJumpDate(y, m, Math.min(cal.day, maxD));
      return;
    }

    if (colId === 'day') {
      const dt = new Date(Date.UTC(cal.year, cal.month - 1, cal.day + dir));
      const y = clamp(dt.getUTCFullYear(), profile.birth.year, profile.birth.year + 100);
      onJumpDate(y, dt.getUTCMonth() + 1, dt.getUTCDate());
      return;
    }

    if (colId === 'maha') {
      const dashas = profile.dashaData.dashas.filter((d) => d.startAge < 100);
      let idx = dashas.findIndex((d) => age >= d.startAge && age < d.endAge);
      if (idx < 0) idx = dashas.length - 1;
      const next = dashas[clamp(idx + dir, 0, dashas.length - 1)];
      if (next) onJumpAge(clamp(next.startAge + 0.15, 0, 99.8));
      return;
    }

    if (colId === 'bhukti') {
      const maha = activeDasha.maha;
      const ads = maha.antardashas;
      let idx = ads.findIndex((a) => age >= a.startAge && age < a.endAge);
      if (idx < 0) idx = ads.length - 1;
      const nextIdx = idx + dir;
      if (nextIdx >= 0 && nextIdx < ads.length) {
        onJumpAge(clamp(ads[nextIdx].startAge + 0.05, 0, 99.9));
      } else {
        // Carry seamlessly into previous/next Mahadasha
        const dashas = profile.dashaData.dashas.filter((d) => d.startAge < 100);
        const mIdx = dashas.findIndex((d) => d.index === maha.index);
        const nextMaha = dashas[clamp(mIdx + dir, 0, dashas.length - 1)];
        if (nextMaha) {
          const targetAd = dir > 0 ? nextMaha.antardashas[0] : nextMaha.antardashas[nextMaha.antardashas.length - 1];
          onJumpAge(clamp(targetAd.startAge + 0.05, 0, 99.9));
        }
      }
    }
  }

  function update(appState) {
    lastState = appState;
    const {cal, activeDasha} = appState.astro;
    const lblMap = {day: 'odo.dd', month: 'odo.mm', year: 'odo.yyyy', maha: 'term.era', bhukti: 'term.bhukti'};
    wrap.querySelectorAll('[data-odo-col]').forEach((colEl) => {
      const kEl = colEl.querySelector('.odo-k');
      const key = lblMap[colEl.dataset.odoCol];
      if (kEl && key) kEl.textContent = t(key).toUpperCase();
    });
    const setVal = (id, text, color) => {
      const el = wrap.querySelector(`[data-odo-val="${id}"]`);
      if (!el) return;
      el.textContent = text;
      if (color) el.style.setProperty('--odo-accent', color);
    };
    setVal('day', String(cal.day).padStart(2, '0'));
    setVal('month', formatMonthShort(cal.month).toUpperCase());
    setVal('year', String(cal.year));
    setVal('maha', grahaName(activeDasha.maha.lord), GRAHAS[activeDasha.maha.lord].color);
    setVal('bhukti', grahaName(activeDasha.antar.subLord), GRAHAS[activeDasha.antar.subLord].color);

    if (activeCol) renderActiveTape();
  }

  // Hover + Mouse Wheel Scrolling (opens vertical tape immediately, retracts cleanly after scroll stops)
  wrap.addEventListener(
    'wheel',
    (e) => {
      const colEl = e.target.closest('[data-odo-col]');
      if (!colEl) return;
      e.preventDefault();
      const colId = colEl.dataset.odoCol;
      wheelAccum += e.deltaY;
      const threshold = 24;
      if (Math.abs(wheelAccum) >= threshold) {
        const dir = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        stepColumn(colId, dir);
      }
      openTape(colId, 820);
    },
    {passive: false},
  );

  // Touch & Mouse Vertical Drag Scrolling on any Odometer Column
  let drag = null;
  wrap.addEventListener('pointerdown', (e) => {
    const colEl = e.target.closest('[data-odo-col]');
    if (!colEl) return;
    const colId = colEl.dataset.odoCol;
    drag = {colId, colEl, lastY: e.clientY, accum: 0, moved: false};
    colEl.setPointerCapture(e.pointerId);
    openTape(colId, 0);
  });

  wrap.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.lastY;
    drag.lastY = e.clientY;
    drag.accum += dy;
    if (Math.abs(dy) > 2) drag.moved = true;
    // Natural drum physics: dragging upward rolls values forward (+1), dragging downward rolls backward (-1)
    const stepPx = 18;
    while (Math.abs(drag.accum) >= stepPx) {
      const dir = drag.accum < 0 ? 1 : -1;
      drag.accum += drag.accum < 0 ? stepPx : -stepPx;
      stepColumn(drag.colId, dir);
    }
    renderActiveTape();
  });

  const endDrag = () => {
    if (!drag) return;
    const wasTap = !drag.moved;
    const colId = drag.colId;
    drag = null;
    if (wasTap) {
      // Quick tap briefly peeks the vertical tape then retracts cleanly
      openTape(colId, 1100);
    } else {
      closeTape(140);
    }
  };
  wrap.addEventListener('pointerup', endDrag);
  wrap.addEventListener('pointercancel', endDrag);

  // Keyboard spinbutton accessibility (ArrowUp/ArrowDown rolls tape)
  wrap.addEventListener('keydown', (e) => {
    const colEl = e.target.closest('[data-odo-col]');
    if (!colEl) return;
    const colId = colEl.dataset.odoCol;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
      e.preventDefault();
      stepColumn(colId, 1);
      openTape(colId, 900);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepColumn(colId, -1);
      openTape(colId, 900);
    }
  });

  return {
    el: wrap,
    update,
    isRolling: () => activeCol !== null,
    getActiveCol: () => activeCol,
  };
}
