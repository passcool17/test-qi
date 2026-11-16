// Illustrations SVG faites main pour l'app (thème « observatoire de l'esprit »).
const stars = (n, seed, w, h, cls = 'tw') => {
  let a = seed, s = '';
  const r = () => ((a = (a * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < n; i++) {
    const x = (r() * w).toFixed(1), y = (r() * h).toFixed(1), rr = (0.5 + r() * 1.3).toFixed(2);
    s += `<circle class="${cls}" style="--d:${(r() * 4).toFixed(2)}s" cx="${x}" cy="${y}" r="${rr}" fill="#fff6df"/>`;
  }
  return s;
};

const frame = (id, inner, label) => `<svg class="art" viewBox="0 0 320 220" role="img" aria-label="${label}">
  <defs>
    <radialGradient id="${id}sky" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#263f6e"/><stop offset=".55" stop-color="#14254a"/><stop offset="1" stop-color="#0b1529"/></radialGradient>
    <linearGradient id="${id}brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dca3"/><stop offset=".5" stop-color="#d9a95b"/><stop offset="1" stop-color="#8a6230"/></linearGradient>
    <radialGradient id="${id}glow"><stop offset="0" stop-color="#ffe9b8" stop-opacity=".95"/><stop offset=".35" stop-color="#f1cf8a" stop-opacity=".35"/><stop offset="1" stop-color="#f1cf8a" stop-opacity="0"/></radialGradient>
    <clipPath id="${id}clip"><rect width="320" height="220" rx="22"/></clipPath>
  </defs>
  <g clip-path="url(#${id}clip)"><rect width="320" height="220" fill="url(#${id}sky)"/>${stars(38, id.charCodeAt(0) * 97 + 11, 320, 150)}${inner}</g>
  <rect x=".75" y=".75" width="318.5" height="218.5" rx="21.5" fill="none" stroke="#d9a95b" stroke-opacity=".35" stroke-width="1.5"/>
</svg>`;

export const ART = {
  home: () => frame('h', `
    <circle cx="252" cy="52" r="24" fill="#f6e7c4"/><circle cx="262" cy="46" r="22" fill="#1b3160"/>
    <g class="const" stroke="#f1cf8a" stroke-opacity=".5" stroke-width="1" fill="#ffe9b8">
      <path d="M38 40L72 28L104 46L92 78L60 70Z" fill="none"/><circle cx="38" cy="40" r="2.2"/><circle cx="72" cy="28" r="2.6"/><circle cx="104" cy="46" r="2.2"/><circle cx="92" cy="78" r="2"/><circle cx="60" cy="70" r="2.4"/>
    </g>
    <path class="meteor" d="M140 20l-46 24" stroke="url(#hglow)" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M0 180Q60 150 120 168T240 160T320 170V220H0Z" fill="#0f1d38"/>
    <path d="M0 196Q80 176 160 190T320 186V220H0Z" fill="#0a1426"/>
    <g transform="translate(150 96)">
      <rect x="-46" y="44" width="92" height="56" rx="4" fill="#1a2b4f" stroke="#d9a95b" stroke-opacity=".5"/>
      <path d="M-50 46A50 50 0 0 1 50 46Z" fill="url(#hbrass)"/>
      <path d="M-50 46A50 50 0 0 1 50 46" fill="none" stroke="#fff3d6" stroke-opacity=".4" stroke-width="1.5"/>
      <path d="M-6 -3L6 -3L9 46L-9 46Z" fill="#0c1730"/>
      <g class="scope"><rect x="-6" y="-46" width="12" height="52" rx="5" fill="#c99a52" stroke="#f6dca3" stroke-width="1" transform="rotate(28)"/><circle cx="-23" cy="-38" r="9" fill="url(#hglow)"/></g>
      <rect x="-12" y="64" width="24" height="36" rx="12" fill="#f1cf8a" fill-opacity=".85"/><rect x="-32" y="58" width="10" height="12" rx="2" fill="#f1cf8a" fill-opacity=".55"/><rect x="22" y="58" width="10" height="12" rx="2" fill="#f1cf8a" fill-opacity=".55"/>
    </g>
    <circle cx="150" cy="186" r="70" fill="url(#hglow)" opacity=".25"/>`, 'Un observatoire sous un ciel étoilé'),

  matrices: () => frame('m', `
    <circle cx="160" cy="108" r="88" fill="none" stroke="#d9a95b" stroke-opacity=".3" stroke-dasharray="2 6" class="spin-slow"/>
    <g transform="translate(103 52)">
      ${[0, 1, 2].map((r) => [0, 1, 2].map((c) => {
        const x = c * 40, y = r * 40;
        if (r === 2 && c === 2) return `<rect x="${x}" y="${y}" width="34" height="34" rx="7" fill="#f1cf8a" fill-opacity=".12" stroke="#f1cf8a" stroke-width="1.8" class="pulse"/><text x="${x + 17}" y="${y + 24}" text-anchor="middle" font-size="20" font-family="Georgia,serif" fill="#f6dca3">?</text>`;
        const n = 1 + ((r + c) % 3);
        let dots = '';
        for (let k = 0; k < n; k++) dots += `<circle cx="${x + 9 + k * 8}" cy="${y + 17}" r="${3 + r}" fill="${['#7fdccf', '#f1cf8a', '#f2a28c'][c]}"/>`;
        return `<rect x="${x}" y="${y}" width="34" height="34" rx="7" fill="#0f1e3b" stroke="#d9a95b" stroke-opacity=".45"/>${dots}`;
      }).join('')).join('')}
    </g>`, 'Une grille de neuf cases avec une case manquante'),

  suites: () => frame('s', `
    <ellipse cx="160" cy="130" rx="140" ry="44" fill="none" stroke="#d9a95b" stroke-opacity=".4"/>
    <circle cx="160" cy="130" r="20" fill="url(#sglow)"/><circle cx="160" cy="130" r="9" fill="#ffe9b8"/>
    ${[[40, 118, 7, '2'], [92, 166, 10, '4'], [214, 170, 13, '8'], [282, 124, 16, '?']].map(([x, y, r, t], i) => `
      <g class="float" style="--d:${i * 0.6}s"><circle cx="${x}" cy="${y}" r="${r}" fill="${i === 3 ? 'url(#sbrass)' : '#2c4a80'}" stroke="#f6dca3" stroke-opacity=".6"/>
      <text x="${x}" y="${y - r - 8}" text-anchor="middle" font-size="16" font-family="Georgia,serif" fill="#f6dca3">${t}</text></g>`).join('')}`, 'Des planètes de plus en plus grandes en orbite, avec des nombres'),

  rotation: () => frame('r', `
    <g transform="translate(160 112)">
      <circle r="78" fill="none" stroke="url(#rbrass)" stroke-width="3"/><circle r="64" fill="none" stroke="#d9a95b" stroke-opacity=".35"/>
      ${Array.from({ length: 24 }, (_, i) => `<path d="M0 -78V${i % 6 ? -72 : -66}" stroke="#f1cf8a" stroke-opacity=".7" transform="rotate(${i * 15})"/>`).join('')}
      <g class="spin"><g fill="url(#rbrass)" stroke="#fff3d6" stroke-opacity=".5"><rect x="-30" y="-30" width="20" height="20" rx="3"/><rect x="-10" y="-30" width="20" height="20" rx="3"/><rect x="10" y="-30" width="20" height="20" rx="3"/><rect x="10" y="-10" width="20" height="20" rx="3"/></g></g>
      <g opacity=".35" transform="scale(-1 1)"><g fill="none" stroke="#7fdccf" stroke-dasharray="3 3"><rect x="-30" y="12" width="20" height="20" rx="3"/><rect x="-10" y="12" width="20" height="20" rx="3"/><rect x="10" y="12" width="20" height="20" rx="3"/><rect x="10" y="32" width="20" height="20" rx="3"/></g></g>
    </g>`, 'Un astrolabe avec une pièce qui tourne'),

  memoire: () => frame('e', `
    <path d="M44 150L96 96L150 128L206 70L270 112" fill="none" stroke="#f1cf8a" stroke-opacity=".5" stroke-dasharray="4 5"/>
    ${[[44, 150, '3'], [96, 96, '7'], [150, 128, '1'], [206, 70, '9'], [270, 112, '?']].map(([x, y, t], i) => `
      <g class="seq" style="--d:${i * 0.5}s"><circle cx="${x}" cy="${y}" r="24" fill="url(#eglow)"/><circle cx="${x}" cy="${y}" r="15" fill="#13264a" stroke="#f1cf8a"/>
      <text x="${x}" y="${y + 6}" text-anchor="middle" font-size="17" font-family="Georgia,serif" fill="#fff3d6">${t}</text></g>`).join('')}`, 'Une constellation de chiffres qui s’allument l’un après l’autre'),

  symboles: () => frame('y', `
    <g transform="translate(40 52)">
      <path d="M0 8Q0 0 8 0H232Q240 0 240 8V112Q240 120 232 120H8Q0 120 0 112Z" fill="#e9d6ad" opacity=".93"/>
      <path d="M0 8Q0 0 8 0H232Q240 0 240 8V112Q240 120 232 120H8Q0 120 0 112Z" fill="none" stroke="#8a6230" stroke-width="2"/>
      ${['M8 32L20 8L32 32', 'M8 8L32 32M32 8L8 32', 'M11 7V32H31', 'M20 5L35 20L20 35L5 20Z', 'M8 9H32L8 31H32', 'M8 32Q20 0 32 32'].map((d, i) => `<g transform="translate(${18 + (i % 3) * 74} ${14 + Math.floor(i / 3) * 52}) scale(1.05)"><path d="${d}" fill="none" stroke="#3b2a14" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}
    </g>
    <g class="lens"><circle cx="188" cy="104" r="34" fill="#f1cf8a" fill-opacity=".14" stroke="url(#ybrass)" stroke-width="6"/><path d="M212 128L240 156" stroke="url(#ybrass)" stroke-width="9" stroke-linecap="round"/></g>`, 'Un parchemin de symboles et une loupe'),

  reflexes: () => frame('x', `
    <circle cx="160" cy="110" r="52" fill="none" stroke="#f1cf8a" stroke-opacity=".5" class="ring"/>
    <circle cx="160" cy="110" r="34" fill="none" stroke="#f1cf8a" stroke-opacity=".7" class="ring" style="--d:.6s"/>
    <circle cx="160" cy="110" r="22" fill="url(#xglow)"/><circle cx="160" cy="110" r="8" fill="#fff3d6"/>
    <path class="comet" d="M40 40L130 92" stroke="#7fdccf" stroke-width="3" stroke-linecap="round" stroke-opacity=".8"/>
    <circle class="comet" cx="132" cy="93" r="5" fill="#dff9f5"/>`, 'Une étoile filante vers une cible lumineuse'),

  result: () => frame('z', `
    <circle cx="236" cy="62" r="40" fill="url(#zglow)"/><circle cx="236" cy="62" r="10" fill="#fff6df"/>
    ${Array.from({ length: 8 }, (_, i) => `<path d="M236 ${36}V${22}" stroke="#ffe9b8" stroke-width="2" stroke-linecap="round" transform="rotate(${i * 45} 236 62)" class="ray"/>`).join('')}
    <path d="M0 190Q90 166 180 184T320 178V220H0Z" fill="#0a1426"/>
    <g transform="translate(110 176)"><path d="M0 0L-26 40M0 0L26 40M0 0V42" stroke="#8a6230" stroke-width="3"/>
      <g transform="rotate(-32)"><rect x="-14" y="-12" width="96" height="22" rx="9" fill="url(#zbrass)" stroke="#fff3d6" stroke-opacity=".5"/><rect x="74" y="-15" width="14" height="28" rx="4" fill="#c99a52"/></g></g>`, 'Un télescope pointé vers une étoile brillante'),
};
