# Testing

## Strategy

Prioritize user-visible contracts and deterministic image-pipeline behavior.
Use small fixtures; do not commit personal photos or large RAW libraries.

## Frontend

```bash
npm run lint
npm test
npm run build
```

Cover edit-recipe and crop normalization, per-photo export payloads, selection
and batch-copy behavior, API error handling, and critical rendered states. Keep
UI components testable without a real RAW decoder.

## Backend

Run the backend suite with:

```bash
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest tests/backend -q
```

Backend tests should cover health, accepted/rejected file types, invalid IDs and
adjustment and crop ranges, decode failure, preview response, deterministic
transform and crop behavior, unique export names, ZIP contents, original-file
integrity, and temporary-file cleanup.

## Integration and manual checks

Boot the companion on port `8765` and the vinext app. Verify:

1. Empty state and companion-unavailable recovery.
2. Mixed valid/invalid batch import.
3. Selection, adjustment, reset, and batch copy.
4. Different crops on two photos remain independent after switching and batch
   tonal actions.
5. JPEG ZIP export, archive contents, and crop dimensions.
6. Sources have unchanged timestamps and hashes.
7. Desktop and narrow viewport layouts, keyboard focus, and slider labels.

Use synthetic or redistributable `.ARW` fixtures and record their provenance.

## Verified MVP baseline

The MVP was verified with the CC0 Sony ILCE-7S compressed ARW sample from
raw.pixls.us (repository entry `1582`, SHA-256
`a35ebb2fbec929daa5beb20d1ce5c15a8aac7b1a7a231455387f3df8a7442e07`).
The fixture stays in ignored test work, not in the repository. Import, preview,
adjusted JPEG ZIP export, and source-hash integrity all passed with rawpy 0.25.1
and LibRaw 0.21.4.

Per-photo crop was additionally browser-verified with landscape and portrait
fixtures. Independent 1:1 and 4:5 crops exported as 561x560 and 540x676 JPEGs in
a valid ZIP; the one-pixel difference is the documented floor/ceil boundary
rounding for normalized coordinates.
