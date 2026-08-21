import assert from "node:assert/strict";
import test from "node:test";

import {
  buildExportPayload,
  defaultAdjustments,
  fullCrop,
  isFullCrop,
  normalizeCrop,
} from "../app/lib/editor.ts";

test("normalizes crop dimensions and keeps the rectangle inside the image", () => {
  assert.deepEqual(
    normalizeCrop({ x: 0.8, y: -0.2, width: 0.5, height: 0.4 }),
    { x: 0.5, y: 0, width: 0.5, height: 0.4 },
  );
  assert.deepEqual(
    normalizeCrop({ x: 0.99, y: 0.99, width: 0, height: 2 }),
    { x: 0.95, y: 0, width: 0.05, height: 1 },
  );
});

test("builds independent per-photo crop recipes and omits full-frame crops", () => {
  const edits = {
    first: { ...defaultAdjustments, exposure: 1 },
    second: { ...defaultAdjustments, exposure: 1 },
  };
  const payload = buildExportPayload(
    ["first", "second"],
    edits,
    90,
    {
      first: { x: 0, y: 0.25, width: 1, height: 0.5 },
      second: fullCrop,
    },
  );

  assert.deepEqual(payload.photos[0].settings.crop, {
    x: 0,
    y: 0.25,
    width: 1,
    height: 0.5,
  });
  assert.equal("crop" in payload.photos[1].settings, false);
  assert.equal(isFullCrop(fullCrop), true);
});
