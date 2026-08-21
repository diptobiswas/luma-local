# Architecture

Luma Local has two processes on the user's machine.

```text
Browser (React + vinext)
  file selection, library, controls, edit state, export request
                 |
                 | localhost HTTP, validated JSON/multipart
                 v
FastAPI companion (127.0.0.1:8765)
  session registry -> rawpy decode -> Pillow transforms -> preview/JPEG/ZIP
                 |
                 v
User-selected .ARW inputs and user-downloaded ZIP output
```

## Boundaries

### UI

The UI owns interaction, selection, reusable controls, and non-destructive edit
recipes. It does not decode RAW pixels or implement export transforms. API calls
belong in a dedicated client boundary rather than components.

### Local companion

FastAPI validates requests and coordinates session-scoped files. rawpy/LibRaw
decodes `.ARW`; Pillow performs display/export transforms and JPEG encoding.
Temporary artifacts are implementation details and must be bounded and cleaned.

### Data model

Each imported photo has stable session identity, display metadata, preview
state, selection state, a tonal edit recipe, and an optional normalized crop.
Crop rectangles use `x`, `y`, `width`, and `height` values from 0 to 1 so they
remain resolution-independent. Batch copy only copies tonal values; crop state
stays keyed to its photo. Export reprocesses selected sources using each photo's
current recipe and crop.

## Trust and privacy

The companion binds to loopback only. Filenames, paths, multipart bodies, edit
values, and archive names are untrusted inputs. The server must reject unsupported
types, traversal, unknown session IDs, and out-of-range values. No cloud database,
authentication, analytics, or object storage is required for the MVP.

## Dependency direction

```text
types/schemas -> config -> API/data boundary -> edit/session services -> UI
types/schemas -> decode/transform services -> FastAPI routes
```

See [docs/DECISIONS.md](docs/DECISIONS.md) for tradeoffs.
