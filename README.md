<div align="center">
  <img src="docs/assets/luma-hero.svg" alt="Luma Local — a private RAW photo editor" width="100%" />

  <h1>Luma Local</h1>
  <p><strong>A beautifully simple, private RAW editor for your Sony photos.</strong></p>
  <p>Batch-edit <code>.ARW</code> files, crop every frame independently, and export polished JPEGs—without subscriptions, accounts, or cloud uploads.</p>

  <p>
    <a href="https://github.com/diptobiswas/luma-local/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/diptobiswas/luma-local/actions/workflows/ci.yml/badge.svg" /></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-c8ff4d.svg" /></a>
    <img alt="Local only" src="https://img.shields.io/badge/photos-local%20only-151815.svg" />
    <img alt="Sony ARW" src="https://img.shields.io/badge/RAW-Sony%20ARW-151815.svg" />
  </p>
</div>

## The Lightroom essentials, without the Lightroom weight

Luma is built for the moment between a shoot and a finished set. Drop in a
folder of Sony RAW files, make precise adjustments in a focused darkroom, copy
the look across a selection, and download the finished batch as one ZIP.

Everything runs on your computer. Luma has no account system, analytics,
database, cloud storage, or hidden upload step—and it never modifies an
original photo.

## What you get

| | Feature | What it does |
| --- | --- | --- |
| ◐ | **True RAW workflow** | Decodes Sony `.ARW` files locally with LibRaw through `rawpy`. |
| ✦ | **Live development controls** | Exposure, contrast, highlights, shadows, whites, blacks, warmth, tint, vibrance, saturation, and clarity. |
| ⌗ | **Per-photo crop** | Free crop plus Original, 1:1, 4:5, 3:2, and 16:9 presets. Every image keeps its own framing. |
| ⧉ | **Fast batch editing** | Copy tonal adjustments across a selection without overwriting individual crops. |
| ◎ | **Review tools** | Thumbnails, picks, star ratings, and press-and-hold before/after comparison. |
| ⇩ | **Clean export** | Renders high-quality JPEGs from the sources and downloads the batch as a ZIP. |
| ⌂ | **Local by design** | The companion binds to `127.0.0.1`; photos and filenames stay on your machine. |

## Start in one click

### macOS

Clone the repository, then double-click `Luma.command`. On first launch, Luma
installs its local dependencies, starts both services, and opens the editor.

```bash
git clone https://github.com/diptobiswas/luma-local.git
cd luma-local
./scripts/start-local.sh
```

### Manual setup

Requirements: Node.js 22.13+, Python 3.11+, and macOS or Linux with LibRaw
support available to `rawpy`.

```bash
npm install
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements-dev.txt
./scripts/start-local.sh
```

Luma opens at [http://localhost:3000](http://localhost:3000). Stop both local
processes with `Control-C` in the launcher terminal.

## A two-minute workflow

1. Add a folder or select `.ARW`, JPEG, and PNG files.
2. Select a photo and tune its light, color, and presence.
3. Open **Crop** to drag the frame, choose an aspect, or set free dimensions.
   The crop belongs only to that photo.
4. Copy tonal settings to selected photos—or apply the current look to all.
5. Choose export quality and download the JPEG batch.

Your source files remain byte-for-byte untouched.

## Architecture

```text
React + vinext editor
        │
        │ validated HTTP on localhost
        ▼
FastAPI companion ── rawpy / LibRaw decode ── Pillow render
        │
        └── session previews + JPEG ZIP export
```

The browser owns interaction and non-destructive recipe state. The Python
companion owns file validation, RAW decoding, pixel transforms, and export.
Preview and export share the same normalized recipe contract, including crop.
See [ARCHITECTURE.md](ARCHITECTURE.md) and
[docs/DECISIONS.md](docs/DECISIONS.md) for the boundaries and tradeoffs.

## Develop and verify

```bash
npm run dev        # frontend development server
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm test           # typecheck, production build, frontend tests
npm run check      # lint + full frontend test command

.venv/bin/python -m pytest tests/backend -q
```

The suite covers crop bounds and rounding, independent per-photo export
recipes, source integrity, ZIP output, invalid uploads, API validation, and the
rendered editor shell. Testing details and the verified CC0 Sony RAW fixture are
documented in [docs/TESTING.md](docs/TESTING.md).

## Contributing

Issues and pull requests are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md),
follow the agent-friendly map in [AGENTS.md](AGENTS.md), and run both frontend
and backend checks before submitting a change.

## Roadmap

- Broader Sony camera and bit-depth coverage
- Cancellable long-running batches with partial-failure recovery
- Portable project/sidecar recipes
- Signed, one-click desktop packaging

The honest current limitations are tracked in
[docs/QUALITY_SCORE.md](docs/QUALITY_SCORE.md).

## License

Luma Local is free and open-source software released under the
[MIT License](LICENSE). Use it, modify it, fork it, and ship it.

<div align="center">
  <sub>Made for photographers who want their files—and their workflow—to stay theirs.</sub>
</div>
