import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { root, findChrome } from './server.mjs';
const svg = fs.readFileSync(`${root}/icons/icon.svg`, 'utf8');
const b = await chromium.launch({ executablePath: findChrome() });
const p = await b.newPage();
for (const [name, size, pad] of [['icon-192', 192, 0], ['icon-512', 512, 0], ['maskable-512', 512, 1]]) {
  await p.setViewportSize({ width: size, height: size });
  // Maskable : fond plein + logo réduit à 80 % (zone sûre).
  const inner = pad ? `<div style="width:100%;height:100%;background:#14254a;display:grid;place-items:center"><div style="width:80%;height:80%">${svg.replace('rx="112"', 'rx="0"')}</div></div>` : svg;
  await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px">${inner}</div><style>svg{width:100%;height:100%;display:block}</style></body></html>`);
  await p.screenshot({ path: `${root}/icons/${name}.png`, omitBackground: !pad });
}
await b.close();
console.log('icônes OK');
