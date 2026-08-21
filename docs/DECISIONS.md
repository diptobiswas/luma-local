# Decisions

## D-001: Local two-process architecture

**Decision:** Use a React/vinext browser UI and a Python FastAPI companion bound
to `127.0.0.1:8765`.

**Why:** Browser runtimes do not provide a mature Sony RAW pipeline. Python
offers rawpy/LibRaw and Pillow while keeping photo data on the user's machine.

## D-002: Non-destructive recipe model

**Decision:** Store adjustments as values associated with each imported photo.
Generate previews and exports from the source plus recipe; never rewrite `.ARW`.

**Why:** This is safer, reversible, and makes batch copy straightforward.

## D-003: Session-scoped MVP

**Decision:** Keep the catalog and edits in the current local session. Do not add
a cloud service or database for the MVP.

**Why:** It reduces privacy surface and accelerates a useful first release.
Persistence can be designed later without coupling it to UI components.

## D-004: ZIP of JPEGs for batch delivery

**Decision:** Export selected files as uniquely named JPEGs in a single ZIP.

**Why:** One browser download is predictable for batches and broadly compatible.

## D-005: Server-authoritative image processing

**Decision:** Use the same normalized recipes in the companion for preview and
export, with export rendered from RAW at output resolution.

**Why:** It prevents UI-only effects from diverging from delivered JPEGs.

## D-006: Crop is per-photo, normalized, and excluded from batch copy

**Decision:** Store crop as an optional normalized rectangle on each photo.
Aspect preset selection is UI state; preview and export receive only the final
rectangle. Copy, paste, apply-to-selected, and apply-to-all affect tonal edits
but never crop.

**Why:** Framing is image-specific. Normalized coordinates remain stable across
preview and full-resolution export while keeping batch tonal work predictable.
