// Pure Rust -> WebAssembly Sidereal Vedic Synastry Search & OLS Linear Regression Engine
// Zero external dependencies; compiles to a ~25 KB wasm32-unknown-unknown binary.
// Evaluates thousands of hypothetical partner (DOB, local time, region/district) charts
// against a native chart, solves exact multivariate OLS linear regression in O(1) RAM,
// and returns the Predicted Absolute Best match, Average Baseline match, top diverse matches,
// population score histogram, and regression calibration diagnostics.

use std::f64::consts::PI;

const D2R: f64 = PI / 180.0;
const R2D: f64 = 180.0 / PI;
const SIDEREAL_YEAR: f64 = 365.256363;

// Rashi lords (0..11 -> Graha index 0..6)
const RASHI_LORD: [usize; 12] = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4];

// Classical Ashtakoota tables matching src/engine/synastry.js 1:1
const NAK_NADI: [u8; 27] = [
    0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 2,
];
const NAK_GANA: [u8; 27] = [
    0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0,
];
const NAK_YONI: [u8; 27] = [
    0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1,
];
const YONI_ENEMIES: [(u8, u8); 7] = [(0, 8), (1, 13), (2, 11), (3, 12), (4, 10), (5, 6), (7, 9)];
const RASHI_VARNA: [i32; 12] = [2, 1, 0, 3, 2, 1, 0, 3, 2, 1, 0, 3];
const RASHI_VASHYA: [u8; 12] = [0, 0, 1, 2, 3, 1, 1, 4, 0, 2, 1, 2];

// Planetary natural friends / enemies bitmasks (bit i set => graha i)
const FRIENDS_MASK: [u16; 9] = [
    (1 << 1) | (1 << 2) | (1 << 4),             // 0 Surya
    (1 << 0) | (1 << 3),                        // 1 Chandra
    (1 << 0) | (1 << 1) | (1 << 4),             // 2 Mangala
    (1 << 0) | (1 << 5),                        // 3 Budha
    (1 << 0) | (1 << 1) | (1 << 2),             // 4 Guru
    (1 << 3) | (1 << 6) | (1 << 7),             // 5 Shukra
    (1 << 3) | (1 << 5) | (1 << 7),             // 6 Shani
    (1 << 3) | (1 << 5) | (1 << 6),             // 7 Rahu
    (1 << 2) | (1 << 4),                        // 8 Ketu
];
const ENEMIES_MASK: [u16; 9] = [
    (1 << 5) | (1 << 6) | (1 << 7) | (1 << 8),  // 0 Surya
    (1 << 7) | (1 << 8),                        // 1 Chandra
    (1 << 3) | (1 << 7),                        // 2 Mangala
    1 << 1,                                     // 3 Budha
    (1 << 3) | (1 << 5),                        // 4 Guru
    (1 << 0) | (1 << 1),                        // 5 Shukra
    (1 << 0) | (1 << 1) | (1 << 2),             // 6 Shani
    (1 << 0) | (1 << 1) | (1 << 2),             // 7 Rahu
    (1 << 0) | (1 << 1),                        // 8 Ketu
];

const VIMSHOTTARI_ORDER: [usize; 9] = [8, 5, 0, 1, 2, 7, 4, 6, 3];
const DASHA_YEARS: [f64; 9] = [6.0, 10.0, 7.0, 17.0, 16.0, 20.0, 19.0, 18.0, 7.0];

// Keplerian orbital elements matching src/engine/ephemeris.js
const ORB_EARTH: [f64; 11] = [
    1.00000261, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166,
    35999.37244981, 102.93768193, 0.32327364, 0.0, 0.0,
];
const ORB_MERCURY: [f64; 11] = [
    0.38709927, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.25032350,
    149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081,
];
const ORB_VENUS: [f64; 11] = [
    0.72333566, 0.00677672, -0.00004107, 3.39467605, -0.00078890, 181.97909950,
    58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418,
];
const ORB_MARS: [f64; 11] = [
    1.52371034, 0.09339410, 0.00007882, 1.84969142, -0.00813131, -4.55343205,
    19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343,
];
const ORB_JUPITER: [f64; 11] = [
    5.20288700, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051,
    3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106,
];
const ORB_SATURN: [f64; 11] = [
    9.53667594, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423,
    1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794,
];

#[inline]
fn fmod_pos(a: f64, m: f64) -> f64 {
    ((a % m) + m) % m
}

#[inline]
fn imod(a: i32, m: i32) -> usize {
    (((a % m) + m) % m) as usize
}

#[inline]
fn clamp_f(x: f64, a: f64, b: f64) -> f64 {
    if x < a {
        a
    } else if x > b {
        b
    } else {
        x
    }
}

#[inline]
fn ayanamsha(jd: f64, offset_j2000: f64) -> f64 {
    let t = (jd - 2451545.0) / 36525.0;
    offset_j2000 + 1.3969713 * t + 0.0003086 * t * t
}

#[inline]
fn helio_xyz(el: &[f64; 11], t: f64) -> (f64, f64, f64) {
    let a = el[0];
    let e = el[1] + el[2] * t;
    let inc = (el[3] + el[4] * t) * D2R;
    let l = fmod_pos(el[5] + el[6] * t, 360.0);
    let w_bar = el[7] + el[8] * t;
    let om_deg = el[9] + el[10] * t;
    let om = om_deg * D2R;
    let w = (w_bar - om_deg) * D2R;
    let m = fmod_pos(l - w_bar, 360.0) * D2R;

    let mut ecc = m + e * m.sin() * (1.0 + e * m.cos());
    for _ in 0..4 {
        ecc -= (ecc - e * ecc.sin() - m) / (1.0 - e * ecc.cos());
    }
    let xv = a * (ecc.cos() - e);
    let yv = a * (1.0 - e * e).sqrt() * ecc.sin();

    let (sw, cw) = w.sin_cos();
    let (so, co) = om.sin_cos();
    let (si, ci) = inc.sin_cos();

    let x = (cw * co - sw * so * ci) * xv + (-sw * co - cw * so * ci) * yv;
    let y = (cw * so + sw * co * ci) * xv + (-sw * so + cw * co * ci) * yv;
    let z = sw * si * xv + cw * si * yv;
    (x, y, z)
}

#[inline]
fn moon_tropical_lon(t: f64) -> f64 {
    let lp = fmod_pos(218.3164477 + 481267.88123421 * t - 0.0015786 * t * t, 360.0);
    let d = fmod_pos(297.8501921 + 445267.1114034 * t - 0.0018819 * t * t, 360.0) * D2R;
    let m = fmod_pos(357.5291092 + 35999.0502909 * t - 0.0001536 * t * t, 360.0) * D2R;
    let mp = fmod_pos(134.9633964 + 477198.8675055 * t + 0.0087414 * t * t, 360.0) * D2R;
    let f = fmod_pos(93.2720950 + 483202.0175233 * t - 0.0036539 * t * t, 360.0) * D2R;

    let dl = 6.288774 * mp.sin()
        + 1.274027 * (2.0 * d - mp).sin()
        + 0.658314 * (2.0 * d).sin()
        + 0.213618 * (2.0 * mp).sin()
        - 0.185116 * m.sin()
        - 0.114332 * (2.0 * f).sin()
        + 0.058793 * (2.0 * d - 2.0 * mp).sin()
        + 0.057066 * (2.0 * d - m - mp).sin()
        + 0.053322 * (2.0 * d + mp).sin()
        + 0.045758 * (2.0 * d - m).sin()
        - 0.040923 * (m - mp).sin()
        - 0.034720 * d.sin()
        - 0.030383 * (m + mp).sin();

    fmod_pos(lp + dl, 360.0)
}

#[inline]
fn navamsha_rashi(lon: f64) -> usize {
    ((fmod_pos(lon, 360.0) / (30.0 / 9.0)).floor() as usize) % 12
}

struct SkySnap {
    ayan: f64,
    gmst: f64,
    eps: f64,
    rashis: [usize; 9],
    navs: [usize; 9],
    moon_nak: usize,
    moon_pada: usize,
    moon_nak_frac: f64,
}

fn compute_sky(jd: f64, ayan_offset: f64) -> SkySnap {
    let t = (jd - 2451545.0) / 36525.0;
    let ayan = ayanamsha(jd, ayan_offset);
    let (ex, ey, _ez) = helio_xyz(&ORB_EARTH, t);

    let sun_sid = fmod_pos(fmod_pos((-ey).atan2(-ex) * R2D, 360.0) - ayan, 360.0);
    let moon_sid = fmod_pos(moon_tropical_lon(t) - ayan, 360.0);

    let geo = |orb: &[f64; 11]| -> f64 {
        let (px, py, _pz) = helio_xyz(orb, t);
        let trop = fmod_pos((py - ey).atan2(px - ex) * R2D, 360.0);
        fmod_pos(trop - ayan, 360.0)
    };

    let mars_sid = geo(&ORB_MARS);
    let merc_sid = geo(&ORB_MERCURY);
    let jup_sid = geo(&ORB_JUPITER);
    let ven_sid = geo(&ORB_VENUS);
    let sat_sid = geo(&ORB_SATURN);
    let rahu_trop = fmod_pos(125.04452 - 1934.136261 * t + 0.0020708 * t * t, 360.0);
    let rahu_sid = fmod_pos(rahu_trop - ayan, 360.0);
    let ketu_sid = fmod_pos(rahu_sid + 180.0, 360.0);

    let lons = [
        sun_sid, moon_sid, mars_sid, merc_sid, jup_sid, ven_sid, sat_sid, rahu_sid, ketu_sid,
    ];
    let mut rashis = [0usize; 9];
    let mut navs = [0usize; 9];
    for i in 0..9 {
        rashis[i] = ((lons[i] / 30.0).floor() as usize) % 12;
        navs[i] = navamsha_rashi(lons[i]);
    }
    let nak_span = 360.0 / 27.0;
    let moon_nak = ((moon_sid / nak_span).floor() as usize) % 27;
    let rem = moon_sid - (moon_nak as f64) * nak_span;
    let moon_pada = (((rem / (360.0 / 108.0)).floor() as usize) % 4) + 1;
    let moon_nak_frac = rem / nak_span;

    let gmst = fmod_pos(
        280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t,
        360.0,
    );
    let eps = (23.4392911 - 0.0130042 * t) * D2R;

    SkySnap {
        ayan,
        gmst,
        eps,
        rashis,
        navs,
        moon_nak,
        moon_pada,
        moon_nak_frac,
    }
}

#[inline]
fn compute_lagna_rashi_and_nav(sky: &SkySnap, lat_deg: f64, lon_deg: f64) -> (usize, usize) {
    let lst = fmod_pos(sky.gmst + lon_deg, 360.0) * D2R;
    let phi = lat_deg * D2R;
    let y = lst.cos();
    let x = -(lst.sin() * sky.eps.cos() + phi.tan() * sky.eps.sin());
    let asc_trop = fmod_pos(y.atan2(x) * R2D, 360.0);
    let lagna_lon = fmod_pos(asc_trop - sky.ayan, 360.0);
    let lagna_rashi = ((lagna_lon / 30.0).floor() as usize) % 12;
    let lagna_nav = navamsha_rashi(lagna_lon);
    (lagna_rashi, lagna_nav)
}

#[inline]
fn planet_relation(lord_a: usize, lord_b: usize) -> u8 {
    if lord_a == lord_b {
        return 0; // same
    }
    let a_f = (FRIENDS_MASK[lord_a] & (1 << lord_b)) != 0;
    let a_e = (ENEMIES_MASK[lord_a] & (1 << lord_b)) != 0;
    let b_f = (FRIENDS_MASK[lord_b] & (1 << lord_a)) != 0;
    let b_e = (ENEMIES_MASK[lord_b] & (1 << lord_a)) != 0;
    if a_f && b_f {
        1 // mutual_friend
    } else if (a_f && !b_e) || (b_f && !a_e) {
        2 // one_friend
    } else if !a_e && !b_e {
        3 // neutral
    } else if (a_f && b_e) || (b_f && a_e) {
        4 // mixed
    } else {
        5 // enemy
    }
}

// Exact 36-point Ashtakoota matching src/engine/synastry.js 1:1
fn compute_ashtakoota_36(
    m_rashi_a: usize,
    m_nak_a: usize,
    m_pada_a: usize,
    m_rashi_b: usize,
    m_nak_b: usize,
    m_pada_b: usize,
) -> (f64, bool, bool) {
    // 1. Varna (1)
    let va = RASHI_VARNA[m_rashi_a];
    let vb = RASHI_VARNA[m_rashi_b];
    let varna = if (va - vb).abs() <= 1 { 1.0 } else { 0.5 };

    // 2. Vashya (2)
    let vaa = RASHI_VASHYA[m_rashi_a];
    let vab = RASHI_VASHYA[m_rashi_b];
    let vashya = if vaa == vab {
        2.0
    } else if (vaa == 1 && vab == 0)
        || (vab == 1 && vaa == 0)
        || (vaa == 2 && vab == 1)
        || (vab == 2 && vaa == 1)
    {
        1.5
    } else {
        1.0
    };

    // 3. Tara (3)
    let t1 = imod(m_nak_b as i32 - m_nak_a as i32, 9) + 1;
    let t2 = imod(m_nak_a as i32 - m_nak_b as i32, 9) + 1;
    let g1 = t1 != 3 && t1 != 5 && t1 != 7;
    let g2 = t2 != 3 && t2 != 5 && t2 != 7;
    let tara = if g1 && g2 {
        3.0
    } else if g1 || g2 {
        1.5
    } else {
        0.0
    };

    // 4. Yoni (4)
    let ya = NAK_YONI[m_nak_a];
    let yb = NAK_YONI[m_nak_b];
    let mut yoni_enemy = false;
    for &(e1, e2) in &YONI_ENEMIES {
        if (e1 == ya && e2 == yb) || (e1 == yb && e2 == ya) {
            yoni_enemy = true;
            break;
        }
    }
    let yoni = if ya == yb {
        4.0
    } else if yoni_enemy {
        1.0
    } else if (ya + yb) % 3 == 0 {
        3.0
    } else {
        2.0
    };

    // 5. Graha Maitri (5)
    let lord_a = RASHI_LORD[m_rashi_a];
    let lord_b = RASHI_LORD[m_rashi_b];
    let rel = planet_relation(lord_a, lord_b);
    let maitri = match rel {
        0 | 1 => 5.0,
        2 => 4.0,
        3 => 3.0,
        4 => 1.0,
        _ => 0.5,
    };

    // 6. Gana (6)
    let ga = NAK_GANA[m_nak_a];
    let gb = NAK_GANA[m_nak_b];
    let gana = if ga == gb {
        6.0
    } else if (ga == 0 && gb == 1) || (ga == 1 && gb == 0) {
        5.0
    } else if (ga == 1 && gb == 2) || (ga == 2 && gb == 1) {
        2.0
    } else {
        1.0
    };

    // 7. Bhakoot (7)
    let r_dist = imod(m_rashi_b as i32 - m_rashi_a as i32, 12) + 1;
    let harsh_axis = matches!(r_dist, 2 | 12 | 5 | 9 | 6 | 8);
    let bhakoot_cancelled = harsh_axis && (rel == 0 || rel == 1);
    let bhakoot = if !harsh_axis || bhakoot_cancelled {
        7.0
    } else {
        0.0
    };

    // 8. Nadi (8)
    let na = NAK_NADI[m_nak_a];
    let nb = NAK_NADI[m_nak_b];
    let nadi_cancelled = na == nb && (m_rashi_a != m_rashi_b || m_pada_a != m_pada_b);
    let nadi = if na != nb {
        8.0
    } else if nadi_cancelled {
        4.0
    } else {
        0.0
    };

    let total = varna + vashya + tara + yoni + maitri + gana + bhakoot + nadi;
    (total, bhakoot > 0.0, nadi > 0.0)
}

#[inline]
fn is_kuja_house(h: usize) -> bool {
    matches!(h, 1 | 2 | 4 | 7 | 8 | 12)
}

#[inline]
fn has_kuja_status(
    mars_rashi: usize,
    moon_rashi: usize,
    lagna_rashi: usize,
    jup_rashi: usize,
) -> (bool, bool) {
    let h_lag = imod(mars_rashi as i32 - lagna_rashi as i32, 12) + 1;
    let h_moon = imod(mars_rashi as i32 - moon_rashi as i32, 12) + 1;
    let active = is_kuja_house(h_lag) || is_kuja_house(h_moon);
    let strong_mars = mars_rashi == 9 || mars_rashi == 0 || mars_rashi == 7;
    let jup_dist = imod(mars_rashi as i32 - jup_rashi as i32, 12);
    let jup_aspect = jup_dist == 0 || jup_dist == 4 || jup_dist == 6 || jup_dist == 8;
    (active, strong_mars || jup_aspect)
}

// Evaluate Vimshottari Mahadasha lord active at a given age
fn dasha_lord_at_age(moon_nak: usize, moon_nak_frac: f64, age_years: f64) -> usize {
    let start_pos = moon_nak % 9;
    let first_lord = VIMSHOTTARI_ORDER[start_pos];
    let first_rem = (1.0 - moon_nak_frac) * DASHA_YEARS[first_lord];
    if age_years < first_rem {
        return first_lord;
    }
    let mut elapsed = first_rem;
    for step in 1..18 {
        let lord = VIMSHOTTARI_ORDER[(start_pos + step) % 9];
        let span = DASHA_YEARS[lord];
        if age_years < elapsed + span {
            return lord;
        }
        elapsed += span;
    }
    first_lord
}

#[inline]
fn is_benefic_house(h: usize) -> bool {
    matches!(h, 1 | 2 | 4 | 5 | 7 | 9 | 11)
}

#[inline]
fn is_harmonic_axis(d: usize) -> bool {
    matches!(d, 1 | 5 | 7 | 9 | 11)
}

// Solve 8x8 linear system A * beta = b via Gaussian elimination with partial pivoting
fn solve_8x8(mut a: [[f64; 8]; 8], mut b: [f64; 8]) -> [f64; 8] {
    for i in 0..8 {
        let mut pivot = i;
        let mut max_val = a[i][i].abs();
        for r in (i + 1)..8 {
            if a[r][i].abs() > max_val {
                max_val = a[r][i].abs();
                pivot = r;
            }
        }
        if max_val < 1e-12 {
            continue;
        }
        if pivot != i {
            a.swap(i, pivot);
            b.swap(i, pivot);
        }
        let diag = a[i][i];
        for r in (i + 1)..8 {
            let factor = a[r][i] / diag;
            a[r][i] = 0.0;
            for c in (i + 1)..8 {
                a[r][c] -= factor * a[i][c];
            }
            b[r] -= factor * b[i];
        }
    }
    let mut x = [0.0f64; 8];
    for i in (0..8).rev() {
        let mut s = b[i];
        for c in (i + 1)..8 {
            s -= a[i][c] * x[c];
        }
        x[i] = if a[i][i].abs() > 1e-12 { s / a[i][i] } else { 0.0 };
    }
    x
}

#[derive(Clone, Copy)]
struct Candidate {
    jd: f64,
    loc_idx: usize,
    local_hour: f64,
    score: f64,
    guna36: f64,
    lagna_rashi: usize,
    moon_rashi: usize,
    moon_nak: usize,
    moon_pada: usize,
    nav_lagna: usize,
    kuja_code: u8, // 0=clean, 1=mutual balanced, 2=softened, 3=asymmetric
    feats: [f64; 7],
    age_gap: f64,
}

impl Candidate {
    fn empty() -> Self {
        Self {
            jd: 0.0,
            loc_idx: 0,
            local_hour: 12.0,
            score: -1.0,
            guna36: 0.0,
            lagna_rashi: 0,
            moon_rashi: 0,
            moon_nak: 0,
            moon_pada: 1,
            nav_lagna: 0,
            kuja_code: 0,
            feats: [0.0; 7],
            age_gap: 0.0,
        }
    }
}

fn predict_y(beta: &[f64; 8], feats: &[f64; 7]) -> f64 {
    let mut y = beta[0];
    for j in 0..7 {
        y += beta[j + 1] * feats[j];
    }
    clamp_f(y, 0.0, 100.0)
}

fn write_candidate(out: &mut [f64], base: usize, c: &Candidate, beta: &[f64; 8]) {
    out[base] = c.jd;
    out[base + 1] = c.loc_idx as f64;
    out[base + 2] = c.local_hour;
    out[base + 3] = c.score;
    out[base + 4] = predict_y(beta, &c.feats);
    out[base + 5] = c.guna36;
    out[base + 6] = c.lagna_rashi as f64;
    out[base + 7] = c.moon_rashi as f64;
    out[base + 8] = c.moon_nak as f64;
    out[base + 9] = c.moon_pada as f64;
    out[base + 10] = c.nav_lagna as f64;
    out[base + 11] = c.kuja_code as f64;
    for j in 0..7 {
        out[base + 12 + j] = c.feats[j];
    }
    out[base + 19] = c.age_gap;
}

#[derive(Clone)]
struct WindowBucket {
    peak: Candidate,
    good_count: u32,
    min_good_jd: f64,
    max_good_jd: f64,
    min_good_score: f64,
    max_good_score: f64,
    min_good_guna: f64,
    max_good_guna: f64,
    hour_hits: [u16; 12],
    loc_ids: [i32; 3],
    loc_scores: [f64; 3],
    lagna_mask: u16,
}

impl WindowBucket {
    fn new() -> Self {
        Self {
            peak: Candidate::empty(),
            good_count: 0,
            min_good_jd: f64::INFINITY,
            max_good_jd: f64::NEG_INFINITY,
            min_good_score: 100.0,
            max_good_score: 0.0,
            min_good_guna: 36.0,
            max_good_guna: 0.0,
            hour_hits: [0; 12],
            loc_ids: [-1, -1, -1],
            loc_scores: [-1.0, -1.0, -1.0],
            lagna_mask: 0,
        }
    }

    fn record(&mut self, cand: &Candidate) {
        if cand.score > self.peak.score {
            self.peak = *cand;
        }
        // Track top 3 distinct highest-scoring locations inside this temporal window
        let lid = cand.loc_idx as i32;
        let mut found = false;
        for k in 0..3 {
            if self.loc_ids[k] == lid {
                if cand.score > self.loc_scores[k] {
                    self.loc_scores[k] = cand.score;
                }
                found = true;
                break;
            }
        }
        if !found {
            let mut min_k = 0usize;
            for k in 1..3 {
                if self.loc_scores[k] < self.loc_scores[min_k] {
                    min_k = k;
                }
            }
            if cand.score > self.loc_scores[min_k] {
                self.loc_ids[min_k] = lid;
                self.loc_scores[min_k] = cand.score;
            }
        }

        // Accumulate high-affinity cohort band statistics (>= 78.0 or within 5 pts of window peak)
        if cand.score >= 78.0 || (self.peak.score >= 60.0 && cand.score >= self.peak.score - 5.0) {
            self.good_count += 1;
            if cand.jd < self.min_good_jd {
                self.min_good_jd = cand.jd;
            }
            if cand.jd > self.max_good_jd {
                self.max_good_jd = cand.jd;
            }
            if cand.score < self.min_good_score {
                self.min_good_score = cand.score;
            }
            if cand.score > self.max_good_score {
                self.max_good_score = cand.score;
            }
            if cand.guna36 < self.min_good_guna {
                self.min_good_guna = cand.guna36;
            }
            if cand.guna36 > self.max_good_guna {
                self.max_good_guna = cand.guna36;
            }
            let h_bin = ((cand.local_hour / 2.0).floor() as usize) % 12;
            self.hour_hits[h_bin] = self.hour_hits[h_bin].saturating_add(1);
            self.lagna_mask |= 1u16 << (cand.lagna_rashi % 12);
        }
    }

    fn best_time_band(&self) -> (f64, f64) {
        let mut best_b = ((self.peak.local_hour / 2.0).floor() as usize) % 12;
        let mut best_sum = 0u32;
        for b in 0..12 {
            let s = (self.hour_hits[b] as u32) + (self.hour_hits[(b + 1) % 12] as u32);
            if s > best_sum {
                best_sum = s;
                best_b = b;
            }
        }
        let h0 = (best_b * 2) as f64;
        let h1 = (((best_b + 2) % 12) * 2) as f64;
        (h0, if h1 == 0.0 { 24.0 } else { h1 })
    }

    fn sorted_top_locs(&self) -> [i32; 3] {
        let mut pairs = [
            (self.loc_ids[0], self.loc_scores[0]),
            (self.loc_ids[1], self.loc_scores[1]),
            (self.loc_ids[2], self.loc_scores[2]),
        ];
        pairs.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap_or(std::cmp::Ordering::Equal));
        [pairs[0].0, pairs[1].0, pairs[2].0]
    }
}

#[no_mangle]
pub extern "C" fn alloc_f64(len: usize) -> *mut f64 {
    let mut v: Vec<f64> = vec![0.0; len];
    let ptr = v.as_mut_ptr();
    std::mem::forget(v);
    ptr
}

#[no_mangle]
pub extern "C" fn free_f64(ptr: *mut f64, len: usize) {
    if !ptr.is_null() && len > 0 {
        unsafe {
            let _ = Vec::from_raw_parts(ptr, len, len);
        }
    }
}

#[no_mangle]
pub extern "C" fn run_spouse_search(
    cfg_ptr: *const f64,
    locs_ptr: *const f64,
    num_locs: usize,
    out_ptr: *mut f64,
) -> usize {
    if cfg_ptr.is_null() || locs_ptr.is_null() || out_ptr.is_null() || num_locs == 0 {
        return 0;
    }

    let cfg = unsafe { std::slice::from_raw_parts(cfg_ptr, 12) };
    let locs = unsafe { std::slice::from_raw_parts(locs_ptr, num_locs * 3) };
    let out = unsafe { std::slice::from_raw_parts_mut(out_ptr, 1600) };

    let user_jd = cfg[0];
    let user_lat = cfg[1];
    let user_lon = cfg[2];
    let ayan_offset = cfg[3];
    let start_jd = cfg[4];
    let end_jd = cfg[5].max(start_jd + 1.0);
    let day_step = cfg[6].max(0.5);
    let slots_per_day = (cfg[7].round() as usize).clamp(1, 24);
    let pref_gap_center = cfg[8];
    let gap_span = cfg[9].max(1.0);
    let max_top = (cfg[10].round() as usize).clamp(1, 10);

    let span_jd = (end_jd - start_jd).max(1.0);
    // Cluster timeline into meaningful ~14-to-35 day astrological cohort windows
    let num_buckets = ((span_jd / 22.0).ceil() as usize).clamp(10, 96);
    let mut buckets: Vec<WindowBucket> = (0..num_buckets).map(|_| WindowBucket::new()).collect();

    // 1. Precompute User A's natal chart
    let user_sky = compute_sky(user_jd, ayan_offset);
    let (user_lagna, user_nav_lagna) = compute_lagna_rashi_and_nav(&user_sky, user_lat, user_lon);
    let user_moon_rashi = user_sky.rashis[1];
    let user_moon_nak = user_sky.moon_nak;
    let user_moon_pada = user_sky.moon_pada;
    let user_jup_rashi = user_sky.rashis[4];
    let user_ven_rashi = user_sky.rashis[5];
    let user_mars_rashi = user_sky.rashis[2];
    let user_nav_ven = user_sky.navs[5];
    let user_nav_jup = user_sky.navs[4];
    let user_7th_rashi = (user_lagna + 6) % 12;
    let user_7th_lord = RASHI_LORD[user_7th_rashi];
    let user_7th_lord_rashi = user_sky.rashis[user_7th_lord];
    let (user_kuja, user_kuja_soft) =
        has_kuja_status(user_mars_rashi, user_moon_rashi, user_lagna, user_jup_rashi);

    // Precompute User A's Mahadasha lords at 5 adult checkpoint ages (24, 30, 36, 44, 52)
    let user_dashas: [usize; 5] = [
        dasha_lord_at_age(user_moon_nak, user_sky.moon_nak_frac, 24.0),
        dasha_lord_at_age(user_moon_nak, user_sky.moon_nak_frac, 30.0),
        dasha_lord_at_age(user_moon_nak, user_sky.moon_nak_frac, 36.0),
        dasha_lord_at_age(user_moon_nak, user_sky.moon_nak_frac, 44.0),
        dasha_lord_at_age(user_moon_nak, user_sky.moon_nak_frac, 52.0),
    ];

    // Total planned evaluations for clean stride-sampling scatter & average pool
    let total_days = ((end_jd - start_jd) / day_step).floor() as usize + 1;
    let est_total = (total_days * slots_per_day * num_locs).max(1);
    let scatter_stride = (est_total / 240).max(1);
    let avg_pool_stride = (est_total / 96).max(1);

    // Streaming OLS accumulators
    let mut xtx = [[0.0f64; 8]; 8];
    let mut xty = [0.0f64; 8];
    let mut count: usize = 0;
    let mut sum_y = 0.0f64;
    let mut sum_y2 = 0.0f64;
    let mut sum_guna = 0.0f64;
    let mut min_y = 100.0f64;
    let mut max_y = 0.0f64;
    let mut hist = [0u32; 20];

    let mut avg_pool: Vec<Candidate> = Vec::with_capacity(110);
    let mut scatter_raw: Vec<(f64, [f64; 7], f64, f64)> = Vec::with_capacity(248);

    let slot_hours = 24.0 / (slots_per_day as f64);

    // 2. Sweep time x local-hour x geographic locations
    // Planetary longitudes depend ONLY on UTC JD, so compute sky ONCE per timestamp!
    let mut day_idx = 0usize;
    loop {
        let base_jd = start_jd + (day_idx as f64) * day_step;
        if base_jd > end_jd + 1e-6 {
            break;
        }
        day_idx += 1;

        for slot in 0..slots_per_day {
            let utc_frac = ((slot as f64) + 0.5) / (slots_per_day as f64);
            let cand_jd = base_jd + utc_frac;
            let sky = compute_sky(cand_jd, ayan_offset);

            let m_rashi_b = sky.rashis[1];
            let m_nak_b = sky.moon_nak;
            let m_pada_b = sky.moon_pada;
            let jup_b = sky.rashis[4];
            let ven_b = sky.rashis[5];
            let mars_b = sky.rashis[2];
            let sat_b = sky.rashis[6];
            let nav_ven_b = sky.navs[5];
            let nav_jup_b = sky.navs[4];

            // Age gap in years: positive => partner is older; negative => partner is younger
            let age_gap = (user_jd - cand_jd) / SIDEREAL_YEAR;

            // --- Feature 1: Ashtakoota (36-pt ratio) ---
            let (guna36, bhakoot_ok, nadi_ok) = compute_ashtakoota_36(
                user_moon_rashi,
                user_moon_nak,
                user_moon_pada,
                m_rashi_b,
                m_nak_b,
                m_pada_b,
            );
            let x1 = clamp_f(guna36 / 36.0, 0.0, 1.0);

            // --- Feature 5 (part A): Moon-Venus & Jupiter-to-A blessings (independent of B's Lagna) ---
            let jup_b_in_a = imod(jup_b as i32 - user_lagna as i32, 12) + 1;
            let ven_b_to_moon_a = imod(ven_b as i32 - user_moon_rashi as i32, 12) + 1;
            let ven_a_to_moon_b = imod(user_ven_rashi as i32 - m_rashi_b as i32, 12) + 1;
            let sat_b_in_a = imod(sat_b as i32 - user_lagna as i32, 12) + 1;

            let f5_base = (if is_benefic_house(jup_b_in_a) { 0.34 } else { 0.14 })
                + (if is_harmonic_axis(ven_b_to_moon_a) { 0.24 } else { 0.09 })
                + (if is_harmonic_axis(ven_a_to_moon_b) { 0.18 } else { 0.07 })
                + (if matches!(sat_b_in_a, 3 | 6 | 10 | 11 | 7) { 0.08 } else { 0.03 });

            // --- Feature 6: Shani Sade Sati Cushioning & Vimshottari Dasha Synergy ---
            let moon_sep = imod(m_rashi_b as i32 - user_moon_rashi as i32, 12);
            let sade_sep = moon_sep.min(12 - moon_sep);
            // Adjacent or identical Moon signs cause simultaneous Sade Sati stress; 3..6 signs apart give mutual cushioning!
            let sade_cushion = if sade_sep >= 3 {
                0.56
            } else if sade_sep == 2 {
                0.38
            } else {
                0.14
            };
            let mut dasha_harmony = 0.0;
            for (ci, &u_age) in [24.0, 30.0, 36.0, 44.0, 52.0].iter().enumerate() {
                let b_age = clamp_f(u_age + age_gap, 1.0, 95.0);
                let b_lord = dasha_lord_at_age(m_nak_b, sky.moon_nak_frac, b_age);
                let rel = planet_relation(user_dashas[ci], b_lord);
                dasha_harmony += match rel {
                    0 | 1 => 1.0,
                    2 => 0.82,
                    3 => 0.62,
                    4 => 0.38,
                    _ => 0.22,
                };
            }
            dasha_harmony /= 5.0;
            // Subtle age-gap comfort centering inside user's selected range
            let gap_norm = ((age_gap - pref_gap_center) / gap_span).abs();
            let gap_comfort = clamp_f(1.0 - 0.22 * gap_norm * gap_norm, 0.72, 1.0);
            let x6 = clamp_f((sade_cushion + 0.44 * dasha_harmony) * gap_comfort, 0.0, 1.0);

            // Navamsha planetary alignment (independent of B's Lagna)
            let nav_ven_dist = imod(nav_ven_b as i32 - user_nav_ven as i32, 12) + 1;
            let nav_jup_dist = imod(nav_jup_b as i32 - user_nav_jup as i32, 12) + 1;
            let nav_planets = (if is_harmonic_axis(nav_ven_dist) { 0.32 } else { 0.12 })
                + (if is_harmonic_axis(nav_jup_dist) { 0.24 } else { 0.10 });

            // Now sweep geographic locations (instant: only 4 trig ops per location!)
            for loc_i in 0..num_locs {
                let lat = locs[loc_i * 3];
                let lon = locs[loc_i * 3 + 1];
                let tz = locs[loc_i * 3 + 2];

                let (lagna_b, nav_lagna_b) = compute_lagna_rashi_and_nav(&sky, lat, lon);
                let local_hour = fmod_pos(utc_frac * 24.0 + tz, 24.0);

                // --- Feature 2: Navamsha (D-9) Resonance ---
                let nav_lag_dist = imod(nav_lagna_b as i32 - user_nav_lagna as i32, 12) + 1;
                let nav_lag_score = if is_harmonic_axis(nav_lag_dist) {
                    0.44
                } else if nav_lag_dist == 3 || nav_lag_dist == 4 || nav_lag_dist == 10 {
                    0.30
                } else {
                    0.12
                };
                let x2 = clamp_f(nav_lag_score + nav_planets, 0.0, 1.0);

                // --- Feature 3: Kuja (Manglik) Balance ---
                let (kuja_b, kuja_b_soft) = has_kuja_status(mars_b, m_rashi_b, lagna_b, jup_b);
                let (x3, kuja_code) = if !user_kuja && !kuja_b {
                    (1.0, 0u8)
                } else if user_kuja && kuja_b {
                    (0.92, 1u8) // Classical mutual symmetry
                } else if (user_kuja && user_kuja_soft) || (kuja_b && kuja_b_soft) {
                    (0.76, 2u8) // Softened by dignity or Guru Drishti
                } else {
                    (0.32, 3u8) // Asymmetric Manglik intensity
                };

                // --- Feature 4: D-1 Lagna & Moon Geometry ---
                let lag_dist = imod(lagna_b as i32 - user_lagna as i32, 12) + 1;
                let moon_b_in_a = imod(m_rashi_b as i32 - user_lagna as i32, 12) + 1;
                let moon_a_in_b = imod(user_moon_rashi as i32 - lagna_b as i32, 12) + 1;
                let x4 = clamp_f(
                    (if is_harmonic_axis(lag_dist) { 0.45 } else if matches!(lag_dist, 3 | 4 | 10) { 0.30 } else { 0.12 })
                        + (if is_benefic_house(moon_b_in_a) { 0.28 } else { 0.11 })
                        + (if is_benefic_house(moon_a_in_b) { 0.27 } else { 0.10 }),
                    0.0,
                    1.0,
                );

                // --- Feature 5 (complete): Mutual Guru-Shukra Blessing ---
                let jup_a_in_b = imod(user_jup_rashi as i32 - lagna_b as i32, 12) + 1;
                let x5 = clamp_f(f5_base + if is_benefic_house(jup_a_in_b) { 0.16 } else { 0.05 }, 0.0, 1.0);

                // --- Feature 7: 7th-House & Local Rising Lagna Alignment ---
                let lag_b_to_7th_a = imod(lagna_b as i32 - user_7th_rashi as i32, 12) + 1;
                let b_7th_rashi = (lagna_b + 6) % 12;
                let b_7th_lord = RASHI_LORD[b_7th_rashi];
                let rel_7th = planet_relation(user_7th_lord, b_7th_lord);
                let l7_lord_dist = imod(sky.rashis[b_7th_lord] as i32 - user_7th_lord_rashi as i32, 12) + 1;
                let x7 = clamp_f(
                    (if is_harmonic_axis(lag_b_to_7th_a) { 0.40 } else { 0.15 })
                        + (match rel_7th { 0 | 1 => 0.34, 2 => 0.26, 3 => 0.18, _ => 0.08 })
                        + (if is_harmonic_axis(l7_lord_dist) { 0.26 } else { 0.10 }),
                    0.0,
                    1.0,
                );

                let feats = [x1, x2, x3, x4, x5, x6, x7];

                // Holistic Vedic Compatibility Score (0..100) with genuine astronomical interaction terms
                let linear_core = 34.0 * x1
                    + 15.0 * x2
                    + 12.0 * x3
                    + 11.0 * x4
                    + 11.0 * x5
                    + 9.0 * x6
                    + 8.0 * x7;

                // Non-linear classical synergies (e.g., high Guna + clean D-9 + clean Bhakoot/Nadi lift)
                let synergy = 5.5 * (x1 * x2)
                    + 3.2 * (x4 * x7)
                    + (if bhakoot_ok && nadi_ok && x1 >= 0.72 { 2.8 } else { 0.0 })
                    - (if !bhakoot_ok && !nadi_ok { 5.2 } else { 0.0 })
                    - (if kuja_code == 3 && x2 < 0.55 { 3.6 } else { 0.0 });

                let score = clamp_f(linear_core * 0.94 + synergy, 8.0, 99.4);

                // Accumulate exact streaming OLS normal equations (X^T X and X^T y)
                let xv = [1.0, x1, x2, x3, x4, x5, x6, x7];
                for r in 0..8 {
                    let xr = xv[r];
                    xty[r] += xr * score;
                    for c in r..8 {
                        xtx[r][c] += xr * xv[c];
                    }
                }

                sum_y += score;
                sum_y2 += score * score;
                sum_guna += guna36;
                if score < min_y {
                    min_y = score;
                }
                if score > max_y {
                    max_y = score;
                }
                let bin = ((score / 5.0).floor() as usize).min(19);
                hist[bin] += 1;

                // Record candidate inside its temporal cohort bucket
                let b_idx = (((cand_jd - start_jd) / span_jd) * (num_buckets as f64)).floor() as usize;
                let b_idx = b_idx.min(num_buckets - 1);
                let cand = Candidate {
                    jd: cand_jd,
                    loc_idx: loc_i,
                    local_hour,
                    score,
                    guna36,
                    lagna_rashi: lagna_b,
                    moon_rashi: m_rashi_b,
                    moon_nak: m_nak_b,
                    moon_pada: m_pada_b,
                    nav_lagna: nav_lagna_b,
                    kuja_code,
                    feats,
                    age_gap,
                };
                buckets[b_idx].record(&cand);

                // Subsample scatter points & average-baseline pool
                if count % scatter_stride == 0 && scatter_raw.len() < 240 {
                    scatter_raw.push((score, feats, guna36, age_gap));
                }
                if count % avg_pool_stride == 0 && avg_pool.len() < 100 {
                    avg_pool.push(cand);
                }

                count += 1;
            }
        }
    }

    if count == 0 {
        return 0;
    }

    // Symmetrize X^T X and add tiny ridge epsilon on feature slopes for numerical stability
    for r in 0..8 {
        for c in 0..r {
            xtx[r][c] = xtx[c][r];
        }
    }
    let mut reg_a = xtx;
    for j in 1..8 {
        reg_a[j][j] += 1e-5;
    }
    let beta = solve_8x8(reg_a, xty);

    // Exact population statistics & exact OLS goodness-of-fit (R^2, RMSE) via matrix identity
    let n_f = count as f64;
    let mean_y = sum_y / n_f;
    let var_y = ((sum_y2 / n_f) - mean_y * mean_y).max(0.0);
    let std_y = var_y.sqrt();

    let mut b_dot_xty = 0.0;
    let mut b_a_b = 0.0;
    for r in 0..8 {
        b_dot_xty += beta[r] * xty[r];
        let mut row_s = 0.0;
        for c in 0..8 {
            row_s += xtx[r][c] * beta[c];
        }
        b_a_b += beta[r] * row_s;
    }
    let sse = (sum_y2 - 2.0 * b_dot_xty + b_a_b).max(0.0);
    let sst = (sum_y2 - (sum_y * sum_y) / n_f).max(1e-9);
    let r_squared = clamp_f(1.0 - sse / sst, 0.0, 0.9999);
    let rmse = (sse / n_f).sqrt();

    let mut feat_mean = [0.0f64; 7];
    let mut feat_std = [0.0f64; 7];
    let mut std_beta = [0.0f64; 7];
    for j in 0..7 {
        let m = xtx[0][j + 1] / n_f;
        let v = (xtx[j + 1][j + 1] / n_f - m * m).max(0.0);
        let s = v.sqrt();
        feat_mean[j] = m;
        feat_std[j] = s;
        std_beta[j] = beta[j + 1] * s;
    }

    // Rank non-empty temporal cohort windows by peak harmony + cohort breadth
    let mut valid_buckets: Vec<WindowBucket> = buckets
        .into_iter()
        .filter(|b| b.peak.score > 0.0)
        .collect();
    valid_buckets.sort_by(|a, b| {
        b.peak
            .score
            .partial_cmp(&a.peak.score)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| b.good_count.cmp(&a.good_count))
    });
    if valid_buckets.len() > max_top {
        valid_buckets.truncate(max_top);
    }

    let pred_avg_y = predict_y(&beta, &feat_mean);
    let pred_best_y = if !valid_buckets.is_empty() {
        predict_y(&beta, &valid_buckets[0].peak.feats)
    } else {
        pred_avg_y
    };

    // Approximate p50 and p90 from 20-bin histogram
    let percentile_from_hist = |p: f64| -> f64 {
        let target = p * n_f;
        let mut acc = 0.0;
        for (i, &c) in hist.iter().enumerate() {
            let next = acc + (c as f64);
            if next >= target && c > 0 {
                let frac = (target - acc) / (c as f64);
                return (i as f64) * 5.0 + frac * 5.0;
            }
            acc = next;
        }
        mean_y
    };
    let p50 = percentile_from_hist(0.50);
    let p90 = percentile_from_hist(0.90);

    // Select representative Average-Baseline candidate closest to population mean_y
    let mut avg_cand = Candidate::empty();
    let mut best_avg_diff = f64::INFINITY;
    for c in &avg_pool {
        let d = (c.score - mean_y).abs();
        if d < best_avg_diff {
            best_avg_diff = d;
            avg_cand = *c;
        }
    }
    if avg_cand.score < 0.0 && !valid_buckets.is_empty() {
        avg_cand = valid_buckets[valid_buckets.len() - 1].peak;
    }

    // Write structured output buffer (1600 f64s)
    out[0] = n_f;
    out[1] = mean_y;
    out[2] = std_y;
    out[3] = min_y;
    out[4] = max_y;
    out[5] = r_squared;
    out[6] = rmse;
    out[7] = pred_best_y;
    out[8] = pred_avg_y;
    out[9] = valid_buckets.len() as f64;
    out[10] = scatter_raw.len() as f64;
    out[11] = sum_guna / n_f;
    out[12] = p90;
    out[13] = p50;
    out[14] = slot_hours;

    for i in 0..8 {
        out[32 + i] = beta[i];
    }
    for j in 0..7 {
        out[40 + j] = feat_mean[j];
        out[47 + j] = feat_std[j];
        out[54 + j] = std_beta[j];
    }
    for i in 0..20 {
        out[64 + i] = hist[i] as f64;
    }

    write_candidate(out, 84, &avg_cand, &beta);

    // Top 10 Cohort Windows (each 32 f64s starting at offset 104 -> ends at 424)
    for (i, wb) in valid_buckets.iter().enumerate() {
        let base = 104 + i * 32;
        write_candidate(out, base, &wb.peak, &beta);
        let (h0, h1) = wb.best_time_band();
        let top_locs = wb.sorted_top_locs();
        let min_jd = if wb.min_good_jd.is_finite() { wb.min_good_jd } else { (wb.peak.jd - 3.0).max(start_jd) };
        let max_jd = if wb.max_good_jd.is_finite() { wb.max_good_jd } else { (wb.peak.jd + 3.0).min(end_jd) };
        let lo_sc = if wb.min_good_score <= wb.peak.score { wb.min_good_score } else { (wb.peak.score - 4.0).max(min_y) };
        let hi_sc = wb.peak.score.max(wb.max_good_score);
        let lo_gu = if wb.min_good_guna <= wb.peak.guna36 { wb.min_good_guna } else { wb.peak.guna36 };
        let hi_gu = wb.peak.guna36.max(wb.max_good_guna);

        out[base + 20] = min_jd;
        out[base + 21] = max_jd;
        out[base + 22] = h0;
        out[base + 23] = h1;
        out[base + 24] = lo_sc;
        out[base + 25] = hi_sc;
        out[base + 26] = lo_gu;
        out[base + 27] = hi_gu;
        out[base + 28] = wb.good_count as f64;
        out[base + 29] = top_locs[1] as f64;
        out[base + 30] = top_locs[2] as f64;
        out[base + 31] = wb.lagna_mask as f64;
    }

    // 240 Scatter Points starting at offset 424 -> ends at 1384
    for (i, &(ay, ref f, g36, ag)) in scatter_raw.iter().enumerate() {
        let base = 424 + i * 4;
        out[base] = ay;
        out[base + 1] = predict_y(&beta, f);
        out[base + 2] = g36;
        out[base + 3] = ag;
    }

    count
}
