// Accessible Viewport-Aware Language Switcher Popover
// Placed directly beside the Dark/Light theme toggle across Cockpit, Mobile Reader & Onboarding.
// Uses native Popover API (popover="auto") + CSS Anchor Positioning with @supports fallback.

import {getLang, getLangMeta, LANGUAGES, setLanguage, t} from '../i18n/index.js';

let seq = 0;

export function createLanguagePicker(hostEl, {buttonClass = 'ck-pill', showKbd = false, onSelect = null} = {}) {
  const uid = `langPop_${++seq}`;
  const hasPopover = 'popover' in HTMLElement.prototype;
  const supportsAnchor = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('position-area: block-end');

  hostEl.classList.add('lang-picker-host');
  hostEl.innerHTML = `
    <button
      type="button"
      class="${buttonClass} lang-trigger"
      id="${uid}_btn"
      ${hasPopover ? `popovertarget="${uid}"` : ''}
      ${showKbd ? 'data-kbd="W" aria-keyshortcuts="W"' : ''}
      aria-expanded="false"
      title="${t('lang.buttonTitle')}"
    >
      <span class="lang-glyph" aria-hidden="true">अ</span>
      <span class="lang-short"></span>
    </button>
    <div id="${uid}" ${hasPopover ? 'popover="auto"' : 'hidden'} class="lang-popover" aria-label="${t('lang.heading')}">
      <div class="lang-pop-head">
        <div>
          <div class="lang-pop-title"></div>
          <div class="lang-pop-sub"></div>
        </div>
        <button type="button" class="lang-pop-close" aria-label="${t('btn.close')}">✕</button>
      </div>
      <div class="lang-pop-body"></div>
      <div class="lang-pop-foot"></div>
    </div>
  `;

  const btn = hostEl.querySelector(`#${uid}_btn`);
  const shortEl = hostEl.querySelector('.lang-short');
  const pop = hostEl.querySelector(`#${uid}`);
  const titleEl = hostEl.querySelector('.lang-pop-title');
  const subEl = hostEl.querySelector('.lang-pop-sub');
  const bodyEl = hostEl.querySelector('.lang-pop-body');
  const footEl = hostEl.querySelector('.lang-pop-foot');
  const closeBtn = hostEl.querySelector('.lang-pop-close');

  // Bind explicit CSS anchor pair so BOTH button clicks and keyboard (Key W) tether right below the trigger!
  if (supportsAnchor) {
    const anchorToken = `--lang-anc-${uid}`;
    btn.style.anchorName = anchorToken;
    pop.style.positionAnchor = anchorToken;
  }

  const indianLangs = LANGUAGES.filter((l) => l.group === 'indian');
  const globalLangs = LANGUAGES.filter((l) => l.group === 'global');

  function positionFallback() {
    if (supportsAnchor) return;
    const rect = btn.getBoundingClientRect();
    const pw = Math.min(390, window.innerWidth - 16);
    const ph = Math.min(480, window.innerHeight - 24);
    let left = rect.right - pw;
    if (left < 8) left = 8;
    if (left + pw > window.innerWidth - 8) left = window.innerWidth - pw - 8;
    let top = rect.bottom + 6;
    if (top + ph > window.innerHeight - 8 && rect.top - ph - 6 > 8) {
      top = rect.top - ph - 6;
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(Math.max(8, top))}px`;
  }

  function closePopover() {
    if (hasPopover) {
      try {
        if (pop.matches(':popover-open')) pop.hidePopover();
      } catch {
        // ignore
      }
    } else {
      pop.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  function openPopover() {
    if (hasPopover) {
      try {
        if (!pop.matches(':popover-open')) pop.showPopover({source: btn});
      } catch {
        try { pop.showPopover(); } catch {}
      }
    } else {
      pop.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      positionFallback();
    }
  }

  function togglePopover() {
    if (hasPopover) {
      try {
        if (pop.matches(':popover-open')) pop.hidePopover();
        else pop.showPopover({source: btn});
      } catch {
        try { pop.togglePopover(); } catch {}
      }
    } else if (pop.hidden) {
      openPopover();
    } else {
      closePopover();
    }
  }

  function render() {
    const cur = getLang();
    const meta = getLangMeta(cur);
    shortEl.textContent = meta.short;
    btn.title = `${t('lang.buttonTitle')} (${meta.native} · ${meta.english})`;
    pop.setAttribute('aria-label', t('lang.heading'));
    titleEl.textContent = t('lang.heading');
    subEl.textContent = `${meta.native} · ${meta.tradition}`;
    footEl.textContent = t('lang.scopeNote');
    closeBtn.setAttribute('aria-label', t('btn.close'));

    const renderCards = (list) =>
      list
        .map((l) => {
          const active = l.code === cur;
          return `
            <button type="button" class="lang-opt ${active ? 'active' : ''}" data-lang-pick="${l.code}" aria-pressed="${active}">
              <span class="lang-opt-main">
                <b lang="${l.code}">${l.native}</b>
                <span>${l.english}</span>
              </span>
              <span class="lang-opt-sub">${l.tradition}</span>
            </button>
          `;
        })
        .join('');

    bodyEl.innerHTML = `
      <div class="lang-group-lbl">${t('lang.groupIndian')} (${indianLangs.length})</div>
      <div class="lang-grid">${renderCards(indianLangs)}</div>
      <div class="lang-group-lbl" style="margin-top:10px">${t('lang.groupGlobal')} (${globalLangs.length})</div>
      <div class="lang-grid">${renderCards(globalLangs)}</div>
    `;
  }

  if (hasPopover) {
    pop.addEventListener('toggle', (e) => {
      const open = e.newState === 'open';
      btn.setAttribute('aria-expanded', String(open));
      if (open) {
        render();
        positionFallback();
      }
    });
  } else {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pop.hidden) render();
      togglePopover();
    });
    document.addEventListener('click', (e) => {
      if (!pop.hidden && !hostEl.contains(e.target)) closePopover();
    });
  }

  closeBtn.addEventListener('click', closePopover);

  bodyEl.addEventListener('click', async (e) => {
    const code = e.target.closest('[data-lang-pick]')?.dataset.langPick;
    if (!code) return;
    shortEl.textContent = t('lang.loading');
    closePopover();
    await setLanguage(code);
    render();
    if (onSelect) onSelect(code);
  });

  render();

  return {
    el: hostEl,
    button: btn,
    update: render,
    open: openPopover,
    close: closePopover,
    toggle: togglePopover,
  };
}
