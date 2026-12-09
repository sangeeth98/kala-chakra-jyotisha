// Beginner-Friendly Searchable "?" Guide & Vedic Astrology Glossary Modal

import {GRAHAS} from '../engine/ephemeris.js';
import {GLOSSARY} from '../engine/glossary.js';
import {SHORTCUT_GROUPS} from '../engine/shortcuts.js';
import {wireLightDismiss} from './birth-modal.js';

const CATS = [
  ['ALL', 'All'],
  ['SHORTCUTS', 'Keyboard Shortcuts'],
  ['GUIDE', 'Quickstart'],
  ['CORE', 'Basics'],
  ['GRAHAS', '9 Planets'],
  ['CHART', 'Charts & Vargas'],
  ['DASHAS', 'Dashas & Timing'],
  ['STRENGTH', 'Strength & Roles'],
  ['LIFE', 'Calendar'],
  ['SPOUSE', 'Spouse Analysis'],
];

export function createHelpModal() {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal wide';
  dlg.setAttribute('closedby', 'any');
  dlg.setAttribute('aria-labelledby', 'hmTitle');
  dlg.innerHTML = `
    <div class="modal-head">
      <div>
        <h2 id="hmTitle" style="font-size:17px;font-weight:800">Vedic Astrology (Jyotisha) Field Guide &amp; Glossary</h2>
        <div style="font-size:12px;color:var(--ink-mute)">Plain-English explanations of every term, chart, timing clock, and control used in this observatory.</div>
      </div>
      <button type="button" class="btn btn-sm" id="hmClose">✕ Close</button>
    </div>
    <div class="modal-body">
      <div class="row" style="gap:8px;margin-bottom:12px">
        <input id="hmSearch" class="input" type="search" placeholder="Search any concept (e.g. Lagna, Rahu, Double Transit, Tarabala, Ashtakoota, D-9)..." autofocus style="flex:1;min-inline-size:220px"/>
      </div>
      <div id="hmCats" class="row" style="gap:5px;margin-bottom:14px">
        ${CATS.map(([id, lbl], i) => `<button type="button" class="btn btn-sm ${i === 0 ? 'active' : ''}" data-hcat="${id}">${lbl}</button>`).join('')}
      </div>

      <section id="hmShortcutsBox" class="kbd-guide-box" aria-label="Keyboard Shortcuts Reference">
        <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent)">Keyboard Shortcuts (Browser-Safe · Plain Keys)</div>
          <span style="font-size:11px;color:var(--ink-mute)">Ignored while typing or holding Ctrl/Cmd</span>
        </div>
        <div class="kbd-groups-grid">
          ${SHORTCUT_GROUPS.map(
            (grp) => `
            <div class="kbd-group-card">
              <div class="kbd-group-title">${grp.title}</div>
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
      </section>

      <div id="hmGrahaRef" style="padding:12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border);margin-bottom:14px">
        <div style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--accent);margin-bottom:8px">9 Navagrahas Color &amp; Domain Reference</div>
        <div class="grid-metrics">
          ${GRAHAS.map(
            (g) => `
            <div style="display:flex;gap:8px;align-items:flex-start;padding:7px 9px;border-radius:8px;background:var(--bg-card);border:1px solid var(--border)">
              <span style="display:inline-flex;width:24px;height:24px;border-radius:50%;background:${g.color};color:#fff;align-items:center;justify-content:center;font-weight:800;font-size:13px;flex-shrink:0">${g.glyph}</span>
              <div style="min-inline-size:0">
                <div style="font-size:12px;font-weight:800">${g.sanskrit} · ${g.english}</div>
                <div style="font-size:11px;color:var(--ink-mute);line-height:1.35">${g.signification}</div>
              </div>
            </div>`,
          ).join('')}
        </div>
      </div>

      <div id="hmList" class="grid-2" style="gap:12px"></div>
    </div>
  `;
  document.body.appendChild(dlg);
  wireLightDismiss(dlg);

  let cat = 'ALL';
  const searchIn = dlg.querySelector('#hmSearch');
  const listEl = dlg.querySelector('#hmList');
  const shortcutsBox = dlg.querySelector('#hmShortcutsBox');
  const grahaRef = dlg.querySelector('#hmGrahaRef');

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
  render();

  searchIn.addEventListener('input', render);
  dlg.querySelector('#hmCats').addEventListener('click', (e) => {
    const c = e.target.closest('[data-hcat]')?.dataset.hcat;
    if (!c) return;
    cat = c;
    dlg.querySelectorAll('[data-hcat]').forEach((b) => b.classList.toggle('active', b.dataset.hcat === c));
    render();
  });
  dlg.querySelector('#hmClose').addEventListener('click', () => dlg.close());

  return {
    open(initialQuery = '') {
      if (initialQuery) searchIn.value = initialQuery;
      render();
      dlg.showModal();
    },
    dialog: dlg,
  };
}
