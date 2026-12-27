'use strict';
// The projects hosted in projects/ and their published copies (projects/README.md).

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { hostedIds, isHosted, differences, publish, settle, RESERVED } = require('../build-projects.js');
const { PROJECTS, projectJson } = require('../build-chronology.js');

const ROOT = path.join(__dirname, '..');
const tmp = (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'projects-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
};
const write = (file, text) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); };

test('a folder in projects/ with a build.js is a hosted project', (t) => {
  const root = tmp(t);
  assert.deepStrictEqual(hostedIds(root), []);
  write(path.join(root, 'projects', 'README.md'), '');
  write(path.join(root, 'projects', 'abc', 'build.js'), '');
  assert.deepStrictEqual(hostedIds(root), ['abc']);
  assert.ok(isHosted('abc', root));
  assert.ok(!isHosted('fatima', root));
});

test('a project cannot take an address the portal uses, or be half there', (t) => {
  for (const id of ['en', 'chronology', 'Bad']) {
    const root = tmp(t);
    write(path.join(root, 'projects', id, 'build.js'), '');
    assert.throws(() => hostedIds(root), /cannot be a site address/, id);
  }
  const root = tmp(t);
  write(path.join(root, 'projects', 'abc', 'notes.md'), '');
  assert.throws(() => hostedIds(root), /not a project/);
});

test('publishing makes an exact copy, and removes what the build no longer writes', (t) => {
  const root = tmp(t);
  const [from, to] = [path.join(root, 'docs'), path.join(root, 'abc')];
  write(path.join(from, 'en', 'index.html'), 'new');
  write(path.join(from, 'styles.css'), 'same');
  write(path.join(to, 'en', 'index.html'), 'old');
  write(path.join(to, 'styles.css'), 'same');
  write(path.join(to, 'gone.html'), 'x');
  assert.deepStrictEqual(differences(from, to), [path.join('en', 'index.html'), 'gone.html']);
  publish(from, to);
  assert.deepStrictEqual(differences(from, to), []);
  assert.ok(!fs.existsSync(path.join(to, 'gone.html')));
});

test('a draft with a published copy, a build without pages and a stale copy all fail', (t) => {
  const root = tmp(t);
  const at = (listed, check = true) => settle('abc', { listed, check, root }).ok;
  assert.ok(at(false), 'a draft that is not published is fine');
  assert.ok(!at(true) && !at(true, false), 'a build that wrote nothing is not up to date');
  write(path.join(root, 'projects', 'abc', 'docs', 'index.html'), 'page');
  assert.ok(!at(true), 'not published yet');
  assert.ok(at(true, false) && at(true), 'published, then up to date');
  assert.ok(!at(false), 'no longer listed, still published');
});

test('every folder the portal keeps at the root is a reserved name', () => {
  const published = new Set(PROJECTS.map((p) => p.id));
  const folders = fs.readdirSync(ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules')
    .map((e) => e.name);
  assert.deepStrictEqual(folders.filter((f) => !RESERVED.includes(f) && !published.has(f)), []);
});

test('a hosted project is published exactly when the portal lists it, and is read from disk', async () => {
  const listed = new Map(PROJECTS.map((p) => [p.id, p]));
  for (const id of hostedIds()) {
    assert.strictEqual(fs.existsSync(path.join(ROOT, id, 'index.html')), listed.has(id), id);
    const { file } = listed.get(id) || { file: 'data/chronology.json' };
    const onDisk = JSON.parse(fs.readFileSync(path.join(ROOT, 'projects', id, file), 'utf8'));
    assert.deepStrictEqual(await projectJson(id, file), onDisk);
    // The address in its data must be the one it is served at.
    assert.strictEqual(onDisk.meta.siteUrl, `https://cronologia.github.io/${id}/`);
  }
});
