export const adjustmentKeys = ["exposure", "contrast", "highlights", "shadows", "whites", "blacks", "warmth", "tint", "vibrance", "saturation", "clarity"] as const;
export type AdjustmentKey = (typeof adjustmentKeys)[number];
export type Adjustments = Record<AdjustmentKey, number>;
export type Crop = { x: number; y: number; width: number; height: number };

export type Photo = {
  id: string;
  name: string;
  size_bytes?: number;
  thumbnail_url?: string;
  base_preview_url?: string;
};
export type ImportResponse = { session_id: string; photos: Array<Omit<Photo, "id"> & { id: string | number }> };

export const defaultAdjustments: Adjustments = {
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0,
  warmth: 0, tint: 0, vibrance: 0, saturation: 0, clarity: 0,
};

export const fullCrop: Crop = { x: 0, y: 0, width: 1, height: 1 };

export function normalizeCrop(value: Partial<Crop> = fullCrop): Crop {
  const width = Math.min(1, Math.max(.05, Number.isFinite(value.width) ? Number(value.width) : 1));
  const height = Math.min(1, Math.max(.05, Number.isFinite(value.height) ? Number(value.height) : 1));
  return {
    x: Math.min(1 - width, Math.max(0, Number.isFinite(value.x) ? Number(value.x) : 0)),
    y: Math.min(1 - height, Math.max(0, Number.isFinite(value.y) ? Number(value.y) : 0)),
    width,
    height,
  };
}

export function isFullCrop(crop?: Crop): boolean {
  return !crop || (crop.x === 0 && crop.y === 0 && crop.width === 1 && crop.height === 1);
}

export function normalizeAdjustments(value: Partial<Adjustments> = {}): Adjustments {
  return adjustmentKeys.reduce<Adjustments>((result, key) => {
    const raw = value[key] ?? 0;
    result[key] = Math.min(key === "exposure" ? 5 : 100, Math.max(key === "exposure" ? -5 : -100, Number.isFinite(raw) ? raw : 0));
    return result;
  }, { ...defaultAdjustments });
}

export function buildPreviewFilter(settings: Adjustments): string {
  const brightness = Math.max(.15, 1 + settings.exposure * .18 + settings.highlights * .001 + settings.shadows * .0012 + settings.whites * .0007 + settings.blacks * .0006);
  const contrast = Math.max(.2, 1 + settings.contrast * .006 + settings.clarity * .0015);
  const saturation = Math.max(0, 1 + settings.saturation * .007 + settings.vibrance * .004);
  const warmth = settings.warmth > 0 ? settings.warmth * .08 : 0;
  const cool = settings.warmth < 0 ? Math.abs(settings.warmth) * .06 : 0;
  return `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturation.toFixed(3)}) sepia(${warmth.toFixed(1)}%) hue-rotate(${(settings.tint * .035 - cool).toFixed(1)}deg)`;
}

export function buildExportPayload(photoIds: string[], settingsByPhoto: Record<string, Adjustments>, quality: number, cropsByPhoto: Record<string, Crop> = {}) {
  return {
    photos: photoIds.map((photo_id) => {
      const settings = normalizeAdjustments(settingsByPhoto[photo_id]);
      const crop = cropsByPhoto[photo_id];
      return {
        photo_id,
        settings: {
          exposure: settings.exposure, contrast: settings.contrast, highlights: settings.highlights,
          shadows: settings.shadows, whites: settings.whites, blacks: settings.blacks,
          temperature: settings.warmth, tint: settings.tint, vibrance: settings.vibrance,
          saturation: settings.saturation, clarity: settings.clarity,
          ...(!isFullCrop(crop) ? { crop: normalizeCrop(crop) } : {}),
        },
      };
    }),
    format: "jpeg" as const,
    quality: Math.min(100, Math.max(1, Math.round(quality))),
  };
}
