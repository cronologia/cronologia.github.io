#!/usr/bin/env node
'use strict';
/**
 * build-chronology.js — master chronology for the Cronologia portal.
 *
 * Fetches every project's public dataset (raw.githubusercontent.com, branch
 * main; a project hosted in projects/ is read from disk), merges all events into one timeline tagged by project, and writes
 * one page per locale — {en,es,pt}/chronology/index.html — each with the
 * project × period grid (the aggregate view, issue #22: decades from 1800,
 * centuries before) above the filterable card list. Zero dependencies (Node 18+, global fetch).
 *
 * i18n (issues #20/#16, core#9): the hub serves the DOMAIN ROOT, so the
 * locale is the FIRST path segment. UI strings come from i18n/{es,pt}.json
 * (exact-English-string-keyed, same convention as the project sites; missing
 * key → English fallback, reported). Event titles/text are reused from each
 * project's own committed data/i18n caches where the project has shipped
 * that locale — the hub never re-translates; English is the fallback, and
 * non-English pages carry the family's machine-translation disclaimer.
 *
 * It also writes chronology/stats.json (event total, project count, and each
 * project's first and last event year), which build-index.js bakes into the
 * landing banner and the cards so the figures are right by construction
 * instead of hand-maintained (issues #21, #60). The /chronology/
 * redirect stub is written by build-index.js. Run this script first:
 *
 * Usage: node build-projects.js && node build-chronology.js && node build-index.js
 */

const fs = require('fs');
const path = require('path');
const { isHosted, projectDir } = require('./build-projects.js');

const SITE = 'https://cronologia.github.io';
const RAW = 'https://raw.githubusercontent.com/cronologia';
const LOCALES = ['en', 'es', 'pt'];

// Project registry: accent colors mirror each site's identity.
const PROJECTS = [
  { id: 'fsp', label: 'Foro de São Paulo', color: '#b8252b', dark: '#7a1418', file: 'data/forum.json' },
  { id: 'fsspx', label: 'FSSPX', color: '#1e4f8f', dark: '#12365f', file: 'data/chronology.json' },
  { id: 'kofc', label: 'Knights of Columbus', color: '#0b3d91', dark: '#072a66', file: 'data/chronology.json' },
  { id: 'tl', label: 'Liberation Theology', color: '#1b7a3d', dark: '#114f27', file: 'data/chronology.json' },
  { id: 'tariqa', label: 'Tariqa Maryamiyya', color: '#0e7490', dark: '#0a4e60', file: 'data/chronology.json' },
  { id: 'perennialism', label: 'Perennialism', color: '#5b21b6', dark: '#3b1580', file: 'data/chronology.json' },
  { id: 'celam', label: 'CELAM', color: '#831843', dark: '#5a0f2e', file: 'data/chronology.json' },
  { id: 'grupopuebla', label: 'Grupo de Puebla', color: '#c2410c', dark: '#8a2d08', file: 'data/chronology.json' },
  { id: 'tfp', label: 'TFP', color: '#713f12', dark: '#4a290b', file: 'data/chronology.json' },
  { id: 'rcc', label: 'RCC', color: '#be185d', dark: '#831244', file: 'data/chronology.json' },
  { id: 'olavo', label: 'Olavo de Carvalho', color: '#7d5a1a', dark: '#4e3810', file: 'data/chronology.json' },
  { id: 'guadalupe', label: 'Guadalupe', color: '#9c3848', dark: '#6e2733', file: 'data/chronology.json' },
  { id: 'gracas', label: 'Medalha Milagrosa', color: '#1f7a72', dark: '#14524c', file: 'data/chronology.json' },
  { id: 'lasalette', label: 'La Salette', color: '#a35b2c', dark: '#713e1d', file: 'data/chronology.json' },
  { id: 'lourdes', label: 'Lourdes', color: '#2f7d4f', dark: '#1e5434', file: 'data/chronology.json' },
  { id: 'fatima', label: 'Fátima', color: '#2f4f9e', dark: '#1f346b', file: 'data/chronology.json' },
  { id: 'lagrimas', label: 'Our Lady of Tears', color: '#2e6f8e', dark: '#1e4a60', file: 'data/chronology.json' },
  { id: 'cimbres', label: 'Cimbres', color: '#6b4f8e', dark: '#4a3663', file: 'data/chronology.json' },
  { id: 'medjugorje', label: 'Medjugorje', color: '#536878', dark: '#39485a', file: 'data/chronology.json' },
  { id: 'aparecida', label: 'Aparecida', color: '#1b2a5e', dark: '#101b40', file: 'data/chronology.json' },
  { id: 'corcao', label: 'Gustavo Corção', color: '#6e1f2c', dark: '#47131c', file: 'data/chronology.json' },
  { id: 'marioferreirasantos', label: 'Mário Ferreira dos Santos', color: '#7b2d5e', dark: '#521d3f', file: 'data/chronology.json' },
  { id: 'santos', label: 'Saints', color: '#8a6a16', dark: '#5c460e', file: 'data/chronology.json' },
  { id: 'cristo', label: 'Jesus and the relics', color: '#4338a0', dark: '#2d2570', file: 'data/chronology.json' },
  { id: 'cdv', label: 'Centro Dom Vital', color: '#4d6127', dark: '#35431b', file: 'data/chronology.json' },
  { id: 'partido', label: 'Partido dos Trabalhadores', color: '#a626b3', dark: '#74187f', file: 'data/chronology.json' },
];

const ANALYTICS = `  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-R9LV1QZHVE"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-R9LV1QZHVE');
  </script>`;

/**
 * Which translation disclaimer a locale gets, decided by the dictionary's OWN
 * `_meta` rather than asserted.
 *
 * This used to be hardcoded to "machine translation" in both generators. It was
 * never true: these dictionaries are authored (see `_meta.generatedBy`), and the
 * hub has no translation backend at all. The same defect was fixed in the
 * project template (cronologia/core#66, #69) and did not reach here, because the
 * hub has its own minimal generators rather than the template's build.js.
 *
 * Three honest states; the page states whichever holds:
 *   reviewed  — `_meta.humanReviewed === true`
 *   machine   — `_meta.generatedBy` begins with a named translation script
 *   authored  — anything else: written by hand or by an assistant, unreviewed
 *
 * `authored` is the default deliberately. Claiming machine translation over
 * authored prose invites a reader to discount text somebody stands behind, and
 * on a site whose whole argument is that provenance is tracked, the one string
 * every non-English reader sees should not be the false one.
 */
function disclaimerFor(lang) {
  if (lang === 'en') return '';
  const set = DISCLAIMERS[lang];
  if (!set) return '';
  let meta = {};
  try {
    meta = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n', `${lang}.json`), 'utf8'))._meta || {};
  } catch { /* no cache: fall through to authored */ }
  if (meta.humanReviewed === true) return set.reviewed;
  if (typeof meta.generatedBy === 'string' && /^scripts\/translate\.js\b/.test(meta.generatedBy.trim())) return set.machine;
  return set.authored;
}

const DISCLAIMERS = {
  es: {
    machine: '\u{1F310} Traducci\u00f3n autom\u00e1tica del ingl\u00e9s; la p\u00e1gina en ingl\u00e9s es la versi\u00f3n de referencia.',
    authored: '\u{1F310} Traducci\u00f3n del ingl\u00e9s escrita por el asistente, sin revisi\u00f3n humana; la p\u00e1gina en ingl\u00e9s es la versi\u00f3n de referencia.',
    reviewed: '\u{1F310} Traducci\u00f3n del ingl\u00e9s revisada por una persona; la p\u00e1gina en ingl\u00e9s es la versi\u00f3n de referencia.',
  },
  pt: {
    machine: '\u{1F310} Tradu\u00e7\u00e3o autom\u00e1tica do ingl\u00eas; a p\u00e1gina em ingl\u00eas \u00e9 a vers\u00e3o de refer\u00eancia.',
    authored: '\u{1F310} Tradu\u00e7\u00e3o do ingl\u00eas escrita pelo assistente, sem revis\u00e3o humana; a p\u00e1gina em ingl\u00eas \u00e9 a vers\u00e3o de refer\u00eancia.',
    reviewed: '\u{1F310} Tradu\u00e7\u00e3o do ingl\u00eas revista por uma pessoa; a p\u00e1gina em ingl\u00eas \u00e9 a vers\u00e3o de refer\u00eancia.',
  },
};

const esc = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---- glossary cross-links ----------------------------------------------------
// The projects' text may carry [[term-id]] or [[term-id|visible text]] markers.
// Same grammar and output as the project template's build.js (cronologia/core).

const GLOSSARY_BASE = `${SITE}/glossary/`;
const GLOSSARY_MARKER = /\[\[([a-z0-9][a-z0-9-]*)(?:\|([^\]|]*))?\]\]/g;
const markerLabel = (id, label) => (label && label.trim() ? label : id);

/** Escape a prose field, then expand its markers into glossary links. */
const renderText = (s) =>
  esc(s).replace(GLOSSARY_MARKER, (_m, id, label) =>
    `<a class="glossary-link" href="${GLOSSARY_BASE}${id}/">${markerLabel(id, label)}</a>`);

/** Markers reduced to their visible text, for titles (already inside a link). */
const stripMarkers = (s) => String(s ?? '').replace(GLOSSARY_MARKER, (_m, id, label) => markerLabel(id, label));

const NUMBER_WORDS = {
  en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'],
  es: ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'],
  pt: ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove', 'vinte'],
};
const numberWord = (lang, n) => (NUMBER_WORDS[lang] || NUMBER_WORDS.en)[n] || String(n);

// UI strings (English is authoritative; es/pt come from i18n/*.json).
const S = {
  titleTag: 'Master chronology — Cronologia',
  metaDesc: 'Every event of the Cronologia family on one timeline: {projects} source-referenced chronologies of political and religious history, merged and filterable by project.',
  home: '← Cronologia',
  h1: 'Master chronology',
  headerLead: 'All {events} events of the {projects} project chronologies on one timeline — filter by project, click any event for the full cited entry on its project site. Intersections the projects document separately become visible side by side here.',
  chipAll: 'All',
  gridHeading: 'Events by project and period',
  gridLive: 'Hover, tap or tab through the cells for details; a cell filters the timeline to its project and jumps to its period.',
  gridScroll: '← Scroll the grid sideways for earlier periods.',
  capEncoding: 'Cell shade and the printed count encode the same number (never colour alone).',
  capOrder: "Rows are ordered by each project's first event — a narrative choice, not a neutral ordering.",
  capBuckets: 'Years before 1800 are grouped by century, so a cell there covers ten times as many years as a decade cell. Both hide bursts within them: an even shade does not imply an even spread.',
  capBreak: 'The ⋯ column is an explicit break — {gaps} — not a dense stretch.',
  gapNote: 'no events {from}–{to}',
  capGenerated: "Counts are generated from the projects' public datasets ({date}).",
  colProject: 'project',
  colTotal: 'total',
  byCentury: 'By century',
  byDecade: 'By decade',
  // A translation may use {roman} instead of {ordinal} ("siglo XVI").
  century: '{ordinal} century',
  centuryShort: '{ordinal}',
  // Suffix for years before the common era: a negative year is that many
  // years BCE (-4 is 4 BCE; there is no year 0), as in core#100.
  bce: 'BCE',
  asOf: 'as of {date}',
  flagTitle: 'date not fully verified — see the project page',
  eventOne: 'event',
  eventMany: 'events',
  footer: "Generated {date} from the projects' public datasets. Each event's citations are on its project page.",
  footerUncited: 'No source is linked there yet for: {list}.',
  langLabel: 'Language',
};

function loadDict(lang) {
  if (lang === 'en') return null;
  const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n', `${lang}.json`), 'utf8'));
  return d.strings || {};
}

function makeT(lang) {
  const dict = loadDict(lang);
  const missing = new Set();
  const t = (s) => {
    if (lang === 'en') return s;
    const v = dict[s];
    if (v === undefined) { missing.add(s); return s; }
    return v;
  };
  t.missing = missing;
  return t;
}

/** One file that GitHub refuses for a moment must not lose the whole rebuild. */
async function fetchJson(url, { tries = 5, wait = 2000 } = {}) {
  for (let n = 1; ; n += 1) {
    let status = 'network error';
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
      status = res.status;
      if (status < 500 && status !== 429) n = tries; // a real answer, such as 404
    } catch (e) { status = e.message; }
    if (n >= tries) throw new Error(`${status} ${url}`);
    await new Promise((done) => { setTimeout(done, wait * 2 ** (n - 1)); });
  }
}

async function headOk(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' });
    return res.ok;
  } catch {
    return false;
  }
}

function adaptFsp(data) {
  return (data.meetings || []).map((m) => ({
    year: m.year,
    date: m.dates || String(m.year),
    dateVerified: m.datesVerified !== false,
    title: `${m.edition && m.edition !== '—' ? `${m.edition} ` : ''}Encontro — ${m.city}, ${m.country}`,
    text: m.notes || '',
    link: `${SITE}/fsp/meetings/${m.year}.html`,
    sub: `meetings/${m.year}.html`, // locale-aware deep link target within the project
    cited: Boolean(m.declarationUrl || (m.officialDocs || []).length || (m.sources || []).length),
  }));
}

function adaptStandard(data, id) {
  return (data.events || []).map((ev) => ({
    year: ev.year,
    date: ev.date || String(ev.year),
    dateVerified: ev.dateVerified !== false,
    title: ev.title,
    text: ev.text || '',
    // A status claim ("we found no ruling") is only true as of the day it was
    // checked. The page's own generation date cannot stand in for it.
    asOf: ev.asOf || null,
    link: `${SITE}/${id}/#chronology`,
    cited: (ev.sources || []).length > 0,
  }));
}

// ---- project × period grid (issues #22, #60) --------------------------------

// Decades from here on; everything earlier is grouped by century. One project
// reaches back to 6 BCE, and decades all the way down made a 98-column grid.
const DECADES_FROM = 1800;

// A negative year is BCE (core#100): -4 is 4 BCE, and there is no year 0.
const yearText = (y, t) => (y > 0 ? String(y) : `${-y} ${t(S.bce)}`);

/**
 * The period a year falls in. Both the grid columns and the headings of the
 * card list use it, so a cell always has a heading to jump to. `n` is the
 * decade (1890) or the century (16; -1 is the 1st century BCE).
 */
function periodOf(year) {
  if (year >= DECADES_FROM) {
    const n = Math.floor(year / 10) * 10;
    return { id: `d${n}`, decade: true, n, from: n, to: n + 9 };
  }
  if (year > 0) {
    const n = Math.ceil(year / 100);
    return { id: `c${n}`, decade: false, n, from: n * 100 - 99, to: Math.min(n * 100, DECADES_FROM - 1) };
  }
  const n = -Math.ceil(-year / 100);
  return { id: `c${n}`, decade: false, n, from: n * 100, to: n * 100 + 99 };
}

/** The first year after a period, skipping the year 0 that does not exist. */
const yearAfter = (period) => (period.to === -1 ? 1 : period.to + 1);

function ordinal(n) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${(!teen && ['th', 'st', 'nd', 'rd'][n % 10]) || 'th'}`;
}

function roman(n) {
  let out = '';
  for (const [v, s] of [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) {
    while (n >= v) { out += s; n -= v; }
  }
  return out;
}

function centuryText(template, n, t) {
  const text = t(template).replace('{ordinal}', ordinal(Math.abs(n))).replace('{roman}', roman(Math.abs(n)));
  return n < 0 ? `${text} ${t(S.bce)}` : text;
}
const periodLabel = (p, t) => (p.decade ? `${p.n}s` : centuryText(S.century, p.n, t));
const columnLabel = (p, t) => (p.decade ? String(p.n) : centuryText(S.centuryShort, p.n, t));

function buildMatrix(all, projects) {
  const perProject = new Map(projects.map((p) => [p.id, new Map()]));
  const present = new Set();
  const firstEvent = new Map();
  for (const ev of all) {
    const { id } = periodOf(ev.year);
    present.add(id);
    const m = perProject.get(ev.project);
    m.set(id, (m.get(id) || 0) + 1);
    if (!firstEvent.has(ev.project) || ev.year < firstEvent.get(ev.project)) {
      firstEvent.set(ev.project, ev.year);
    }
  }
  // Columns: a single empty period stays as a visible empty column; a run of
  // two or more becomes ONE explicit labelled break column — a gap is
  // information, and it must not read as a dense stretch (same rule as the
  // chronology spine, core#22).
  const years = all.map((ev) => ev.year);
  const last = Math.max(...years);
  const columns = [];
  let empty = [];
  for (let p = periodOf(Math.min(...years)); p.from <= last; p = periodOf(yearAfter(p))) {
    if (!present.has(p.id)) { empty.push(p); continue; }
    if (empty.length >= 2) {
      columns.push({ break: true, decade: empty[0].decade, from: empty[0].from, to: empty[empty.length - 1].to });
    } else {
      columns.push(...empty);
    }
    empty = [];
    columns.push(p);
  }
  const rows = projects
    .filter((p) => firstEvent.has(p.id))
    .sort((a, b) => firstEvent.get(a.id) - firstEvent.get(b.id))
    .map((p) => {
      const m = perProject.get(p.id);
      const cells = columns.map((c) => (c.break ? null : m.get(c.id) || 0));
      return { project: p, cells, total: [...m.values()].reduce((a, b) => a + b, 0) };
    });
  const max = Math.max(...rows.flatMap((r) => r.cells.filter((n) => n !== null)));
  return { columns, rows, max };
}

function renderGrid({ columns, rows, max }, generatedAt, t) {
  const breaks = columns.filter((c) => c.break);
  const head = columns
    .map((c) =>
      c.break
        ? `<th scope="col" class="col-break" title="${esc(t(S.gapNote).replace('{from}', yearText(c.from, t)).replace('{to}', yearText(c.to, t)))}">⋯</th>`
        : `<th scope="col" title="${esc(periodLabel(c, t))}">${esc(columnLabel(c, t))}</th>`
    )
    .join('');

  const centuries = columns.filter((c) => !c.decade).length;
  const decades = columns.length - centuries;
  const group = (n, label) => (n ? `<th scope="colgroup" colspan="${n}" class="era"><span>${esc(t(label))}</span></th>` : '');
  const eras = group(centuries, S.byCentury) + group(decades, S.byDecade);

  const body = rows
    .map(({ project: p, cells, total }) => {
      const tds = cells
        .map((n, i) => {
          const c = columns[i];
          if (c.break) return '<td class="c gap" aria-hidden="true"></td>';
          if (!n) return '<td class="c c0"><span aria-hidden="true">·</span></td>';
          const ratio = n / max;
          const say = `${p.label}, ${periodLabel(c, t)}: ${n} ${n === 1 ? t(S.eventOne) : t(S.eventMany)}`;
          return `<td class="c${ratio > 0.55 ? ' hi' : ''}" style="--i:${ratio.toFixed(2)}">` +
            `<a href="#${c.id}" data-project="${p.id}" data-say="${esc(say)}" aria-label="${esc(say)}">${n}</a></td>`;
        })
        .join('');
      return `        <tr><th scope="row"><span class="sw" style="background:${p.color}"></span>${esc(p.label)}</th>${tds}<td class="tot">${total}</td></tr>`;
    })
    .join('\n');

  const gaps = breaks.map((b) => t(S.gapNote).replace('{from}', yearText(b.from, t)).replace('{to}', yearText(b.to, t))).join('; ');
  const breakNote = breaks.length ? ` ${t(S.capBreak).replace('{gaps}', gaps)}` : '';

  return `    <section class="grid-section" aria-labelledby="grid-h">
      <h2 id="grid-h">${esc(t(S.gridHeading))}</h2>
      <p class="grid-live" id="grid-live" aria-live="polite">${esc(t(S.gridLive))}</p>
      <p class="grid-scroll" id="grid-scroll" hidden>${esc(t(S.gridScroll))}</p>
      <div class="viz-scroll" id="grid-box">
        <table class="pd-grid">
          <thead>
            <tr><th scope="col" rowspan="2" class="corner">${esc(t(S.colProject))}</th>${eras}<th scope="col" rowspan="2" class="tot">${esc(t(S.colTotal))}</th></tr>
            <tr>${head}</tr>
          </thead>
          <tbody>
${body}
          </tbody>
        </table>
      </div>
      <p class="grid-caption">${esc(t(S.capEncoding))}
      ${esc(t(S.capOrder))}
      ${esc(t(S.capBuckets))}${esc(breakNote)}
      ${esc(t(S.capGenerated).replace('{date}', generatedAt))}</p>
    </section>
`;
}

// ---- page -------------------------------------------------------------------

function langSwitch(lang, t) {
  const links = LOCALES.map((l) =>
    l === lang
      ? `<span class="lang-current" aria-current="true">${l.toUpperCase()}</span>`
      : `<a href="/${l}/chronology/" hreflang="${l}">${l.toUpperCase()}</a>`
  ).join('');
  return `<nav class="lang-switch" aria-label="${esc(t(S.langLabel))}">${links}</nav>`;
}

/** ' (as of 27 December 2026)' for an event that carries `asOf`, else ''. */
function asOfNote(ev, lang, t) {
  if (!ev.asOf) return '';
  const locale = { en: 'en-GB', es: 'es', pt: 'pt-BR' }[lang] || lang;
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' })
    .format(new Date(`${ev.asOf}T00:00:00Z`));
  return ` <span class="as-of">(${esc(t(S.asOf).replace('{date}', date))})</span>`;
}

function renderPage(lang, t, events, counts, matrix, generatedAt) {
  const chipCss = PROJECTS.map(
    (p) => `    .chip-${p.id} { --pc: ${p.color}; --pd: ${p.dark}; }\n    .ev-${p.id} { --pc: ${p.color}; --pd: ${p.dark}; border-left-color: ${p.color}; } .ev-${p.id} .ev-project { color: ${p.dark}; }`
  ).join('\n');

  const chips = PROJECTS.map(
    (p) =>
      `        <button class="chip chip-${p.id} on" data-project="${p.id}">${esc(p.label)} <span class="n">${counts[p.id]}</span></button>`
  ).join('\n');

  let body = '';
  let lastPeriod = null;
  for (const ev of events) {
    const period = periodOf(ev.year);
    if (period.id !== lastPeriod) {
      body += `      <h2 class="decade" id="${period.id}">${esc(periodLabel(period, t))}</h2>\n`;
      lastPeriod = period.id;
    }
    const flag = ev.dateVerified ? '' : ` <span class="flag" title="${esc(t(S.flagTitle))}">?</span>`;
    body += `      <article class="ev ev-${ev.project}" data-project="${ev.project}">
        <div class="ev-year">${esc(yearText(ev.year, t))}${flag}</div>
        <div class="ev-body">
          <span class="ev-project">${esc(ev.projectLabel)}</span>
          <h3><a href="${esc(ev.link)}">${esc(stripMarkers(ev.title))}</a></h3>
          ${ev.text ? `<p>${renderText(ev.text)}${asOfNote(ev, lang, t)}</p>` : ''}
        </div>
      </article>\n`;
  }

  const uncited = events
    .filter((ev) => !ev.cited)
    .map((ev) => `<a href="${esc(ev.link)}">${esc(stripMarkers(ev.title))} (${esc(yearText(ev.year, t))})</a>`);
  const uncitedNote = uncited.length ? ` ${esc(t(S.footerUncited)).replace('{list}', () => uncited.join('; '))}` : '';

  const total = events.length;
  const nWord = numberWord(lang, PROJECTS.length);
  const headerLead = t(S.headerLead).replace('{events}', String(total)).replace('{projects}', nWord);
  const metaDesc = t(S.metaDesc).replace('{projects}', nWord);
  const disclaimerText = disclaimerFor(lang);
  const disclaimer = disclaimerText ? `\n  <div class="i18n-disclaimer" role="note">${disclaimerText}</div>` : '';
  const alt = LOCALES.map((l) => `  <link rel="alternate" hreflang="${l}" href="${SITE}/${l}/chronology/">`).join('\n');

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(t(S.titleTag))}</title>
  <meta name="description" content="${esc(metaDesc)}" />
  <link rel="canonical" href="${SITE}/${lang}/chronology/">
${alt}
  <link rel="alternate" hreflang="x-default" href="${SITE}/chronology/">
${ANALYTICS}
  <style>
    :root { --bg: #faf8f5; --surface: #ffffff; --ink: #1d2330; --muted: #595f6b; --line: #e4e0d8; --maxw: 920px; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: var(--ink); background: var(--bg); line-height: 1.55; }
    .wrap { max-width: var(--maxw); margin: 0 auto; padding: 0 1.25rem; }
    .i18n-disclaimer { background: #fdf3e3; border-bottom: 1px solid #ecd9b0; color: #6b5518; font-size: .82rem; padding: .45rem 1.25rem; text-align: center; }
    .site-header { background: linear-gradient(135deg, #23283a, #3b4257); color: #fff; padding: 2.25rem 0 1.5rem; position: relative; }
    .site-header h1 { margin: 0 0 .25rem; font-size: 1.9rem; letter-spacing: -.5px; }
    .site-header p { margin: 0; opacity: .92; max-width: 70ch; }
    .site-header a.home { color: #cfd6e4; font-size: .85rem; text-decoration: none; }
    .lang-switch { position: absolute; top: 1rem; right: 1.25rem; font-size: .8rem; }
    .lang-switch a, .lang-switch .lang-current { color: #cfd6e4; text-decoration: none; padding: .15rem .4rem; border-radius: 4px; }
    .lang-switch .lang-current { background: rgba(255,255,255,.18); color: #fff; font-weight: 700; }
    .lang-switch a:hover { background: rgba(255,255,255,.1); }
    .filters { position: sticky; top: 0; z-index: 10; background: var(--bg); border-bottom: 1px solid var(--line); padding: .6rem 0; }
    .filters .wrap { display: flex; flex-wrap: wrap; gap: .4rem; align-items: center; }
    .chip { border: 1.5px solid var(--pc, #888); background: var(--pc, #888); color: #fff; font: inherit; font-size: .78rem; font-weight: 600; padding: .25rem .65rem; border-radius: 999px; cursor: pointer; white-space: nowrap; }
    .chip:not(.on) { background: transparent; color: var(--pd, #555); opacity: .65; }
    .chip .n { opacity: .8; font-weight: 400; }
    .chip-all { --pc: #3b4257; --pd: #23283a; }
${chipCss}
    main { padding: 1.5rem 1.25rem 3rem; }
    /* The grid needs more room than the text column, so it widens past it. */
    .grid-section { width: min(1240px, 100vw - 2.5rem); margin-left: 50%; transform: translateX(-50%); }
    .grid-section h2 { margin: .25rem 0 .35rem; font-size: 1.25rem; }
    .grid-live { margin: 0 0 .6rem; font-size: .82rem; color: var(--muted); min-height: 1.2em; }
    .viz-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
    .grid-scroll { margin: 0 0 .4rem; font-size: .78rem; color: var(--muted); }
    .pd-grid { border-collapse: separate; border-spacing: 0; font-size: .75rem; border-top: 1px solid var(--line); border-left: 1px solid var(--line); }
    .pd-grid th, .pd-grid td { padding: 0; border: 0 solid var(--line); border-width: 0 1px 1px 0; }
    .pd-grid thead th { font-size: .62rem; font-weight: 600; color: var(--muted); padding: .2rem .05rem; line-height: 1.25; background: var(--surface); }
    .pd-grid thead th.era { font-size: .68rem; }
    .pd-grid th.era span { position: sticky; left: 9.5rem; right: 3rem; padding: 0 .4rem; }
    .pd-grid thead th.corner { text-align: left; padding-left: .4rem; }
    .pd-grid thead th.corner, .pd-grid tbody th { position: sticky; left: 0; z-index: 1; }
    .pd-grid tbody th { text-align: left; font-size: .72rem; font-weight: 600; white-space: nowrap; padding: 0 .4rem; background: var(--surface); }
    .pd-grid .sw { display: inline-block; width: .6em; height: .6em; border-radius: 2px; margin-right: .35em; }
    .pd-grid td.c { min-width: 1.55rem; height: 1.9rem; text-align: center; background: rgba(35, 40, 58, calc(var(--i, 0) * .85)); }
    .pd-grid td.c a { display: block; width: 100%; height: 100%; line-height: 1.9rem; color: var(--ink); text-decoration: none; font-variant-numeric: tabular-nums; }
    .pd-grid td.c.hi a { color: #fff; }
    /* White text needs a dark enough cell: a 'hi' cell never sits in the band
       (intensity .6-.75) where neither white nor ink text reaches 4.5:1. */
    .pd-grid td.c.hi { background: rgba(35, 40, 58, calc(max(var(--i, 0), .8) * .85)); }
    .pd-grid td.c a:hover, .pd-grid td.c a:focus { outline: 2px solid #b8252b; outline-offset: -2px; }
    .pd-grid td.c0 { color: #c9c4ba; }
    .pd-grid td.gap { background: repeating-linear-gradient(-45deg, transparent 0 3px, var(--line) 3px 4px); min-width: .9rem; }
    .pd-grid td.tot, .pd-grid th.tot { min-width: 2.2rem; text-align: center; font-weight: 700; background: var(--surface); font-variant-numeric: tabular-nums; }
    .grid-caption { font-size: .78rem; color: var(--muted); max-width: 78ch; margin: .6rem 0 0; }
    .decade { font-size: 1.15rem; border-bottom: 2px solid var(--line); padding-bottom: .3rem; margin: 2rem 0 .8rem; color: var(--muted); scroll-margin-top: calc(var(--filters, 2.4rem) + .8rem); }
    .ev { display: grid; grid-template-columns: 4.2rem 1fr; gap: .9rem; background: var(--surface); border: 1px solid var(--line); border-left: 4px solid #888; border-radius: 6px; padding: .65rem .9rem; margin: 0 0 .55rem; }
    .ev.hidden { display: none; }
    .ev-year { font-weight: 700; font-size: .95rem; padding-top: .1rem; }
    .ev-project { font-size: .72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; }
    .ev-body h3 { margin: .05rem 0 .2rem; font-size: 1rem; }
    .ev-body h3 a { color: inherit; text-decoration: none; }
    .ev-body h3 a:hover { text-decoration: underline; }
    .ev-body p { margin: 0; font-size: .88rem; color: var(--muted); }
    .glossary-link { color: inherit; text-decoration: none; border-bottom: 1px dotted currentColor; }
    .glossary-link:hover { border-bottom-style: solid; }
    .flag { color: #b45309; font-weight: 700; }
    .site-footer { border-top: 1px solid var(--line); padding: 1.5rem 0; color: var(--muted); font-size: .85rem; }
    .site-footer a { color: var(--muted); }
    @media (max-width: 560px) {
      .site-header { padding: 1.3rem 0 1rem; }
      .site-header h1 { font-size: 1.4rem; }
      .lang-switch { top: .55rem; }
      .pd-grid tbody th { font-size: .66rem; max-width: 8.5rem; white-space: normal; line-height: 1.2; }
      .filters .wrap { flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none; }
      .filters .wrap::-webkit-scrollbar { display: none; }
      .ev { grid-template-columns: 3.2rem 1fr; gap: .6rem; }
    }
    @media print {
      .filters { display: none; }
      .grid-live, .grid-scroll { display: none; }
      .grid-section { width: auto; margin-left: 0; transform: none; }
      .lang-switch { display: none; }
      .i18n-disclaimer { display: none; }
      .pd-grid td.c { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .viz-scroll { overflow: visible; }
      .ev { break-inside: avoid; border: none; border-left: 3px solid #888; padding: .3rem .6rem; }
      .site-header { background: none; color: #000; }
      .site-header a.home { display: none; }
      a { text-decoration: none; color: inherit; }
    }
    /* Dark mode (core#122), matching the family's sites (core#113). */
    @media screen and (prefers-color-scheme: dark) {
      :root { color-scheme: dark; --bg: #121418; --surface: #1a1d23; --ink: #e4e6ea; --muted: #9ba2ae; --line: #2d313a; }
      .i18n-disclaimer { background: #2a2416; border-bottom-color: #4a3d1f; color: #e7c58a; }
      .chip:not(.on) { color: color-mix(in srgb, var(--pc, #888) 45%, #fff); }
      .pd-grid td.c { background: rgba(214, 220, 234, calc(var(--i, 0) * .7)); }
      .pd-grid td.c.hi a { color: #121418; }
      .pd-grid td.c.hi { background: rgba(214, 220, 234, calc(max(var(--i, 0), .8) * .7)); }
      .ev .ev-project { color: color-mix(in srgb, var(--pc, #888) 45%, #fff) !important; }
      .flag { color: #f0a35a; }
      .pd-grid td.c0 { color: #4a4f5a; }
    }
  </style>
</head>
<body>${disclaimer}
  <header class="site-header">
    <div class="wrap">
      ${langSwitch(lang, t)}
      <a class="home" href="/${lang}/">${esc(t(S.home))}</a>
      <h1>${esc(t(S.h1))}</h1>
      <p>${esc(headerLead)}</p>
    </div>
  </header>
  <div class="filters">
    <div class="wrap">
      <button class="chip chip-all" id="toggle-all">${esc(t(S.chipAll))}</button>
${chips}
    </div>
  </div>
  <main class="wrap">
${renderGrid(matrix, generatedAt, t)}${body}  </main>
  <footer class="site-footer">
    <div class="wrap">
      <p>${esc(t(S.footer).replace('{date}', generatedAt))}${uncitedNote} <a href="https://github.com/cronologia">github.com/cronologia</a></p>
    </div>
  </footer>
  <script>
    (function () {
      var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-project]'));
      var events = Array.prototype.slice.call(document.querySelectorAll('.ev'));
      var decades = Array.prototype.slice.call(document.querySelectorAll('.decade'));
      function apply() {
        var on = {};
        chips.forEach(function (c) { on[c.dataset.project] = c.classList.contains('on'); });
        events.forEach(function (e) { e.classList.toggle('hidden', !on[e.dataset.project]); });
        decades.forEach(function (d) { d.style.display = 'none'; });
        events.forEach(function (e) {
          if (!e.classList.contains('hidden')) {
            var el = e.previousElementSibling;
            while (el && !el.classList.contains('decade')) el = el.previousElementSibling;
            if (el) el.style.display = '';
          }
        });
      }
      chips.forEach(function (c) {
        c.addEventListener('click', function () { c.classList.toggle('on'); apply(); });
      });
      document.getElementById('toggle-all').addEventListener('click', function () {
        var anyOff = chips.some(function (c) { return !c.classList.contains('on'); });
        chips.forEach(function (c) { c.classList.toggle('on', anyOff); });
        apply();
      });

      // The sticky filter bar wraps to several rows on a wide screen; headings
      // reached from the grid must stop below it.
      var bar = document.querySelector('.filters');
      var measure = function () { document.documentElement.style.setProperty('--filters', bar.offsetHeight + 'px'); };
      measure();
      window.addEventListener('resize', measure);

      // Where the grid is wider than the screen, open it on the most recent
      // periods: that is where every project has events.
      var box = document.getElementById('grid-box');
      if (box && box.scrollWidth > box.clientWidth + 1) {
        box.scrollLeft = box.scrollWidth;
        document.getElementById('grid-scroll').hidden = false;
      }

      // Project × period grid: live caption + click-through filtering.
      var live = document.getElementById('grid-live');
      var grid = document.querySelector('.pd-grid');
      if (grid && live) {
        var say = function (e) {
          var a = e.target.closest ? e.target.closest('a[data-say]') : null;
          if (a) live.textContent = a.getAttribute('data-say');
        };
        grid.addEventListener('mouseover', say);
        grid.addEventListener('focusin', say);
        grid.addEventListener('click', function (e) {
          var a = e.target.closest ? e.target.closest('a[data-project]') : null;
          if (!a) return;
          // Filter to the clicked project, then let the anchor jump proceed —
          // the period heading recomputes visibility before navigation.
          chips.forEach(function (c) { c.classList.toggle('on', c.dataset.project === a.dataset.project); });
          apply();
        });
      }
    })();
  </script>
</body>
</html>
`;
}

/** One file of a project: from projects/<id>/ when hosted here, else from its repository. */
async function projectJson(id, file) {
  if (isHosted(id)) return JSON.parse(fs.readFileSync(path.join(projectDir(id), file), 'utf8'));
  return fetchJson(`${RAW}/${id}/main/${file}`);
}

/** Does the project publish this locale? */
async function shipsLocale(id, lang) {
  if (isHosted(id)) return fs.existsSync(path.join(__dirname, id, lang, 'index.html'));
  return headOk(`${RAW}/${id}/main/docs/${lang}/index.html`);
}

async function main() {
  // One fetch pass per project: dataset, shipped locales, committed i18n
  // caches (the hub reuses the projects' own translations — it never
  // re-translates event text).
  const loaded = [];
  for (const p of PROJECTS) {
    const data = await projectJson(p.id, p.file);
    const langs = new Set(['en']);
    const dicts = {};
    for (const lang of ['es', 'pt']) {
      if (await shipsLocale(p.id, lang)) {
        langs.add(lang);
        try {
          dicts[lang] = (await projectJson(p.id, `data/i18n/${lang}.json`)).strings || {};
        } catch {
          dicts[lang] = {};
        }
      }
    }
    if (!(await shipsLocale(p.id, 'en'))) langs.delete('en');
    const events = p.id === 'fsp' ? adaptFsp(data) : adaptStandard(data, p.id);
    loaded.push({ p, events, langs, dicts });
    console.log(`${p.id}: ${events.length} events${langs.size ? ` (locales: ${[...langs].sort().join(',')})` : ''}`);
  }

  const generatedAt = new Date().toISOString().slice(0, 10);
  const outStats = { events: 0, projects: PROJECTS.length, generatedAt, years: {} };
  for (const { p, events } of loaded) {
    const years = events.map((ev) => ev.year);
    outStats.years[p.id] = [Math.min(...years), Math.max(...years)];
  }

  for (const lang of LOCALES) {
    const t = makeT(lang);
    const all = [];
    const counts = {};
    for (const { p, events, langs, dicts } of loaded) {
      const dict = lang !== 'en' ? dicts[lang] : null;
      const localized = events.map((ev) => {
        const out = { ...ev, project: p.id, projectLabel: p.label };
        if (dict) {
          if (dict[ev.title]) out.title = dict[ev.title];
          if (ev.text && dict[ev.text]) out.text = dict[ev.text];
        }
        // Deep-link into the project's own locale tree where it exists; the
        // bare /<id>/ root stub drops the URL hash, so never link it with one
        // unless the project has no locale tree at all (then the root IS the
        // real page and the hash works). Events with a `sub` path (fsp's
        // meeting pages) deep-link that file inside the locale tree instead.
        const best = langs.has(lang) ? lang : langs.has('en') ? 'en' : null;
        if (ev.sub) {
          out.link = best ? `${SITE}/${p.id}/${best}/${ev.sub}` : `${SITE}/${p.id}/${ev.sub}`;
        } else {
          out.link = best ? `${SITE}/${p.id}/${best}/#chronology` : `${SITE}/${p.id}/#chronology`;
        }
        return out;
      });
      all.push(...localized);
      counts[p.id] = localized.length;
    }
    all.sort((a, b) => a.year - b.year || String(a.date).localeCompare(String(b.date)));
    const matrix = buildMatrix(all, PROJECTS);
    const html = renderPage(lang, t, all, counts, matrix, generatedAt);
    const dir = path.join(__dirname, lang, 'chronology');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    outStats.events = all.length;
    if (t.missing.size) {
      console.warn(`${lang}: ${t.missing.size} UI string(s) missing a translation (fell back to English):`);
      for (const s of t.missing) console.warn(`  - ${s.slice(0, 70)}`);
    }
    console.log(`Wrote ${lang}/chronology/index.html (${all.length} events; grid ${matrix.rows.length}×${matrix.columns.length}).`);
  }

  fs.mkdirSync(path.join(__dirname, 'chronology'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'chronology', 'stats.json'), JSON.stringify(outStats, null, 2) + '\n');
  console.log(`Wrote chronology/stats.json (${outStats.events} events, ${outStats.projects} projects).`);
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });

module.exports = { PROJECTS, S, renderText, stripMarkers, periodOf, buildMatrix, fetchJson, projectJson };
