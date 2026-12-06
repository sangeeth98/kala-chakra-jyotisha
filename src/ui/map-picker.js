// Lightweight Interactive Slippy-Tile Map Picker (OpenStreetMap tiles online + clean vector graticule offline)
// Supports pan, zoom, tap/click pin drop, India/World presets, and mobile touch gestures.

import {GAZETTEER} from '../engine/places.js';

const TILE_SIZE = 256;
const tileCache = new Map();

function lonToX(lon, zoom) {
  return ((lon + 180) / 360) * TILE_SIZE * Math.pow(2, zoom);
}
function latToY(lat, zoom) {
  const rad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * TILE_SIZE * Math.pow(2, zoom);
}
function xToLon(x, zoom) {
  return (x / (TILE_SIZE * Math.pow(2, zoom))) * 360 - 180;
}
function yToLat(y, zoom) {
  const n = Math.PI - (2 * Math.PI * y) / (TILE_SIZE * Math.pow(2, zoom));
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

export function createMapPicker(container, {lat = 22.5, lon = 78.9, zoom = 5, onPick}) {
  container.innerHTML = `
    <div class="map-box">
      <canvas aria-label="Interactive Birth Location Coordinate Map"></canvas>
      <div class="map-controls">
        <button type="button" class="btn btn-sm" data-map-act="in" aria-label="Zoom in" title="Zoom In">+</button>
        <button type="button" class="btn btn-sm" data-map-act="out" aria-label="Zoom out" title="Zoom Out">−</button>
        <button type="button" class="btn btn-sm" data-map-act="india" title="Focus India">IN</button>
        <button type="button" class="btn btn-sm" data-map-act="world" title="World View">🌐</button>
      </div>
      <div class="map-badge">Tap/Click map to drop pin · Drag to pan</div>
    </div>
  `;

  const box = container.querySelector('.map-box');
  const canvas = box.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const badge = box.querySelector('.map-badge');

  let viewLat = lat;
  let viewLon = lon;
  let viewZoom = zoom;
  let pinLat = lat;
  let pinLon = lon;

  const getTile = (z, tx, ty) => {
    const n = Math.pow(2, z);
    const wx = ((tx % n) + n) % n;
    if (ty < 0 || ty >= n) return null;
    const key = `${z}/${wx}/${ty}`;
    if (tileCache.has(key)) return tileCache.get(key);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const entry = {img, loaded: false, failed: false};
    tileCache.set(key, entry);
    img.onload = () => { entry.loaded = true; draw(); };
    img.onerror = () => { entry.failed = true; };
    img.src = `https://tile.openstreetmap.org/${z}/${wx}/${ty}.png`;
    return entry;
  };

  const draw = () => {
    const rect = box.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width));
    const h = Math.max(180, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Warm cartographic ocean background
    ctx.fillStyle = '#dde8ec';
    ctx.fillRect(0, 0, w, h);

    const cx = lonToX(viewLon, viewZoom);
    const cy = latToY(viewLat, viewZoom);
    const topLeftX = cx - w / 2;
    const topLeftY = cy - h / 2;

    // Always draw crisp geographic landmass silhouettes + graticule first as instant base layer under streaming OSM tiles
    const LAND_POLYS = [
      [[68.5,23.5],[70.2,24.8],[71.0,27.0],[73.9,30.0],[74.7,32.8],[73.8,35.5],[77.8,35.5],[79.2,32.5],[81.0,30.1],[84.5,27.5],[88.2,27.8],[91.8,27.5],[95.8,28.5],[97.2,27.6],[94.5,24.2],[92.8,22.0],[91.4,24.5],[89.0,25.5],[88.6,22.0],[86.8,20.8],[84.5,18.9],[82.2,16.5],[80.2,13.5],[79.8,10.3],[77.6,8.1],[76.1,9.9],[74.8,13.2],[73.5,16.2],[72.8,19.1],[72.6,21.5],[70.5,20.8],[69.0,22.4]],
      [[80.0,9.7],[81.8,7.4],[81.2,6.0],[79.8,6.9],[79.7,8.7]],
      [[35,31],[43,37],[55,37],[67,37],[68.5,24.5],[61,25],[56.5,26],[59.5,22],[52,16],[43.5,12.7],[39,21.5],[34.8,29.5]],
      [[97.5,27.5],[105,22],[109,15],[104,10],[103.8,1.3],[99.5,5.5],[98,16],[94.2,16.5],[92.5,21.5]],
      [[78,35.5],[95,42],[122,41],[121,31],[114,22.3],[106,21.5],[97.5,27.5]],
      [[-9,37],[3,43],[14,45],[25,40],[38,46],[58,56],[30,69],[5,61],[-5,50]],
      [[-17,15],[-5,35],[11,37],[32,31],[43,12],[51,11],[40,-10],[32,-26],[18,-34],[12,-16],[9,4],[-8,5]],
      [[-165,62],[-130,55],[-124,40],[-110,24],[-88,16],[-80,25],[-65,45],[-55,52],[-95,68]],
      [[-79,9],[-62,10],[-35,-6],[-42,-23],[-58,-38],[-68,-54],[-75,-45],[-81,-5]],
      [[114,-22],[130,-12],[143,-11],[153,-28],[146,-39],[131,-32],[115,-34]],
    ];
    ctx.fillStyle = '#ece8dc';
    ctx.strokeStyle = '#c5bfb0';
    ctx.lineWidth = 1.1;
    for (const poly of LAND_POLYS) {
      ctx.beginPath();
      poly.forEach(([lo, la], idx) => {
        const px = lonToX(lo, viewZoom) - topLeftX;
        const py = latToY(la, viewZoom) - topLeftY;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(22, 24, 29, 0.08)';
    ctx.lineWidth = 1;
    for (let lo = -180; lo <= 180; lo += 10) {
      const gx = lonToX(lo, viewZoom) - topLeftX;
      if (gx >= 0 && gx <= w) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke(); }
    }
    for (let la = -60; la <= 70; la += 10) {
      const gy = latToY(la, viewZoom) - topLeftY;
      if (gy >= 0 && gy <= h) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke(); }
    }

    // Draw OSM slippy tiles on top as they stream in
    const zInt = Math.max(2, Math.min(13, Math.round(viewZoom)));
    const scaleRatio = Math.pow(2, viewZoom - zInt);
    const tilePx = TILE_SIZE * scaleRatio;
    const startTX = Math.floor(topLeftX / tilePx);
    const endTX = Math.floor((topLeftX + w) / tilePx);
    const startTY = Math.floor(topLeftY / tilePx);
    const endTY = Math.floor((topLeftY + h) / tilePx);

    let loadedCount = 0;
    const totalTiles = Math.max(1, (endTX - startTX + 1) * (endTY - startTY + 1));
    for (let tx = startTX; tx <= endTX; tx++) {
      for (let ty = startTY; ty <= endTY; ty++) {
        const entry = getTile(zInt, tx, ty);
        const dx = tx * tilePx - topLeftX;
        const dy = ty * tilePx - topLeftY;
        if (entry && entry.loaded) {
          loadedCount++;
          ctx.drawImage(entry.img, dx, dy, tilePx + 0.5, tilePx + 0.5);
        }
      }
    }

    // Show offline gazetteer city labels while tiles are still loading or offline
    if (loadedCount < totalTiles * 0.5) {
      ctx.font = '600 10px Inter, sans-serif';
      for (const p of GAZETTEER) {
        const px = lonToX(p.lon, viewZoom) - topLeftX;
        const py = latToY(p.lat, viewZoom) - topLeftY;
        if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
        ctx.fillStyle = '#5a606c';
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
        if (viewZoom >= 5 || ['delhi', 'mumbai', 'chennai', 'kolkata', 'bengaluru', 'jaipur', 'london', 'newyork', 'tokyo'].includes(p.id)) {
          ctx.fillStyle = '#16181d';
          ctx.fillText(p.name.split(',')[0], px + 5, py + 3);
        }
      }
    }

    // Draw Pin at (pinLat, pinLon)
    const px = lonToX(pinLon, viewZoom) - topLeftX;
    const py = latToY(pinLat, viewZoom) - topLeftY;
    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200, 62, 29, 0.22)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = '#c83e1d';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.restore();

    badge.textContent = `Pin: ${pinLat.toFixed(4)}°N, ${pinLon.toFixed(4)}°E · Tap to move pin`;
  };

  // Pointer drag pan & click/tap pin drop
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = {x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false};
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 5) drag.moved = true;
    const cx = lonToX(viewLon, viewZoom) - dx;
    const cy = latToY(viewLat, viewZoom) - dy;
    viewLon = ((xToLon(cx, viewZoom) + 540) % 360) - 180;
    viewLat = Math.max(-78, Math.min(78, yToLat(cy, viewZoom)));
    drag.x = e.clientX;
    drag.y = e.clientY;
    draw();
  });
  const endPointer = (e) => {
    if (drag && !drag.moved && e.type === 'pointerup') {
      const r = canvas.getBoundingClientRect();
      const sx = e.clientX - r.left;
      const sy = e.clientY - r.top;
      const cx = lonToX(viewLon, viewZoom) - r.width / 2 + sx;
      const cy = latToY(viewLat, viewZoom) - r.height / 2 + sy;
      pinLon = Number(((((xToLon(cx, viewZoom) + 540) % 360) - 180)).toFixed(4));
      pinLat = Number(Math.max(-75, Math.min(75, yToLat(cy, viewZoom))).toFixed(4));
      draw();
      if (onPick) onPick(pinLat, pinLon);
    }
    drag = null;
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    viewZoom = Math.max(2, Math.min(13, viewZoom + (e.deltaY < 0 ? 0.6 : -0.6)));
    draw();
  }, {passive: false});

  box.addEventListener('click', (e) => {
    const act = e.target.closest('[data-map-act]')?.dataset.mapAct;
    if (!act) return;
    if (act === 'in') viewZoom = Math.min(13, viewZoom + 1);
    else if (act === 'out') viewZoom = Math.max(2, viewZoom - 1);
    else if (act === 'india') { viewLat = 21.5; viewLon = 79.0; viewZoom = 4.6; }
    else if (act === 'world') { viewLat = 20; viewLon = 25; viewZoom = 2; }
    draw();
  });

  const ro = new ResizeObserver(() => draw());
  ro.observe(box);

  return {
    setPin(newLat, newLon, newZoom = null) {
      pinLat = Number(newLat);
      pinLon = Number(newLon);
      viewLat = pinLat;
      viewLon = pinLon;
      if (newZoom !== null) viewZoom = newZoom;
      draw();
    },
    draw,
    destroy() { ro.disconnect(); },
  };
}
