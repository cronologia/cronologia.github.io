# ADR 0002 — One project for the Centro Dom Vital and Catholic Action, 1921–1968

- Status: accepted (2026-12-27, by the owner)
- Relates to: core ADR-0005, section 6; core ADR-0012

## Context

The Centro Dom Vital appears in `corcao` (Gustavo Corção led it and left it) and
in `tfp` (Plinio Corrêa de Oliveira led São Paulo's Catholic Action). Neither
site can tell the Centro's own story without leaving its subject. The Centro, the
LEC and Catholic Action also had the same founders and, for years, the same leader.

## Decision

1. **The object is a set of lay organisations, not a person.** Core ADR-0005,
   section 6, calls this a bootstrap decision, not a split: `corcao` is about a
   man, `tfp` about an association that came later, `cdv` about the bodies they left.
2. **The Centro and Catholic Action are one project.** They are different things
   (the site says so), but Catholic Action took its first president, its student
   branch and its auxiliary association from the Centro.
3. **The period is 1921 to 1968**: from the first issue of *A Ordem* to the year
   in which the Centro loses its influence and the national youth bodies end. What
   the Centro did later is one fact, not a series of events.
4. **Each departure stops here and goes on elsewhere.**

   | Departure | Told here | Goes on in |
   |---|---|---|
   | Plinio's group, 1943 | the loss of the post in Catholic Action | `tfp` |
   | Ação Popular, 1962 | the exit from the JUC and the bishops' answer | no site yet |
   | Corção's group, 1963 | the split of the Centro | `corcao` |
   | The bishops' conference, 1952 | its start inside Catholic Action | `tl`, `celam` |
   | MEB, 1961 | the part of Catholic Action's lay members | no site yet |

5. **A difference with a sister site is shown, not hidden.** Both dates are given
   with their sources, and a ticket is opened in the other repository.
6. **The project starts inside the portal's repository**, as core ADR-0012 allows.
   Its address does not change if it moves.

## Consequences

- An event that belongs to `tfp` or `corcao` is told here only from the side of
  the Centro or of Catholic Action.
- If one part grows, for example the JUC, that alone is not a reason to split it
  (core ADR-0005).
