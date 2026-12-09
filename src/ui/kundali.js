// Theme-Aware & Multi-Lingual Vedic Kundali SVG Charts (North D-1, South Rashi, Navamsha D-9, Dashamsha D-10, Gochara)

import {mod} from '../engine/ephemeris.js';
import {bhavaShort, grahaName, grahaPair, grahaShort, rashiName, rashiShort, t} from '../i18n/index.js';
import {getChartPalette, isDarkTheme, planetInk} from './theme.js';

export const CHART_TABS = [
  {id: 'north', label: 'North D-1', key: 'chart.d1'},
  {id: 'south', label: 'South Rashi', key: 'chart.south'},
  {id: 'navamsha', label: 'D-9 Marriage', key: 'chart.d9'},
  {id: 'dashamsha', label: 'D-10 Career', key: 'chart.d10'},
  {id: 'transit', label: 'Gochara Now', key: 'chart.now'},
];

export function renderKundali(svgEl, natal, transit, mode = 'north', tracked = 4, W = 400, H = 300) {
  const dark = isDarkTheme();
  const pal = getChartPalette(dark);
  const isNav = mode === 'navamsha';
  const isD10 = mode === 'dashamsha';
  const isTr = mode === 'transit';
  const chart = isTr ? transit : natal;
  const sx = W / 290;
  const sy = H / 214;
  const sc = Math.min(sx, sy);

  const rashiOf = (g) => (isNav ? g.navamsha : isD10 ? g.dashamsha : g.rashi);
  const baseLagna = isNav ? natal.lagna.navamsha : isD10 ? natal.lagna.dashamsha : natal.lagna.rashi;

  if (mode === 'south') {
    const CELLS = [
      [1, 0], [2, 0], [3, 0], [3, 1],
      [3, 2], [3, 3], [2, 3], [1, 3],
      [0, 3], [0, 2], [0, 1], [0, 0],
    ];
    const cw = W / 4;
    const ch = H / 4;
    let h = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="${pal.bg}" stroke="${pal.border}" stroke-width="1.4" rx="6"/>`;
    h += `<rect x="${cw}" y="${ch}" width="${cw * 2}" height="${ch * 2}" fill="${pal.bgAlt}" stroke="${pal.line}" stroke-width="1"/>`;
    h += `<text x="${W / 2}" y="${H / 2 - 8 * sc}" text-anchor="middle" font-size="${10.2 * sc}" font-weight="800" fill="${pal.ink}">${t('chart.d1')}</text>`;
    h += `<text x="${W / 2}" y="${H / 2 + 8 * sc}" text-anchor="middle" font-size="${8.8 * sc}" font-weight="700" fill="${pal.accent}">${t('term.lagna')}: ${rashiName(baseLagna)}</text>`;

    for (let r = 0; r < 12; r++) {
      const [cx, cy] = CELLS[r];
      const x = cx * cw;
      const y = cy * ch;
      const isLag = r === baseLagna;
      const hNum = mod(r - baseLagna, 12) + 1;
      h += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cw.toFixed(1)}" height="${ch.toFixed(1)}" fill="${isLag ? (dark ? 'rgba(251,146,60,0.14)' : 'rgba(200,62,29,0.08)') : 'none'}" stroke="${pal.line}" stroke-width="0.95"/>`;
      if (isLag) h += `<line x1="${x.toFixed(1)}" y1="${(y + 11 * sc).toFixed(1)}" x2="${(x + 11 * sc).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${pal.accent}" stroke-width="1.6"/>`;
      h += `<text x="${(x + 5 * sc).toFixed(1)}" y="${(y + 12 * sc).toFixed(1)}" font-size="${7.5 * sc}" font-weight="700" fill="${isLag ? pal.accent : pal.inkMute}">${rashiShort(r)} · H${hNum}</text>`;

      const occ = chart.grahas.filter((g) => rashiOf(g) === r);
      occ.forEach((g, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const ox = x + 6 * sc + col * (cw * 0.48);
        const oy = y + 25 * sc + row * 12.5 * sc;
        const ink = g.i === tracked ? pal.accent : planetInk(g.color, dark);
        h += `<text data-kundali-graha="${g.i}" x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" font-size="${9.0 * sc}" font-weight="800" fill="${ink}" style="cursor:pointer"><title>${grahaPair(g.i)} · ${rashiName(g.rashi)} ${g.degFormatted}</title>${grahaShort(g.i)}${g.retro && g.i < 7 ? '*' : ''} ${Math.floor(g.degInRashi)}°</text>`;
      });
    }
    svgEl.innerHTML = h;
    return;
  }

  let h = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="${pal.bg}" stroke="${pal.border}" stroke-width="1.4" rx="6"/>`;
  h += `<line x1="1" y1="1" x2="${W - 1}" y2="${H - 1}" stroke="${pal.line}" stroke-width="1.1"/>`;
  h += `<line x1="${W - 1}" y1="1" x2="1" y2="${H - 1}" stroke="${pal.line}" stroke-width="1.1"/>`;
  h += `<polygon points="${W / 2},1 ${W - 1},${H / 2} ${W / 2},${H - 1} 1,${H / 2}" fill="none" stroke="${pal.lineStrong}" stroke-width="1.25"/>`;

  const H_POS = [
    [145, 52, 145, 90],
    [72, 20, 72, 41],
    [26, 65, 42, 43],
    [72, 107, 114, 107],
    [26, 152, 42, 177],
    [72, 196, 72, 176],
    [145, 162, 145, 126],
    [218, 196, 218, 176],
    [264, 152, 248, 177],
    [218, 107, 176, 107],
    [264, 65, 248, 43],
    [218, 20, 218, 41],
  ];

  const badgeTitle = isNav ? t('chart.d9') : isD10 ? t('chart.d10') : isTr ? t('term.transit') : `${t('term.lagna')} · H1`;

  for (let bh = 0; bh < 12; bh++) {
    const rashi = mod(baseLagna + bh, 12);
    const [cx, cy, rx, ry] = H_POS[bh];
    const occ = chart.grahas.filter((g) => rashiOf(g) === rashi);
    h += `<text x="${(rx * sx).toFixed(1)}" y="${(ry * sy).toFixed(1)}" text-anchor="middle" font-size="${7.8 * sc}" font-weight="700" fill="${bh === 0 ? pal.accent : pal.inkMute}"><title>${t('term.house')} ${bh + 1} (${bhavaShort(bh + 1)}) · ${rashiName(rashi)}</title>${rashi + 1} ${rashiShort(rashi)}</text>`;
    if (bh === 0) {
      h += `<text x="${(cx * sx).toFixed(1)}" y="${((cy - 20) * sy).toFixed(1)}" text-anchor="middle" font-size="${8.0 * sc}" font-weight="800" fill="${pal.accent}">${badgeTitle}</text>`;
    }
    const sideTri = bh === 2 || bh === 4 || bh === 8 || bh === 10;
    occ.forEach((g, idx) => {
      const perRow = sideTri ? 1 : 2;
      const row = Math.floor(idx / perRow);
      const col = idx % perRow;
      const totalRows = Math.ceil(occ.length / perRow);
      const countInRow = Math.min(perRow, occ.length - row * perRow);
      const ox = cx * sx + (col - (countInRow - 1) / 2) * 30 * sx;
      const oy = cy * sy + (row - (totalRows - 1) / 2) * 11.5 * sy;
      const lbl = `${grahaShort(g.i)}${g.retro && g.i < 7 ? '*' : ''}${isNav || isD10 ? '' : ` ${Math.floor(g.degInRashi)}°`}`;
      const ink = g.i === tracked ? pal.accent : planetInk(g.color, dark);
      h += `<text data-kundali-graha="${g.i}" x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" text-anchor="middle" font-size="${8.8 * sc}" font-weight="800" fill="${ink}" style="cursor:pointer"><title>${grahaName(g.i)} (${grahaPair(g.i)}) · ${rashiName(g.rashi)} ${g.degFormatted} (H${bh + 1})</title>${lbl}</text>`;
    });
  }

  svgEl.innerHTML = h;
}
