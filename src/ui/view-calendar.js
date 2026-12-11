// View 3: Interactive Vedic Astrological Calendar (Month & Year Almanac)
// Personalized to YOUR Birth Moon Nakshatra: Daily Tithi, Tarabala (9-star strength),
// Chandrashtama caution days, Planetary Sign Ingresses, and Dasha/Pratyantardasha shifts.

import {buildMonthAlmanac} from '../engine/ephemeris.js';
import {
  formatDisplayDate,
  formatMonthYear,
  formatWeekdayShort,
  grahaName,
  nakshatraName,
  pakshaName,
  rashiName,
  t,
  tarabalaBadge,
  tarabalaName,
  tithiName,
  varaName,
} from '../i18n/index.js';

export function renderCalendarView(container, appState, actions) {
  const {profile, astro} = appState;
  const year = astro.cal.year;
  const month = astro.cal.month;
  const selectedDay = astro.cal.day;

  const almanac = buildMonthAlmanac(profile, year, month, profile.settings);
  const activeDay = almanac.days[selectedDay - 1] || almanac.days[0];
  const monthYearLbl = formatMonthYear(year, month);
  const monthOnlyLbl = monthYearLbl.replace(String(year), '').trim() || `${month}`;

  const goodDays = almanac.days.filter((d) => d.dayRating === 'good').length;
  const cautionDays = almanac.days.filter((d) => d.dayRating === 'caution').length;
  const ingressesMonth = almanac.days.filter((d) => d.ingresses.length > 0 || d.dashaShift);

  const cells = [];
  for (let i = 0; i < almanac.firstDow; i++) cells.push(`<div class="cal-cell empty" aria-hidden="true"></div>`);
  for (const d of almanac.days) {
    const isSel = d.day === selectedDay;
    const cls = d.dayRating === 'good' ? 'good' : d.dayRating === 'caution' ? 'caution' : '';
    const tithiBadge = d.isPurnima ? tithiName(15) : d.isAmavasya ? tithiName(30) : d.tithiShort;
    const nakLbl = nakshatraName(d.moonNak);
    const taraLbl = tarabalaName(d.tarabala.num);
    cells.push(`
      <button type="button" class="cal-cell ${cls} ${isSel ? 'selected' : ''}" data-cal-age="${d.age.toFixed(5)}" title="${d.dateStr} · ${tithiName(d.tithiNum)} · ${nakLbl} · ${taraLbl}">
        <div style="display:flex;justify-content:space-between;align-items:center;width:100%;gap:2px">
          <b style="font-size:13px">${d.day}</b>
          <span style="font-size:9px;font-weight:700;color:${d.isPurnima ? '#b45309' : d.isAmavasya ? '#7c3aed' : 'var(--ink-mute)'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-inline-size:56px">${tithiBadge}</span>
        </div>
        <div class="cal-hide-sm" style="font-size:10px;font-weight:600;color:var(--ink-sec);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%">${nakLbl}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:2px">
          <span style="font-size:9px;font-weight:700;color:${d.chandrashtama ? 'var(--accent)' : d.tarabala.quality === 'good' ? 'var(--good)' : 'var(--gold)'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
            ${d.chandrashtama ? '⚠ 8th' : taraLbl}
          </span>
          ${d.ingresses.length ? `<span title="${d.ingresses.join(', ')}" style="font-size:10px;color:var(--violet)">★</span>` : ''}
        </div>
      </button>
    `);
  }

  const activeDow = new Date(Date.UTC(activeDay.year, activeDay.month - 1, activeDay.day)).getUTCDay();
  const activeDatePretty = formatDisplayDate(activeDay.year, activeDay.month, activeDay.day);

  container.innerHTML = `
    <div class="stack">
      <section class="card" aria-label="Personalized Monthly Vedic Calendar">
        <div class="card-head">
          <div>
            <h2 class="card-title">${t('term.panchanga')} · ${monthYearLbl}</h2>
            <div class="row" style="gap:6px;align-items:center;margin-top:3px">
              <span class="card-subtitle">${t('cal.auspicious')}: ${goodDays} · ${t('cal.caution')}: ${cautionDays}</span>
              <button type="button" class="btn btn-sm cal-prof-chip" data-cal-switch-profile title="${t('prof.switchTitle')}">${profile.birth.name}${appState.profiles?.length > 1 ? ` (${appState.profiles.length})` : ''} ▾</button>
            </div>
          </div>
          <div class="row" style="gap:5px">
            <button type="button" class="btn btn-sm" data-cal-shift="-1" aria-label="Previous month">◀</button>
            <div class="cal-roll-pill" id="calRollMonth" title="Scroll to switch months">${monthOnlyLbl}</div>
            <div class="cal-roll-pill" id="calRollYear" title="Scroll to switch years">${year}</div>
            <button type="button" class="btn btn-sm" data-cal-shift="1" aria-label="Next month">▶</button>
          </div>
        </div>

        <div class="cal-grid" role="grid" aria-label="${monthYearLbl}">
          ${[0, 1, 2, 3, 4, 5, 6].map((dow) => `<div class="cal-dow">${formatWeekdayShort(dow)}</div>`).join('')}
          ${cells.join('')}
        </div>
      </section>

      <div class="grid-2">
        <!-- SELECTED DAY DEEP ALMANAC -->
        <section class="card" aria-label="Selected Day Vedic Breakdown">
          <div class="card-head">
            <div>
              <h2 class="card-title">${t('cal.selectedDay')} · ${activeDatePretty} (${varaName(activeDow)})</h2>
              <div class="card-subtitle">${t('term.age')} ${activeDay.age.toFixed(2)}y · ${t('term.janmaNakshatra')}: ${nakshatraName(profile.natal.grahas[1].nakshatra)}</div>
            </div>
            <span class="badge ${activeDay.chandrashtama ? 'badge-accent' : activeDay.tarabala.quality === 'good' ? 'badge-good' : 'badge-gold'}">
              ${activeDay.chandrashtama ? t('term.chandrashtama') : `${tarabalaName(activeDay.tarabala.num)} · ${tarabalaBadge(activeDay.tarabala.num)}`}
            </span>
          </div>

          <div class="grid-metrics" style="font-size:12.5px">
            <div style="padding:9px;border-radius:8px;background:var(--bg-subtle)">
              <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('term.tithi').toUpperCase()}</div>
              <b>${pakshaName(activeDay.paksha)} ${tithiName(activeDay.tithiNum)}</b>
              <div style="font-size:11px;color:var(--ink-mute)">${t('term.tithi')} ${activeDay.tithiNum}/30</div>
            </div>
            <div style="padding:9px;border-radius:8px;background:var(--bg-subtle)">
              <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('daily.transitMoon').toUpperCase()}</div>
              <b>${rashiName(activeDay.moonRashi)}</b>
              <div style="font-size:11px;color:var(--ink-mute)">${nakshatraName(activeDay.moonNak)}</div>
            </div>
            <div style="padding:9px;border-radius:8px;background:var(--bg-subtle)">
              <div style="font-size:10px;font-weight:700;color:var(--ink-mute)">${t('daily.activeDasha').toUpperCase()}</div>
              <b>${activeDay.activeDasha ? `${grahaName(activeDay.activeDasha.maha.lord)}–${grahaName(activeDay.activeDasha.antar.subLord)}` : '—'}</b>
              <div style="font-size:11px;color:var(--ink-mute)">${t('term.pratyantardasha')}: ${activeDay.activeDasha ? grahaName(activeDay.activeDasha.pratyantarLord) : '—'}</div>
            </div>
          </div>

          <p style="margin:12px 0 0;font-size:13px;color:var(--ink-sec);line-height:1.55">
            <b>${tarabalaName(activeDay.tarabala.num)} (${tarabalaBadge(activeDay.tarabala.num)}):</b> ${activeDay.tarabala.desc}
            ${activeDay.chandrashtama ? ' Additionally, because the Moon is crossing the 8th sign from your birth Moon today (Chandrashtama), emotions or schedules can fluctuate — ideal for deep focus or rest rather than impulsive gambles.' : ''}
          </p>
        </section>

        <!-- PLANETARY INGRESSES & DASHA SHIFTS THIS MONTH -->
        <section class="card" aria-label="Monthly Planetary Ingresses and Dasha Shifts">
          <div class="card-head">
            <h2 class="card-title">${t('term.transit')} · ${monthYearLbl}</h2>
            <span class="badge badge-violet">${ingressesMonth.length}</span>
          </div>
          ${
            ingressesMonth.length === 0
              ? `<p style="font-size:13px;color:var(--ink-mute)">Steady planetary month with smooth ongoing transits.</p>`
              : `<div class="stack" style="gap:8px">
                  ${ingressesMonth
                    .map(
                      (d) => {
                        const ingList = (d.ingressItems || []).map((it) => `${it.glyph} ${grahaName(it.graha)} → ${rashiName(it.rashi)}`);
                        const dShift = d.dashaShift && d.activeDasha
                          ? `${t('term.dasha')} → ${grahaName(d.activeDasha.maha.lord)} · ${grahaName(d.activeDasha.antar.subLord)}`
                          : null;
                        return `
                    <div class="row" style="justify-content:space-between;padding:8px 10px;border-radius:8px;background:var(--bg-subtle)">
                      <div>
                        <b style="font-size:12.5px">${formatDisplayDate(d.year, d.month, d.day)}</b>
                        <div style="font-size:12px;color:var(--ink-sec)">${[...ingList, dShift].filter(Boolean).join(' · ')}</div>
                      </div>
                      <button type="button" class="btn btn-sm" data-cal-age="${d.age.toFixed(5)}">→</button>
                    </div>`;
                      },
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
    if (e.target.closest('[data-cal-switch-profile]')) {
      if (actions.openProfileSwitcher) actions.openProfileSwitcher();
      return;
    }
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
