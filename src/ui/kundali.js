// Crisp Interactive Vedic Kundali SVG Charts:
// Supports North Indian Diamond (D-1), South Indian Rashi Grid (D-1), Navamsha (D-9), Dashamsha (D-10), and Gochara Overlay.

import {BHAVA_DOMAINS, GRAHAS, mod, RASHIS} from '../engine/ephemeris.js';

export const CHART_TABS = [
  {id: 'north', label: 'North D-1'},
  {id: 'south', label: 'South Rashi'},
  {id: 'navamsha', label: 'D-9 Marriage'},
  {id: 'dashamsha', label: 'D-10 Career'},
  {id: 'transit', label: 'Gochara Now'},
];

export function renderKundali(svgEl, natal, transit, mode = 'north', tracked = 4, W = 400, H = 300) {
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
    let h = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#fffdf9" stroke="#16181d" stroke-width="1.4" rx="6"/>`;
    h += `<rect x="${cw}" y="${ch}" width="${cw * 2}" height="${ch * 2}" fill="#f5f2e9" stroke="#bfb8a8" stroke-width="1"/>`;
    h += `<text x="${W / 2}" y="${H / 2 - 6 * sy}" text-anchor="middle" font-size="${10.5 * sc}" font-weight="800" fill="#16181d">DAKSHINA RASHI (D-1)</text>`;
    h += `<text x="${W / 2}" y="${H / 2 + 9 * sy}" text-anchor="middle" font-size="${8.5 * sc}" font-weight="600" fill="#5a606c">ASHTAKAVARGA BINDUS</text>`;

    for (let r = 0; r < 12; r++) {
      const [gx, gy] = CELLS[r];
      const x = gx * cw;
      const y = gy * ch;
      const isLagna = r === natal.lagna.rashi;
      const hNum = mod(r - natal.lagna.rashi, 12) + 1;
      const occ = natal.grahas.filter((g) => g.rashi === r);
      const bindus = natal.bindusByRashi[r];
      h += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${isLagna ? 'rgba(200,62,29,0.08)' : 'none'}" stroke="#c4beb0" stroke-width="0.9"/>`;
      h += `<text x="${x + 5 * sx}" y="${y + 12 * sy}" font-size="${8.5 * sc}" font-weight="700" fill="${isLagna ? '#c83e1d' : '#5a606c'}">${RASHIS[r].code}${isLagna ? ' · As' : ` H${hNum}`}</text>`;
      h += `<text x="${x + cw - 5 * sx}" y="${y + 12 * sy}" text-anchor="end" font-size="${8 * sc}" font-weight="700" fill="${bindus >= 30 ? '#15803d' : '#5a606c'}">${bindus}b</text>`;
      occ.forEach((g, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const ox = x + 8 * sx + col * 34 * sx;
        const oy = y + 26 * sy + row * 13 * sy;
        h += `<text data-kundali-graha="${g.i}" x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" font-size="${9.5 * sc}" font-weight="800" fill="${g.i === tracked ? '#c83e1d' : g.color}" style="cursor:pointer"><title>${g.sanskrit} (${g.english}) · ${g.rashiName} ${g.degFormatted}</title>${g.code}${g.retro && g.i < 7 ? '*' : ''} ${Math.floor(g.degInRashi)}°</text>`;
      });
    }
    svgEl.innerHTML = h;
    return;
  }

  // North Indian Diamond Layout (Houses 1..12 fixed, Signs rotate cleanly)
  let h = `<rect x="1" y="1" width="${W - 2}" height="${H - 2}" fill="#fffdf9" stroke="#16181d" stroke-width="1.4" rx="6"/>`;
  h += `<line x1="1" y1="1" x2="${W - 1}" y2="${H - 1}" stroke="#bfb8a8" stroke-width="1.1"/>`;
  h += `<line x1="${W - 1}" y1="1" x2="1" y2="${H - 1}" stroke="#bfb8a8" stroke-width="1.1"/>`;
  h += `<polygon points="${W / 2},1 ${W - 1},${H / 2} ${W / 2},${H - 1} 1,${H / 2}" fill="none" stroke="#16181d" stroke-width="1.3"/>`;

  const H_POS = [
    [145, 52, 145, 90],   // H1 (Top Center Diamond)
    [72, 20, 72, 41],     // H2 (Top-Left Triangle)
    [26, 65, 42, 43],     // H3 (Upper-Left Side Triangle — sign at top tip, planets below)
    [72, 107, 114, 107],  // H4 (Left Diamond)
    [26, 152, 42, 177],   // H5 (Lower-Left Side Triangle — planets upper, sign near bottom tip)
    [72, 196, 72, 176],   // H6 (Bottom-Left Triangle)
    [145, 162, 145, 126], // H7 (Bottom Center Diamond)
    [218, 196, 218, 176], // H8 (Bottom-Right Triangle)
    [264, 152, 248, 177], // H9 (Lower-Right Side Triangle — planets upper, sign near bottom tip)
    [218, 107, 176, 107], // H10 (Right Diamond)
    [264, 65, 248, 43],   // H11 (Upper-Right Side Triangle — sign at top tip, planets below)
    [218, 20, 218, 41],   // H12 (Top-Right Triangle)
  ];

  const badgeTitle = isNav ? 'NAVAMSHA D-9' : isD10 ? 'DASHAMSHA D-10' : isTr ? 'GOCHARA TRANSITS' : 'LAGNA · H1';

  for (let bh = 0; bh < 12; bh++) {
    const rashi = mod(baseLagna + bh, 12);
    const [cx, cy, rx, ry] = H_POS[bh];
    const occ = chart.grahas.filter((g) => rashiOf(g) === rashi);
    h += `<text x="${(rx * sx).toFixed(1)}" y="${(ry * sy).toFixed(1)}" text-anchor="middle" font-size="${8.2 * sc}" font-weight="700" fill="${bh === 0 ? '#c83e1d' : '#6c727e'}"><title>House ${bh + 1} (${BHAVA_DOMAINS[bh].short}) · ${RASHIS[rashi].sanskrit}</title>${rashi + 1} ${RASHIS[rashi].code}</text>`;
    if (bh === 0) {
      h += `<text x="${(cx * sx).toFixed(1)}" y="${((cy - 20) * sy).toFixed(1)}" text-anchor="middle" font-size="${8.2 * sc}" font-weight="800" letter-spacing="0.07em" fill="#c83e1d">${badgeTitle}</text>`;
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
      const lbl = `${g.code}${g.retro && g.i < 7 ? '*' : ''}${isNav || isD10 ? '' : ` ${Math.floor(g.degInRashi)}°`}`;
      h += `<text data-kundali-graha="${g.i}" x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" text-anchor="middle" font-size="${9.0 * sc}" font-weight="800" fill="${g.i === tracked ? '#c83e1d' : g.color}" style="cursor:pointer"><title>${g.sanskrit} (${g.english}) · ${g.rashiName} ${g.degFormatted} (H${bh + 1})</title>${lbl}</text>`;
    });
  }

  svgEl.innerHTML = h;
}
