// Structured Parashari Jyotisha Context Prompt Builder & AI Handoff (Gemini / ChatGPT / Claude)
// Packages deterministic chart data cleanly so any external AI starts with accurate sidereal math.

import {BHAVA_DOMAINS, NAKSHATRAS, RASHIS} from './ephemeris.js';
import {buildSpouseAnalysis} from './synastry.js';
import {getLang, getLangMeta, nakshatraName, rashiName} from '../i18n/index.js';

export function buildJyotishaAIPrompt(profile, astro, {spouseProfile = null, focusEvent = null, mode = 'daily'} = {}) {
  const {birth, natal, settings} = profile;
  const {transit, activeDasha, lifeScores, tarabala, chandrashtama, cal} = astro;
  const moonN = natal.grahas[1];
  const moonT = transit.grahas[1];

  const natalLines = natal.grahas
    .map(
      (g) =>
        `- ${g.sanskrit} (${g.english}): ${g.rashiName} ${g.degFormatted}, H${g.house} (${BHAVA_DOMAINS[g.house - 1].short}), ${g.nakshatraName} P${g.pada}, ${g.dignity.split(' ')[0]}, ${g.shadbalaRupas} Rupas, ${g.functional.role}${g.vargottama ? ', Vargottama' : ''}`,
    )
    .join('\n');

  const upcoming = profile.events
    .filter((e) => e.age >= astro.age - 0.5 && (e.intensity === 'MAJOR' || e.category === 'PERSONAL'))
    .slice(0, 4)
    .map((e) => `- Age ${e.age.toFixed(1)}y (${e.windowLabel || e.dateStr}): ${e.title}`)
    .join('\n');

  const yogasStr = natal.yogas.slice(0, 4).map((y) => y.name).join(', ') || 'None major';

  let spouseBlock = '';
  if (spouseProfile) {
    const sp = buildSpouseAnalysis(profile, spouseProfile, settings);
    spouseBlock = `\nPARTNER CHART (${spouseProfile.birth.name}, ${spouseProfile.birth.date} ${spouseProfile.birth.time}):\n- Lagna: ${spouseProfile.natal.lagna.rashiName}, Moon: ${spouseProfile.natal.grahas[1].rashiName} (${spouseProfile.natal.grahas[1].nakshatraName})\n- Ashtakoota: ${sp.ashtakoota.total}/36 (${sp.ashtakoota.tier.label})\n- Kuja Balance: ${sp.kuja.verdict}\n`;
  }

  let focusBlock = '';
  if (focusEvent) {
    focusBlock = `\nSPECIFIC PERIOD TO ANALYZE:\n- ${focusEvent.title} (Age ${focusEvent.age.toFixed(1)}y, ${focusEvent.windowLabel || focusEvent.dateStr})\n- Triggers: ${(focusEvent.triggerProof || []).join(' | ')}\n`;
  }

  const question =
    focusEvent
      ? `Analyze this specific period (${focusEvent.title}) in depth using classical Parashari Jyotisha. Explain realistic outcomes, timing nuances across Antardasha/Pratyantardasha, and practical decisions to prioritize or avoid.`
      : mode === 'daily'
      ? `Give me a grounded Parashari Jyotisha reading for today (${cal.displayDate}) and my active ${activeDasha.maha.name}–${activeDasha.antar.subName} chapter. Cover: (1) how today's ${chandrashtama ? 'Chandrashtama and ' : ''}${tarabala.name} Tarabala affects decisions, (2) practical do's and don'ts today, and (3) what to focus on over the next 3 months.`
      : `Give me a thorough Parashari Jyotisha analysis of my chart, active ${activeDasha.maha.name}–${activeDasha.antar.subName} period, and upcoming turning points. Be concrete and specific.`;

  const langCode = getLang();
  const langMeta = getLangMeta(langCode);
  const langInstruction =
    langCode !== 'en'
      ? `\nLANGUAGE REQUIREMENT: Please write your entire response in ${langMeta.native} (${langMeta.english}) using authentic ${langMeta.tradition} terminology (e.g., Lagna: ${rashiName(natal.lagna.rashi)}, Rashi: ${rashiName(moonN.rashi)}, Janma Nakshatra: ${nakshatraName(moonN.nakshatra)}).`
      : '';

  return `Act as an experienced classical Parashari Jyotisha astrologer. Use the exact sidereal chart data below (do not recompute ephemeris).${langInstruction}

PROFILE:
- Name: ${birth.name}
- Birth: ${birth.date} at ${birth.time} (UTC${birth.tz >= 0 ? '+' : ''}${birth.tz}), ${birth.placeName} (${birth.lat.toFixed(3)}°N, ${birth.lon.toFixed(3)}°E)
- System: ${settings.ayanamsha.toUpperCase()} Ayanamsha (${Number(natal.ayanamsha || 23.7).toFixed(2)}°), ${settings.houseSystem} houses
- Lagna: ${natal.lagna.rashiName} ${natal.lagna.degFormatted} (D-9 Lagna: ${RASHIS[natal.lagna.navamsha].sanskrit})
- Janma Moon: ${moonN.rashiName} ${moonN.degFormatted}, ${moonN.nakshatraName} Pada ${moonN.pada}
- Key Yogas: ${yogasStr}

NATAL GRAHAS (D-1):
${natalLines}

CURRENT DATE ANALYSIS (${cal.displayDate}, Age ${astro.age.toFixed(2)}y):
- Active Dasha: ${activeDasha.maha.name} Mahadasha -> ${activeDasha.antar.subName} Antardasha -> ${activeDasha.pratyantarName} Pratyantardasha
- Transit Moon: ${moonT.rashiName} (${NAKSHATRAS[moonT.nakshatra].name}), House ${moonT.house} from Lagna
- Tarabala: ${tarabala.name} (${tarabala.badge})
- Chandrashtama (Moon 8th from Birth Moon): ${chandrashtama ? 'YES — ACTIVE CAUTION' : 'No'}
- Shani Sade Sati: ${lifeScores.sadeSati ? `Active (${lifeScores.sadePhase})` : 'Clear'}
- Key Transits: Guru in H${transit.grahas[4].house} ${transit.grahas[4].rashiName} (${natal.bindusByRashi[transit.grahas[4].rashi]} Bindus), Shani in H${transit.grahas[6].house} ${transit.grahas[6].rashiName} (${natal.bindusByRashi[transit.grahas[6].rashi]} Bindus)
- Flow Scores (0-100): Composite ${lifeScores.composite} | Career ${lifeScores.artha} | Purpose ${lifeScores.dharma} | Love ${lifeScores.kama} | Peace ${lifeScores.moksha} | Health ${lifeScores.vitality}
${spouseBlock}${focusBlock}
UPCOMING TURNING POINTS:
${upcoming || '- No major events in remaining span'}

REQUEST:
${question}`;
}

export async function copyPromptText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    return true;
  } catch {
    return false;
  }
}

export async function launchExternalAI(provider, promptText) {
  const copied = await copyPromptText(promptText);
  // Keep URL query safely under typical browser/proxy caps (~3200 chars)
  const encoded = encodeURIComponent(promptText.slice(0, 3100));
  let url = 'https://gemini.google.com/app';
  let status = copied
    ? 'Chart context copied to clipboard. Paste into Gemini (Ctrl+V / Cmd+V).'
    : 'Opened Gemini. Use Copy Context below to paste your chart.';

  if (provider === 'chatgpt') {
    url = `https://chatgpt.com/?q=${encoded}`;
    status = 'Opened ChatGPT with your chart context prefilled (also copied to clipboard).';
  } else if (provider === 'claude') {
    url = `https://claude.ai/new?q=${encoded}`;
    status = 'Opened Claude with your chart context prefilled (also copied to clipboard).';
  }

  window.open(url, '_blank', 'noopener,noreferrer');
  return {url, copied, status};
}
