// Beginner-Friendly Searchable "?" Guide, Keyboard Shortcuts & Vedic Astrology Glossary Modal

import {GRAHAS} from '../engine/ephemeris.js';
import {GLOSSARY} from '../engine/glossary.js';
import {SHORTCUT_GROUPS} from '../engine/shortcuts.js';
import {grahaAlt, grahaName, t} from '../i18n/index.js';
import {wireLightDismiss} from './birth-modal.js';

const CATS = [
  ['ALL', 'help.catAll', 'All'],
  ['SHORTCUTS', 'help.catShortcuts', 'Keyboard Shortcuts'],
  ['GUIDE', null, 'Quickstart'],
  ['CORE', null, 'Basics'],
  ['GRAHAS', null, '9 Planets'],
  ['CHART', null, 'Charts & Vargas'],
  ['DASHAS', null, 'Dashas & Timing'],
  ['STRENGTH', null, 'Strength & Roles'],
  ['LIFE', 'nav.calendar', 'Calendar'],
  ['SPOUSE', 'nav.partner', 'Partner'],
];

const GROUP_KEYS = ['kbd.nav', 'kbd.orrery', 'kbd.kundali', 'kbd.chrono', 'kbd.workspace'];

export function createHelpModal() {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal wide';
  dlg.setAttribute('closedby', 'any');
  dlg.setAttribute('aria-labelledby', 'hmTitle');
  dlg.innerHTML = `
    <div class="modal-head">
      <div>
        <h2 id="hmTitle" style="font-size:17px;font-weight:800"></h2>
        <div id="hmSub" style="font-size:12px;color:var(--ink-mute)"></div>
      </div>
      <button type="button" class="btn btn-sm" id="hmClose"></button>
    </div>
    <div class="modal-body">
      <div class="row" style="gap:8px;margin-bottom:12px">
        <input id="hmSearch" class="input" type="search" autofocus style="flex:1;min-inline-size:220px"/>
      </div>
      <div id="hmCats" class="row" style="gap:5px;margin-bottom:14px"></div>
      <section id="hmShortcutsBox" class="kbd-guide-box" aria-label="Keyboard Shortcuts Reference"></section>
      <div id="hmGrahaRef" style="padding:12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);margin-bottom:14px"></div>
      <div id="hmNote" style="font-size:11.5px;color:var(--ink-mute);margin-bottom:10px"></div>
      <div id="hmList" class="grid-2" style="gap:12px"></div>
    </div>
  `;
  document.body.appendChild(dlg);
  wireLightDismiss(dlg);

  let cat = 'ALL';
  const searchIn = dlg.querySelector('#hmSearch');
  const catsEl = dlg.querySelector('#hmCats');
  const listEl = dlg.querySelector('#hmList');
  const shortcutsBox = dlg.querySelector('#hmShortcutsBox');
  const grahaRef = dlg.querySelector('#hmGrahaRef');

  const renderChrome = () => {
    dlg.querySelector('#hmTitle').textContent = t('help.title');
    dlg.querySelector('#hmSub').textContent = t('help.sub');
    dlg.querySelector('#hmClose').textContent = `✕ ${t('btn.close')}`;
    searchIn.placeholder = t('help.searchPlaceholder');
    dlg.querySelector('#hmNote').textContent = t('help.glossaryNote');

    catsEl.innerHTML = CATS.map(
      ([id, key, fallback]) => `<button type="button" class="btn btn-sm ${cat === id ? 'active' : ''}" data-hcat="${id}">${key ? t(key) : fallback}</button>`,
    ).join('');

    shortcutsBox.innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
        <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent)">${t('help.shortcutsTitle')}</div>
        <span style="font-size:11px;color:var(--ink-mute)">${t('help.shortcutsNote')}</span>
      </div>
      <div class="kbd-groups-grid">
        ${SHORTCUT_GROUPS.map(
          (grp, gi) => `
          <div class="kbd-group-card">
            <div class="kbd-group-title">${GROUP_KEYS[gi] ? t(GROUP_KEYS[gi]) : grp.title}</div>
            <div class="kbd-list">
              ${grp.items
                .map(
                  (it) => `<div class="kbd-row">
                    <span>${it.label}</span>
                    <span class="kbd-keys">${it.keys.map((k) => `<kbd>${k}</kbd>`).join(' ')}</span>
                  </div>`,
                )
                .join('')}
            </div>
          </div>`,
        ).join('')}
      </div>
    `;

    grahaRef.innerHTML = `
      <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent);margin-bottom:8px">${t('help.grahasTitle')}</div>
      <div class="grid-metrics">
        ${GRAHAS.map(
          (g) => `
          <div style="display:flex;gap:8px;align-items:flex-start;padding:7px 9px;border-radius:8px;background:var(--bg-card);border:1px solid var(--border)">
            <span style="display:inline-flex;width:24px;height:24px;border-radius:50%;background:${g.color};color:#fff;align-items:center;justify-content:center;font-weight:800;font-size:13px;flex-shrink:0">${g.glyph}</span>
            <div style="min-inline-size:0">
              <div style="font-size:12px;font-weight:800">${grahaName(g.i)} · ${grahaAlt(g.i)}</div>
              <div style="font-size:11px;color:var(--ink-mute);line-height:1.35">${g.signification}</div>
            </div>
          </div>`,
        ).join('')}
      </div>
    `;
  };

  const render = () => {
    const q = searchIn.value.trim().toLowerCase();
    const showShortcuts = cat === 'SHORTCUTS' || (cat === 'ALL' && !q) || (q && 'keyboard shortcuts keys'.includes(q));
    shortcutsBox.hidden = !showShortcuts;
    grahaRef.hidden = cat === 'SHORTCUTS';
    if (cat === 'SHORTCUTS') {
      listEl.innerHTML = '';
      return;
    }
    const filtered = GLOSSARY.filter((item) => {
      if (cat !== 'ALL' && item.cat !== cat) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.sanskrit.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q)
      );
    });
    if (!filtered.length) {
      listEl.innerHTML = `<div class="card" style="grid-column:1/-1;text-align:center;color:var(--ink-mute)">No glossary topics matched "${q}".</div>`;
      return;
    }
    listEl.innerHTML = filtered
      .map(
        (item) => `
      <article class="card" style="padding:14px">
        <div class="row" style="justify-content:space-between;align-items:flex-start;gap:6px">
          <h3 style="font-size:14px;font-weight:800">${item.term}</h3>
          <span class="badge badge-accent">${item.cat}</span>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:var(--gold);margin-top:2px">${item.sanskrit}</div>
        <p style="margin:6px 0 4px;font-size:12.5px;font-weight:600;color:var(--ink)">${item.summary}</p>
        <p style="margin:0;font-size:12px;color:var(--ink-sec);line-height:1.55">${item.detail}</p>
      </article>`,
      )
      .join('');
  };
  renderChrome();
  render();

  searchIn.addEventListener('input', render);
  catsEl.addEventListener('click', (e) => {
    const c = e.target.closest('[data-hcat]')?.dataset.hcat;
    if (!c) return;
    cat = c;
    catsEl.querySelectorAll('[data-hcat]').forEach((b) => b.classList.toggle('active', b.dataset.hcat === c));
    render();
  });
  dlg.querySelector('#hmClose').addEventListener('click', () => dlg.close());

  return {
    open(initialQuery = '') {
      if (initialQuery) searchIn.value = initialQuery;
      renderChrome();
      render();
      dlg.showModal();
    },
    dialog: dlg,
  };
}
