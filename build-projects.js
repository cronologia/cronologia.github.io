#!/usr/bin/env node
'use strict';
/**
 * build-projects.js — builds the chronologies hosted inside this repository.
 *
 * A folder projects/<id>/ is a complete Cronologia project: the same files a
 * project repository has, built by its own build.js into its own docs/. This
 * script copies that docs/ to /<id>/ at the root, so the site is served at
 * https://cronologia.github.io/<id>/ — the address it keeps if it later moves
 * to a repository of its own (projects/README.md).
 *
 * Only a project the portal lists (PROJECTS in build-chronology.js) is
 * published. Any other folder here is a draft: it is validated and built, and
 * nothing is written outside it.
 *
 * Usage: node build-projects.js            build, and update /<id>/
 *        node build-projects.js --check    build, and fail if /<id>/ is out of date
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = __dirname;
/** Names at the root that belong to the portal, so no project may take them. */
const RESERVED = ['en', 'es', 'pt', 'chronology', 'i18n', 'projects', 'test', 'glossary'];

const projectDir = (id, root = ROOT) => path.join(root, 'projects', id);

/** Is this project's source a folder of this repository? */
const isHosted = (id, root = ROOT) => fs.existsSync(path.join(projectDir(id, root), 'build.js'));

function hostedIds(root = ROOT) {
  const dir = path.join(root, 'projects');
  if (!fs.existsSync(dir)) return [];
  const ids = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
  for (const id of ids) {
    if (!/^[a-z][a-z0-9-]*$/.test(id) || RESERVED.includes(id)) throw new Error(`projects/${id}: this name cannot be a site address`);
    if (!isHosted(id, root)) throw new Error(`projects/${id}: no build.js, so it is not a project`);
  }
  return ids;
}

/** Every file under dir, as sorted relative paths. */
function filesIn(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath || e.path, e.name)))
    .sort();
}

/** The paths that differ between a project's docs/ and its published copy. */
function differences(from, to) {
  const a = filesIn(from);
  const b = filesIn(to);
  const both = new Set(b);
  return [
    ...a.filter((f) => !both.has(f) || !fs.readFileSync(path.join(from, f)).equals(fs.readFileSync(path.join(to, f)))),
    ...b.filter((f) => !a.includes(f)),
  ].sort();
}

/** Make `to` an exact copy of `from`. */
function publish(from, to) {
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true });
}

function main(argv = process.argv.slice(2)) {
  const check = argv.includes('--check');
  const { PROJECTS } = require('./build-chronology.js');
  const listed = new Set(PROJECTS.map((p) => p.id));
  let stale = 0;
  for (const id of hostedIds()) {
    const cwd = projectDir(id);
    for (const script of ['scripts/validate-data.js', 'build.js']) execFileSync(process.execPath, [script], { cwd, stdio: 'inherit' });
    if (!listed.has(id)) { console.log(`${id}: draft, not published (the portal does not list it).`); continue; }
    const docs = path.join(cwd, 'docs');
    const out = path.join(ROOT, id);
    const changed = differences(docs, out);
    if (check && changed.length) {
      stale += 1;
      console.error(`${id}: /${id}/ is out of date in ${changed.length} file(s), first ${changed[0]}. Run node build-projects.js and commit the result.`);
    } else {
      if (changed.length) publish(docs, out);
      console.log(`${id}: /${id}/ ${changed.length ? `updated, ${changed.length} file(s)` : 'is up to date'}.`);
    }
  }
  return stale ? 1 : 0;
}

// Before main(): build-chronology.js, which main() loads, requires this file.
module.exports = { isHosted, hostedIds, projectDir, differences, publish, RESERVED };

if (require.main === module) process.exitCode = main();
