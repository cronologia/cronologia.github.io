# Cronologia — Centro Dom Vital and Brazilian Catholic Action

An open, source-referenced chronology of lay Catholic organisations in Brazil
from **1921 to 1968**: the review **A Ordem**, the **Centro Dom Vital**, the
**Liga Eleitoral Católica** (LEC), the **Ação Católica Brasileira** (ACB) and its
youth branches (JUC, JEC, JOC).

**Site:** <https://cronologia.github.io/cdv/> · part of the
[Cronologia](https://cronologia.github.io/) project family. For now the project
is hosted in the portal's repository, in `projects/cdv/`.

## Method

- `data/chronology.json` is the single source of truth. Every fact and event has
  `sources[]`. Where sources disagree, the entry gives each date with its source.
- Judgements on politics name the person who makes them. `AGENTS.md` has the
  rules for this subject; `context.md` has the background and the list of sources
  that could not be opened.
- The scope, and where each departure is handed to another site, is in
  `adrs/0002-scope.md`.
- Build and check: `node scripts/validate-data.js && node build.js && node --test`.
- English is authoritative. Spanish and Brazilian Portuguese were written by the
  assistant and have not been reviewed by a person; the pages say so.

## Status

Written on 2026-12-27: 45 events, 9 facts, 15 figures, 8 organizations, 6
disambiguation items, 44 references. The main figure is the branch timeline.

Known limits:

- Many dates rest on one work, the DHBB of FGV CPDOC. The entries say so.
- The issues of *A Ordem* could not be opened, nor Margaret Todaro's studies.
- There is no map: the shared list of places has no entry for Rio de Janeiro.
