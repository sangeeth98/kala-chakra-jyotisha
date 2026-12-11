// Accessible 1-Click Viewport-Aware Profile Switcher Popover + Hover-Scroll Roller
// Uses native Popover API (popover="auto") + CSS Anchor Positioning with @supports fallback
// so it floats in the browser Top Layer above every drawer (Calendar, Timeline, Dashas, Partner).
// - 1 click opens the crisp profile list: click any saved profile to switch immediately in place
// - Footer buttons let you Edit Current or + Add Profile without hunting through menus
// - Hover + Mouse Wheel still rolls rapidly across saved profiles when desired

import {clamp} from '../engine/ephemeris.js';
import {t} from '../i18n/index.js';

let profSeq = 0;

export function createProfileRoller(container, {onSwitchProfile, onOpenManager, compact = false}) {
  const uid = `profPop_${++profSeq}`;
  const hasPopover = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
  const supportsAnchor = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('position-area: block-end');

  const wrap = document.createElement('div');
  wrap.className = `prof-roller ${compact ? 'prof-roller-compact' : ''}`;
  wrap.innerHTML = `
    <button
      type="button"
      class="prof-pill"
      id="${uid}_btn"
      ${hasPopover ? `popovertarget="${uid}"` : ''}
      data-kbd="P"
      data-kbd-pos="bottom"
      aria-keyshortcuts="p"
      aria-expanded="false"
      aria-label="Switch or manage birth profiles (Key P)"
    >
      <span class="prof-avatar" aria-hidden="true"></span>
      <span class="prof-meta">
        <span class="prof-name"></span>
        <span class="prof-count" hidden></span>
      </span>
      <span class="prof-cue" aria-hidden="true">▾</span>
    </button>

    <div id="${uid}" ${hasPopover ? 'popover="auto"' : 'hidden'} class="prof-popover" aria-label="${t('prof.switchTitle')}">
      <div class="prof-pop-head">
        <div class="row" style="gap:6px;align-items:center">
          <span class="prof-pop-title">${t('prof.switchTitle')}</span>
          <span class="badge badge-mute prof-pop-cnt">0</span>
        </div>
        <button type="button" class="lang-pop-close prof-pop-close" aria-label="${t('btn.close')}">✕</button>
      </div>
      <div class="prof-pop-list"></div>
      <div class="prof-pop-foot">
        <button type="button" class="btn btn-sm prof-act-edit" style="flex:1">${t('prof.editCurrent')}</button>
        <button type="button" class="btn btn-sm btn-primary prof-act-add" style="flex:1">${t('prof.addNew')}</button>
      </div>
    </div>
  `;
  container.appendChild(wrap);

  const pill = wrap.querySelector(`#${uid}_btn`);
  const avatarEl = wrap.querySelector('.prof-avatar');
  const nameEl = wrap.querySelector('.prof-name');
  const countEl = wrap.querySelector('.prof-count');
  const cueEl = wrap.querySelector('.prof-cue');
  const pop = wrap.querySelector(`#${uid}`);
  const popTitle = wrap.querySelector('.prof-pop-title');
  const popCnt = wrap.querySelector('.prof-pop-cnt');
  const popList = wrap.querySelector('.prof-pop-list');
  const editBtn = wrap.querySelector('.prof-act-edit');
  const addBtn = wrap.querySelector('.prof-act-add');
  const closeBtn = wrap.querySelector('.prof-pop-close');

  if (supportsAnchor) {
    const anchorToken = `--prof-anc-${uid}`;
    pill.style.anchorName = anchorToken;
    pop.style.positionAnchor = anchorToken;
  }

  let profiles = [];
  let activeId = null;
  let wheelAccum = 0;

  function activeIdx() {
    const i = profiles.findIndex((p) => p.id === activeId);
    return i >= 0 ? i : 0;
  }

  function initialsOf(name) {
    return (
      String(name || 'P')
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0].toUpperCase())
        .join('') || 'P'
    );
  }

  function positionFallback() {
    if (supportsAnchor) return;
    const rect = pill.getBoundingClientRect();
    const pw = Math.min(310, window.innerWidth - 16);
    let left = rect.left;
    if (left + pw > window.innerWidth - 8) left = window.innerWidth - pw - 8;
    if (left < 8) left = 8;
    const top = Math.min(window.innerHeight - 260, rect.bottom + 6);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(Math.max(8, top))}px`;
  }

  function renderPopoverList() {
    popTitle.textContent = t('prof.switchTitle');
    popCnt.textContent = String(profiles.length);
    editBtn.textContent = t('prof.editCurrent');
    addBtn.textContent = t('prof.addNew');
    popList.innerHTML = profiles
      .map((p) => {
        const isAct = p.id === activeId;
        const city = (p.placeName || '').split(',').slice(0, 2).join(',').trim();
        return `
          <button type="button" class="prof-pop-item ${isAct ? 'active' : ''}" data-prof-pick="${p.id}">
            <span class="prof-pop-av">${initialsOf(p.name)}</span>
            <span class="prof-pop-info">
              <b>${p.name}</b>
              <small>${p.date || ''} ${p.time || ''}${city ? ` · ${city}` : ''}</small>
            </span>
            ${isAct ? `<span class="prof-pop-check" aria-hidden="true">✓</span>` : `<span class="prof-pop-go" aria-hidden="true">→</span>`}
          </button>`;
      })
      .join('');
  }

  function isOpen() {
    return hasPopover ? pop.matches(':popover-open') : !pop.hidden;
  }

  function close() {
    if (hasPopover) {
      try {
        if (pop.matches(':popover-open')) pop.hidePopover();
      } catch {}
    } else {
      pop.hidden = true;
      pill.setAttribute('aria-expanded', 'false');
    }
  }

  function open() {
    renderPopoverList();
    if (hasPopover) {
      try {
        if (!pop.matches(':popover-open')) pop.showPopover({source: pill});
      } catch {
        try { pop.showPopover(); } catch {}
      }
      positionFallback();
    } else {
      pop.hidden = false;
      pill.setAttribute('aria-expanded', 'true');
      positionFallback();
    }
  }

  function toggle() {
    if (isOpen()) close();
    else open();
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
    avatarEl.textContent = initialsOf(cur.name);
    nameEl.textContent = cur.name;
    if (profiles.length > 1) {
      countEl.hidden = false;
      countEl.textContent = `${idx + 1}/${profiles.length}`;
      cueEl.textContent = '▾';
      pill.title = `${cur.name} (${idx + 1} of ${profiles.length}) — Click to switch profiles · Scroll to cycle`;
    } else {
      countEl.hidden = true;
      cueEl.textContent = '▾';
      pill.title = `${cur.name} — Click to edit or add another birth profile`;
    }
    if (isOpen()) renderPopoverList();
  }

  if (hasPopover) {
    pop.addEventListener('toggle', (e) => {
      const opened = e.newState === 'open';
      pill.setAttribute('aria-expanded', String(opened));
      if (opened) {
        renderPopoverList();
        positionFallback();
      }
    });
  } else {
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      toggle();
    });
    document.addEventListener('click', (e) => {
      if (!pop.hidden && !wrap.contains(e.target)) close();
    });
  }

  popList.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-prof-pick]')?.dataset.profPick;
    if (!pick) return;
    close();
    if (pick !== activeId) onSwitchProfile(pick);
  });

  editBtn.addEventListener('click', () => {
    close();
    onOpenManager(false);
  });
  addBtn.addEventListener('click', () => {
    close();
    onOpenManager(true);
  });
  closeBtn.addEventListener('click', () => close());

  // Hover + Mouse Wheel still cycles rapidly across saved profiles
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
    },
    {passive: false},
  );

  pill.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      stepProfile(1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepProfile(-1);
    }
  });

  return {
    el: wrap,
    update,
    open,
    close,
    toggle,
  };
}
