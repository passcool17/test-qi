import assert from 'node:assert/strict';
import { makeRng } from '../js/rng.js';
import * as G from '../js/gen.js';
import * as S from '../js/score.js';

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok -', name); };
const key = (o) => JSON.stringify(o);

test('rng: même graine = même suite', () => {
  const a = makeRng(42), b = makeRng(42);
  for (let i = 0; i < 50; i++) assert.equal(a.R(), b.R());
  assert.notEqual(makeRng(1).R(), makeRng(2).R());
});

test('matrices: 6 options distinctes, réponse = case manquante, règles respectées', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const rng = makeRng(seed);
    const lvl = 1 + (seed % 8);
    const it = G.genMatrix(rng, lvl);
    assert.equal(it.opts.length, 6);
    assert.equal(new Set(it.opts.map(key)).size, 6, `doublon seed ${seed}`);
    assert.equal(key(it.opts[it.ans]), key(it.g[2][2]));
    for (const [a, ru] of Object.entries(it.rules)) {
      for (let r = 0; r < 3; r++) {
        const row = it.g[r].map((c) => c[a]);
        if (ru.kind === 'add') assert.equal(row[2], row[0] + row[1]);
        if (ru.kind === 'xor') assert.equal(row[2], row[0] ^ row[1]);
        if (ru.kind === 'prog' && a !== 'rot') { assert.equal(row[1] - row[0], ru.step); assert.equal(row[2] - row[1], ru.step); }
        if (ru.kind === 'dist') assert.equal(new Set(row).size, 3);
      }
    }
    for (const c of it.g.flat()) assert.ok(c.count >= 1 && c.count <= 4);
  }
});

test('matrices: audit visuel de 16 000 items (graines 1-2000 × niveaux 1-8), 0 doublon', () => {
  let items = 0;
  for (let seed = 1; seed <= 2000; seed++) for (let lvl = 1; lvl <= 8; lvl++) {
    const it = G.genMatrix(makeRng(seed), lvl);
    const keys = it.opts.map(G.visualKey);
    assert.equal(new Set(keys).size, 6, `doublon visuel matrix-seed${seed}-lvl${lvl}`);
    assert.equal(keys.filter((k) => k === G.visualKey(it.g[2][2])).length, 1);
    items++;
  }
  assert.equal(items, 16000);
});

test('clé visuelle: rotations invisibles confondues', () => {
  const b = { count: 1, fill: 0, color: 0, lines: 0 };
  assert.equal(G.visualKey({ ...b, shape: 0, rot: 3 }), G.visualKey({ ...b, shape: 0, rot: 0 }));
  assert.equal(G.visualKey({ ...b, shape: 4, rot: 2 }), G.visualKey({ ...b, shape: 4, rot: 0 }));
  assert.equal(G.visualKey({ ...b, shape: 6, rot: 4 }), G.visualKey({ ...b, shape: 6, rot: 0 }));
  assert.notEqual(G.visualKey({ ...b, shape: 3, rot: 1 }), G.visualKey({ ...b, shape: 3, rot: 0 }));
});

test('suites: 5 options distinctes et la bonne y est', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const it = G.genSeries(makeRng(seed), 1 + (seed % 8));
    assert.equal(it.opts.length, 5);
    assert.equal(new Set(it.opts).size, 5);
    assert.equal(it.opts[it.ans], it.seq[6]);
    assert.ok(it.seq.every(Number.isFinite));
  }
});

test('rotation: une seule option non retournée, distracteurs distincts visuellement', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const it = G.genRotation(makeRng(seed), 1 + (seed % 8));
    assert.equal(it.opts.filter((o) => !o.mirrored).length, 1);
    assert.equal(it.opts[it.ans].mirrored, false);
    assert.ok(G.isChiral(it.ref.cells));
    const bad = it.opts.filter((o) => o.mirrored).map((o) => o.angle % it.period);
    assert.equal(new Set(bad).size, 3);
    assert.notEqual(it.opts[it.ans].angle % it.period, it.ref.angle % it.period);
  }
});

test('polyomino: le miroir n’est jamais une rotation', () => {
  const L = [[0, 0], [1, 0], [2, 0], [2, 1]];
  assert.ok(G.isChiral(L));
  assert.ok(!G.isChiral([[0, 0], [1, 0], [2, 0], [1, 1]])); // T symétrique
});

test('mémoire: longueur exacte, chiffres 0-9, pas de répétition immédiate', () => {
  for (let seed = 1; seed < 100; seed++) {
    const s = G.genSpan(makeRng(seed), 3 + (seed % 7));
    assert.equal(s.length, 3 + (seed % 7));
    s.forEach((d, i) => { assert.ok(d >= 0 && d <= 9); if (i) assert.notEqual(d, s[i - 1]); });
  }
});

test('symboles: cible présente si et seulement si present', () => {
  for (let seed = 1; seed < 300; seed++) {
    const it = G.genSymbolItem(makeRng(seed));
    const has = it.group.some((g) => it.targets.includes(g));
    assert.equal(has, it.present);
    assert.equal(it.group.length, 5);
  }
});

test('EAP: tout bon > tout faux, erreur diminue avec les items', () => {
  const good = S.eap(Array.from({ length: 10 }, (_, i) => ({ b: -1 + i * 0.3, x: 1 })), 1 / 6);
  const bad = S.eap(Array.from({ length: 10 }, (_, i) => ({ b: -1 + i * 0.3, x: 0 })), 1 / 6);
  assert.ok(good.theta > 1 && bad.theta < -1);
  const few = S.eap([{ b: 0, x: 1 }, { b: 0, x: 0 }], 0.2);
  const many = S.eap(Array.from({ length: 16 }, (_, i) => ({ b: 0, x: i % 2 })), 0.2);
  assert.ok(many.se < few.se);
});

test('composite: profil moyen = 100, marge raisonnable, borné', () => {
  const avg = Object.fromEntries(S.TESTS.map((id) => [id, { z: 0, se: id in S.FIXED_REL ? undefined : 0.45 }]));
  const r = S.composite(avg);
  assert.equal(r.iq, 100);
  assert.ok(r.half >= 5 && r.half <= 14, `marge ${r.half}`);
  assert.equal(r.lo, 100 - r.half);
  const hi = S.composite(Object.fromEntries(S.TESTS.map((id) => [id, { z: 9 }])));
  assert.equal(hi.iq, 145);
  const one = S.composite({ ...avg, matrices: { z: 1, se: 0.4 } });
  assert.ok(one.iq > 100 && one.iq < 115);
  assert.equal(one.per.matrices.index, 115);
});

test('normes: valeurs de référence = z 0', () => {
  assert.equal(S.spanZ(6.5), 0);
  assert.equal(S.symbolZ(30, 90), 0);
  assert.equal(S.reactionZ(320, true, 0), 0);
  assert.ok(Math.abs(S.Phi(0) - 0.5) < 1e-6 && Math.abs(S.Phi(1.96) - 0.975) < 1e-3);
  assert.equal(S.median([5, 1, 3]), 3);
  assert.equal(S.band(100), 'dans la moyenne');
});

console.log(`\n${n} tests OK`);
