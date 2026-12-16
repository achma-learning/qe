#!/usr/bin/env node
'use strict';
/**
 * Print every module's « Quiz fiche » (high-yield.html?m=<slug>&d=quiz&print=1)
 * to qe-analysis/<slug>/quiz/<slug>-quiz-fiche.pdf — the "⬇ PDF" download on
 * high-yield.html. Needs Playwright + Chromium (local only, not run in CI):
 *
 *   node tools/build-hy.js && node tools/build-hy-pdf.js [slug …] && node tools/build-hy.js
 *
 * (build-hy runs again so data/_hy.js lists the PDFs.)
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..');

(async () => {
  const { chromium } = require('playwright');
  const w = {};
  new Function('window', fs.readFileSync(path.join(ROOT, 'data', '_hy.js'), 'utf8'))(w);
  const only = process.argv.slice(2);
  const slugs = Object.keys(w.QE_HY_INDEX || {}).filter(s => !only.length || only.includes(s));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const slug of slugs) {
    const url = pathToFileURL(path.join(ROOT, 'high-yield.html')).href + `?m=${encodeURIComponent(slug)}&d=quiz&print=1`;
    await page.goto(url);
    await page.waitForSelector('html.hy-print-ready', { timeout: 15000 });
    await page.emulateMedia({ media: 'print' });
    const dir = path.join(ROOT, 'qe-analysis', slug, 'quiz');
    fs.mkdirSync(dir, { recursive: true });
    const out = path.join(dir, slug + '-quiz-fiche.pdf');
    await page.pdf({
      path: out, format: 'A4', printBackground: true, preferCSSPageSize: true,
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: `<div style="font-size:8px;width:100%;text-align:center;color:#888">${slug} · quiz fiche HY · <span class="pageNumber"></span>/<span class="totalPages"></span></div>`,
    });
    console.log(`${slug.padEnd(34)} → ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} Ko)`);
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
