// View 3: Interactive Vedic Astrological Calendar (Month & Year Almanac)
// Personalized to YOUR Birth Moon Nakshatra: Daily Tithi, Tarabala (9-star strength),
// Chandrashtama caution days, Planetary Sign Ingresses, and Dasha/Pratyantardasha shifts.

import {buildMonthAlmanac} from '../engine/ephemeris.js';

const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function renderCalendarView(container, appState, actions) {
  const {profile, astro} = appState;
  const year = astro.cal.year;
  const month = astro.cal.month;
  const selectedDay = astro.cal.day;

  const almanac = buildMonthAlmanac(profile, year, month, profile.settings);
  const activeDay = almanac.days[selectedDay - 1] || almanac.days[0];

  const goodDays = almanac.days.filter((d) => d.dayRating === 'good').length;
  const cautionDays = almanac.days.filter((d) => d.dayRating === 'caution').length;
  const ingressesMonth = almanac.days.filter((d) => d.ingresses.length > 0 || d.dashaShift);

  const cells = [];
  for (let i = 0; i < almanac.firstDow; i++) cells.push(`<div class="cal-cell empty" aria-hidden="true"></div>`);
  for (const d of almanac.days) {
    const isSel = d.day === selectedDay;
    const cls = d.dayRating === 'good' ? 'good' : d.dayRating === 'caution' ? 'caution' : '';
    const tithiBadge = d.isPurnima ? 'Full' : d.isAmavasya ? 'New' : d.tithiShort;
    cells.push(`
      <button type="button" class="cal-cell ${cls} ${isSel ? 'selected' : ''}" data-cal-age="${d.age.toFixed(5)}" title="${d.dateStr} · ${d.tithiName} · Moon in ${d.moonNakName} · ${d.tarabala.name}">
        <div style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:2px">
          <b style="font-size:13px">${d.day}</b>
          <span style="font-size:9.5px;font-weight:700;color:${d.isPurnima ? '#b45309' : d.isAmavasya ? '#7c3aed' : 'var(--ink-mute)'};white-space:nowrap">${tithiBadge}</span>
        </div>
        <div class="cal-hide-sm" style="font-size:10px;font-weight:600;color:var(--ink-sec);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%">${d.moonNakName}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:2px">
          <span style="font-size:9px;font-weight:700;color:${d.chandrashtama ? 'var(--accent)' : d.tarabala.quality === 'good' ? 'var(--good)' : 'var(--gold)'}">
            ${d.chandrashtama ? '⚠ 8th' : d.tarabala.name.slice(0, 6)}
          </span>
          ${d.ingresses.length ? `<span title="${d.ingresses.join(', ')}" style="font-size:10px;color:var(--violet)">★</span>` : ''}
        </div>
      </button>
    `);
  }

  container.innerHTML = `
    <div class="stack">
      <section class="card" aria-label="Personalized Monthly Vedic Calendar">
        <div class="card-head">
          <div>
            <h2 class="card-title">Personalized Vedic Almanac · ${MONTHS_FULL[month - 1]} ${year}</h2>
            <div class="card-subtitle">Green = Auspicious Tarabala for ${profile.birth.name} (${goodDays} days) · Coral = Caution / Chandrashtama (${cautionDays} days) · ★ = Planet Ingress</div>
          </div>
          <div class="row" style="gap:5px">
            <button type="button" class="btn btn-sm" data-cal-shift="-1" aria-label="Previous month">◀</button>
            <div class="cal-roll-pill" id="calRollMonth" title="Scroll to switch months">${MONTHS_FULL[month - 1]}</div>
            <div class="cal-roll-pill" id="calRollYear" title="Scroll to switch years">${year}</div>
            <button type="button" class="btn btn-sm" data-cal-shift="1" aria-label="Next month">▶</button>
          </div>
        </div>

        <div class="cal-grid" role="grid" aria-label="${MONTHS_FULL[month - 1]} ${year} Astrological Calendar">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="cal-dow">${d}</div>`).join('')}
          ${cells.join('')}
        </div>
      </section>

      <div class="grid-2">
        <!-- SELECTED DAY DEEP ALMANAC -->
        <section class="card" aria-label="Selected Day Vedic Breakdown">
          <div class="card-head">
            <div>
              <h2 class="card-title">Day Dossier · ${activeDay.displayDate} (${activeDay.vara})</h2>
              <div class="card-subtitle">Age ${activeDay.age.toFixed(2)} years · Personalized to Birth Moon in ${profile.natal.grahas[1].nakshatraName}</div>
            </div>
            <span class="badge ${activeDay.chandrashtama ? 'badge-accent' : activeDay.tarabala.quality === 'good' ? 'badge-good' : 'badge-gold'}">
              ${activeDay.chandrashtama ? 'Chandrashtama Alert' : `${activeDay.tarabala.name} · ${activeDay.tarabala.badge}`}
            </span>
          </div>

          <div class="grid-metrics" style="font-size:12.5px">
            <div style="padding:9px;border-radius:8px;background:var(--bg-subtle)">
              <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">LUNAR TITHI</div>
              <b>${activeDay.paksha} ${activeDay.tithiShort}</b>
              <div style="font-size:11px;color:var(--ink-mute)">Tithi ${activeDay.tithiNum}/30</div>
            </div>
            <div style="padding:9px;border-radius:8px;background:var(--bg-subtle)">
              <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">TRANSIT MOON</div>
              <b>${activeDay.moonRashiName}</b>
              <div style="font-size:11px;color:var(--ink-mute)">${activeDay.moonNakName} Star</div>
            </div>
            <div style="padding:9px;border-radius:8px;background:var(--bg-subtle)">
              <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">ACTIVE DASHA</div>
              <b>${activeDay.activeDasha ? `${activeDay.activeDasha.maha.name}–${activeDay.activeDasha.antar.subName}` : '—'}</b>
              <div style="font-size:11px;color:var(--ink-mute)">Pratyantar: ${activeDay.activeDasha ? activeDay.activeDasha.pratyantarName : '—'}</div>
            </div>
          </div>

          <p style="margin:12px 0 0;font-size:13px;color:var(--ink-sec);line-height:1.55">
            <b>Personal Star Guidance (${activeDay.tarabala.name} Tara):</b> ${activeDay.tarabala.desc}
            ${activeDay.chandrashtama ? ' Additionally, because the Moon is crossing the 8th sign from your birth Moon today (Chandrashtama), emotions or schedules can fluctuate — ideal for deep focus or rest rather than impulsive gambles.' : ''}
          </p>
        </section>

        <!-- PLANETARY INGRESSES & DASHA SHIFTS THIS MONTH -->
        <section class="card" aria-label="Monthly Planetary Ingresses and Dasha Shifts">
          <div class="card-head">
            <h2 class="card-title">Sky Shifts in ${MONTHS_FULL[month - 1]} ${year}</h2>
            <span class="badge badge-violet">${ingressesMonth.length} Notable Dates</span>
          </div>
          ${
            ingressesMonth.length === 0
              ? `<p style="font-size:13px;color:var(--ink-mute)">Steady planetary month with smooth ongoing transits.</p>`
              : `<div class="stack" style="gap:8px">
                  ${ingressesMonth
                    .map(
                      (d) => `
                    <div class="row" style="justify-content:space-between;padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                      <div>
                        <b style="font-size:12.5px">${d.displayDate}</b>
                        <div style="font-size:12px;color:var(--ink-sec)">${[...d.ingresses, d.dashaShift].filter(Boolean).join(' · ')}</div>
                      </div>
                      <button type="button" class="btn btn-sm" data-cal-age="${d.age.toFixed(5)}">Inspect</button>
                    </div>`,
                    )
                    .join('')}
                </div>`
          }
        </section>
      </div>
    </div>
  `;

  const shiftMonth = (delta) => {
    let nm = month + delta;
    let ny = year;
    while (nm < 1) { nm += 12; ny -= 1; }
    while (nm > 12) { nm -= 12; ny += 1; }
    actions.setDateDirect(ny, nm, 1);
  };
  container.addEventListener('click', (e) => {
    const ageAttr = e.target.closest('[data-cal-age]')?.dataset.calAge;
    if (ageAttr !== undefined) { actions.setAge(Number(ageAttr)); return; }
    const sh = e.target.closest('[data-cal-shift]')?.dataset.calShift;
    if (sh) shiftMonth(Number(sh));
  });
  const mPill = container.querySelector('#calRollMonth');
  const yPill = container.querySelector('#calRollYear');
  mPill.addEventListener('click', () => shiftMonth(1));
  mPill.addEventListener('wheel', (e) => { e.preventDefault(); shiftMonth(e.deltaY > 0 ? 1 : -1); }, {passive: false});
  yPill.addEventListener('click', () => actions.setDateDirect(year + 1, month, 1));
  yPill.addEventListener('wheel', (e) => { e.preventDefault(); actions.setDateDirect(year + (e.deltaY > 0 ? 1 : -1), month, 1); }, {passive: false});
}
