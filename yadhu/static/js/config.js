/** Client-side configuration constants and Graphics Quality presets. */
export const SCALE = 0.1;          // map units -> 3D units
export const INTERP_MS = 100;      // snapshot interpolation delay
export const INPUT_INTERVAL_MS = 50;
export const CAMERA_DIST = 14;

export const QUALITY_PRESETS = {
  low: {
    label: "Low",
    maxPixelRatio: 1,
    shadows: false,
    snowCount: 700,
    fogDensity: 0.0085,
    pointLights: 0,
    extraProps: false,
  },
  medium: {
    label: "Medium",
    maxPixelRatio: 1.5,
    shadows: false,
    snowCount: 1800,
    fogDensity: 0.0072,
    pointLights: 0,
    extraProps: true,
  },
  high: {
    label: "High",
    maxPixelRatio: 2,
    shadows: true,
    snowCount: 3500,
    fogDensity: 0.0062,
    pointLights: 3,
    extraProps: true,
  },
};

const QUALITY_KEY = "giftchase_quality";

export function getSavedQuality() {
  const q = localStorage.getItem(QUALITY_KEY);
  return q && QUALITY_PRESETS[q] ? q : "medium";
}

export function saveQuality(q) {
  if (QUALITY_PRESETS[q]) {
    localStorage.setItem(QUALITY_KEY, q);
  }
}
