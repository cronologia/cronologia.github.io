# Cronologia — Partido dos Trabalhadores

An open, source-referenced chronology of Brazil's **Partido dos Trabalhadores**
(PT). In depth for **1978–2003**: how unionists, Catholics from base communities and
the organised left met in one party, and what became of that meeting once it
governed. Short and dated for **2003–2026**: elections, congresses, the abortion
dispute of 2010, the impeachment and the court cases.

**Site:** <https://cronologia.github.io/partido/> · part of the
[Cronologia](https://cronologia.github.io/) project family. For now the project
is hosted in the portal's repository, in `projects/partido/`. (The id `pt` is taken:
`/pt/` is the portal in Portuguese.)

## Method

- `data/chronology.json` is the single source of truth. Every fact and event has
  `sources[]`. Where sources disagree, the entry gives each version with its source.
- Judgements name the person who makes them. `AGENTS.md` has the rules for this
  subject; `context.md` has the background, the open court cases and the list of
  sources that could not be opened.
- The scope is in `adrs/0002-scope.md`.
- Build and check: `node scripts/validate-data.js && node build.js && node --test`.
- English is authoritative. Spanish and Brazilian Portuguese were written by the
  assistant and have not been reviewed by a person; the pages say so.

## Status

Written on 2026-12-27: 51 events, 7 facts, 17 figures, 6 organizations, 4
disambiguation items, 106 references. The main figures are five threads (unions,
Catholics, organised left, party, government) and the timeline of departures.

Known limits:

- Court cases are cited from news reports: the Supreme Court's own site refused
  automated reading.
- The books of Lincoln Secco, Rachel Meneguello and Ricardo Vélez were not opened.
- There is no map: the shared list of places has no entries for these cities.
