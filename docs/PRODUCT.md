# Product

## Purpose

Luma Local gives photographers a quick, approachable way to review and batch
edit Sony `.ARW` files without a Lightroom subscription or cloud upload.

## MVP

- Import multiple `.ARW` files from the user's device.
- Show a responsive thumbnail library and a larger active preview.
- Select one, many, or all photos.
- Adjust exposure, contrast, highlights, shadows, whites, blacks, temperature,
  tint, vibrance, saturation, and clarity.
- Reset a photo and copy one photo's recipe to the current selection.
- Crop each photo independently with free, original, and common aspect presets.
- Preserve sources and edits as non-destructive settings.
- Export selected photos as quality JPEGs in one ZIP download.
- Explain companion-offline, decoding, empty, error, and export states clearly.

## Acceptance criteria

1. A user can add a batch of valid `.ARW` files and see previews.
2. Selecting a thumbnail updates the active preview and controls.
3. Adjustments update the active recipe without changing the source file.
4. Batch copy applies the same recipe predictably to selected photos.
5. Switching photos restores each photo's crop, and batch recipe actions never
   overwrite crop geometry.
6. Preview and export apply the same crop to the active source.
7. Export includes one JPEG per selected photo and sensible unique names.
8. Unsupported or failed files produce recoverable per-file feedback.
9. The companion listens only on loopback and no photo data is sent remotely.
10. Core flows are usable at desktop and narrow laptop/tablet widths.

## Out of scope for MVP

Catalog persistence, cloud sync, accounts, collaboration, AI editing, masks,
layers, tethering, printing, camera profiles, and pixel-perfect Lightroom parity.
