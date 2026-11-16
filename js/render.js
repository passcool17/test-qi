// Rendu SVG des items (chaînes pures, testables sous Node).
import { GLYPHS } from './gen.js';

export const MCOL = ['#f1cf8a', '#7fdccf', '#f2a28c'];
const POS = { 1: [[40, 40, 20]], 2: [[23, 40, 13], [57, 40, 13]], 3: [[40, 23, 12], [22, 56, 12], [58, 56, 12]], 4: [[24, 24, 11.5], [56, 24, 11.5], [24, 56, 11.5], [56, 56, 11.5]] };
const LN = ['M8 40H72', 'M40 8V72', 'M13 13L67 67', 'M67 13L13 67'];

function shp(s, x, y, r, rot, fill, ci) {
  const col = MCOL[ci];
  const f = fill === 2 ? col : fill === 1 ? `url(#hatch${ci})` : 'none';
  const a = `fill="${f}" stroke="${col}" stroke-width="2.6" stroke-linejoin="round"${fill === 2 ? ' fill-opacity=".9"' : ''}`;
  if (!s) return `<circle cx="${x}" cy="${y}" r="${(r * 0.92).toFixed(2)}" ${a}/>`;
  const rr = s === 3 ? r * 1.15 : r, p = [];
  for (let i = 0; i < s; i++) {
    const g = ((-90 + rot + (i * 360) / s) * Math.PI) / 180;
    p.push(`${(x + rr * Math.cos(g)).toFixed(2)},${(y + rr * Math.sin(g)).toFixed(2)}`);
  }
  return `<polygon points="${p.join(' ')}" ${a}/>`;
}

export function cellSVG(c, label = '') {
  let s = `<svg viewBox="0 0 80 80" aria-hidden="true" focusable="false">`;
  for (let b = 0; b < 4; b++) if ((c.lines >> b) & 1) s += `<path d="${LN[b]}" stroke="#c9d4ee" stroke-opacity=".75" stroke-width="2.2" stroke-linecap="round"/>`;
  for (const [x, y, r] of POS[c.count]) s += shp(c.shape, x, y, r, c.rot * 45, c.fill, c.color);
  return s + `</svg>${label}`;
}

/* Polyomino « en relief » : dalle sombre décalée + face supérieure éclairée. */
export function polySVG(cells, angle, size = 120) {
  const cx = cells.reduce((s, c) => s + c[0], 0) / cells.length + 0.5;
  const cy = cells.reduce((s, c) => s + c[1], 0) / cells.length + 0.5;
  const span = Math.max(...cells.map((c) => Math.hypot(c[0] + 0.5 - cx, c[1] + 0.5 - cy))) + 0.75;
  const u = 44 / span; // unité en px (viewBox 100)
  const rects = cells.map(([x, y]) => `<rect x="${((x - cx) * u).toFixed(2)}" y="${((y - cy) * u).toFixed(2)}" width="${u.toFixed(2)}" height="${u.toFixed(2)}" rx="${(u * 0.12).toFixed(2)}"/>`).join('');
  const d = (u * 0.16).toFixed(2);
  return `<svg viewBox="-50 -50 100 100" width="${size}" height="${size}" aria-hidden="true" focusable="false">
    <g transform="rotate(${angle})">
      <g transform="translate(${d} ${d})" fill="#0a1222" stroke="#0a1222" stroke-width="${d}">${rects}</g>
      <g fill="url(#slab)" stroke="#f6dca3" stroke-opacity=".55" stroke-width="1.2">${rects}</g>
    </g></svg>`;
}

export function glyphSVG(i, size = 40) {
  return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" aria-hidden="true" focusable="false"><path d="${GLYPHS[i]}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
