# Architecture decisions

Decisions that shape Familee are written down here once, in one page: what we decided, why, and what
it costs us. The point is that in six months "why is the archive built this way?" has an answer that
is not a guess.

The practice is borrowed from [Securo](https://github.com/securo-finance/securo) (AGPL-3.0) — the
same folder exists in finapp and HomeHub.

## How to write one

- One file per decision: `NNNN-short-title.md`, numbered in order, never renumbered.
- A decision that changes is **superseded**, not edited: write a new ADR and mark the old one
  `Superseded by NNNN`.
- Keep it short: the problem, the decision, the alternatives, the price.
- Write it **before** the code, so the code has something to follow.

## The shape

```md
# NNNN. Short title

Status: proposed | accepted | superseded by NNNN

## Context

What forced a decision: the constraint, the problem, what the code looks like today.

## Decision

What we do, in the present tense, precisely enough to implement.

## Alternatives

What else was on the table and why it lost.

## Consequences

What becomes easier, what becomes harder, what we now have to maintain.
```

## Index

| # | Decision | Status |
| --- | --- | --- |
| [0001](0001-locale-in-the-path.md) | The language lives in the URL | accepted |
| [0002](0002-media-by-calendar-token.md) | A photograph is served by a calendar token | accepted |
| [0003](0003-hand-written-migrations.md) | Migrations are hand-written SQL | accepted |
