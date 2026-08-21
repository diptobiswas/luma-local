# Execution Plan: Per-photo crop

## Goal

Add a crop tool whose crop rectangle is stored and exported independently for
each photo.

## Current state

Completed. Luma stores crop geometry separately from tonal edits per photo.

## Target state

Each photo can have its own normalized crop, aspect preset, position, and reset
state. Switching photos restores that photo's crop. Batch tonal edits never
overwrite crop geometry.

## Steps

- [x] Add a validated normalized crop contract to preview and export requests.
- [x] Crop pixels in the backend before resizing/encoding.
- [x] Add crop mode, aspect presets, positioning, and a visible crop overlay.
- [x] Keep crop state separate from batch-applied tonal settings.
- [x] Add regression and browser-flow coverage.
- [x] Update product, architecture, testing, and quality documentation.

## Verification

Lint, typecheck, frontend tests, backend tests, build, shell syntax checks, and a
real browser workflow passed. Two photos retained independent 1:1 and 4:5 crops
and exported as 561x560 and 540x676 JPEGs inside a valid ZIP. Desktop 1440x900
and mobile 390x844 layouts were visually inspected; the browser console had no
errors or warnings.

## Decisions

Represent crop rectangles as normalized `x`, `y`, `width`, and `height` values
between 0 and 1 so they remain resolution-independent. Keep crop out of tonal
copy/paste and batch-apply operations.

## Open questions

None for the MVP.

## Completion notes

Completed 2026-08-20. Backend validation rejects malformed and out-of-bounds
rectangles. Pixel bounds use floor for starts and ceil for ends, clamp to the
source, and retain at least one pixel.
