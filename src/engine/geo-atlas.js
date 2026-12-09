// Runtime Open Geographic Atlas Engine (Lazy-Loaded & Cached)
// Powers both:
//   1) Gamified 3D Globe + Hierarchical Multi-Select Region Explorer (Countries -> States/Prefectures/Counties -> Districts/Cities)
//   2) Birth Chart Onboarding & Profile Editor location search (instant offline search across all countries,
//      4,963 native administrative subdivisions, and on-demand per-country city/district shards)

import {estimateTimezone, GAZETTEER} from './places.js';

let corePromise = null;
let coreCache = null;
let coastPromise = null;
let coastCache = null;
const cityShardCache = new Map();
const cityShardPromises = new Map();

export async function loadGeoCore() {
  if (coreCache) return coreCache;
  if (!corePromise) {
    corePromise = fetch('./assets/world-geo-core.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Geo core HTTP ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        const countries = raw.c.map((t, idx) => ({
          idx,
          cc: t[0],
          name: t[1],
          continent: t[2],
          adminLabel: t[3],
          childLabel: t[4],
          lat: t[5],
          lon: t[6],
          tz: t[7],
          adminCount: t[8],
        }));

        const countryByCc = new Map();
        countries.forEach((c) => countryByCc.set(c.cc, c));

        const adminsByCc = new Map();
        const adminByKey = new Map();
        const allAdmins = raw.a.map((t, idx) => {
          const country = countries[t[0]];
          const item = {
            idx,
            cc: country.cc,
            countryName: country.name,
            adminLabel: country.adminLabel,
            code: t[1],
            name: t[2],
            lat: t[3],
            lon: t[4],
            tz: t[5],
          };
          if (!adminsByCc.has(country.cc)) adminsByCc.set(country.cc, []);
          adminsByCc.get(country.cc).push(item);
          adminByKey.set(`${country.cc}:${t[1]}`, item);
          return item;
        });

        for (const list of adminsByCc.values()) {
          list.sort((a, b) => a.name.localeCompare(b.name));
        }

        coreCache = {countries, countryByCc, adminsByCc, adminByKey, allAdmins};
        return coreCache;
      })
      .catch((err) => {
        corePromise = null;
        throw err;
      });
  }
  return corePromise;
}

export function getGeoCoreSync() {
  return coreCache;
}

export async function loadWorldCoastlines() {
  if (coastCache) return coastCache;
  if (!coastPromise) {
    coastPromise = fetch('./assets/world-coastlines.json')
      .then((res) => {
        if (!res.ok) throw new Error(`Coastlines HTTP ${res.status}`);
        return res.json();
      })
      .then((raw) => {
        const D2R = Math.PI / 180;
        // Precompute unit-sphere 3D coordinates (x, y, z) for every coastline vertex once!
        coastCache = raw.map(([cc, name, rings]) => {
          const rings3d = rings.map((flat) => {
            const pts = new Float32Array((flat.length / 2) * 3);
            for (let i = 0, j = 0; i < flat.length; i += 2, j += 3) {
              const lon = flat[i] * D2R;
              const lat = flat[i + 1] * D2R;
              const cosLat = Math.cos(lat);
              pts[j] = cosLat * Math.sin(lon);
              pts[j + 1] = Math.sin(lat);
              pts[j + 2] = cosLat * Math.cos(lon);
            }
            return pts;
          });
          return {cc, name, rings, rings3d};
        });
        return coastCache;
      })
      .catch((err) => {
        coastPromise = null;
        throw err;
      });
  }
  return coastPromise;
}

export async function loadCountryCities(cc) {
  if (!cc) return {all: [], byState: new Map()};
  if (cityShardCache.has(cc)) return cityShardCache.get(cc);
  if (!cityShardPromises.has(cc)) {
    const p = (async () => {
      const core = await loadGeoCore();
      const country = core.countryByCc.get(cc);
      try {
        const res = await fetch(`./assets/geo-cities/${cc}.json`);
        if (!res.ok) {
          const empty = {all: [], byState: new Map()};
          cityShardCache.set(cc, empty);
          return empty;
        }
        const raw = await res.json();
        const byState = new Map();
        const all = raw.map((t, i) => {
          const stateCode = t[0];
          const adm = core.adminByKey.get(`${cc}:${stateCode}`);
          const item = {
            id: `${cc}-${stateCode}-${i}`,
            cc,
            stateCode,
            stateName: adm?.name || '',
            countryName: country?.name || cc,
            name: t[1],
            lat: t[2],
            lon: t[3],
            tz: adm?.tz ?? country?.tz ?? estimateTimezone(t[2], t[3]),
          };
          if (!byState.has(stateCode)) byState.set(stateCode, []);
          byState.get(stateCode).push(item);
          return item;
        });
        for (const list of byState.values()) {
          list.sort((a, b) => a.name.localeCompare(b.name));
        }
        const shard = {all, byState};
        cityShardCache.set(cc, shard);
        return shard;
      } catch {
        const empty = {all: [], byState: new Map()};
        cityShardCache.set(cc, empty);
        return empty;
      }
    })();
    cityShardPromises.set(cc, p);
  }
  return cityShardPromises.get(cc);
}

// Fast multi-tier global search across countries, all 4,963 states/prefectures/counties,
// built-in major cities, and any loaded per-country city shards!
export function searchGeoAtlas(query, {limit = 16, includeCountries = true, ccFilter = null} = {}) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return [];
  const hits = [];

  if (coreCache) {
    // 1. Countries
    if (includeCountries && !ccFilter) {
      for (const c of coreCache.countries) {
        const hay = `${c.name} ${c.cc}`.toLowerCase();
        const pos = hay.indexOf(q);
        if (pos >= 0) {
          hits.push({
            score: pos === 0 ? 0 : 10 + pos,
            kind: 'country',
            key: `country:${c.cc}`,
            cc: c.cc,
            name: c.name,
            label: c.name,
            subtitle: `Country · ${c.adminCount > 0 ? `${c.adminCount} ${c.adminLabel}s` : c.continent}`,
            lat: c.lat,
            lon: c.lon,
            tz: c.tz,
          });
        }
      }
    }

    // 2. All 4,963 States / Prefectures / Counties / Provinces
    const admList = ccFilter ? (coreCache.adminsByCc.get(ccFilter) || []) : coreCache.allAdmins;
    for (const a of admList) {
      const hay = `${a.name} ${a.countryName} ${a.code}`.toLowerCase();
      const pos = hay.indexOf(q);
      if (pos >= 0) {
        hits.push({
          score: (a.name.toLowerCase().startsWith(q) ? 2 : 18) + pos,
          kind: 'admin',
          key: `admin:${a.cc}:${a.code}`,
          cc: a.cc,
          code: a.code,
          name: a.name,
          countryName: a.countryName,
          label: `${a.name}, ${a.countryName}`,
          subtitle: `${a.adminLabel} · ${a.countryName}`,
          lat: a.lat,
          lon: a.lon,
          tz: a.tz,
        });
      }
    }

    // 3. Loaded per-country city/district shards
    const shardsToScan = ccFilter
      ? (cityShardCache.has(ccFilter) ? [cityShardCache.get(ccFilter)] : [])
      : [...cityShardCache.values()];
    for (const sh of shardsToScan) {
      for (const ct of sh.all) {
        const nm = ct.name.toLowerCase();
        const pos = nm.indexOf(q);
        if (pos >= 0) {
          hits.push({
            score: (pos === 0 ? 4 : 24) + pos,
            kind: 'city',
            key: `city:${ct.cc}:${ct.stateCode}:${ct.name}`,
            cc: ct.cc,
            stateCode: ct.stateCode,
            stateName: ct.stateName,
            countryName: ct.countryName,
            name: ct.name,
            label: ct.stateName ? `${ct.name}, ${ct.stateName}, ${ct.countryName}` : `${ct.name}, ${ct.countryName}`,
            subtitle: `${ct.stateName ? `${ct.stateName} · ` : ''}${ct.countryName}`,
            lat: ct.lat,
            lon: ct.lon,
            tz: ct.tz,
          });
        }
      }
    }
  }

  // 4. Always also scan built-in GAZETTEER (instant offline hubs even before shards load)
  for (const g of GAZETTEER) {
    const hay = `${g.name} ${g.region}`.toLowerCase();
    const pos = hay.indexOf(q);
    if (pos >= 0) {
      hits.push({
        score: (pos === 0 ? 3 : 22) + pos,
        kind: 'city',
        key: `gaz:${g.id}`,
        cc: '',
        name: g.name.split(',')[0].trim(),
        label: g.name,
        subtitle: `Hub · ${g.region}`,
        lat: g.lat,
        lon: g.lon,
        tz: g.tz,
      });
    }
  }

  hits.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label));
  // Deduplicate by close label + coordinates
  const out = [];
  for (const h of hits) {
    if (out.some((x) => x.key === h.key || (x.kind === h.kind && Math.hypot(x.lat - h.lat, x.lon - h.lon) < 0.08 && x.name.toLowerCase() === h.name.toLowerCase()))) {
      continue;
    }
    out.push(h);
    if (out.length >= limit) break;
  }
  return out;
}

// Resolve a flexible multi-select array of geographic targets into balanced coordinate nodes for Rust WASM!
// Each target: {kind: 'world'|'country'|'admin'|'city'|'pin', key, cc, code, name, label, lat, lon, tz}
export function resolveTargetsToLocations(targets, core = coreCache) {
  const list = Array.isArray(targets) && targets.length ? targets : [{kind: 'world', key: 'world', label: 'Entire World'}];
  const nodes = [];

  for (const t of list) {
    if (t.kind === 'world') {
      // Curated balanced global grid covering all continents & major timezones (~42 hubs)
      const worldCcs = [
        'IN', 'US', 'GB', 'JP', 'CA', 'AU', 'DE', 'FR', 'IT', 'ES', 'BR', 'MX', 'AR',
        'CN', 'KR', 'SG', 'MY', 'TH', 'ID', 'PH', 'VN', 'AE', 'SA', 'TR', 'EG', 'NG',
        'KE', 'ZA', 'RU', 'PL', 'NL', 'SE', 'CH', 'NZ', 'NP', 'LK', 'BD', 'PK',
      ];
      if (core) {
        for (const cc of worldCcs) {
          const c = core.countryByCc.get(cc);
          if (!c) continue;
          const adms = core.adminsByCc.get(cc) || [];
          // For wide multi-timezone / huge countries, spread 3-4 representative states across longitudes
          const spread = cc === 'IN' ? 5 : cc === 'US' ? 4 : cc === 'CA' || cc === 'AU' || cc === 'BR' || cc === 'CN' || cc === 'RU' ? 2 : 1;
          if (spread > 1 && adms.length >= spread) {
            const sortedLon = [...adms].sort((a, b) => a.lon - b.lon);
            for (let k = 0; k < spread; k++) {
              const pick = sortedLon[Math.floor(((k + 0.5) * sortedLon.length) / spread)];
              nodes.push({
                id: `${cc}-${pick.code}`,
                name: `${pick.name}, ${c.name}`,
                region: c.name,
                cc,
                lat: pick.lat,
                lon: pick.lon,
                tz: pick.tz,
              });
            }
          } else {
            nodes.push({id: cc, name: c.name, region: c.name, cc, lat: c.lat, lon: c.lon, tz: c.tz});
          }
        }
      } else {
        for (const g of GAZETTEER.slice(0, 36)) nodes.push(g);
      }
      continue;
    }

    if (t.kind === 'country') {
      const c = core?.countryByCc.get(t.cc);
      const adms = core?.adminsByCc.get(t.cc) || [];
      if (c && adms.length) {
        // Sample evenly across the country's subdivisions (up to 14 if single country, or fewer when combined)
        const perCountryCap = list.length === 1 ? 18 : list.length <= 3 ? 8 : 4;
        const sorted = [...adms].sort((a, b) => a.lon - b.lon || a.lat - b.lat);
        const take = Math.min(perCountryCap, sorted.length);
        for (let k = 0; k < take; k++) {
          const pick = sorted[Math.floor(((k + 0.5) * sorted.length) / take)];
          nodes.push({
            id: `${t.cc}-${pick.code}`,
            name: `${pick.name}, ${c.name}`,
            region: c.name,
            cc: t.cc,
            lat: pick.lat,
            lon: pick.lon,
            tz: pick.tz,
          });
        }
      } else if (c) {
        nodes.push({id: t.cc, name: c.name, region: c.name, cc: t.cc, lat: c.lat, lon: c.lon, tz: c.tz});
      }
      continue;
    }

    if (t.kind === 'admin') {
      // If city shard for this country is loaded, sample up to 6 cities inside this state/prefecture for local precision!
      const sh = cityShardCache.get(t.cc);
      const stateCities = sh?.byState.get(t.code) || [];
      if (stateCities.length >= 2) {
        const cap = list.length === 1 ? 8 : 3;
        const step = stateCities.length / Math.min(cap, stateCities.length);
        for (let k = 0; k < Math.min(cap, stateCities.length); k++) {
          const ct = stateCities[Math.floor(k * step)];
          nodes.push({
            id: ct.id,
            name: `${ct.name}, ${t.name}, ${t.countryName || t.cc}`,
            region: t.countryName || t.cc,
            cc: t.cc,
            lat: ct.lat,
            lon: ct.lon,
            tz: ct.tz,
          });
        }
      } else {
        nodes.push({
          id: t.key,
          name: t.label || `${t.name}, ${t.countryName || t.cc}`,
          region: t.countryName || t.cc,
          cc: t.cc,
          lat: t.lat,
          lon: t.lon,
          tz: t.tz ?? estimateTimezone(t.lat, t.lon),
        });
      }
      continue;
    }

    // 'city' or 'pin'
    nodes.push({
      id: t.key || `${t.lat}-${t.lon}`,
      name: t.label || t.name,
      region: t.countryName || t.region || 'Selected Region',
      cc: t.cc || '',
      lat: Number(t.lat),
      lon: Number(t.lon),
      tz: Number.isFinite(Number(t.tz)) ? Number(t.tz) : estimateTimezone(t.lat, t.lon),
    });
  }

  // Deduplicate close coordinates & cap at 48 nodes so WASM searches stay ~15-50 ms!
  const unique = [];
  for (const n of nodes) {
    if (!Number.isFinite(n.lat) || !Number.isFinite(n.lon)) continue;
    if (unique.some((u) => u.name === n.name)) continue;
    unique.push(n);
  }
  if (!unique.length) return [GAZETTEER[0]];
  if (unique.length <= 48) return unique;
  const out = [];
  for (let i = 0; i < 48; i++) out.push(unique[Math.floor((i * unique.length) / 48)]);
  return out;
}
