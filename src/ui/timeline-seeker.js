// Multi-Frequency Segmented Rectangle Timeline Seeker
// Replaces thin range sliders with a divided interactive rectangle where users can slide
// across proportional sections at 4 selectable time frequencies: 100Y (Eras), Era (Bhuktis),
// Year (12 Months), and Month (Daily Almanac strip).

import {buildMonthAlmanac, clamp, fromJulianDay, GRAHAS, SIDEREAL_YEAR, toJulianDay} from '../engine/ephemeris.js';
import {formatDisplayDate, formatMonthShort, getLang, grahaName, grahaShort, t, tarabalaName} from '../i18n/index.js';

const FREQS = [
  {id: 'life', key: 'seeker.100y'},
  {id: 'era', key: 'seeker.era'},
  {id: 'year', key: 'seeker.year'},
  {id: 'month', key: 'seeker.month'},
];

const CAT_COLORS = {
  MAJOR: '#f59e0b',
  DASHA: '#a78bfa',
  CAREER: '#f59e0b',
  LOVE: '#fb7185',
  HOME: '#34d399',
  KARMIC: '#818cf8',
  AWAKENING: '#22d3ee',
  PERSONAL: '#f43f5e',
};

export function createTimelineSeeker(container, {onSeek, onFreqChange}) {
  const wrap = document.createElement('div');
  wrap.className = 'seg-seeker';
  wrap.innerHTML = `
    <div class="seg-freqs" role="group" aria-label="Timeline Seeker Frequency">
      ${FREQS.map((f, i) => `<button type="button" class="seg-freq-btn ${i === 0 ? 'active' : ''}" data-seg-freq="${f.id}">${t(f.key)}</button>`).join('')}
    </div>
    <div class="seg-track" tabindex="0" role="slider" aria-label="Slide segmented timeline bar to seek periods" aria-valuemin="0" aria-valuemax="100" aria-valuenow="36">
      <div class="seg-cells"></div>
      <div class="seg-pins" aria-hidden="true"></div>
      <div class="seg-hover-line" hidden aria-hidden="true"></div>
      <div class="seg-hover-tip" hidden role="tooltip"></div>
      <div class="seg-needle" aria-hidden="true"></div>
    </div>
  `;
  container.appendChild(wrap);

  const track = wrap.querySelector('.seg-track');
  const cellsEl = wrap.querySelector('.seg-cells');
  const pinsEl = wrap.querySelector('.seg-pins');
  const hoverLineEl = wrap.querySelector('.seg-hover-line');
  const hoverTipEl = wrap.querySelector('.seg-hover-tip');
  const needleEl = wrap.querySelector('.seg-needle');

  let freq = 'life'; // 'life' | 'era' | 'year' | 'month'
  let spanMin = 0;
  let spanMax = 100;
  let lastCellsSig = '';
  let lastMonthCacheKey = '';
  let lastMonthAlmanac = null;
  let lastAppState = null;

  function computeSpanAndSegments(profile, astro, age) {
    const tz = profile.birth.tz || 5.5;
    if (freq === 'life') {
      const dashas = profile.dashaData.dashas.filter((d) => d.startAge < 100);
      return {
        min: 0,
        max: 100,
        sig: `life|${profile.birth.jd}`,
        segments: dashas.map((d) => {
          const s = Math.max(0, d.startAge);
          const e = Math.min(100, d.endAge);
          const g = GRAHAS[d.lord];
          return {
            start: s,
            end: e,
            label: grahaName(d.lord),
            short: grahaShort(d.lord),
            sub: `${Math.round(s)}–${Math.round(e)}y`,
            color: g.color,
            active: age >= d.startAge && age < d.endAge,
          };
        }),
      };
    }

    if (freq === 'era') {
      const maha = profile.dashaData.dashas.find((d) => age >= d.startAge && age < d.endAge) || profile.dashaData.dashas[0];
      const min = Math.max(0, maha.startAge);
      const max = Math.min(100, Math.max(min + 0.5, maha.endAge));
      return {
        min,
        max,
        sig: `era|${profile.birth.jd}|${maha.index}`,
        segments: maha.antardashas
          .filter((ad) => ad.startAge < max && ad.endAge > min)
          .map((ad) => {
            const s = Math.max(min, ad.startAge);
            const e = Math.min(max, ad.endAge);
            const g = GRAHAS[ad.subLord];
            return {
              start: s,
              end: e,
              label: `${grahaShort(maha.lord)}–${grahaName(ad.subLord)}`,
              short: grahaShort(ad.subLord),
              sub: ad.startDate.slice(0, 4),
              color: g.color,
              active: age >= ad.startAge && age < ad.endAge,
            };
          }),
      };
    }

    if (freq === 'year') {
      const yr = astro.cal.year;
      const jd0 = toJulianDay(yr, 1, 1, 12 - tz);
      const jd1 = toJulianDay(yr + 1, 1, 1, 12 - tz);
      const min = clamp((jd0 - profile.birth.jd) / SIDEREAL_YEAR, 0, 99.9);
      const max = clamp((jd1 - profile.birth.jd) / SIDEREAL_YEAR, min + 0.08, 100);
      const segments = [];
      for (let m = 1; m <= 12; m++) {
        const m0 = toJulianDay(yr, m, 1, 12 - tz);
        const m1 = m === 12 ? jd1 : toJulianDay(yr, m + 1, 1, 12 - tz);
        const s = clamp((m0 - profile.birth.jd) / SIDEREAL_YEAR, min, max);
        const e = clamp((m1 - profile.birth.jd) / SIDEREAL_YEAR, s, max);
        const mLbl = formatMonthShort(m);
        segments.push({
          start: s,
          end: e,
          label: mLbl,
          short: mLbl,
          sub: `${yr}`,
          color: m % 2 === 0 ? '#38bdf8' : '#a78bfa',
          active: astro.cal.month === m,
        });
      }
      return {min, max, sig: `year|${profile.birth.jd}|${yr}`, segments};
    }

    // freq === 'month': Daily almanac cells color-coded by Tarabala & Chandrashtama!
    const yr = astro.cal.year;
    const mo = astro.cal.month;
    const cacheKey = `${profile.birth.jd}|${yr}|${mo}|${profile.settings.ayanamsha}`;
    if (cacheKey !== lastMonthCacheKey) {
      lastMonthAlmanac = buildMonthAlmanac(profile, yr, mo, profile.settings);
      lastMonthCacheKey = cacheKey;
    }
    const days = lastMonthAlmanac.days;
    const min = clamp(days[0].age, 0, 99.95);
    const lastDayEnd = clamp(days[days.length - 1].age + 1 / 365.256, min + 0.02, 100);
    return {
      min,
      max: lastDayEnd,
      sig: `month|${cacheKey}`,
      segments: days.map((d, idx) => {
        const s = clamp(d.age, min, lastDayEnd);
        const e = idx + 1 < days.length ? clamp(days[idx + 1].age, s, lastDayEnd) : lastDayEnd;
        const col = d.chandrashtama ? '#fb7185' : d.dayRating === 'good' ? '#34d399' : d.dayRating === 'caution' ? '#f59e0b' : '#64748b';
        return {
          start: s,
          end: e,
          label: `${d.day}`,
          short: `${d.day}`,
          sub: d.chandrashtama ? '8th' : tarabalaName(d.tarabala.num),
          color: col,
          active: astro.cal.day === d.day,
          compact: true,
        };
      }),
    };
  }

  function update(appState, externalFreq) {
    wrap.querySelectorAll('[data-seg-freq]').forEach((b) => {
      const fDef = FREQS.find((x) => x.id === b.dataset.segFreq);
      if (fDef) b.textContent = t(fDef.key);
    });
    if (externalFreq && externalFreq !== freq) {
      freq = externalFreq;
      wrap.querySelectorAll('[data-seg-freq]').forEach((b) => b.classList.toggle('active', b.dataset.segFreq === freq));
    }
    const {profile, astro, age, allEvents} = appState;
    lastAppState = appState;
    const {min, max, sig, segments} = computeSpanAndSegments(profile, astro, age);
    spanMin = min;
    spanMax = max;
    const total = Math.max(0.001, max - min);

    // Rebuild rectangle segments whenever span/frequency/language changes or active segment shifts
    const activeIdx = segments.findIndex((s) => s.active);
    const fullSig = `${getLang()}|${sig}|${activeIdx}`;
    if (fullSig !== lastCellsSig) {
      lastCellsSig = fullSig;
      cellsEl.innerHTML = segments
        .map((seg) => {
          const wPct = Math.max(0.8, ((seg.end - seg.start) / total) * 100);
          const showFull = wPct >= 9.5;
          const showShort = wPct >= 4.2 || seg.compact;
          return `<div class="seg-cell ${seg.active ? 'active' : ''} ${seg.compact ? 'compact' : ''}" style="flex:0 0 ${wPct.toFixed(3)}%;--seg-col:${seg.color}" title="${seg.label} (${seg.sub})">
            ${showFull ? `<span class="seg-lbl">${seg.label}</span>` : showShort ? `<span class="seg-lbl">${seg.short}</span>` : ''}
          </div>`;
        })
        .join('');

      // Render major turning-point diamonds inside the visible window
      const inView = (allEvents || profile.events).filter(
        (ev) => (ev.intensity === 'MAJOR' || ev.category === 'PERSONAL') && ev.age >= min && ev.age <= max,
      );
      pinsEl.innerHTML = inView
        .map((ev) => {
          const pct = clamp(((ev.age - min) / total) * 100, 0.6, 99.4);
          const col = CAT_COLORS[ev.category] || '#f59e0b';
          return `<span class="seg-pin" style="left:${pct.toFixed(2)}%;background:${col}"></span>`;
        })
        .join('');
    }

    const posPct = clamp(((age - min) / total) * 100, 0, 100);
    needleEl.style.left = `${posPct.toFixed(3)}%`;
    track.setAttribute('aria-valuemin', min.toFixed(2));
    track.setAttribute('aria-valuemax', max.toFixed(2));
    track.setAttribute('aria-valuenow', age.toFixed(2));
  }

  function ageFromClientX(clientX) {
    const r = track.getBoundingClientRect();
    const frac = clamp((clientX - r.left) / Math.max(1, r.width), 0, 1);
    return clamp(spanMin + frac * (spanMax - spanMin), 0, 100);
  }

  function updateHoverPreview(clientX) {
    if (!lastAppState) return;
    const r = track.getBoundingClientRect();
    if (r.width <= 0) return;
    const frac = clamp((clientX - r.left) / r.width, 0, 1);
    const hoverAge = clamp(spanMin + frac * (spanMax - spanMin), 0, 100);
    const {profile, allEvents} = lastAppState;
    const cal = fromJulianDay(profile.birth.jd + hoverAge * SIDEREAL_YEAR, profile.birth.tz || 5.5);
    const datePretty = formatDisplayDate(cal.year, cal.month, cal.day);

    // Find active Mahadasha & Antardasha at hovered age
    const dashas = profile.dashaData.dashas;
    const maha = dashas.find((d) => hoverAge >= d.startAge && hoverAge < d.endAge) || dashas[dashas.length - 1];
    const antar = maha?.antardashas?.find((a) => hoverAge >= a.startAge && hoverAge < a.endAge) || maha?.antardashas?.[0];
    const dashaTxt = maha ? `${grahaName(maha.lord)}${antar ? ` → ${grahaName(antar.subLord)}` : ''}` : '';

    // Check if hovering near a Turning Point pin or daily almanac day
    const span = Math.max(0.01, spanMax - spanMin);
    const nearEv = (allEvents || profile.events).find(
      (ev) => (ev.intensity === 'MAJOR' || ev.category === 'PERSONAL') && Math.abs(ev.age - hoverAge) / span < 0.018,
    );
    let extraLine = '';
    if (nearEv) {
      extraLine = `<div class="seg-tip-ev">◆ ${nearEv.title}</div>`;
    } else if (freq === 'month' && lastMonthAlmanac) {
      const dRec = lastMonthAlmanac.days.find((d) => d.day === cal.day);
      if (dRec) {
        extraLine = `<div class="seg-tip-sub">${dRec.chandrashtama ? `⚠ ${t('term.chandrashtama')}` : `${t('term.tarabala')}: ${tarabalaName(dRec.tarabala.num)}`}</div>`;
      }
    }

    hoverLineEl.hidden = false;
    hoverLineEl.style.left = `${(frac * 100).toFixed(3)}%`;
    hoverTipEl.hidden = false;
    hoverTipEl.innerHTML = `
      <div class="seg-tip-top">
        <b>${datePretty}</b>
        <span class="mono">${hoverAge.toFixed(1)}y</span>
      </div>
      ${dashaTxt ? `<div class="seg-tip-dasha">${dashaTxt}</div>` : ''}
      ${extraLine}
    `;
    const clampedPct = clamp(frac * 100, 10, 90);
    hoverTipEl.style.left = `${clampedPct.toFixed(2)}%`;
  }

  function hideHoverPreview() {
    hoverLineEl.hidden = true;
    hoverTipEl.hidden = true;
  }

  let dragging = false;
  let moved = false;
  let startX = 0;

  track.addEventListener('pointerdown', (e) => {
    dragging = true;
    moved = false;
    startX = e.clientX;
    track.setPointerCapture(e.pointerId);
    updateHoverPreview(e.clientX);
    onSeek(ageFromClientX(e.clientX), true);
  });

  track.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch' || dragging) updateHoverPreview(e.clientX);
    if (!dragging) return;
    if (Math.abs(e.clientX - startX) > 3) moved = true;
    onSeek(ageFromClientX(e.clientX), true);
  });

  track.addEventListener('pointerleave', () => {
    if (!dragging) hideHoverPreview();
  });

  track.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    if (!moved) onSeek(ageFromClientX(e.clientX), false);
    if (e.pointerType === 'touch') hideHoverPreview();
  });

  track.addEventListener('pointercancel', () => {
    dragging = false;
    hideHoverPreview();
  });

  // Hover + Mouse Wheel directly scrubs timeline at the active frequency band
  let wheelAcc = 0;
  track.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      wheelAcc += e.deltaY;
      if (Math.abs(wheelAcc) < 20) return;
      const dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      const curr = Number(track.getAttribute('aria-valuenow')) || 0;
      const step = freq === 'month' ? 1 / 365.256 : freq === 'year' ? 7 / 365.256 : freq === 'era' ? 1 / 12 : 1;
      onSeek(clamp(curr + dir * step, 0, 100), true);
    },
    {passive: false},
  );

  track.addEventListener('keydown', (e) => {
    const step = freq === 'month' ? 1 / 365.256 : freq === 'year' ? 7 / 365.256 : freq === 'era' ? 1 / 12 : 1;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(clamp(Number(track.getAttribute('aria-valuenow')) - step, 0, 100), true);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(clamp(Number(track.getAttribute('aria-valuenow')) + step, 0, 100), true);
    }
  });

  wrap.addEventListener('click', (e) => {
    const f = e.target.closest('[data-seg-freq]')?.dataset.segFreq;
    if (!f) return;
    freq = f;
    wrap.querySelectorAll('[data-seg-freq]').forEach((b) => b.classList.toggle('active', b.dataset.segFreq === f));
    if (onFreqChange) onFreqChange(f);
  });

  return {
    el: wrap,
    update,
    getFreq: () => freq,
  };
}
