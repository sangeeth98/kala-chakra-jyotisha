// Classical Vedic Partner / Spouse Analysis (Ashtakoota 36-Point Guna Milan, Kuja/Manglik Balance,
// Mutual Planetary Synastry, Navamsha D-9 Resonance & Calendar-Aligned Joint Life-Unfolding Timeline).

import {
  BHAVA_DOMAINS,
  clamp,
  evaluateLifeIndexAtAge,
  GRAHAS,
  mod,
  NAKSHATRAS,
  RASHIS,
  SIDEREAL_YEAR,
  toJulianDay,
} from './ephemeris.js';

const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

// Classical Ashtakoota lookup tables indexed by Nakshatra (0..26) or Rashi (0..11)
// Nadi: 0 = Adi (Vata), 1 = Madhya (Pitta), 2 = Antya (Kapha)
const NAK_NADI = [0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2];
const NADI_NAMES = ['Adi (Vata · Kinetic)', 'Madhya (Pitta · Metabolic)', 'Antya (Kapha · Grounding)'];

// Gana: 0 = Deva (Harmonious), 1 = Manushya (Pragmatic), 2 = Rakshasa (Fierce/Independent)
const NAK_GANA = [0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0];
const GANA_NAMES = ['Deva (Harmonious)', 'Manushya (Pragmatic)', 'Rakshasa (Independent)'];

// Yoni animal archetypes (0..13) per Nakshatra
const NAK_YONI = [0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1];
const YONI_NAMES = [
  'Ashwa (Horse)', 'Gaja (Elephant)', 'Mesha (Sheep)', 'Sarpa (Serpent)', 'Shwana (Dog)',
  'Marjara (Cat)', 'Mushaka (Rat)', 'Go (Cow)', 'Mahisha (Buffalo)', 'Vyaghra (Tiger)',
  'Mriga (Deer)', 'Vanara (Monkey)', 'Nakula (Mongoose)', 'Simha (Lion)',
];
// Classical inimical Yoni pairs (score 0..1)
const YONI_ENEMIES = [[0, 8], [1, 13], [2, 11], [3, 12], [4, 10], [5, 6], [7, 9]];

// Varna by Rashi element: Water=3(Brahmin), Fire=2(Kshatriya), Earth=1(Vaishya), Air=0(Shudra)
const RASHI_VARNA = [2, 1, 0, 3, 2, 1, 0, 3, 2, 1, 0, 3];
const VARNA_NAMES = ['Seva / Craft (Air)', 'Enterprise / Commerce (Earth)', 'Leadership / Drive (Fire)', 'Wisdom / Counsel (Water)'];

// Vashya groups by Rashi: 0=Chatushpada, 1=Manava, 2=Jalachara, 3=Vanachara, 4=Keeta
const RASHI_VASHYA = [0, 0, 1, 2, 3, 1, 1, 4, 0, 2, 1, 2];

function planetRelation(lordA, lordB) {
  if (lordA === lordB) return 'same';
  const gA = GRAHAS[lordA];
  const gB = GRAHAS[lordB];
  const aF = gA.friends.includes(lordB), aE = gA.enemies.includes(lordB);
  const bF = gB.friends.includes(lordA), bE = gB.enemies.includes(lordA);
  if (aF && bF) return 'mutual_friend';
  if ((aF && !bE) || (bF && !aE)) return 'one_friend';
  if (!aE && !bE) return 'neutral';
  if ((aF && bE) || (bF && aE)) return 'mixed';
  return 'enemy';
}

export function computeAshtakoota(profileA, profileB) {
  const mA = profileA.natal.grahas[1]; // Moon A
  const mB = profileB.natal.grahas[1]; // Moon B

  // 1. Varna (1 pt)
  const vA = RASHI_VARNA[mA.rashi], vB = RASHI_VARNA[mB.rashi];
  const varnaPts = Math.abs(vA - vB) <= 1 ? 1 : 0.5;

  // 2. Vashya (2 pts)
  const vaA = RASHI_VASHYA[mA.rashi], vaB = RASHI_VASHYA[mB.rashi];
  const vashyaPts = vaA === vaB ? 2 : (vaA === 1 && vaB === 0) || (vaB === 1 && vaA === 0) || (vaA === 2 && vaB === 1) || (vaB === 2 && vaA === 1) ? 1.5 : 1;

  // 3. Tara (3 pts) — bidirectional Nakshatra count
  const t1 = mod(mB.nakshatra - mA.nakshatra, 9) + 1;
  const t2 = mod(mA.nakshatra - mB.nakshatra, 9) + 1;
  const goodTara = (n) => ![3, 5, 7].includes(n);
  const taraPts = goodTara(t1) && goodTara(t2) ? 3 : goodTara(t1) || goodTara(t2) ? 1.5 : 0;

  // 4. Yoni (4 pts)
  const yA = NAK_YONI[mA.nakshatra], yB = NAK_YONI[mB.nakshatra];
  const isYoniEnemy = YONI_ENEMIES.some(([x, y]) => (x === yA && y === yB) || (x === yB && y === yA));
  const yoniPts = yA === yB ? 4 : isYoniEnemy ? 1 : ((yA + yB) % 3 === 0 ? 3 : 2);

  // 5. Graha Maitri (5 pts) — Moon-sign Lord psychological friendship
  const lordA = RASHIS[mA.rashi].lord;
  const lordB = RASHIS[mB.rashi].lord;
  const rel = planetRelation(lordA, lordB);
  const maitriMap = {same: 5, mutual_friend: 5, one_friend: 4, neutral: 3, mixed: 1, enemy: 0.5};
  const maitriPts = maitriMap[rel] ?? 3;

  // 6. Gana (6 pts)
  const gA = NAK_GANA[mA.nakshatra], gB = NAK_GANA[mB.nakshatra];
  let ganaPts = 6;
  if (gA !== gB) {
    if ((gA === 0 && gB === 1) || (gA === 1 && gB === 0)) ganaPts = 5;
    else if ((gA === 1 && gB === 2) || (gA === 2 && gB === 1)) ganaPts = 2;
    else ganaPts = 1;
  }

  // 7. Bhakoot (7 pts) — Moon Rashi distance axis
  const rDist = mod(mB.rashi - mA.rashi, 12) + 1;
  const harshAxis = [2, 12, 5, 9, 6, 8].includes(rDist);
  const bhakootCancelled = harshAxis && (rel === 'same' || rel === 'mutual_friend');
  const bhakootPts = !harshAxis || bhakootCancelled ? 7 : 0;
  const bhakootNote = !harshAxis
    ? `Harmonious ${rDist}/${mod(14 - rDist, 12) || 12} Moon axis supports shared household flow & wealth.`
    : bhakootCancelled
    ? `Challenging ${rDist}-sign axis neutralized because Moon lords (${GRAHAS[lordA].sanskrit} & ${GRAHAS[lordB].sanskrit}) are friends.`
    : `Different emotional pacing (${rDist}-sign gap); conscious financial & emotional dialogue turns contrast into growth.`;

  // 8. Nadi (8 pts)
  const nA = NAK_NADI[mA.nakshatra], nB = NAK_NADI[mB.nakshatra];
  const nadiCancelled = nA === nB && (mA.rashi !== mB.rashi || mA.pada !== mB.pada);
  const nadiPts = nA !== nB ? 8 : nadiCancelled ? 4 : 0;
  const nadiNote = nA !== nB
    ? `Complementary constitutions (${NADI_NAMES[nA].split(' ')[0]} & ${NADI_NAMES[nB].split(' ')[0]}) foster strong vitality & balance.`
    : nadiCancelled
    ? `Shared ${NADI_NAMES[nA].split(' ')[0]} Nadi softened by differing ${mA.rashi !== mB.rashi ? 'Rashis' : 'Nakshatra Padas'}.`
    : `Identical ${NADI_NAMES[nA].split(' ')[0]} energetic rhythm: cultivate complementary wellness habits and stress recovery.`;

  const kootas = [
    {name: 'Varna', max: 1, score: varnaPts, pair: `${VARNA_NAMES[vA]} · ${VARNA_NAMES[vB]}`, desc: 'Core values, vocational worldview, and ego alignment.'},
    {name: 'Vashya', max: 2, score: vashyaPts, pair: `${RASHIS[mA.rashi].sanskrit} · ${RASHIS[mB.rashi].sanskrit}`, desc: 'Natural magnetic attraction and effortless mutual cooperation.'},
    {name: 'Tara', max: 3, score: taraPts, pair: `${NAKSHATRAS[mA.nakshatra].name} ↔ ${NAKSHATRAS[mB.nakshatra].name}`, desc: 'Mutual everyday fortune, timing rhythm, and supportive momentum.'},
    {name: 'Yoni', max: 4, score: yoniPts, pair: `${YONI_NAMES[yA]} · ${YONI_NAMES[yB]}`, desc: 'Instinctive intimacy, affectionate rhythm, and temperamental comfort.'},
    {name: 'Graha Maitri', max: 5, score: maitriPts, pair: `${GRAHAS[lordA].sanskrit} & ${GRAHAS[lordB].sanskrit}`, desc: 'Mental friendship, communication wavelength, and decision-making ease.'},
    {name: 'Gana', max: 6, score: ganaPts, pair: `${GANA_NAMES[gA]} · ${GANA_NAMES[gB]}`, desc: 'Day-to-day lifestyle cadence, reactivity, and conflict resolution style.'},
    {name: 'Bhakoot', max: 7, score: bhakootPts, pair: `${RASHIS[mA.rashi].sanskrit} → ${RASHIS[mB.rashi].sanskrit} (${ordinal(rDist)})`, desc: bhakootNote},
    {name: 'Nadi', max: 8, score: nadiPts, pair: `${NADI_NAMES[nA].split(' ')[0]} · ${NADI_NAMES[nB].split(' ')[0]}`, desc: nadiNote},
  ];

  const total = Number(kootas.reduce((s, k) => s + k.score, 0).toFixed(1));
  const tier =
    total >= 28 ? {label: 'Exceptional Vedic Alignment', color: '#15803d', bg: '#dcfce7'} :
    total >= 22 ? {label: 'Strong & Supportive Partnership', color: '#0284c7', bg: '#e0f2fe'} :
    total >= 17 ? {label: 'Balanced · Thrives on Dialogue', color: '#b45309', bg: '#ffedd5'} :
    {label: 'Dynamic Contrast · Conscious Growth', color: '#c83e1d', bg: '#fee2e2'};

  return {total, max: 36, tier, kootas};
}

// Check Kuja (Manglik) Energy & Classical Balance
export function checkKujaBalance(profileA, profileB) {
  const hasKuja = (p) => {
    const m = p.natal.grahas[2];
    const fromLagna = [1, 2, 4, 7, 8, 12].includes(m.house);
    const fromMoon = [1, 2, 4, 7, 8, 12].includes(mod(m.rashi - p.natal.grahas[1].rashi, 12) + 1);
    const strongMars = m.rashi === m.exaltRashi || m.ownRashis.includes(m.rashi);
    const jupAspect = p.natal.grahas[4].aspectedRashis.includes(m.rashi) || p.natal.grahas[4].rashi === m.rashi;
    return {active: fromLagna || fromMoon, house: m.house, softened: strongMars || jupAspect, rashiName: m.rashiName};
  };
  const a = hasKuja(profileA);
  const b = hasKuja(profileB);
  let verdict = 'Clean & Unencumbered — neither chart carries intense Kuja Dosha friction.';
  if (a.active && b.active) verdict = 'Mutually Balanced — both partners carry active Mangala energy, neutralizing Kuja Dosha by classical symmetry.';
  else if ((a.active && a.softened) || (b.active && b.softened)) verdict = 'Softened / Cancelled — Mangala is dignified or cooled by Guru’s protective Drishti.';
  else if (a.active || b.active) verdict = `Asymmetric Drive — ${a.active ? profileA.birth.name : profileB.birth.name} carries fiery Mars focus (H${(a.active ? a : b).house}); channel into shared ambition & transparent boundaries.`;
  return {a, b, verdict};
}

// Mutual Planetary Synastry (How Partner B's planets activate Partner A's Houses & vice versa)
export function computeMutualSynastry(profileA, profileB) {
  const insights = [];
  const lagnaA = profileA.natal.lagna.rashi;
  const lagnaB = profileB.natal.lagna.rashi;

  // 1. Partner B's Jupiter in A's chart (where B brings growth/luck to A)
  const jupBinA = mod(profileB.natal.grahas[4].rashi - lagnaA, 12) + 1;
  insights.push({
    tag: 'BLESSING & EXPANSION',
    color: '#15803d',
    title: `${profileB.birth.name}’s Guru activates ${profileA.birth.name}’s House ${jupBinA} (${BHAVA_DOMAINS[jupBinA - 1].short})`,
    desc: `${profileB.birth.name}’s Jupiter naturally encourages optimism, confidence, and ethical growth in ${profileA.birth.name}’s ${BHAVA_DOMAINS[jupBinA - 1].full.toLowerCase()}.`,
  });

  // 2. Partner A's Jupiter in B's chart
  const jupAinB = mod(profileA.natal.grahas[4].rashi - lagnaB, 12) + 1;
  insights.push({
    tag: 'MUTUAL MENTORSHIP',
    color: '#b45309',
    title: `${profileA.birth.name}’s Guru activates ${profileB.birth.name}’s House ${jupAinB} (${BHAVA_DOMAINS[jupAinB - 1].short})`,
    desc: `${profileA.birth.name} brings protective wisdom and expansion to ${profileB.birth.name}’s ${BHAVA_DOMAINS[jupAinB - 1].full.toLowerCase()}.`,
  });

  // 3. Venus–Moon / Venus–Venus Romance & Aesthetic Resonance
  const venMoonDist = mod(profileB.natal.grahas[5].rashi - profileA.natal.grahas[1].rashi, 12) + 1;
  const venHarm = [1, 5, 7, 9, 11].includes(venMoonDist);
  insights.push({
    tag: 'EMOTIONAL & ROMANTIC FLOW',
    color: '#be185d',
    title: `Shukra–Chandra Resonance (${ordinal(venMoonDist)} House Angle)`,
    desc: venHarm
      ? `${profileB.birth.name}’s Venus harmonizes in the ${ordinal(venMoonDist)} sign from ${profileA.birth.name}’s Moon—fostering effortless affection, shared aesthetic taste, and warm domestic comfort.`
      : `${profileB.birth.name}’s Venus sits ${venMoonDist} signs from ${profileA.birth.name}’s Moon—giving complementary love languages that deepen when intentionally articulated.`,
  });

  // 4. Navamsha (D-9) Marriage Foundation
  const navLagnaDist = mod(profileB.natal.lagna.navamsha - profileA.natal.lagna.navamsha, 12) + 1;
  const navGood = [1, 3, 5, 7, 9, 11].includes(navLagnaDist);
  insights.push({
    tag: 'NAVAMSHA (D-9) LONGEVITY',
    color: '#0284c7',
    title: `D-9 Marriage Charts Align on ${ordinal(navLagnaDist)} Axis (${RASHIS[profileA.natal.lagna.navamsha].sanskrit} ↔ ${RASHIS[profileB.natal.lagna.navamsha].sanskrit})`,
    desc: navGood
      ? `In the deeper Navamsha (D-9) chart of dharma and long-term partnership, both Ascendants reinforce each other, supporting enduring shared purpose across decades.`
      : `Your D-9 Navamsha Ascendants sit on a contrasting ${ordinal(navLagnaDist)} axis, inviting each partner to stretch and mature into complementary strengths over time.`,
  });

  // 5. Saturn Anchoring & Shared Responsibility
  const satBinA = mod(profileB.natal.grahas[6].rashi - lagnaA, 12) + 1;
  insights.push({
    tag: 'LONG-TERM ANCHOR',
    color: '#1d4ed8',
    title: `${profileB.birth.name}’s Shani grounds ${profileA.birth.name}’s House ${satBinA} (${BHAVA_DOMAINS[satBinA - 1].short})`,
    desc: `Saturn synastry supplies staying power and practical accountability in ${BHAVA_DOMAINS[satBinA - 1].short.toLowerCase()}—turning shared dreams into concrete structure.`,
  });

  return insights;
}

// Synchronized Calendar-Year Joint Life-Unfolding Engine (handles any age gap cleanly!)
export function computeJointLifeTimeline(profileA, profileB, settings) {
  const startYear = Math.max(profileA.birth.year, profileB.birth.year) + 18;
  const endYear = Math.min(profileA.birth.year + 95, profileB.birth.year + 95, startYear + 55);
  const points = [];
  const jointEvents = [];
  let lastGolden = -10;
  let lastCushion = -10;
  let lastTest = -10;

  for (let yr = startYear; yr <= endYear; yr += 0.5) {
    const jd = toJulianDay(Math.floor(yr), Math.round((yr % 1) * 12) + 1, 15, 6);
    const ageA = clamp((jd - profileA.birth.jd) / SIDEREAL_YEAR, 0, 100);
    const ageB = clamp((jd - profileB.birth.jd) / SIDEREAL_YEAR, 0, 100);

    const sA = evaluateLifeIndexAtAge(profileA.natal, profileA.dashaData.dashas, ageA, settings);
    const sB = evaluateLifeIndexAtAge(profileB.natal, profileB.dashaData.dashas, ageB, settings);

    // Joint household metrics: note "mutual cushioning" takes weighted avg + bonus for stronger partner lifting the pair!
    const sharedProsperity = Math.round(clamp(Math.max(sA.artha, sB.artha) * 0.58 + Math.min(sA.artha, sB.artha) * 0.42, 20, 99));
    const sharedHarmony = Math.round(clamp((sA.kama + sB.kama) * 0.48 + (sA.dharma + sB.dharma) * 0.04, 20, 99));
    const combinedFlow = Math.round(sharedProsperity * 0.52 + sharedHarmony * 0.48);

    points.push({
      year: yr, ageA, ageB,
      compA: sA.composite, compB: sB.composite,
      arthaA: sA.artha, arthaB: sB.artha,
      kamaA: sA.kama, kamaB: sB.kama,
      sadeA: sA.sadeSati, sadeB: sB.sadeSati,
      mahaA: sA.active.maha.name, antarA: sA.active.antar.subName,
      mahaB: sB.active.maha.name, antarB: sB.active.antar.subName,
      sharedProsperity, sharedHarmony, combinedFlow,
    });

    const yInt = Math.floor(yr);
    // 1. Golden Synchronized Expansion (Both partners soaring >= 76 together)
    if (sA.composite >= 76 && sB.composite >= 76 && yr - lastGolden >= 7) {
      lastGolden = yr;
      jointEvents.push({
        year: yInt, ageA, ageB, type: 'GOLDEN', color: '#15803d',
        title: `Golden Joint Expansion · ${yInt}–${yInt + 2}`,
        dashas: `${profileA.birth.name}: ${sA.active.maha.name}–${sA.active.antar.subName} · ${profileB.birth.name}: ${sB.active.maha.name}–${sB.active.antar.subName}`,
        summary: `Both charts peak simultaneously (Household Index ${combinedFlow}/100). Prime window for major joint leaps: home acquisition, entrepreneurial growth, family milestones, and wealth compounding.`,
      });
    }
    // 2. Mutual Karmic Cushioning (One spouse in Sade Sati while the other runs strong >= 72 support!)
    if (((sA.sadeSati && !sB.sadeSati && sB.composite >= 70) || (sB.sadeSati && !sA.sadeSati && sA.composite >= 70)) && yr - lastCushion >= 8) {
      lastCushion = yr;
      const tested = sA.sadeSati ? profileA.birth.name : profileB.birth.name;
      const anchor = sA.sadeSati ? profileB.birth.name : profileA.birth.name;
      jointEvents.push({
        year: yInt, ageA, ageB, type: 'CUSHION', color: '#0284c7',
        title: `Mutual Karmic Cushioning · ${anchor} Lifts ${tested} (${yInt})`,
        dashas: `${profileA.birth.name}: ${sA.active.maha.name}–${sA.active.antar.subName} · ${profileB.birth.name}: ${sB.active.maha.name}–${sB.active.antar.subName}`,
        summary: `Classic Jyotisha household protection: while ${tested} navigates Shani Sade Sati maturation, ${anchor}’s buoyant Dasha (${sA.sadeSati ? sB.composite : sA.composite}/100) stabilizes shared finances and emotional peace.`,
      });
    }
    // 3. Shared Maturation Window (Both in Sade Sati or both below 62 together)
    if (((sA.sadeSati && sB.sadeSati) || (sA.composite <= 60 && sB.composite <= 60)) && yr - lastTest >= 9) {
      lastTest = yr;
      jointEvents.push({
        year: yInt, ageA, ageB, type: 'MATURATION', color: '#c83e1d',
        title: `Shared Maturation & Consolidation Phase · ${yInt}`,
        dashas: `${profileA.birth.name}: ${sA.active.maha.name}–${sA.active.antar.subName} · ${profileB.birth.name}: ${sB.active.maha.name}–${sB.active.antar.subName}`,
        summary: `Both charts emphasize discipline and patience simultaneously. Keep cash reserves healthy, avoid over-leveraged risks, and lean on teamwork—shared steadiness now deepens lifelong trust.`,
      });
    }
  }

  return {startYear, endYear, points, jointEvents};
}

export function buildSpouseAnalysis(profileA, profileB, settings) {
  return {
    ashtakoota: computeAshtakoota(profileA, profileB),
    kuja: checkKujaBalance(profileA, profileB),
    synastry: computeMutualSynastry(profileA, profileB),
    jointTimeline: computeJointLifeTimeline(profileA, profileB, settings),
  };
}
