// Générateurs d'items. Matrices et suites adaptées de NeuroMap (MIT, maxmila0219-alt),
// réécrites avec une graine. Aucun item n'est copié d'un test publié.

/* ---------- 1. Matrices 3x3 (règles d'après Carpenter, Just & Shell, 1990) ---------- */
export const SIDES = [0, 3, 4, 5, 6]; // 0 = cercle
export const DOM = { count: [1, 2, 3, 4], shape: SIDES, fill: [0, 1, 2] };

/** Clé visuelle : deux cases avec la même clé se dessinent à l'identique.
 * La rotation est ramenée à la symétrie de la forme (cercle : aucune ; polygone à n côtés : modulo 360/n). */
export function visualKey(c) {
  const rot = c.shape === 0 ? 0 : ((c.rot * 45) % (360 / c.shape) + 360 / c.shape) % (360 / c.shape);
  return `${c.shape}|${c.count}|${c.fill}|${c.color}|${c.lines}|${rot}`;
}

export function genMatrix(rng, level) {
  const { R, ri, pick, shuffle } = rng;
  const nVar = [1, 1, 2, 2, 3, 2, 2, 3][level - 1];
  const lines = level >= 6;
  for (let tr = 0; tr < 400; tr++) {
    const pool = level === 1 ? ['count', 'shape'] : ['count', 'shape', 'fill', 'rot'];
    const vars = shuffle(pool).slice(0, nVar);
    if (vars.includes('rot') && vars.includes('shape')) continue;
    const base = { shape: pick(SIDES), count: 1 + ri(3), fill: ri(3), color: ri(3), rot: 0, lines: 0 };
    if (vars.includes('rot')) base.shape = pick([3, 5]);
    if (lines) base.count = 1 + ri(2);
    const g = [0, 1, 2].map(() => [0, 1, 2].map(() => ({ ...base })));
    const rules = {};
    for (const a of vars) {
      if (a === 'count' && level >= 4 && R() < 0.4) {
        const pairs = shuffle([[1, 1], [1, 2], [2, 1], [1, 3], [3, 1], [2, 2]]).slice(0, 3);
        for (let r = 0; r < 3; r++) {
          g[r][0].count = pairs[r][0];
          g[r][1].count = pairs[r][1];
          g[r][2].count = pairs[r][0] + pairs[r][1];
        }
        rules.count = { kind: 'add' };
        continue;
      }
      const kind = a === 'rot' ? 'prog' : R() < 0.5 ? 'prog' : 'dist';
      if (kind === 'prog') {
        let step, bases;
        if (a === 'count') { step = pick([1, -1]); bases = [0, 1, 2].map(() => (step > 0 ? 1 + ri(2) : 3 + ri(2))); }
        else if (a === 'shape') { step = 1; bases = [0, 1, 2].map(() => 3 + ri(2)); }
        else if (a === 'fill') { step = pick([1, -1]); bases = [0, 1, 2].map(() => (step > 0 ? 0 : 2)); }
        else { step = pick([1, -1]); bases = [0, 1, 2].map(() => ri(8)); }
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 3; c++)
            g[r][c][a] = a === 'rot' ? (((bases[r] + step * c) % 8) + 8) % 8 : bases[r] + step * c;
        rules[a] = { kind, step };
      } else {
        const vals = shuffle(DOM[a]).slice(0, 3);
        const s = 1 + ri(2);
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) g[r][c][a] = vals[(c + r * s) % 3];
        rules[a] = { kind, vals };
      }
    }
    if (lines) {
      for (let r = 0; r < 3; r++) {
        let m1, m2;
        do { m1 = 1 + ri(15); m2 = 1 + ri(15); } while (m1 === m2 || (m1 ^ m2) === 0);
        g[r][0].lines = m1; g[r][1].lines = m2; g[r][2].lines = m1 ^ m2;
      }
      rules.lines = { kind: 'xor' };
    }
    const ans = g[2][2];
    const alt = (a) => {
      const v = ans[a], ru = rules[a];
      if (a === 'lines') return v ^ (1 << ri(4));
      if (a === 'rot') return (((v - (ru ? ru.step : 1)) % 8) + 8) % 8;
      if (ru && ru.kind === 'add') return pick([1, 2, 3, 4].filter((x) => x !== v && Math.abs(x - v) <= 2));
      if (ru && ru.kind === 'prog') { const w = v - ru.step; if (DOM[a].includes(w) && w !== v) return w; }
      if (ru && ru.kind === 'dist') return pick(ru.vals.filter((x) => x !== v));
      return pick(DOM[a].filter((x) => x !== v));
    };
    const keys = shuffle([...vars, ...(lines ? ['lines'] : [])]);
    for (const a of shuffle(['shape', 'count', 'fill'])) if (keys.length < 3 && !keys.includes(a)) keys.push(a);
    const k3 = keys.slice(0, 3);
    const alts = k3.map(alt);
    if (alts.some((x, j) => x === undefined || x === ans[k3[j]])) continue;
    // Options = combinaisons équilibrées des bonnes et mauvaises valeurs (pas de « vote majoritaire »).
    const opts = [0, ...shuffle([1, 2, 3, 4, 5, 6, 7]).slice(0, 5)].map((m) => {
      const o = { ...ans };
      k3.forEach((a, j) => { if ((m >> j) & 1) o[a] = alts[j]; });
      return o;
    });
    // Six choix visuellement distincts (la bonne réponse comprise), sinon on régénère.
    if (new Set(opts.map(visualKey)).size !== 6) continue;
    const order = shuffle([0, 1, 2, 3, 4, 5]);
    return { g, rules, opts: order.map((i) => opts[i]), ans: order.indexOf(0), level };
  }
  return genMatrix(rng, 1);
}

/* ---------- 2. Suites de nombres ---------- */
export function genSeries(rng, level) {
  const { ri, pick, shuffle } = rng;
  const mk = (f) => Array.from({ length: 7 }, (_, i) => f(i));
  const rec = (a, f) => { const s = [a]; for (let i = 1; i < 7; i++) s.push(f(s[i - 1], i)); return s; };
  const G = [
    () => { const a = 1 + ri(20), d = 2 + ri(8); return mk((i) => a + d * i); },
    () => pick([() => { const a = 60 + ri(40), d = 3 + ri(7); return mk((i) => a - d * i); }, () => { const a = 1 + ri(4); return mk((i) => a * 2 ** i); }])(),
    () => pick([() => { const k = 1 + ri(6); return mk((i) => (i + k) ** 2); }, () => { const a = 1 + ri(3); return mk((i) => a * 3 ** i); }, () => { const a = 2 + ri(10), d = 1 + ri(4); return mk((i) => a + d * i + (i * (i - 1)) / 2); }])(),
    () => pick([() => { const a = 1 + ri(9), b = 30 + ri(30), d1 = 2 + ri(4), d2 = 1 + ri(3); return mk((i) => (i % 2 ? b - d2 * ((i - 1) / 2) : a + d1 * (i / 2))); }, () => { const d = 2 + ri(4); return rec(2 + ri(5), (x, i) => (i % 2 ? x + d : x * 2)); }])(),
    () => pick([() => { const c = pick([1, -1, 3]); return rec(c === -1 ? 2 + ri(4) : 1 + ri(5), (x) => x * 2 + c); }, () => { const a = 1 + ri(20), d = 1 + ri(3); return mk((i) => a + d * (2 ** i - 1)); }])(),
    () => pick([() => { const a = 1 + ri(5), s = [a, a + 1 + ri(5)]; while (s.length < 7) s.push(s[s.length - 1] + s[s.length - 2]); return s; }, () => { const k = ri(10); return mk((i) => (i + 1) ** 3 + k); }])(),
    () => pick([() => { const P = [2, 3, 5, 7, 11, 13]; return rec(1 + ri(10), (x, i) => x + P[i - 1]); }, () => rec(1 + ri(10), (x, i) => x + i * i), () => { const d = 2 + ri(3); return rec(2 + ri(3), (x, i) => (i % 2 ? x * 3 : x - d)); }])(),
    () => pick([() => { const s = [1 + ri(3), 2 + ri(4)]; while (s.length < 7) s.push(s[s.length - 1] + 2 * s[s.length - 2]); return s; }, () => { const a = 2 + ri(3), b = 50 + ri(40), d = 3 + ri(5); return mk((i) => (i % 2 ? b - d * ((i - 1) / 2) : a * 3 ** (i / 2))); }, () => rec(1 + ri(3), (x, i) => x * i + i)])(),
  ];
  const seq = G[level - 1]();
  const ans = seq[6], d1 = seq[5] - seq[4], naive = seq[5] + d1;
  const set = [ans];
  if (naive !== ans) set.push(naive);
  for (const c of shuffle([ans + 1, ans - 1, ans + 2, ans - 2, ans + d1, ans - d1, ans + 10, ans - 10, ans + (seq[5] - seq[3]), Math.round(ans * 1.5)])) {
    if (set.length >= 5) break;
    if (!set.includes(c) && Number.isFinite(c)) set.push(c);
  }
  let k = 3;
  while (set.length < 5) { if (!set.includes(ans + k)) set.push(ans + k); k++; }
  const opts = shuffle(set);
  return { seq, opts, ans: opts.indexOf(ans), level };
}

/* ---------- 3. Rotation mentale (polyominos chiraux : tourné ou retourné ?) ---------- */
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const canon = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => `${x - mx},${y - my}`).sort().join('|');
};
const rot90 = (cells) => cells.map(([x, y]) => [-y, x]);
export const mirror = (cells) => cells.map(([x, y]) => [-x, y]);
export function rotations(cells) {
  const out = [cells];
  for (let i = 0; i < 3; i++) out.push(rot90(out[out.length - 1]));
  return out.map(canon);
}
export const isChiral = (cells) => !rotations(cells).includes(canon(mirror(cells)));

export function genPolyomino(rng, n) {
  for (let t = 0; t < 500; t++) {
    const cells = [[0, 0]], seen = new Set(['0,0']);
    while (cells.length < n) {
      const [x, y] = rng.pick(cells), [dx, dy] = rng.pick(D4), k = `${x + dx},${y + dy}`;
      if (!seen.has(k)) { seen.add(k); cells.push([x + dx, y + dy]); }
    }
    const w = new Set(cells.map((c) => c[0])).size, h = new Set(cells.map((c) => c[1])).size;
    if (isChiral(cells) && w > 1 && h > 1) return cells;
  }
  return [[0, 0], [1, 0], [2, 0], [2, 1]]; // L, chiral
}

export function symPeriod(cells) {
  const r = rotations(cells);
  return r[1] === r[0] ? 90 : r[2] === r[0] ? 180 : 360;
}

export function genRotation(rng, level) {
  const n = [4, 4, 5, 5, 6, 6, 7, 7][level - 1];
  const step = level % 2 ? 90 : 45;
  for (let t = 0; t < 200; t++) {
    const cells = genPolyomino(rng, n);
    const p = symPeriod(cells);
    const all = rng.shuffle(Array.from({ length: 360 / step }, (_, i) => i * step));
    // L'option correcte n'est jamais à l'angle exact du modèle.
    const refAngle = rng.pick([0, 0, 90, 270]);
    const good = all.find((a) => a % p !== 0);
    if (good === undefined) continue;
    const used = new Set();
    const bad = [];
    for (const a of all) {
      if (used.has(a % p)) continue;
      used.add(a % p);
      bad.push(a);
      if (bad.length === 3) break;
    }
    if (bad.length < 3) continue;
    const opts = [
      { cells, angle: (refAngle + good) % 360, mirrored: false },
      ...bad.map((a) => ({ cells: mirror(cells), angle: (refAngle + a) % 360, mirrored: true })),
    ];
    const order = rng.shuffle([0, 1, 2, 3]);
    return { ref: { cells, angle: refAngle }, opts: order.map((i) => opts[i]), ans: order.indexOf(0), level, period: p };
  }
  return genRotation(rng, 1);
}

/* ---------- 4. Mémoire des chiffres ---------- */
export function genSpan(rng, len) {
  const out = [];
  while (out.length < len) {
    const d = rng.ri(10);
    if (out.length && out[out.length - 1] === d) continue; // pas deux fois de suite
    out.push(d);
  }
  return out;
}

/* ---------- 5. Recherche de symboles ---------- */
export const GLYPHS = [
  'M8 32L20 8L32 32', 'M8 8L32 32M32 8L8 32', 'M20 6V34M6 20H34', 'M10 10H30V30H10Z',
  'M20 5L35 20L20 35L5 20Z', 'M8 32Q20 0 32 32', 'M11 7V32H31', 'M29 7V32H9',
  'M7 14H33M7 26H33', 'M11 7L29 33M29 7L20 20', 'M20 6V34M8 10L20 20L32 10', 'M8 12A12 12 0 0 0 32 12',
  'M10 33L20 7L30 33M14 23H26', 'M8 9H32L8 31H32', 'M20 8A12 12 0 1 1 19.9 8ZM20 14V26', 'M8 20H32M24 12L32 20L24 28',
];
export function genSymbolItem(rng) {
  const idx = rng.shuffle(GLYPHS.map((_, i) => i));
  const targets = idx.slice(0, 2);
  const group = idx.slice(2, 7);
  const present = rng.R() < 0.5;
  if (present) group[rng.ri(5)] = rng.pick(targets);
  return { targets, group, present };
}

/* ---------- 6. Réflexes ---------- */
export const foreperiod = (rng) => 1100 + rng.ri(2300); // 1,1 à 3,4 s, imprévisible
