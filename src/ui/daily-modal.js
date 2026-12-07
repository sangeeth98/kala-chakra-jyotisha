// Daily Jyotisha Pulse Modal — Browser-Cached Daily Briefing + AI Further Analysis Handoff
// Greets the user with today's personalized Tarabala, Chandrashtama, Tithi, Sade Sati & Dasha readout
// and lets them launch Gemini, ChatGPT, or Claude with full deterministic chart context.

import {buildJyotishaAIPrompt, copyPromptText, launchExternalAI} from '../engine/ai-prompt.js';
import {BHAVA_DOMAINS, NAKSHATRAS} from '../engine/ephemeris.js';
import {wireLightDismiss} from './birth-modal.js';

export function computeDailyVerdict(astro) {
  const {tarabala, chandrashtama, lifeScores} = astro;
  if (chandrashtama) {
    return {
      tone: 'accent',
      shortBadge: 'Chandrashtama',
      headline: 'Chandrashtama Caution Day',
      summary: `Transit Moon is in the 8th sign from your birth Moon (${astro.transit.grahas[1].rashiName}). Keep decisions deliberate, avoid unnecessary confrontations, and postpone major signings if possible.`,
    };
  }
  if (tarabala.quality === 'good') {
    return {
      tone: 'good',
      shortBadge: `${tarabala.name} · Good Day`,
      headline: `Favorable Day (${tarabala.name} Star)`,
      summary: `${tarabala.desc} Composite flow stands at ${lifeScores.composite}/100 under ${astro.activeDasha.maha.name}–${astro.activeDasha.antar.subName} Dasha.`,
    };
  }
  if (tarabala.quality === 'caution') {
    return {
      tone: 'gold',
      shortBadge: `${tarabala.name} · Caution`,
      headline: `Pace Yourself (${tarabala.name} Star)`,
      summary: `${tarabala.desc} Favor review, maintenance, and steady execution rather than rushed commitments.`,
    };
  }
  return {
    tone: 'blue',
    shortBadge: `${tarabala.name} · Mixed`,
    headline: `Reflective Day (${tarabala.name} Star)`,
    summary: `${tarabala.desc}`,
  };
}

export function createDailyModal({onDismissForToday, onEditBirth}) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal daily-modal';
  dlg.setAttribute('closedby', 'any');
  dlg.setAttribute('aria-labelledby', 'dmTitle');
  dlg.innerHTML = `
    <div class="modal-head">
      <div>
        <h2 id="dmTitle" style="font-size:17px;font-weight:800">Today’s Analysis</h2>
        <div id="dmSub" class="card-subtitle"></div>
      </div>
      <button type="button" class="btn btn-sm" id="dmClose">Close</button>
    </div>
    <div id="dmBody" class="modal-body"></div>
  `;
  document.body.appendChild(dlg);
  wireLightDismiss(dlg);

  const $ = (s) => dlg.querySelector(s);
  let currentPrompt = '';

  function open({profile, todayAstro, spouseProfile, isCustomProfile, focusEvent = null}) {
    const verdict = computeDailyVerdict(todayAstro);
    const {natal, transit, activeDasha, lifeScores, tarabala, chandrashtama, cal} = todayAstro;
    const moonT = transit.grahas[1];
    const guruT = transit.grahas[4];
    const shaniT = transit.grahas[6];

    currentPrompt = buildJyotishaAIPrompt(profile, todayAstro, {
      spouseProfile,
      focusEvent,
      mode: focusEvent ? 'event' : 'daily',
    });

    $('#dmTitle').textContent = focusEvent ? `AI Deep Dive · ${focusEvent.title}` : `Today for ${profile.birth.name}`;
    $('#dmSub').textContent = `${cal.displayDate} · ${natal.lagna.rashiName} Lagna · ${natal.grahas[1].rashiName} Rashi · ${natal.grahas[1].nakshatraName} P${natal.grahas[1].pada}`;

    const tips = [];
    if (chandrashtama) {
      tips.push('Moon crosses your 8th lunar sign today: avoid high-stakes arguments, impulsive purchases, or hurried contract signings.');
    } else if (tarabala.quality === 'good') {
      tips.push(`${tarabala.name} (${tarabala.badge}) supports forward motion in ${BHAVA_DOMAINS[guruT.house - 1].short.toLowerCase()} and active goals.`);
    } else {
      tips.push(`${tarabala.name} favors double-checking work, completing pending tasks, and keeping your schedule uncrowded.`);
    }
    tips.push(`Active ${activeDasha.maha.name}–${activeDasha.antar.subName} chapter puts focus on House ${natal.grahas[activeDasha.antar.subLord].house} (${BHAVA_DOMAINS[natal.grahas[activeDasha.antar.subLord].house - 1].short}).`);
    if (lifeScores.sadeSati) {
      tips.push(`Shani Sade Sati (${lifeScores.sadePhase}) is active: prioritize patience, sleep, and long-term structure.`);
    } else {
      tips.push(`Shani Sade Sati is clear; Guru transits your House ${guruT.house} (${guruT.rashiName}, ${natal.bindusByRashi[guruT.rashi]} Bindus).`);
    }

    $('#dmBody').innerHTML = `
      <div class="stack" style="gap:14px">
        ${
          !isCustomProfile
            ? `<div class="daily-banner">
                <span>Viewing sample chart (<b>${profile.birth.name}</b>). Save your birth chart in this browser for personal daily briefings.</span>
                <button type="button" id="dmSetBirth" class="btn btn-primary btn-sm">Set My Birth Chart</button>
              </div>`
            : ''
        }

        <div class="daily-verdict tone-${verdict.tone}">
          <div class="row" style="justify-content:space-between;gap:8px;margin-bottom:6px">
            <b style="font-size:16px">${verdict.headline}</b>
            <span class="badge badge-${verdict.tone}">${verdict.shortBadge}</span>
          </div>
          <p style="margin:0;font-size:13.5px;color:var(--ink-sec);line-height:1.5">${verdict.summary}</p>
        </div>

        <div class="grid-metrics">
          <div class="metric-tile">
            <div class="metric-k">TARABALA (9-STAR)</div>
            <div class="metric-v">${tarabala.name}</div>
            <div class="metric-s">${tarabala.badge}</div>
          </div>
          <div class="metric-tile">
            <div class="metric-k">CHANDRASHTAMA</div>
            <div class="metric-v" style="color:${chandrashtama ? 'var(--accent)' : 'var(--good)'}">${chandrashtama ? 'Active (8th)' : 'Clear'}</div>
            <div class="metric-s">Moon in ${moonT.rashiName} · ${NAKSHATRAS[moonT.nakshatra].name}</div>
          </div>
          <div class="metric-tile">
            <div class="metric-k">ACTIVE DASHA</div>
            <div class="metric-v">${activeDasha.maha.name}–${activeDasha.antar.subName}</div>
            <div class="metric-s">Pratyantar: ${activeDasha.pratyantarName}</div>
          </div>
          <div class="metric-tile">
            <div class="metric-k">SADE SATI &amp; FLOW</div>
            <div class="metric-v">${lifeScores.composite}/100</div>
            <div class="metric-s">${lifeScores.sadeSati ? `Sade Sati: ${lifeScores.sadePhase}` : `Clear · Shani H${shaniT.house}`}</div>
          </div>
        </div>

        <div>
          <div class="card-title" style="margin-bottom:6px">Today’s Practical Notes</div>
          <ul class="proof-list" style="margin:0">
            ${tips.map((t) => `<li>${t}</li>`).join('')}
          </ul>
        </div>

        <div class="ai-handoff-box">
          <div class="row" style="justify-content:space-between;gap:8px;margin-bottom:8px">
            <div>
              <div class="card-title">Ask AI for Further Analysis</div>
              <div class="card-subtitle">Opens your chosen AI with your natal placements, live transits, Dasha, and today’s Panchanga already prepared.</div>
            </div>
          </div>
          <div class="row" style="gap:8px">
            <button type="button" class="btn btn-primary" data-ai-go="gemini">Open in Gemini</button>
            <button type="button" class="btn" data-ai-go="chatgpt">Open in ChatGPT</button>
            <button type="button" class="btn" data-ai-go="claude">Open in Claude</button>
            <button type="button" class="btn btn-subtle" id="dmCopyPrompt">Copy Context</button>
          </div>
          <div id="dmAiStatus" class="card-subtitle" style="margin-top:8px;min-block-size:18px" aria-live="polite"></div>
          <details class="astro-details" style="margin-top:8px">
            <summary>Preview chart context sent to AI</summary>
            <pre class="ai-prompt-pre">${currentPrompt.replace(/</g, '&lt;')}</pre>
          </details>
        </div>

        <div class="row" style="justify-content:space-between;padding-top:4px">
          <label class="row" style="gap:6px;font-size:12.5px;color:var(--ink-mute);cursor:pointer">
            <input id="dmMuteToday" type="checkbox" checked/>
            <span>Don’t auto-show again today</span>
          </label>
          <button type="button" id="dmContinue" class="btn btn-primary">Explore Observatory</button>
        </div>
      </div>
    `;

    const setBirthBtn = $('#dmSetBirth');
    if (setBirthBtn) {
      setBirthBtn.addEventListener('click', () => {
        dlg.close();
        if (onEditBirth) onEditBirth();
      });
    }

    $('#dmBody').querySelectorAll('[data-ai-go]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const res = await launchExternalAI(btn.dataset.aiGo, currentPrompt);
        $('#dmAiStatus').textContent = res.status;
      });
    });

    $('#dmCopyPrompt').addEventListener('click', async () => {
      const ok = await copyPromptText(currentPrompt);
      $('#dmAiStatus').textContent = ok ? 'Full Jyotisha chart context copied to clipboard.' : 'Copy failed — expand preview above to copy manually.';
    });

    $('#dmContinue').addEventListener('click', closeAndRecord);

    if (!dlg.open) dlg.showModal();
  }

  function closeAndRecord() {
    const mute = $('#dmMuteToday')?.checked;
    dlg.close();
    if (mute && onDismissForToday) onDismissForToday();
  }

  $('#dmClose').addEventListener('click', closeAndRecord);
  dlg.addEventListener('cancel', () => {
    if ($('#dmMuteToday')?.checked && onDismissForToday) onDismissForToday();
  });

  return {open, dialog: dlg};
}
