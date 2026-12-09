// Daily Jyotisha Pulse Modal — Browser-Cached Daily Briefing + AI Further Analysis Handoff
// Greets the user with today's personalized Tarabala, Chandrashtama, Tithi, Sade Sati & Dasha readout
// and lets them launch Gemini, ChatGPT, or Claude with full deterministic chart context.

import {buildJyotishaAIPrompt, copyPromptText, launchExternalAI} from '../engine/ai-prompt.js';
import {
  bhavaShort,
  formatDisplayDate,
  grahaName,
  nakshatraName,
  rashiName,
  t,
  tarabalaBadge,
  tarabalaName,
} from '../i18n/index.js';
import {wireLightDismiss} from './birth-modal.js';

export function computeDailyVerdict(astro) {
  const {tarabala, chandrashtama, lifeScores} = astro;
  const tName = tarabalaName(tarabala.num);
  const mahaNm = grahaName(astro.activeDasha.maha.lord);
  const antarNm = grahaName(astro.activeDasha.antar.subLord);
  const moonRashi = rashiName(astro.transit.grahas[1].rashi);

  if (chandrashtama) {
    return {
      tone: 'accent',
      shortBadge: t('daily.verdict.chandrashtamaShort'),
      headline: t('daily.verdict.chandrashtama'),
      summary: `Transit Moon is in the 8th sign from your birth Moon (${moonRashi}). Keep decisions deliberate, avoid unnecessary confrontations, and postpone major signings if possible.`,
    };
  }
  if (tarabala.quality === 'good') {
    return {
      tone: 'good',
      shortBadge: `${tName} · ${t('daily.verdict.good')}`,
      headline: `${t('daily.verdict.prime')} (${tName})`,
      summary: `${tarabala.desc} ${t('daily.lifeScore')}: ${lifeScores.composite}/100 · ${mahaNm}–${antarNm} ${t('term.dasha')}.`,
    };
  }
  if (tarabala.quality === 'caution') {
    return {
      tone: 'gold',
      shortBadge: `${tName} · ${tarabalaBadge(tarabala.num)}`,
      headline: `${t('daily.verdict.caution')} (${tName})`,
      summary: `${tarabala.desc}`,
    };
  }
  return {
    tone: 'blue',
    shortBadge: `${tName} · ${tarabalaBadge(tarabala.num)}`,
    headline: `${t('daily.verdict.steady')} (${tName})`,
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

    const tName = tarabalaName(tarabala.num);
    const tBadge = tarabalaBadge(tarabala.num);
    const mahaNm = grahaName(activeDasha.maha.lord);
    const antarNm = grahaName(activeDasha.antar.subLord);
    const pratyNm = grahaName(activeDasha.pratyantarLord);
    const datePretty = formatDisplayDate(cal.year, cal.month, cal.day);

    $('#dmClose').textContent = t('btn.close');
    $('#dmTitle').textContent = focusEvent ? `AI · ${focusEvent.title}` : `${t('daily.title')} · ${profile.birth.name}`;
    $('#dmSub').textContent = `${datePretty} · ${rashiName(natal.lagna.rashi)} ${t('term.lagna')} · ${rashiName(natal.grahas[1].rashi)} ${t('term.rashi')} · ${nakshatraName(natal.grahas[1].nakshatra)} ${t('term.pada')} ${natal.grahas[1].pada}`;

    const tips = [];
    if (chandrashtama) {
      tips.push('Moon crosses your 8th lunar sign today: avoid high-stakes arguments, impulsive purchases, or hurried contract signings.');
    } else if (tarabala.quality === 'good') {
      tips.push(`${tName} (${tBadge}) supports forward motion in ${bhavaShort(guruT.house)} and active goals.`);
    } else {
      tips.push(`${tName} favors double-checking work, completing pending tasks, and keeping your schedule uncrowded.`);
    }
    tips.push(`${t('daily.activeDasha')}: ${mahaNm}–${antarNm} → H${natal.grahas[activeDasha.antar.subLord].house} (${bhavaShort(natal.grahas[activeDasha.antar.subLord].house)}).`);
    if (lifeScores.sadeSati) {
      tips.push(`${t('term.sadeSati')} (${lifeScores.sadePhase}): prioritize patience, sleep, and long-term structure.`);
    } else {
      tips.push(`${t('term.sadeSatiClear')} · ${grahaName(4)} H${guruT.house} (${rashiName(guruT.rashi)}, ${natal.bindusByRashi[guruT.rashi]} ${t('term.bindus')}).`);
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
            <div class="metric-k">${t('term.tarabala').toUpperCase()}</div>
            <div class="metric-v">${tName}</div>
            <div class="metric-s">${tBadge}</div>
          </div>
          <div class="metric-tile">
            <div class="metric-k">${t('term.chandrashtama').toUpperCase()}</div>
            <div class="metric-v" style="color:${chandrashtama ? 'var(--accent)' : 'var(--good)'}">${chandrashtama ? t('term.chandrashtama') : t('daily.verdict.good')}</div>
            <div class="metric-s">${grahaName(1)}: ${rashiName(moonT.rashi)} · ${nakshatraName(moonT.nakshatra)}</div>
          </div>
          <div class="metric-tile">
            <div class="metric-k">${t('daily.activeDasha').toUpperCase()}</div>
            <div class="metric-v">${mahaNm}–${antarNm}</div>
            <div class="metric-s">${t('term.pratyantardasha')}: ${pratyNm}</div>
          </div>
          <div class="metric-tile">
            <div class="metric-k">${t('daily.lifeScore').toUpperCase()}</div>
            <div class="metric-v">${lifeScores.composite}/100</div>
            <div class="metric-s">${lifeScores.sadeSati ? `${t('term.sadeSati')}: ${lifeScores.sadePhase}` : `${t('term.sadeSatiClear')} · ${grahaName(6)} H${shaniT.house}`}</div>
          </div>
        </div>

        <div>
          <div class="card-title" style="margin-bottom:6px">${t('daily.title')}</div>
          <ul class="proof-list" style="margin:0">
            ${tips.map((tip) => `<li>${tip}</li>`).join('')}
          </ul>
        </div>

        <div class="ai-handoff-box">
          <div class="row" style="justify-content:space-between;gap:8px;margin-bottom:8px">
            <div>
              <div class="card-title">${t('daily.askAiTitle')}</div>
              <div class="card-subtitle">${t('daily.askAiSub')}</div>
            </div>
          </div>
          <div class="row" style="gap:8px">
            <button type="button" class="btn btn-primary" data-ai-go="gemini">Gemini</button>
            <button type="button" class="btn" data-ai-go="chatgpt">ChatGPT</button>
            <button type="button" class="btn" data-ai-go="claude">Claude</button>
            <button type="button" class="btn btn-subtle" id="dmCopyPrompt">${t('daily.copyPrompt')}</button>
          </div>
          <div id="dmAiStatus" class="card-subtitle" style="margin-top:8px;min-block-size:18px" aria-live="polite"></div>
          <details class="astro-details" style="margin-top:8px">
            <summary>${t('daily.copyPrompt')}</summary>
            <pre class="ai-prompt-pre">${currentPrompt.replace(/</g, '&lt;')}</pre>
          </details>
        </div>

        <div class="row" style="justify-content:space-between;padding-top:4px">
          <label class="row" style="gap:6px;font-size:12.5px;color:var(--ink-mute);cursor:pointer">
            <input id="dmMuteToday" type="checkbox" checked/>
            <span>Don’t auto-show again today</span>
          </label>
          <button type="button" id="dmContinue" class="btn btn-primary">${t('btn.close')}</button>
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
