# Agent Guide

## Purpose

Build Luma Local: a simple, local-only Sony `.ARW` batch editor with
non-destructive adjustments and ZIP-of-JPEG export.

## Repo map

- `app/`: React/vinext UI; no RAW decoding or export logic.
- `backend/`: FastAPI boundary and rawpy/Pillow image pipeline.
- `tests/`: automated regression coverage.
- `scripts/`: local setup, launch, and verification helpers.
- `docs/`: product, design, testing, deployment, decisions, and plans.

## Commands

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
python -m pip install -r requirements-dev.txt
python -m pytest
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8765
```

Use `scripts/start-local.sh` for the integrated local app.

## Boundaries

Keep dependencies flowing from types/config to API, domain state, then UI.
Keep file decoding, pixel transforms, and export in the Python companion. Validate
all companion inputs. Treat uploaded names and paths as untrusted.

## Verify

- Run lint, tests, and build.
- Run `.venv/bin/python -m pytest tests/backend -q`.
- Boot both processes and exercise import, edit, batch copy, and export.
- Check desktop and narrow layouts after UI changes.
- Confirm original `.ARW` files remain unchanged.

## Do not

- Do not upload photos, telemetry, or filenames.
- Do not overwrite or mutate source RAW files.
- Do not make the UI depend on rawpy/Pillow details.
- Do not commit generated previews, exports, secrets, or local photo paths.
- Do not commit without user approval.

Update behavior docs with behavior changes. Record meaningful tradeoffs in
`docs/DECISIONS.md`; use `docs/exec-plans/` for medium or complex work. See
[WORKFLOW.md](WORKFLOW.md) and [ARCHITECTURE.md](ARCHITECTURE.md).
