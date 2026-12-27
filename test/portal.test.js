'use strict';
// Offline checks on the builders' helpers and on the committed pages.
// Run after a build: node build-chronology.js && node build-index.js && node --test

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const chronology = require('../build-chronology.js');
const landing = require('../build-index.js');

const ROOT = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(ROOT, ...p), 'utf8');
const LOCALES = ['en', 'es', 'pt'];
const stats = JSON.parse(read('chronology', 'stats.json'));
const cards = landing.GROUPS.flatMap((g) => g.cards);

test('glossary markers become links showing their label', () => {
  assert.strictEqual(
    chronology.renderText('a <b> [[muqaddam]] of the [[cdf-ddf|Holy Office]]'),
    'a &lt;b&gt; <a class="glossary-link" href="https://cronologia.github.io/glossary/muqaddam/">muqaddam</a>' +
      ' of the <a class="glossary-link" href="https://cronologia.github.io/glossary/cdf-ddf/">Holy Office</a>'
  );
  assert.strictEqual(chronology.stripMarkers('The [[cdf-ddf|Holy Office]] and [[praxis]]'), 'The Holy Office and praxis');
});

test('no raw marker survives in a committed page', () => {
  for (const lang of LOCALES) {
    for (const page of [`${lang}/index.html`, `${lang}/chronology/index.html`]) {
      assert.ok(!read(page).includes('[['), `${page} prints a raw [[marker]]`);
    }
  }
});

test('periods are decades from 1800 and centuries before, with no year 0', () => {
  const at = (y) => { const p = chronology.periodOf(y); return [p.id, p.from, p.to]; };
  assert.deepStrictEqual(at(2026), ['d2020', 2020, 2029]);
  assert.deepStrictEqual(at(1800), ['d1800', 1800, 1809]);
  assert.deepStrictEqual(at(1799), ['c18', 1701, 1799]);
  assert.deepStrictEqual(at(1700), ['c17', 1601, 1700]);
  assert.deepStrictEqual(at(1), ['c1', 1, 100]);
  assert.deepStrictEqual(at(-1), ['c-1', -100, -1]);
  assert.deepStrictEqual(at(-101), ['c-2', -200, -101]);
});

test('the grid keeps every event, one empty period, and one break per longer gap', () => {
  const years = [-4, 30, 250, 650, 1799, 1800, 1890];
  const { columns, rows } = chronology.buildMatrix(years.map((year) => ({ year, project: 'x' })), [{ id: 'x' }]);
  assert.deepStrictEqual(
    columns.map((c) => (c.break ? `${c.from}..${c.to}` : c.id)),
    ['c-1', 'c1', 'c2', 'c3', '301..600', 'c7', '701..1700', 'c18', 'd1800', '1810..1889', 'd1890']
  );
  assert.strictEqual(rows[0].total, years.length);
  assert.strictEqual(rows[0].cells.reduce((a, b) => a + (b || 0), 0), years.length);
});

test('every grid cell jumps to a heading that exists', () => {
  for (const lang of LOCALES) {
    const html = read(lang, 'chronology', 'index.html');
    const ids = new Set([...html.matchAll(/<h2 class="decade" id="([^"]+)"/g)].map((m) => m[1]));
    const targets = [...html.matchAll(/<a href="#([^"]+)" data-project/g)].map((m) => m[1]);
    assert.ok(targets.length > 0);
    for (const target of targets) assert.ok(ids.has(target), `${lang}: no heading #${target}`);
  }
});

test('card dates are the first and last event year of each dataset', () => {
  const html = read('en', 'index.html');
  const text = (y) => (y > 0 ? String(y) : `${-y} BCE`);
  for (const { id } of cards) {
    const [first, last] = stats.years[id];
    const card = html.match(new RegExp(`href="/${id}/(?:en/)?">\\s*<span class="years">([^<]*)<`));
    assert.strictEqual(card && card[1], `Events ${text(first)}–${text(last)}`, id);
  }
});

test('the timeline, the landing cards and the README list the same projects', () => {
  const ids = chronology.PROJECTS.map((p) => p.id).sort();
  assert.deepStrictEqual(cards.map((c) => c.id).sort(), ids);
  assert.strictEqual(stats.projects, ids.length);
  const section = read('README.md').split('## The projects')[1].split('### Support repositories')[0];
  assert.deepStrictEqual([...section.matchAll(/^\| \[`([a-z]+)`\]/gm)].map((m) => m[1]).sort(), ids);
});

test('translations cover every English string and keep no stale one', () => {
  const used = new Set([
    ...Object.values(chronology.S),
    ...Object.values(landing.S),
    ...landing.PRINCIPLES.flatMap((p) => [p.strong, p.text]),
    ...landing.GROUPS.flatMap((g) => [g.heading, g.desc, ...g.cards.flatMap((c) => [c.title, c.desc])]),
  ]);
  for (const lang of ['es', 'pt']) {
    const keys = Object.keys(JSON.parse(read('i18n', `${lang}.json`)).strings);
    assert.deepStrictEqual([...used].filter((s) => !keys.includes(s)), [], `${lang}: missing`);
    assert.deepStrictEqual(keys.filter((k) => !used.has(k)), [], `${lang}: stale`);
  }
});

test('a download that fails for a moment is tried again; a missing file is not', async (t) => {
  const answers = (...codes) => {
    let n = 0;
    t.mock.method(globalThis, 'fetch', async () => { const status = codes[Math.min(n, codes.length - 1)]; n += 1; return { ok: status === 200, status, json: async () => 'data' }; });
    return () => n;
  };
  let calls = answers(503, 503, 200);
  assert.strictEqual(await chronology.fetchJson('u', { wait: 1 }), 'data');
  assert.strictEqual(calls(), 3);
  calls = answers(404);
  await assert.rejects(chronology.fetchJson('u', { wait: 1 }), /^Error: 404 u$/);
  assert.strictEqual(calls(), 1);
  calls = answers(503);
  await assert.rejects(chronology.fetchJson('u', { wait: 1 }), /503 u/);
  assert.strictEqual(calls(), 5);
});

test('a dated status claim keeps its date on the combined timeline', () => {
  const partido = JSON.parse(read('projects', 'partido', 'data', 'chronology.json'));
  const dated = partido.events.filter((e) => e.asOf);
  assert.ok(dated.length > 0);
  for (const [lang, phrase] of [['en', 'as of '], ['es', 'situación al '], ['pt', 'situação em ']]) {
    const html = read(lang, 'chronology', 'index.html');
    const cards = html.split('<article class="ev ev-partido"').slice(1);
    const shown = cards.filter((c) => c.split('</article>')[0].includes(`<span class="as-of">(${phrase}`));
    assert.strictEqual(shown.length, dated.length, lang);
  }
});
