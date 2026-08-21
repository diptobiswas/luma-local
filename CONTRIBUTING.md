# Contributing to Luma Local

Thanks for helping make local photo editing better.

## Before you start

- Search existing issues before opening a new one.
- Keep changes focused and preserve the local-only privacy model.
- Never commit personal photos, generated previews, exports, secrets, or local
  file paths.
- For larger changes, open an issue first so the product direction is clear.

## Development

Follow the setup in [README.md](README.md). The codebase map and architecture
rules live in [AGENTS.md](AGENTS.md) and [ARCHITECTURE.md](ARCHITECTURE.md).

Before opening a pull request, run:

```bash
npm ci
npm run check
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest tests/backend -q
```

Add a practical regression test when fixing a deterministic bug. UI changes
should be checked at desktop and mobile sizes. Image-pipeline changes must
confirm that originals are unchanged.

## Pull requests

Explain the user-visible outcome, implementation boundaries, verification
performed, and any follow-up debt. By contributing, you agree that your work is
licensed under the project's MIT License.
