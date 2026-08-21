# Execution Plan: Sony ARW batch editor MVP

## Goal

Deliver a polished local application that imports Sony `.ARW` batches, applies
non-destructive edits, and exports selected photos as JPEGs in a ZIP.

## Completion

- [x] Defined validated photo, adjustment, processing, and error contracts.
- [x] Built the FastAPI rawpy/Pillow preview and ZIP export pipeline.
- [x] Built the responsive library, preview, adjustment, batch, and error UI.
- [x] Connected the loopback services with a double-click macOS launcher.
- [x] Added backend and rendered-UI regression coverage.
- [x] Ran lint, typecheck, tests, build, app boot, and browser workflows.
- [x] Verified a CC0 Sony ILCE-7S ARW from import through adjusted export.
- [x] Verified source hashes and ZIP integrity.
- [x] Checked 1440x900, 900x800, and 390x844 layouts.

## Decisions

Use a React/vinext UI plus a loopback FastAPI rawpy/Pillow companion. Keep
edits as recipes, render exports from cached source copies, and download one
ZIP for every export.

## Completion notes

Completed on 2026-08-20. Remaining camera-matrix, cancellation, recipe
persistence, and signed packaging work is tracked in the technical-debt file.
