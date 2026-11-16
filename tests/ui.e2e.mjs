// Parcours complet à 412x915 en mode démo, historique, hors ligne, pause, effacement.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { startServer, findChrome, root } from './server.mjs';

const shots = path.resolve(root, '..', 'test-qi-shots');
fs.mkdirSync(shots, { recursive: true });
const BASE = process.env.BASE_URL;
const { server, base } = BASE ? { server: null, base: BASE.replace(/\/$/, '') } : await startServer();
const browser = await chromium.launch({ executablePath: findChrome(), args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'fr-CA' });
const page = await context.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(() => {
  window.__seq = []; let orb = null, last = '';
  new MutationObserver(() => {
    const d = document.getElementById('digit');
    if (!d) return;
    const o = d.parentElement;
    if (o !== orb) { orb = o; window.__seq = []; last = ''; }
    const t = d.textContent;
    if (t && t !== last) window.__seq.push(+t);
    last = t;
  }).observe(document, { subtree: true, childList: true, characterData: true });
});

let n = 0;
const ok = (name) => { n++; console.log('ok -', name); };
const shot = (name, full = false) => page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: full });
const noOverflow = async (where) => {
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  assert.ok(w <= 412, `${where} déborde (${w}px)`);
};
const vis = (sel) => page.locator(sel).first().isVisible().catch(() => false);
const tap = (sel) => page.locator(sel).first().tap({ timeout: 4000 }).catch((e) => { if (!/detached|Timeout/.test(String(e))) throw e; });

await page.goto(`${base}/?demo=1`);
await page.waitForSelector('.home h1');
await page.waitForTimeout(600);
await shot('01-accueil');
await shot('01-accueil-complet', true);
await noOverflow('accueil');
ok('accueil affiché');

// Petites cibles ?
const small = await page.evaluate(() => [...document.querySelectorAll('button, a.btn, .brand, .last')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.height < 44 || r.width < 44).length);
assert.equal(small, 0, 'cibles tactiles < 44 px');
ok('cibles tactiles ≥ 44 px');

await tap('#go');
const seen = new Set();
const order = ['matrices', 'suites', 'rotation', 'memoire', 'symboles', 'reflexes'];
const t0 = Date.now();
while (!(await vis('.result'))) {
  assert.ok(Date.now() - t0 < 240000, 'parcours trop long');
  const title = (await page.locator('.tb-title strong').first().textContent().catch(() => '')) || '';
  const id = { Matrices: 'matrices', 'Suites de nombres': 'suites', 'Rotation mentale': 'rotation', 'Mémoire des chiffres': 'memoire', 'Recherche de symboles': 'symboles', Réflexes: 'reflexes' }[title.trim()];
  const k = order.indexOf(id) + 1;
  if (await vis('#practice')) {
    await page.waitForTimeout(450);
    await shot(`${String(k * 10).padStart(2, '0')}-intro-${id}`);
    await noOverflow(`intro ${id}`);
    await tap('#practice');
  } else if (await vis('#begin')) {
    if (!seen.has(`ready`)) { seen.add('ready'); await shot('70-pret'); }
    await tap('#begin');
  } else if (await vis('.item > .btn.primary')) {
    if (!seen.has(`fb-${id}`)) { seen.add(`fb-${id}`); await shot(`${k * 10 + 1}-${id}-essai-correction`); }
    await tap('.item > .btn.primary');
  } else if (await vis('.item .opt:not([disabled])')) {
    const scored = !(await vis('.item .badge'));
    if (scored && !seen.has(`it-${id}`)) { seen.add(`it-${id}`); await page.waitForTimeout(400); await shot(`${k * 10 + 2}-${id}`); await noOverflow(id); }
    await tap('.item .opt:not([disabled])');
  } else if (await vis('#kp:not([hidden]) [data-d="1"]:not([disabled])') && await page.locator('#kp [data-x=ok]').isDisabled()) {
    const seq = await page.evaluate(() => window.__seq);
    if (!seen.has('kp')) { seen.add('kp'); }
    for (const d of seq) await page.locator(`#kp [data-d="${d}"]`).tap();
    if (!seen.has('kp-shot')) { seen.add('kp-shot'); await shot(`${k * 10 + 3}-${id}-clavier`); }
    if (await page.locator('#kp [data-x=ok]').isEnabled()) await tap('#kp [data-x=ok]');
    else for (let i = seq.length; i < 12 && await page.locator('#kp [data-x=ok]').isDisabled(); i++) await page.locator('#kp [data-d="1"]').tap();
    if (await page.locator('#kp [data-x=ok]').isEnabled()) await tap('#kp [data-x=ok]');
  } else if (await vis('.orb.lit') && !seen.has('orb')) {
    seen.add('orb'); await shot(`${k * 10 + 2}-${id}`);
  } else if (await vis('.yesno .btn:not([disabled])')) {
    if (!(await vis('.item .badge')) && !seen.has('sym')) { seen.add('sym'); await shot(`${k * 10 + 2}-${id}`); await noOverflow(id); }
    await tap('.yesno .yes');
  } else if (await vis('#tgt.lit')) {
    if (!(await vis('.item .badge')) && !seen.has('rt')) { seen.add('rt'); await shot(`${k * 10 + 2}-${id}`); }
    await page.locator('#tgt').dispatchEvent('pointerdown', { pointerType: 'touch' });
  }
  await page.waitForTimeout(40);
}
ok(`parcours démo complet jusqu’au résultat (${Math.round((Date.now() - t0) / 1000)} s)`);
await page.waitForTimeout(1800);
await shot('80-resultat');
await shot('80-resultat-complet', true);
await noOverflow('résultat');
const iq = Number(await page.locator('.score span').textContent());
assert.ok(iq >= 55 && iq <= 145);
assert.equal(await page.locator('.bars li').count(), 6);
assert.ok((await page.locator('.honest.box').textContent()).includes('pas un QI officiel'));
ok(`résultat : score ${iq}, 6 barres, note honnête`);

const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('testqi.historique')));
assert.equal(hist.length, 1);
await page.reload();
await page.goto(`${base}/?demo=1#historique`);
await page.waitForSelector('.history .hist li');
assert.equal(await page.locator('.hist li').count(), 1);
ok('historique gardé après rechargement');
// 2e entrée factice pour le graphique de progression
await page.evaluate(() => { const h = JSON.parse(localStorage.getItem('testqi.historique')); const e = { ...h[0], id: 'old1', iq: h[0].iq - 6, lo: h[0].lo - 6, hi: h[0].hi - 6, date: new Date(Date.now() - 6 * 864e5).toISOString() }; h.unshift(e); localStorage.setItem('testqi.historique', JSON.stringify(h)); });
await page.reload();
await page.waitForSelector('.hist li:nth-child(2)');
await page.waitForTimeout(1700);
await shot('90-historique');
await noOverflow('historique');
ok('graphique de progression affiché');

await page.goto(`${base}/?demo=1#apropos`);
await page.waitForSelector('.about');
assert.ok((await page.locator('.about').textContent()).includes('maxmila0219-alt'));
await page.waitForTimeout(400);
await shot('95-apropos');
await shot('95-apropos-complet', true);
ok('à propos avec crédit NeuroMap');

// Pause et quitter
await page.goto(`${base}/?demo=1#test`);
await page.waitForSelector('#practice');
await tap('#practice');
await page.waitForSelector('.item .opt');
await tap('[data-act=pause]');
await page.waitForSelector('dialog[open]');
assert.ok(await page.evaluate(() => document.documentElement.classList.contains('is-paused')));
await shot('75-pause');
await page.getByRole('button', { name: 'Reprendre' }).tap();
await page.waitForFunction(() => !document.documentElement.classList.contains('is-paused'), null, { timeout: 3000 });
await tap('[data-act=quit]');
await page.getByRole('button', { name: 'Quitter', exact: true }).tap();
await page.waitForSelector('.home h1');
ok('pause, reprise et quitter');

// Hors ligne
await page.evaluate(() => navigator.serviceWorker.ready);
await page.reload();
await page.waitForFunction(() => !!navigator.serviceWorker.controller);
await context.setOffline(true);
await page.reload();
await page.waitForSelector('.home h1');
await page.goto(`${base}/?demo=1#apropos`).catch(() => {});
await page.waitForSelector('.about');
await context.setOffline(false);
ok('fonctionne hors ligne après la première visite');

// Effacer l'historique
await page.goto(`${base}/?demo=1#historique`);
await page.waitForSelector('#wipe');
await tap('#wipe');
await page.getByRole('button', { name: 'Effacer', exact: true }).tap();
await page.waitForSelector('.history .empty');
assert.equal(await page.evaluate(() => localStorage.getItem('testqi.historique')), null);
ok('effacer l’historique avec confirmation');

const manifest = await (await page.request.get(`${base}/manifest.webmanifest`)).json();
assert.ok(manifest.icons.some((i) => i.purpose === 'maskable') && manifest.display === 'standalone');
ok('manifeste installable');

assert.deepEqual(errors, [], `erreurs console : ${errors.join(' | ')}`);
ok('0 erreur console');
await browser.close();
server?.close();
console.log(`\n${n} tests UI OK · captures dans ${shots}`);
