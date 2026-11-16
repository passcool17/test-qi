import { makeRng, newSeed, clamp } from './rng.js';
import * as G from './gen.js';
import * as S from './score.js';
import { cellSVG, polySVG, glyphSVG } from './render.js';
import { ART } from './art.js';
import { sfx } from './audio.js';

export const VERSION = '1.0.0';
const DEMO = new URLSearchParams(location.search).has('demo');
const CFG = DEMO
  ? { mat: 2, ser: 2, rot: 2, matT: 30, serT: 30, rotT: 20, spanStart: 3, spanMax: 4, digitMs: 450, symSec: 6, rt: 3 }
  : { mat: 12, ser: 10, rot: 12, matT: 60, serT: 50, rotT: 25, spanStart: 4, spanMax: 10, digitMs: 1000, symSec: 90, rt: 10 };
const HKEY = 'testqi.historique';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const app = document.getElementById('app');
const dlg = document.getElementById('dlg');

/* ---------------- Épreuves ---------------- */
const TESTDEF = [
  { id: 'matrices', nom: 'Matrices', domaine: 'Raisonnement logique', duree: '6 min',
    intro: 'Chaque grille suit une ou plusieurs règles, ligne par ligne : nombre de formes, forme, remplissage, rotation ou traits. Trouve la pièce qui complète la case vide.' },
  { id: 'suites', nom: 'Suites de nombres', domaine: 'Raisonnement numérique', duree: '4 min',
    intro: 'Chaque suite obéit à une règle : addition, multiplication, carrés, alternance… Trouve le nombre qui vient ensuite.' },
  { id: 'rotation', nom: 'Rotation mentale', domaine: 'Vision dans l’espace', duree: '3 min',
    intro: 'Une seule des quatre pièces est le modèle simplement tourné. Les trois autres sont son reflet dans un miroir. Trouve celle qui a seulement tourné.' },
  { id: 'memoire', nom: 'Mémoire des chiffres', domaine: 'Mémoire de travail', duree: '3 min',
    intro: 'Des chiffres s’allument un par un. Retiens-les, puis tape-les dans le même ordre. La série s’allonge chaque fois que tu réussis.' },
  { id: 'symboles', nom: 'Recherche de symboles', domaine: 'Vitesse de traitement', duree: '2 min',
    intro: `Un des deux symboles modèles se cache-t-il dans la rangée ? Réponds « Oui » ou « Non », le plus vite possible sans te tromper. Tu as ${CFG.symSec} secondes.` },
  { id: 'reflexes', nom: 'Réflexes', domaine: 'Temps de réaction', duree: '1 min',
    intro: `Touche la cible dès que l’étoile s’allume, mais pas avant ! On garde ton temps médian sur ${CFG.rt} essais.` },
];
const byId = Object.fromEntries(TESTDEF.map((t) => [t.id, t]));

/* ---------------- Utilitaires ---------------- */
const $ = (sel, root = app) => root.querySelector(sel);
const fmtDate = (iso) => new Date(iso).toLocaleString('fr-CA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtShort = (iso) => new Date(iso).toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' });
const ICON = {
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.6 6.4 6.9.5-5.3 4.4 1.7 6.7L12 16.8l-5.9 3.7 1.7-6.7-5.3-4.4 6.9-.5z"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  erase: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9l6 6M18 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};

function loadHistory() {
  try { const h = JSON.parse(localStorage.getItem(HKEY) || '[]'); return Array.isArray(h) ? h : []; } catch { return []; }
}
function saveHistory(h) { localStorage.setItem(HKEY, JSON.stringify(h.slice(-100))); }

function show(html, mount) {
  const run = () => {
    app.innerHTML = html;
    mount?.(app);
    window.scrollTo(0, 0);
    const h = app.querySelector('.stage h2') || app.querySelector('h1, h2');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  };
  if (document.startViewTransition && !reduceMotion.matches && !dlg.open) {
    const vt = document.startViewTransition(run);
    vt.ready.catch(() => {}); vt.finished.catch(() => {}); vt.updateCallbackDone.catch(() => {});
  } else run();
}

let dlgResolve = null;
function ask({ title, text, ok = 'OK', cancel = 'Annuler', danger = false }) {
  dlg.innerHTML = `<form method="dialog" class="dlg-card">
      <h2 id="dlg-t">${title}</h2><p>${text}</p>
      <div class="dlg-actions">${cancel ? `<button value="no" class="btn ghost">${cancel}</button>` : ''}<button value="yes" class="btn ${danger ? 'danger' : 'primary'}">${ok}</button></div>
    </form>`;
  return new Promise((res) => {
    dlgResolve = res;
    dlg.onclose = () => { dlgResolve = null; res(dlg.returnValue === 'yes'); };
    dlg.returnValue = '';
    dlg.showModal();
  });
}

/* ---------------- Horloge avec pause ---------------- */
class Clock {
  constructor() { this.t = []; this.paused = false; this.pAt = 0; this.off = 0; this.epoch = 0; }
  now() { return (this.paused ? this.pAt : performance.now()) - this.off; }
  later(fn, ms) { const o = { fn, due: this.now() + ms, id: 0 }; this.t.push(o); if (!this.paused) this.arm(o); return o; }
  arm(o) { o.id = setTimeout(() => { this.t = this.t.filter((x) => x !== o); o.fn(); }, Math.max(0, o.due - this.now())); }
  cancel(o) { if (!o) return; clearTimeout(o.id); this.t = this.t.filter((x) => x !== o); }
  wait(ms) { return new Promise((r) => this.later(r, ms)); }
  pause() { if (this.paused) return; this.paused = true; this.epoch++; this.pAt = performance.now(); this.t.forEach((o) => clearTimeout(o.id)); document.documentElement.classList.add('is-paused'); }
  resume() { if (!this.paused) return; this.off += performance.now() - this.pAt; this.paused = false; this.t.forEach((o) => this.arm(o)); document.documentElement.classList.remove('is-paused'); }
  reset() { this.t.forEach((o) => clearTimeout(o.id)); this.t = []; this.paused = false; document.documentElement.classList.remove('is-paused'); }
}

/* ---------------- Accueil ---------------- */
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#install')?.removeAttribute('hidden'); });

function renderHome() {
  const h = loadHistory();
  const last = h[h.length - 1];
  show(`<section class="view home">
    <div class="hero">${ART.home()}</div>
    <p class="kicker">L’observatoire de l’esprit</p>
    <h1>Test QI</h1>
    <p class="lead">Six épreuves, environ 20 minutes, des questions nouvelles à chaque fois. À la fin : une estimation de ton score, avec sa marge d’erreur et tes points forts.</p>
    <button class="btn primary big" id="go">Commencer le test</button>
    ${last ? `<a class="last" href="#resultat/${last.id}"><span>Dernier résultat</span><strong>${last.iq}</strong><em>${fmtDate(last.date)}</em></a>` : ''}
    <ol class="tests-list">${TESTDEF.map((t, i) => `<li><span class="num">${i + 1}</span><span><strong>${t.nom}</strong><small>${t.domaine} · ${t.duree}</small></span></li>`).join('')}</ol>
    <p class="honest">${ICON.star}<span>Estimation ludique, pas un QI officiel. Installe-toi au calme, en mode portrait, et fais le test d’une seule traite.</span></p>
    <nav class="row-links"><a class="btn ghost" href="#historique">Historique</a><a class="btn ghost" href="#apropos">À propos</a><button class="btn ghost" id="install" ${installEvt ? '' : 'hidden'}>Installer l’app</button></nav>
  </section>`, (root) => {
    $('#go', root).addEventListener('click', () => { location.hash = '#test'; });
    $('#install', root).addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice; installEvt = null; $('#install')?.setAttribute('hidden', ''); });
  });
}

/* ---------------- Déroulement du test ---------------- */
let run = null;

async function startTest() {
  if (run) return;
  const seed = newSeed();
  run = { seed, rng: makeRng(seed), clock: new Clock(), ctrl: new AbortController(), results: {}, idx: 0, started: new Date().toISOString() };
  sfx.start();
  const r = run;
  try {
    for (let i = 0; i < TESTDEF.length; i++) {
      r.idx = i;
      const t = TESTDEF[i];
      await introScreen(r, t, i);
      const ctx = { ...r, stage: $('#stage'), test: t };
      await RUNNERS[t.id].practice(ctx);
      await readyScreen(r, t);
      r.results[t.id] = await RUNNERS[t.id].scored(ctx);
      sfx.star();
      if (r !== run) return;
    }
    finishTest(r);
  } catch (e) {
    if (e?.name !== 'AbortError') throw e;
  }
}

function scope(ctx) {
  const ac = new AbortController();
  ctx.ctrl.signal.addEventListener('abort', () => ac.abort(), { once: true });
  return ac;
}

function guard(r) { if (r.ctrl.signal.aborted || r.ctrl !== run?.ctrl) throw new DOMException('quit', 'AbortError'); }

function testShell(r, t, i) {
  return `<section class="view test">
    <div class="testbar">
      <div class="tb-row">
        <div class="tb-title"><span>Épreuve ${i + 1} sur ${TESTDEF.length}</span><h1>${t.nom}</h1></div>
        <button class="icon-btn" data-act="pause" aria-label="Mettre en pause">${ICON.pause}</button>
        <button class="icon-btn" data-act="quit" aria-label="Quitter le test">${ICON.close}</button>
      </div>
      <ol class="stars" aria-label="Progression : épreuve ${i + 1} sur ${TESTDEF.length}">${TESTDEF.map((_, k) => `<li class="${k < i ? 'done' : k === i ? 'cur' : ''}">${ICON.star}</li>`).join('')}</ol>
    </div>
    <div class="stage" id="stage"></div>
  </section>`;
}

function introScreen(r, t, i) {
  return new Promise((res) => {
    show(testShell(r, t, i), (root) => {
      root.querySelector('[data-act=pause]').addEventListener('click', () => pauseTest());
      root.querySelector('[data-act=quit]').addEventListener('click', () => confirmQuit());
      $('#stage', root).innerHTML = `<div class="intro enter">
        <div class="hero small">${ART[t.id]()}</div>
        <p class="kicker">${t.domaine} · environ ${t.duree}</p>
        <h2>${t.nom}</h2>
        <p class="lead">${t.intro}</p>
        <button class="btn primary big" id="practice">S’entraîner</button>
        <p class="hint">On commence par un essai pour comprendre. Il ne compte pas.</p>
      </div>`;
      $('#practice', root).addEventListener('click', () => { sfx.tap(); res(); }, { once: true });
    });
  }).then(() => guard(r));
}

function readyScreen(r, t) {
  const st = $('#stage');
  st.innerHTML = `<div class="intro enter ready">
    <div class="medal" aria-hidden="true">${ICON.star}</div>
    <h2>Prêt pour l’épreuve ?</h2>
    <p class="lead">Maintenant, les réponses comptent${['matrices', 'suites', 'rotation'].includes(t.id) ? '. Tu ne sauras pas si tu as raison avant la fin, et les questions s’ajustent à ton niveau' : ''}.</p>
    <button class="btn primary big" id="begin">Commencer l’épreuve</button>
  </div>`;
  return new Promise((res) => $('#begin').addEventListener('click', () => { sfx.start(); res(); }, { once: true })).then(() => guard(r));
}

async function pauseTest() {
  if (!run || dlg.open) return;
  run.clock.pause();
  const r = run;
  const cont = await ask({ title: 'En pause', text: 'Le chrono est arrêté. Reprends quand tu es prêt.', ok: 'Reprendre', cancel: 'Quitter le test' });
  if (r !== run) return;
  if (cont) { run.clock.resume(); if (location.hash !== '#test') history.pushState(null, '', '#test'); }
  else confirmQuit(true);
}

async function confirmQuit(alreadyPaused = false) {
  if (!run) return;
  if (dlg.open && !alreadyPaused) return;
  run.clock.pause();
  const r = run;
  const yes = await ask({ title: 'Quitter le test ?', text: 'Ton test en cours sera perdu. Rien ne sera enregistré.', ok: 'Quitter', cancel: 'Continuer le test', danger: true });
  if (r !== run) return;
  if (yes) abortTest(); else { run.clock.resume(); if (location.hash !== '#test') history.pushState(null, '', '#test'); }
}

function abortTest() {
  if (!run) return;
  run.ctrl.abort();
  run.clock.reset();
  run = null;
  if (location.hash === '#test') location.hash = ''; else route();
}

document.addEventListener('visibilitychange', () => { if (document.hidden && run && !run.clock.paused) pauseTest(); });

/* ---------- Question à choix ---------- */
function choice(ctx, { q, stem, opts, cls, time, practice, count, total }) {
  const st = ctx.stage;
  st.innerHTML = `<div class="item enter">
    <div class="item-head"><span>${practice ? '<span class="badge">Essai</span>' : `Question ${count} sur ${total}`}</span></div>
    ${time ? `<div class="timer" aria-hidden="true"><i style="animation-duration:${time}s"></i></div>` : ''}
    <h2 class="q">${q}</h2>
    ${stem}
    <div class="opts ${cls}" role="group" aria-label="Réponses">${opts.map((o, i) => `<button class="opt" aria-label="Réponse ${i + 1}"><em>${i + 1}</em>${o}</button>`).join('')}</div>
    <p class="fb" role="status" aria-live="polite"></p>
  </div>`;
  const btns = [...st.querySelectorAll('.opt')];
  const sc = scope(ctx);
  return new Promise((res) => {
    let done = false, tm = null;
    const fin = (i) => { if (done) return; done = true; sc.abort(); ctx.clock.cancel(tm); res({ i, btns }); };
    btns.forEach((b, i) => b.addEventListener('click', () => { if (ctx.clock.paused) return; sfx.tap(); b.classList.add('chosen'); fin(i); }, { signal: sc.signal }));
    document.addEventListener('keydown', (e) => { if (done || ctx.clock.paused || dlg.open) return; const n = parseInt(e.key, 10); if (n >= 1 && n <= btns.length) btns[n - 1].click(); }, { signal: sc.signal });
    if (time) tm = ctx.clock.later(() => fin(-1), time * 1000);
  });
}

function nextButton(ctx, label = 'Continuer') {
  const fb = ctx.stage.querySelector('.fb') || ctx.stage;
  const b = document.createElement('button');
  b.className = 'btn primary';
  b.textContent = label;
  fb.after(b);
  b.focus({ preventScroll: true });
  b.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  return new Promise((res) => b.addEventListener('click', () => { sfx.tap(); res(); }, { once: true }));
}

async function practiceFeedback(ctx, chosen, ans, btns, okText, badText) {
  const fb = ctx.stage.querySelector('.fb');
  const ok = chosen === ans;
  btns.forEach((b) => (b.disabled = true));
  btns[ans].classList.add('right');
  if (!ok && chosen >= 0) btns[chosen].classList.add('wrong');
  fb.className = `fb ${ok ? 'good' : 'bad'}`;
  fb.textContent = ok ? okText : badText;
  ok ? sfx.ok() : sfx.bad();
  await nextButton(ctx);
  guard(ctx);
}

/* ---------- Moteur adaptatif (matrices, suites, rotation) ---------- */
const ADAPT = {
  matrices: {
    c: 1 / 6, n: () => CFG.mat, time: () => CFG.matT, gen: G.genMatrix,
    q: 'Quelle pièce complète la grille ?',
    view: (it) => ({
      stem: `<div class="matrix" role="img" aria-label="Grille de 3 sur 3, la dernière case est vide">${it.g.flat().map((c, i) => (i === 8 ? '<div class="cell qc"><span>?</span></div>' : `<div class="cell">${cellSVG(c)}</div>`)).join('')}</div>`,
      opts: it.opts.map((c) => cellSVG(c)), cls: 'six',
    }),
    explain: (it) => explainMatrix(it),
  },
  suites: {
    c: 1 / 5, n: () => CFG.ser, time: () => CFG.serT, gen: G.genSeries,
    q: 'Quel nombre vient ensuite ?',
    view: (it) => ({
      stem: `<div class="series" aria-label="Suite : ${it.seq.slice(0, 6).join(', ')}, puis ?">${it.seq.slice(0, 6).map((v, i) => `<span class="planet" style="--i:${i}">${v}</span>`).join('')}<span class="planet q" style="--i:6">?</span></div>`,
      opts: it.opts.map((v) => `<span class="numopt">${v}</span>`), cls: 'five',
    }),
    explain: (it) => `La suite continue avec ${it.seq[6]}.`,
  },
  rotation: {
    c: 1 / 4, n: () => CFG.rot, time: () => CFG.rotT, gen: G.genRotation,
    q: 'Quelle pièce est le modèle tourné, sans miroir ?',
    view: (it) => ({
      stem: `<div class="model"><span>Modèle</span>${polySVG(it.ref.cells, it.ref.angle, 132)}</div>`,
      opts: it.opts.map((o) => polySVG(o.cells, o.angle, 112)), cls: 'four',
    }),
    explain: () => 'Les trois autres pièces sont le reflet du modèle dans un miroir : on ne peut pas les obtenir en le faisant seulement tourner.',
  },
};

function explainMatrix(it) {
  const parts = [];
  for (const [a, ru] of Object.entries(it.rules)) {
    if (a === 'lines') parts.push('les traits présents dans les deux premières cases s’annulent dans la troisième');
    else if (ru.kind === 'add') parts.push('le nombre de formes de la 3e case = 1re case + 2e case');
    else if (a === 'rot') parts.push('la forme tourne d’un cran à chaque case');
    else if (ru.kind === 'dist') parts.push({ count: 'chaque ligne contient une fois chacun des trois nombres de formes', shape: 'chaque ligne contient une fois chacune des trois formes', fill: 'chaque ligne contient une fois chaque remplissage (vide, hachuré, plein)' }[a]);
    else parts.push({ count: `le nombre de formes ${ru.step > 0 ? 'augmente' : 'diminue'} de un à chaque case`, shape: 'la forme gagne un côté à chaque case', fill: 'le remplissage change d’un cran à chaque case' }[a]);
  }
  return `La règle : ${parts.join(' ; ')}.`;
}

function adaptiveRunner(id) {
  const o = ADAPT[id];
  return {
    async practice(ctx) {
      for (const lvl of [1, 2]) {
        const it = o.gen(ctx.rng, lvl);
        const v = o.view(it);
        const { i, btns } = await choice(ctx, { q: o.q, ...v, practice: true });
        await practiceFeedback(ctx, i, it.ans, btns, `Exact ! ${o.explain(it)}`, `Pas tout à fait : c’était la réponse ${it.ans + 1}. ${o.explain(it)}`);
      }
    },
    async scored(ctx) {
      const resp = [];
      let correct = 0;
      const n = o.n();
      for (let k = 0; k < n; k++) {
        const est = S.eap(resp, o.c);
        const target = k === 0 ? -0.9 : est.theta + (ctx.rng.R() - 0.5) * 0.5;
        const lvl = S.levelFromTheta(target);
        const it = o.gen(ctx.rng, lvl);
        const { i } = await choice(ctx, { q: o.q, ...o.view(it), time: o.time(), count: k + 1, total: n });
        guard(ctx);
        const x = i === it.ans ? 1 : 0;
        correct += x;
        resp.push({ b: S.bOfLevel(lvl), x });
        await ctx.clock.wait(i < 0 ? 500 : 320);
        guard(ctx);
      }
      const est = S.eap(resp, o.c);
      return { z: est.theta, se: est.se, raw: `${correct} sur ${n} bonnes réponses` };
    },
  };
}

/* ---------- Mémoire des chiffres ---------- */
async function spanTrial(ctx, seq, practice) {
  const st = ctx.stage;
  st.innerHTML = `<div class="item enter">
    <div class="item-head"><span>${practice ? '<span class="badge">Essai</span>' : `Série de ${seq.length} chiffres`}</span></div>
    <h2 class="q" id="mq">Regarde bien…</h2>
    <div class="orb" aria-live="off"><span id="digit"></span></div>
    <div class="slots" id="slots" aria-live="polite">${seq.map(() => '<i></i>').join('')}</div>
    <div class="keypad" id="kp" hidden>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button class="key" data-d="${d}">${d}</button>`).join('')}<button class="key alt" data-x="del" aria-label="Effacer le dernier chiffre">${ICON.erase}</button><button class="key" data-d="0">0</button><button class="key ok" data-x="ok" disabled>Valider</button></div>
    <p class="fb" role="status" aria-live="polite"></p>
  </div>`;
  const dg = $('#digit', st), slots = [...st.querySelectorAll('#slots i')];
  await ctx.clock.wait(700); guard(ctx);
  for (const d of seq) {
    dg.textContent = d; dg.parentElement.classList.add('lit'); sfx.digit(d);
    await ctx.clock.wait(CFG.digitMs * 0.75); guard(ctx);
    dg.textContent = ''; dg.parentElement.classList.remove('lit');
    await ctx.clock.wait(CFG.digitMs * 0.25); guard(ctx);
  }
  $('#mq', st).textContent = 'Tape les chiffres dans le même ordre';
  const kp = $('#kp', st); kp.hidden = false;
  const okB = kp.querySelector('[data-x=ok]');
  const typed = [];
  const sc = scope(ctx);
  const paint = () => { slots.forEach((s, i) => { s.textContent = typed[i] ?? ''; s.classList.toggle('on', i < typed.length); }); okB.disabled = typed.length !== seq.length; };
  const answer = await new Promise((res) => {
    const press = (d) => { if (typed.length < seq.length) { typed.push(d); sfx.digit(d); paint(); } };
    kp.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || ctx.clock.paused) return;
      if (b.dataset.d) press(+b.dataset.d);
      else if (b.dataset.x === 'del') { typed.pop(); sfx.tap(); paint(); }
      else if (b.dataset.x === 'ok' && typed.length === seq.length) res([...typed]);
    }, { signal: sc.signal });
    document.addEventListener('keydown', (e) => {
      if (ctx.clock.paused || dlg.open || kp.hidden) return;
      if (/^[0-9]$/.test(e.key)) press(+e.key);
      else if (e.key === 'Backspace') { typed.pop(); paint(); }
      else if (e.key === 'Enter' && typed.length === seq.length) { e.preventDefault(); res([...typed]); }
    }, { signal: sc.signal });
  });
  sc.abort();
  guard(ctx);
  const ok = answer.every((d, i) => d === seq[i]);
  kp.querySelectorAll('button').forEach((b) => (b.disabled = true));
  const fb = $('.fb', st);
  if (practice) {
    fb.className = `fb ${ok ? 'good' : 'bad'}`;
    fb.textContent = ok ? 'Exact ! La série va s’allonger pendant l’épreuve.' : `Pas tout à fait : c’était ${seq.join(' ')}.`;
    ok ? sfx.ok() : sfx.bad();
    await nextButton(ctx); guard(ctx);
  } else {
    sfx.tick();
    await ctx.clock.wait(450); guard(ctx);
  }
  return ok;
}

const memoryRunner = {
  async practice(ctx) { await spanTrial(ctx, G.genSpan(ctx.rng, 3), true); },
  async scored(ctx) {
    let len = CFG.spanStart, best = CFG.spanStart - 1;
    while (len <= CFG.spanMax) {
      let passed = await spanTrial(ctx, G.genSpan(ctx.rng, len), false);
      if (!passed) passed = await spanTrial(ctx, G.genSpan(ctx.rng, len), false);
      if (!passed) break;
      best = len; len++;
    }
    return { z: S.spanZ(best), raw: `Série la plus longue : ${best} chiffres` };
  },
};

/* ---------- Recherche de symboles ---------- */
function symbolScreen(ctx, it, practice, timeLeft) {
  ctx.stage.innerHTML = `<div class="item sym ${practice ? 'enter' : ''}">
    <div class="item-head"><span>${practice ? '<span class="badge">Essai</span>' : '<span id="symcount"></span>'}</span>${timeLeft ? '<span class="clock" id="clk" aria-label="Temps restant"></span>' : ''}</div>
    ${timeLeft ? `<div class="timer" aria-hidden="true"><i style="animation-duration:${timeLeft}s"></i></div>` : ''}
    <h2 class="q">Un des modèles est-il dans la rangée ?</h2>
    <div class="sym-targets"><span>Modèles</span>${it.targets.map((g) => glyphSVG(g, 46)).join('')}</div>
    <div class="sym-row" role="img" aria-label="Rangée de cinq symboles">${it.group.map((g) => glyphSVG(g, 44)).join('')}</div>
    <div class="yesno"><button class="btn yes" data-a="1">Oui</button><button class="btn no" data-a="0">Non</button></div>
    <p class="fb" role="status" aria-live="polite"></p>
  </div>`;
}

const symbolRunner = {
  async practice(ctx) {
    for (let k = 0; k < 2; k++) {
      const it = G.genSymbolItem(ctx.rng);
      symbolScreen(ctx, it, true, 0);
      const a = await new Promise((res) => ctx.stage.querySelectorAll('.yesno .btn').forEach((b) => b.addEventListener('click', () => res(b.dataset.a === '1'), { signal: ctx.ctrl.signal })));
      guard(ctx);
      const ok = a === it.present;
      ctx.stage.querySelectorAll('.yesno .btn').forEach((b) => (b.disabled = true));
      const fb = $('.fb', ctx.stage);
      fb.className = `fb ${ok ? 'good' : 'bad'}`;
      fb.textContent = (ok ? 'Exact ! ' : 'Pas tout à fait. ') + (it.present ? 'Un modèle était bien dans la rangée.' : 'Aucun modèle n’était dans la rangée.');
      ok ? sfx.ok() : sfx.bad();
      await nextButton(ctx); guard(ctx);
    }
  },
  async scored(ctx) {
    let good = 0, bad = 0, over = false, cur = null;
    const end = ctx.clock.now() + CFG.symSec * 1000;
    const endTm = ctx.clock.later(() => { over = true; cur?.(null); }, CFG.symSec * 1000);
    const tick = () => {
      if (over || ctx.ctrl.signal.aborted) return;
      const c = $('#clk', ctx.stage);
      if (c) c.textContent = `${Math.max(0, Math.ceil((end - ctx.clock.now()) / 1000))} s`;
      requestAnimationFrame(tick);
    };
    const answer = (v) => { if (!ctx.clock.paused && !dlg.open && !over) cur?.(v); };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'o' || e.key === 'ArrowLeft') answer(true);
      if (e.key === 'n' || e.key === 'ArrowRight') answer(false);
    }, { signal: ctx.ctrl.signal });
    let first = true;
    while (!over) {
      const it = G.genSymbolItem(ctx.rng);
      if (first) {
        symbolScreen(ctx, it, false, CFG.symSec);
        ctx.stage.querySelectorAll('.yesno .btn').forEach((b) => b.addEventListener('click', () => answer(b.dataset.a === '1'), { signal: ctx.ctrl.signal }));
        first = false;
        tick();
      } else {
        ctx.stage.querySelector('.sym-targets').innerHTML = `<span>Modèles</span>${it.targets.map((g) => glyphSVG(g, 46)).join('')}`;
        const row = ctx.stage.querySelector('.sym-row');
        row.innerHTML = it.group.map((g) => glyphSVG(g, 44)).join('');
        row.classList.remove('swap'); void row.offsetWidth; row.classList.add('swap');
      }
      $('#symcount', ctx.stage).textContent = `${good + bad} réponse${good + bad > 1 ? 's' : ''}`;
      const a = await new Promise((res) => { cur = res; });
      cur = null;
      guard(ctx);
      if (a === null) break;
      if (a === it.present) { good++; sfx.tick(); } else { bad++; sfx.tap(); }
    }
    ctx.clock.cancel(endTm);
    return { z: S.symbolZ(good - bad, CFG.symSec), raw: `${good} justes, ${bad} erreur${bad > 1 ? 's' : ''} en ${CFG.symSec} s` };
  },
};

/* ---------- Réflexes ---------- */
async function reactionTrial(ctx, practice, k, n) {
  const st = ctx.stage;
  if (!st.querySelector('.rt')) {
    st.innerHTML = `<div class="item rt enter">
      <div class="item-head"><span id="rtc"></span></div>
      <h2 class="q" id="rtq">Attends que l’étoile s’allume…</h2>
      <button class="target" id="tgt" aria-label="Cible : touche dès que l’étoile s’allume"><span class="core">${ICON.star}</span></button>
      <p class="fb" role="status" aria-live="polite"></p>
    </div>`;
  }
  const tgt = $('#tgt', st), q = $('#rtq', st), fb = $('.fb', st);
  $('#rtc', st).innerHTML = practice ? '<span class="badge">Essai</span>' : `Essai ${k} sur ${n}`;
  tgt.classList.remove('lit', 'early');
  q.textContent = 'Attends que l’étoile s’allume…';
  return new Promise((res) => {
    const epoch = ctx.clock.epoch;
    let lit = false, t0 = 0, done = false, tm = null, miss = null;
    const ac = scope(ctx);
    const sig = ac.signal;
    const fin = (v) => { if (done) return; done = true; ac.abort(); ctx.clock.cancel(tm); ctx.clock.cancel(miss); res(v); };
    const hit = (ts, touch) => {
      if (ctx.clock.paused || dlg.open) return;
      if (!lit) { tgt.classList.add('early'); sfx.bad(); fb.className = 'fb bad'; fb.textContent = 'Trop tôt ! On recommence cet essai.'; return fin({ early: true }); }
      if (ctx.clock.epoch !== epoch) return fin({ redo: true });
      const rt = ts - t0;
      sfx.ok(); tgt.classList.remove('lit');
      fb.className = 'fb good'; fb.textContent = `${Math.round(rt)} ms`;
      fin({ rt, touch });
    };
    tgt.addEventListener('pointerdown', (e) => { e.preventDefault(); hit(e.timeStamp, e.pointerType === 'touch'); }, { signal: sig });
    document.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) hit(e.timeStamp, false); } }, { signal: sig });
    tm = ctx.clock.later(() => {
      if (ctx.clock.epoch !== epoch) return fin({ redo: true });
      lit = true; tgt.classList.add('lit'); q.textContent = 'Maintenant !';
      t0 = performance.now();
      requestAnimationFrame(() => { t0 = performance.now(); });
      miss = ctx.clock.later(() => { fb.className = 'fb bad'; fb.textContent = 'Trop lent : essaie d’être plus rapide.'; fin({ rt: 1500, touch: false }); }, 1500);
    }, G.foreperiod(ctx.rng));
  });
}

const reflexRunner = {
  async practice(ctx) {
    for (let k = 0; k < 2;) {
      const r = await reactionTrial(ctx, true, k + 1, 2); guard(ctx);
      await ctx.clock.wait(900); guard(ctx);
      if (r.rt) k++;
    }
    const fb = $('.fb', ctx.stage); fb.className = 'fb'; fb.textContent = 'Tu as compris le principe.';
    await nextButton(ctx); guard(ctx);
  },
  async scored(ctx) {
    const times = []; let early = 0, touch = 0;
    while (times.length < CFG.rt) {
      const r = await reactionTrial(ctx, false, times.length + 1, CFG.rt); guard(ctx);
      if (r.early) early++;
      if (r.rt) { times.push(r.rt); if (r.touch) touch++; }
      await ctx.clock.wait(800); guard(ctx);
    }
    const med = S.median(times);
    return { z: S.reactionZ(med, touch >= times.length / 2, Math.min(early, 5)), raw: `Temps médian : ${Math.round(med)} ms${early ? ` · ${early} départ${early > 1 ? 's' : ''} trop tôt` : ''}` };
  },
};

const RUNNERS = { matrices: adaptiveRunner('matrices'), suites: adaptiveRunner('suites'), rotation: adaptiveRunner('rotation'), memoire: memoryRunner, symboles: symbolRunner, reflexes: reflexRunner };

/* ---------------- Résultat ---------------- */
function finishTest(r) {
  const c = S.composite(r.results);
  const entry = {
    id: Date.now().toString(36), date: new Date().toISOString(), version: VERSION, demo: DEMO, seed: r.seed,
    iq: c.iq, lo: c.lo, hi: c.hi, pct: Math.round(c.pct),
    tests: Object.fromEntries(S.TESTS.map((id) => [id, { index: clamp(c.per[id].index, 55, 145), raw: r.results[id].raw }])),
  };
  const h = loadHistory(); h.push(entry); saveHistory(h);
  run.clock.reset(); run = null;
  history.replaceState(null, '', `#resultat/${entry.id}`);
  renderResult(entry, true);
}

function bellSVG(e) {
  const W = 320, H = 120, X = (v) => ((v - 55) / 90) * W, Y = (v) => H - 14 - 92 * Math.exp(-(((v - 100) / 15) ** 2) / 2);
  let curve = `M0 ${H - 14}`;
  for (let v = 55; v <= 145; v += 1) curve += `L${X(v).toFixed(1)} ${Y(v).toFixed(1)}`;
  let band = `M${X(e.lo)} ${H - 14}`;
  for (let v = Math.max(55, e.lo); v <= Math.min(145, e.hi); v++) band += `L${X(v).toFixed(1)} ${Y(v).toFixed(1)}`;
  band += `L${X(Math.min(145, e.hi))} ${H - 14}Z`;
  const x = X(clamp(e.iq, 55, 145));
  return `<svg class="bell" viewBox="0 0 ${W} ${H + 8}" role="img" aria-label="Courbe des scores : ton estimation de ${e.iq} est placée sur la courbe">
    <defs><linearGradient id="bellf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fdccf" stop-opacity=".55"/><stop offset="1" stop-color="#7fdccf" stop-opacity=".05"/></linearGradient></defs>
    <path d="${curve}" fill="none" stroke="#a9b6d3" stroke-opacity=".6" stroke-width="1.5"/>
    <path d="${band}" fill="url(#bellf)"/>
    ${[70, 85, 100, 115, 130].map((v) => `<path d="M${X(v)} ${H - 14}v5" stroke="#a9b6d3"/><text x="${X(v)}" y="${H + 4}" text-anchor="middle" font-size="10" fill="#a9b6d3">${v}</text>`).join('')}
    <path d="M0 ${H - 14}H${W}" stroke="#a9b6d3" stroke-opacity=".5"/>
    <path class="mark" d="M${x} ${H - 14}V${Y(clamp(e.iq, 55, 145)) - 10}" stroke="#f1cf8a" stroke-width="2.5"/>
    <circle cx="${x}" cy="${Y(clamp(e.iq, 55, 145)) - 12}" r="5" fill="#f1cf8a"/>
  </svg>`;
}

function barsSVG(e) {
  const rows = S.TESTS.map((id) => ({ id, ...e.tests[id] }));
  return `<ul class="bars">${rows.map((r, i) => {
    const pct = ((clamp(r.index, 55, 145) - 55) / 90) * 100;
    return `<li style="--i:${i}"><div class="bar-label"><strong>${byId[r.id].nom}</strong><span>${r.index}</span></div>
      <div class="bar" role="img" aria-label="${byId[r.id].nom} : ${r.index}"><i style="--w:${pct.toFixed(1)}%"></i><b aria-hidden="true"></b></div>
      <small>${r.raw}</small></li>`;
  }).join('')}</ul><p class="axis"><span>55</span><span>100 = moyenne</span><span>145</span></p>`;
}

function renderResult(e, fresh = false) {
  const sorted = [...S.TESTS].sort((a, b) => e.tests[b].index - e.tests[a].index);
  const top = byId[sorted[0]], low = byId[sorted[sorted.length - 1]];
  show(`<section class="view result">
    <div class="hero">${ART.result()}</div>
    <p class="kicker">${fmtDate(e.date)}${e.demo ? ' · démo' : ''}</p>
    <h1>Ton résultat</h1>
    <div class="score-card">
      <div class="score" aria-label="Score estimé ${e.iq}"><span id="cnt">${fresh && !reduceMotion.matches ? 55 : e.iq}</span></div>
      <p class="range">Probablement entre <strong>${e.lo}</strong> et <strong>${e.hi}</strong><br><small>marge d’erreur de ± ${e.hi - e.iq} points (90 %)</small></p>
    </div>
    ${bellSVG(e)}
    <p class="lead">Ton score se situe <strong>${S.band(e.iq)}</strong>. Environ ${clamp(e.pct, 1, 99)} % des adultes obtiendraient un score plus bas. Ton point fort : <strong>${top.nom.toLowerCase()}</strong> (${top.domaine.toLowerCase()}). À travailler : <strong>${low.nom.toLowerCase()}</strong>.</p>
    <h2>Tes forces, épreuve par épreuve</h2>
    ${barsSVG(e)}
    <div class="honest box">${ICON.star}<div><strong>Une estimation ludique, pas un QI officiel.</strong>
      <p>Les normes viennent d’études publiées, pas d’un vrai étalonnage. La marge d’erreur combine la précision de chaque épreuve et cette incertitude. La fatigue, le bruit et l’écran du téléphone comptent aussi. Seul un psychologue, avec un test standardisé, peut mesurer un QI.</p></div></div>
    <nav class="row-links"><a class="btn primary" href="#test">Refaire le test</a><a class="btn ghost" href="#historique">Historique</a><a class="btn ghost" href="#">Accueil</a></nav>
  </section>`, (root) => {
    if (fresh) {
      sfx.result();
      if (!reduceMotion.matches) {
        const el = $('#cnt', root), t0 = performance.now();
        const step = (t) => { const k = Math.min(1, (t - t0) / 1400); el.textContent = Math.round(55 + (e.iq - 55) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }
    }
  });
}

/* ---------------- Historique ---------------- */
function progressSVG(h) {
  const W = 320, H = 170, pad = 28;
  const lo = Math.max(55, Math.min(85, ...h.map((e) => e.lo)) - 5), hi = Math.min(145, Math.max(115, ...h.map((e) => e.hi)) + 5);
  const X = (i) => (h.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (h.length - 1));
  const Y = (v) => 10 + ((hi - v) / (hi - lo)) * (H - 40);
  const grid = [70, 85, 100, 115, 130].filter((v) => v > lo && v < hi).map((v) => `<path d="M${pad - 6} ${Y(v)}H${W}" stroke="#a9b6d3" stroke-opacity="${v === 100 ? 0.5 : 0.18}" ${v === 100 ? '' : 'stroke-dasharray="3 4"'}/><text x="0" y="${Y(v) + 4}" font-size="10" fill="#a9b6d3">${v}</text>`).join('');
  const line = h.map((e, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(e.iq).toFixed(1)}`).join('');
  const every = Math.ceil(h.length / 5);
  return `<svg class="progress" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution de tes scores sur ${h.length} test${h.length > 1 ? 's' : ''}">
    ${grid}
    ${h.map((e, i) => `<path d="M${X(i)} ${Y(e.hi)}V${Y(e.lo)}" stroke="#7fdccf" stroke-opacity=".45" stroke-width="6" stroke-linecap="round"/>`).join('')}
    <path d="${line}" fill="none" stroke="#f1cf8a" stroke-width="2.5" stroke-linejoin="round" class="draw"/>
    ${h.map((e, i) => `<circle cx="${X(i)}" cy="${Y(e.iq)}" r="4.5" fill="#0b1529" stroke="#f1cf8a" stroke-width="2.5"/>${i % every === 0 || i === h.length - 1 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" font-size="10" fill="#a9b6d3">${fmtShort(e.date)}</text>` : ''}`).join('')}
  </svg>`;
}

function renderHistory() {
  const h = loadHistory();
  show(`<section class="view history">
    <a class="back" href="#">${ICON.back}<span>Accueil</span></a>
    <h1>Historique</h1>
    ${h.length ? `
      <p class="lead">${h.length} test${h.length > 1 ? 's' : ''} enregistré${h.length > 1 ? 's' : ''} sur ce téléphone. Les bandes montrent la marge d’erreur de chaque test.</p>
      <div class="panel">${progressSVG(h)}</div>
      <ul class="hist">${[...h].reverse().map((e) => `<li><a href="#resultat/${e.id}"><strong>${e.iq}</strong><span>${fmtDate(e.date)}${e.demo ? ' · démo' : ''}<small>entre ${e.lo} et ${e.hi}</small></span>${ICON.back}</a></li>`).join('')}</ul>
      <button class="btn danger-ghost" id="wipe">Effacer l’historique</button>`
    : `<div class="empty"><div class="hero small">${ART.memoire()}</div><p class="lead">Aucun test pour l’instant. Tes résultats seront gardés ici, sur ton téléphone seulement.</p><a class="btn primary big" href="#test">Commencer le test</a></div>`}
  </section>`, (root) => {
    $('#wipe', root)?.addEventListener('click', async () => {
      if (await ask({ title: 'Effacer l’historique ?', text: `Les ${h.length} résultats seront supprimés de ce téléphone. Impossible de revenir en arrière.`, ok: 'Effacer', danger: true })) {
        localStorage.removeItem(HKEY); renderHistory();
      }
    });
  });
}

/* ---------------- À propos ---------------- */
function renderAbout() {
  show(`<section class="view about">
    <a class="back" href="#">${ICON.back}<span>Accueil</span></a>
    <h1>À propos</h1>
    <div class="hero small">${ART.home()}</div>
    <div class="panel prose">
      <h2>Test QI ${VERSION}</h2>
      <p>Six épreuves aux items générés au hasard à chaque test : matrices, suites de nombres, rotation mentale, mémoire des chiffres, recherche de symboles et réflexes. Aucune question n’est copiée d’un test publié.</p>
      <h2>Comment le score est calculé</h2>
      <p>Pour les matrices, les suites et la rotation, la difficulté s’ajuste à tes réponses et ton niveau est estimé par un modèle statistique (EAP). Les autres épreuves sont comparées à des moyennes adultes tirées d’études publiées. Les six résultats sont combinés, pondérés, puis ramenés sur une échelle de moyenne 100 et d’écart type 15.</p>
      <p>La marge d’erreur (à 90 %) vient de la précision de chaque épreuve, plus une part d’incertitude parce que les normes sont approximatives.</p>
      <h2>Honnêtement</h2>
      <p>C’est une estimation ludique, pas un QI officiel ni un outil médical. Seul un psychologue, avec un test standardisé, peut mesurer un QI.</p>
      <h2>Tes données</h2>
      <p>Tout reste sur ton téléphone. Rien n’est envoyé sur internet.</p>
      <h2>Crédits</h2>
      <p>Basé sur <a href="https://github.com/maxmila0219-alt/neuromap" rel="noopener">NeuroMap</a>, par <a href="https://github.com/maxmila0219-alt" rel="noopener">maxmila0219-alt</a>, sous licence MIT (« Copyright (c) 2026 NeuroMap contributors »). Les générateurs de matrices et de suites et le calcul EAP sont adaptés de NeuroMap. <a href="LICENSE">Lire la licence</a>.</p>
      <p>Illustrations et sons créés pour cette app (sons synthétisés en direct).</p>
    </div>
  </section>`);
}

/* ---------------- Typographie française (espaces insécables) ---------------- */
function frTypo(node) {
  const w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  for (let t = w.nextNode(); t; t = w.nextNode()) {
    const v = t.nodeValue;
    const f = v.replace(/ ([:;!?»%])/g, '\u202f$1').replace(/« /g, '«\u202f');
    if (f !== v) t.nodeValue = f;
  }
}
new MutationObserver((muts) => { for (const m of muts) for (const nd of m.addedNodes) if (nd.nodeType === 1) frTypo(nd); else if (nd.nodeType === 3 && nd.parentNode) frTypo(nd.parentNode); })
  .observe(document.body, { childList: true, subtree: true });

/* ---------------- Navigation ---------------- */
function route() {
  const hsh = location.hash;
  if (run && hsh !== '#test') { confirmQuit(); return; }
  if (hsh === '#test') { if (!run) startTest(); return; }
  if (hsh === '#historique') return renderHistory();
  if (hsh === '#apropos') return renderAbout();
  if (hsh.startsWith('#resultat/')) {
    const e = loadHistory().find((x) => x.id === hsh.slice(10));
    if (e) return renderResult(e);
  }
  renderHome();
}
addEventListener('hashchange', route);

/* ---------------- Son, ciel, service worker ---------------- */
const soundBtn = document.getElementById('sound');
const paintSound = () => { soundBtn.setAttribute('aria-pressed', String(sfx.on)); soundBtn.setAttribute('aria-label', sfx.on ? 'Son activé, toucher pour couper' : 'Son coupé, toucher pour activer'); soundBtn.classList.toggle('off', !sfx.on); };
soundBtn.addEventListener('click', () => { sfx.toggle(); paintSound(); });
paintSound();
addEventListener('pointerdown', () => sfx.unlock(), { once: true, capture: true });
addEventListener('keydown', () => sfx.unlock(), { once: true, capture: true });

(function sky() {
  const svg = document.getElementById('sky');
  let s = '', a = 7;
  const r = () => ((a = (a * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) s += `<circle cx="${(r() * 100).toFixed(2)}%" cy="${(r() * 100).toFixed(2)}%" r="${(0.4 + r() * 1.1).toFixed(2)}" ${i % 4 === 0 ? `class="tw" style="--d:${(r() * 5).toFixed(2)}s"` : ''} fill="#fff3d6" fill-opacity="${(0.3 + r() * 0.6).toFixed(2)}"/>`;
  svg.innerHTML = s;
})();

document.getElementById('ver').textContent = VERSION;
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
route();
