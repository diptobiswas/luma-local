# Workflow

This repository is ready for an issue tracker or Symphony orchestration layer;
neither is embedded in the app runtime.

## Task interpretation

Use the issue or user request as the goal. Read `AGENTS.md`, relevant docs, and
the active execution plan. State assumptions when acceptance criteria are
unclear and keep work scoped.

## Implementation

- Reproduce deterministic bugs before changing code.
- Keep RAW processing behind the local companion API.
- Preserve non-destructive edit semantics and local-only data handling.
- Prefer small, legible changes over new abstractions.
- Add practical regression tests for important deterministic bugs.

## Verification

Run the relevant subset, then the full applicable checks:

```bash
npm run lint
npm test
npm run build
```

Run backend tests when present. For UI work, boot both processes, exercise the
changed flow, and inspect desktop and narrow layouts. Never claim an unrun check.

## Documentation

Update `README.md` for commands, `ARCHITECTURE.md` for boundaries,
`docs/PRODUCT.md` for behavior, `docs/TESTING.md` for coverage, and
`docs/DECISIONS.md` for meaningful decisions. Complete and move active plans to
`docs/exec-plans/completed/`; record remaining work in the debt tracker.

## Handoff

Report the outcome, changed files, verification commands and results, manual
checks, limitations, and any follow-up. Do not commit automatically. After a
complete, verified change, ask the user whether to commit.
