# Deployment

## MVP delivery model

Luma Local runs entirely on the user's computer. It is not a conventional
hosted web app: the vinext UI depends on a loopback FastAPI companion for RAW
decoding and export. Hosting only the UI would produce an incomplete product.

The public source repository is
[`diptobiswas/luma-local`](https://github.com/diptobiswas/luma-local). GitHub is
the distribution and collaboration surface, not a photo-processing host.

## Local run

Install dependencies as described in `README.md`, then start:

```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8765
npm run dev
```

Use `scripts/start-local.sh` for the integrated app. Keep the companion
on loopback; do not bind to `0.0.0.0` by default.

## Packaging direction

A later desktop package may bundle the built vinext assets, Python runtime,
LibRaw dependencies, launcher, and cleanup lifecycle. Before distributing,
define supported operating systems, code signing/notarization, dependency
licenses, update behavior, disk limits, and temporary-file retention.

## Environment

The MVP should not require secrets, cloud credentials, analytics keys, D1, or
R2. If the frontend origin changes, configure a narrow explicit CORS allowlist.
