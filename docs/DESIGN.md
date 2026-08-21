# Design

## Principles

- Make the first action obvious: add RAW photos.
- Keep the photo visually dominant; controls should feel calm and precise.
- Use a dark, cinematic workspace with restrained accent color and high contrast.
- Favor familiar photography language and concise labels.
- Make selection, processing, and export status unmistakable.
- Preserve work during recoverable errors and explain the next action.

## Layout

Use a compact top bar for app/session actions, a thumbnail rail or grid for the
batch, a large central preview, and a consistent adjustment panel. On narrower
screens, allow secondary regions to collapse or stack without hiding import,
selection, or export.

## Interaction

Sliders need numeric values, keyboard access, sensible ranges, and reset
behavior. Preview work should communicate progress without blocking unrelated
photos. Destructive-looking actions require clear scope; source files are never
destructive targets.

Crop mode keeps the image dominant with a draggable rule-of-thirds frame. Its
controls say **Only this photo**, expose common aspect presets, and provide
keyboard-operable size and position sliders. Leaving crop mode fits the cropped
result back into the preview.

## States

Design and verify the empty library, companion unavailable, importing,
partially failed batch, preview loading, adjusted, exporting, export complete,
and export failed states.
