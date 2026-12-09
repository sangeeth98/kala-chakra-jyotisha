// Single Source of Truth for Browser-Safe Keyboard Shortcuts
// All shortcuts use plain keys (ignored when Ctrl/Meta/Alt is held or inside inputs/dialogs)
// so standard browser shortcuts (Ctrl+1..9, Ctrl+R, Ctrl+T, Ctrl+P, Ctrl+F) are never overridden.

export const SHORTCUT_GROUPS = [
  {
    title: 'Navigation & Views',
    items: [
      {keys: ['1'], label: '3D Stage / Observatory'},
      {keys: ['2'], label: 'Timeline & Turning Points'},
      {keys: ['3'], label: 'Vedic Calendar Almanac'},
      {keys: ['4'], label: 'Vimshottari Dashas & Dimensions'},
      {keys: ['5'], label: 'Partner & Joint Life Analysis'},
      {keys: ['6'], label: 'Full-Screen Collective Rashi × Nakshatra × Dasha Matrix'},
      {keys: ['Esc'], label: 'Close drawer or exit full-screen matrix'},
    ],
  },
  {
    title: '3D Orrery Camera & Layers',
    items: [
      {keys: ['V'], label: 'Cycle 3D camera (3D → Top → Edge)'},
      {keys: ['F'], label: 'Focus 3D camera on selected Graha'},
      {keys: ['R'], label: 'Reset 360° camera orientation & zoom'},
      {keys: ['+', '-'], label: 'Zoom 3D astrolabe in / out'},
      {keys: ['N'], label: 'Toggle Natal birth anchors'},
      {keys: ['D'], label: 'Toggle Drishti aspect arcs'},
      {keys: ['B'], label: 'Toggle Ashtakavarga Bindu towers'},
      {keys: ['T'], label: 'Toggle planetary motion trails'},
      {keys: ['L'], label: 'Toggle Lagna East vs Aries Top'},
    ],
  },
  {
    title: 'Kundali Matrix & Grahas',
    items: [
      {keys: ['K'], label: 'Cycle Kundali chart (D-1 → South → D-9 → D-10 → Now)'},
      {keys: ['[', ']'], label: 'Select previous / next Graha (Surya → Ketu)'},
      {keys: ['G'], label: 'Cycle to next Graha (Shift+G for previous)'},
    ],
  },
  {
    title: 'Chronometer & Time Flow',
    items: [
      {keys: ['Space'], label: 'Play / Pause time flow'},
      {keys: ['←', '→'], label: 'Step ±1 month (Shift + Arrow: ±1 year)'},
      {keys: ['S'], label: 'Cycle playback speed'},
      {keys: ['O'], label: 'Jump to Birth (Origin)'},
      {keys: ['J'], label: 'Jump to Today'},
    ],
  },
  {
    title: 'Profiles & Workspace',
    items: [
      {keys: ['P'], label: 'Open Profile Manager (Shift+P cycles profile)'},
      {keys: ['Y'], label: 'Open Today’s Pulse & Ask AI'},
      {keys: ['H'], label: 'Toggle Zen mode (hide/show HUD wings)'},
      {keys: ['M'], label: 'Cycle Theme (Auto / Dark / Light)'},
      {keys: ['W'], label: 'Open Language Switcher (18 languages)'},
      {keys: ['?'], label: 'Open Field Guide, Glossary & Shortcuts'},
    ],
  },
];
