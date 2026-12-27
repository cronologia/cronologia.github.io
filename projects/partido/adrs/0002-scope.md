# ADR 0002 — One project for the Partido dos Trabalhadores, in depth to 2003

- Status: accepted (2026-12-27, by the owner)
- Relates to: core ADR-0005, section 6; core ADR-0012

## Context

The PT appears in three sites. `tl` tells of the base communities, `fsp` of the
meeting that the party called in 1990, `grupopuebla` of some of its leaders. None can
tell how the party itself was made. The subject is also the most disputed one in the
family, and a party with 46 years of history could fill several sites.

## Decision

1. **The object is a party, not a movement or a person.** Core ADR-0005, section 6,
   calls this a bootstrap decision, not a split.
2. **The question is a meeting of three groups**: unionists, Catholics, the organised
   left. The project follows it from the strikes of 1978 to the first year of
   government and the expulsions of December 2003.
3. **After 2003 the entries are short and dated**: elections, congresses, the abortion
   dispute of 2010, the impeachment, and court cases with their latest outcome. This
   is not a history of the governments.
4. **What belongs to a sibling stays there.**

   | Subject | Told here | Goes on in |
   |---|---|---|
   | Base communities, liberation theology, Frei Betto | their part in the party | `tl` |
   | Foro de São Paulo | one sentence, 1990 | `fsp` |
   | Grupo de Puebla | one disambiguation item | `grupopuebla` |
   | PSOL, PSTU | the departure | no site yet |

5. **A difference with a sibling is shown, not hidden**, and gets a ticket there. No
   conflict of dates was found at the start. One difference of substance was: `tl`
   says that the link between base communities and the PT is claimed chiefly in
   critical literature and biographies; the studies cited here are academic.
6. **The id is `partido`.** `/pt/` is the portal in Portuguese.
7. **The project starts inside the portal's repository**, as core ADR-0012 allows.
   Its address does not change if it moves.

## Consequences

- A new event after 2003 needs a reason in point 3.
- Court cases need a regular check; `context.md` keeps the list of open questions.
