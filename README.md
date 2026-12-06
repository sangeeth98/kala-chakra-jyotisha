# Kala-Chakra · Jyotisha Observatory

**Live Web App:** [https://sangeeth98.github.io/kala-chakra-jyotisha/](https://sangeeth98.github.io/kala-chakra-jyotisha/)

A deterministic, zero-backend **Indian Astrology (*Jyotisha*) Observatory** engineered for mobile browsers, iPads, Android tablets, and desktop screens. Enter any name, birth date, exact birth time, and search any Indian district, town, or global city — or drop a pin directly on the interactive map — to explore how life unfolds across 100 years.

---

## Key Features

### 1. Instant Birth Profile, District Search & Interactive Map Picker
- Built-in **160+ Indian districts & global cities** offline gazetteer plus live **OpenStreetMap Nominatim** district/town lookup and reverse geocoding.
- Interactive **Canvas Slippy-Tile Map** with touch/mouse pan, zoom, India (`IN`) & World presets, and instant tap-to-pin coordinate & timezone estimation (with crisp vector coastline fallback when offline).

### 2. Dual-Mode Experience: Gamified 3D Cockpit (Laptop & iPad) + Mobile-First Layout
- **Laptop & iPad (`>= 768px`)**: Opens directly into a full-viewport **Gamified 3D Observatory Cockpit** featuring a 60 FPS interactive 3D perspective **Kala-Chakra Celestial Orrery** (zero glass dome, zero CAD cutaway — pure luminous 3D astrolabe with non-reversed orbit/pan/zoom, Saturn's tilted 3D rings, 3D extruded Bindu crystal towers, dynamic orbital trails during era warps, selective curved 3D Drishti light arcs, and clickable 3D planet spheres).
  - **Floating Expandable HUD Wings**: Live animated RPG-style **Life-Force Telemetry Gauges** (*Artha, Dharma, Kama, Moksha, Vitality*), **Active Turning Point Quest Tracker** (`◀ Prev` / `Next ▶` warp), interactive **Mini-Kundali Matrix**, and **Selected Graha Inspector** (with `◫ Zen` mode to hide side panels and `✦ Cosmos` / `☀ Studio` theme toggle).
  - **1-Click Period & Time Warp Deck**: Toggle instantaneously between **Mahadasha Eras**, **Sub-Periods (Antardashas)**, and **Turning Points**, or click glowing milestone diamonds on the timeline scrubber to smoothly warp time across the 3D sky.
  - **Frosted-Glass Analysis Overlays**: Open **Timeline & Events**, **Vedic Calendar**, **Dashas & Tune**, or secondary **Partner / Spouse** right over the living 3D stage while keeping the bottom Period Warp Deck active underneath (plus a 1-click `⊞ Reader` mode switch).
- **Mobile Phones (`< 768px`)**: Automatically presents a streamlined, touch-first mobile layout with a Retina SVG Kala-Chakra sky wheel, Kundali switcher (`North D-1`, `South`, `D-9`, `D-10`, `Gochara`), compact sticky time ribbon, and bottom tab navigation.

### 3. Global Fluid Time Ribbon & Multi-Scale Life Timeline
- Scrub smoothly across ages `0–100y` from any view with `Play/Pause`, variable speeds (`1 wk/s` up to `2.5 yr/s`), fine steps (`±1Y`, `±1M`, `±1D`), exact date jump, `Birth`, and `Today`.
- Multi-scale horizon graph (`Full Life 0–100y`, `Active Mahadasha`, `Decade ±5y`, `1 Year Monthly`) with direct touch/mouse scrubbing and toggleable 5 life dimensions (**Artha / Career**, **Dharma / Purpose**, **Kama / Love**, **Moksha / Peace**, **Vitality / Health**).
- **Detailed Life-Changing Event Dossiers**: Replaces generic astrology summaries with astronomically transparent proofs — **Classical Double Transits** (simultaneous Guru + Shani house activation), **3-Phase Shani Sade Sati**, **Mahadasha transitions**, **Planetary Returns**, **Functional Lordship per Lagna**, **D-9 / D-10 confirmation**, actionable guidance, and a **Personal Life Milestone** logger (saved locally in your browser).

### 4. Personalized Monthly Vedic Almanac (Calendar View)
- Color-coded monthly calendar tailored to your **Birth Moon Nakshatra**: daily **Tithi** (including New/Full Moon), **Moon Nakshatra**, 9-fold **Tarabala** (*Janma, Sampat, Vipat, Kshema, Pratyak, Sadhak, Vadha, Mitra, Parama Mitra*), **Chandrashtama (8th-Moon caution)** alerts, **Planetary Sign Ingresses**, and **Dasha shifts**.

### 5. Vimshottari Dashas & Live Calculation Dimensions
- Proportional 120-year **Mahadasha** bar and full **Antardasha (Bhukti)** breakdown with functional roles, calendar dates, and one-click sky inspection.
- Modify core dimensions live: switch **Ayanamsha** (*Lahiri / Chitrapaksha*, *Krishnamurti KP*, *B.V. Raman*, *True Chitra*), toggle **House System** (*Whole Sign* vs *Equal Bhava*), and adjust the 5 **Composite Life-Flow weights**.

### 6. Secondary Partner / Spouse Analysis & Joint Life Unfolding
- Dedicated secondary **Partner / Spouse** view supporting full partner birth entry & map selection.
- Classical **36-Point Ashtakoota Guna Milan** across all 8 Kootas (*Varna, Vashya, Tara, Yoni, Graha Maitri, Gana, Bhakoot, Nadi*) with classical cancellations, **Kuja (Manglik) Balance Check**, **Mutual Planetary Synastry**, **Navamsha (D-9) Longevity**, side-by-side Dual Kundalis, and a **Calendar-Aligned Joint Life-Unfolding Curve** highlighting **Golden Expansion Years** and **Mutual Karmic Cushioning** windows.

### 7. Built-In `? Guide & Terms` Glossary
- Searchable plain-English field guide explaining every Sanskrit term, chart division, transit rule, and dashboard control for newcomers to *Jyotisha*.

---

## Local Development & Static Build

```bash
npm install
npm run dev      # Builds dist/ and serves http://127.0.0.1:4173
npm run build    # Produces static deployable bundle in dist/
```

All calculations run **100% client-side in your browser** (no servers, no tracking, no personal birth data sent to external APIs). Saved birth profiles and personal milestones remain strictly in `localStorage`.

---

## Deployment (GitHub Pages)

This repository includes [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which automatically installs dependencies, runs `npm run build`, and deploys `./dist` to GitHub Pages on every push to `main`.
