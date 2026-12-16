/** Client-side configuration constants, Graphics Quality, and user settings. */
export const SCALE = 0.1;          // map units -> 3D units
export const INTERP_MS = 100;      // snapshot interpolation delay for other players
export const INPUT_INTERVAL_MS = 50;
export const CAMERA_DIST = 14;

// Physics constants mirroring server config.py for local client-side prediction
export const PHYSICS = {
  speed: 215,
  playerRadius: 10,
  sprintMult: 1.38,
  holderSlow: 0.9,
  snowdriftSlow: 0.62,
  iceSpeedMult: 1.12,
  iceAccel: 3.2,
  boostMult: 1.32,
  snowballSlowMult: 0.52,
  teamKartSpeedMult: 1.95,
  teamKartCarrySlow: 0.94,
};

export const QUALITY_PRESETS = {
  low: {
    label: "Low",
    maxPixelRatio: 1,
    shadows: false,
    snowCount: 700,
    fogDensity: 0.0095,
    pointLights: 0,
    flashlight: false,
    extraProps: false,
  },
  medium: {
    label: "Medium",
    maxPixelRatio: 1.5,
    shadows: false,
    snowCount: 1800,
    fogDensity: 0.0082,
    pointLights: 2,
    flashlight: true,
    extraProps: true,
  },
  high: {
    label: "High",
    maxPixelRatio: 2,
    shadows: true,
    snowCount: 3500,
    fogDensity: 0.0072,
    pointLights: 4,
    flashlight: true,
    extraProps: true,
  },
};

const QUALITY_KEY = "giftchase_quality";
const SETTINGS_KEY = "giftchase_settings";
const SKY_MODE_KEY = "giftchase_skymode";

export function getSavedSkyMode() {
  const m = localStorage.getItem(SKY_MODE_KEY);
  return m === "day" || m === "night" || m === "cycle" ? m : "cycle";
}

export function saveSkyMode(mode) {
  if (mode === "day" || mode === "night" || mode === "cycle") {
    localStorage.setItem(SKY_MODE_KEY, mode);
  }
}

export function getSavedQuality() {
  const q = localStorage.getItem(QUALITY_KEY);
  return q && QUALITY_PRESETS[q] ? q : "medium";
}

export function saveQuality(q) {
  if (QUALITY_PRESETS[q]) {
    localStorage.setItem(QUALITY_KEY, q);
  }
}

export function getSavedSettings() {
  const defaults = { sensitivity: 1.0, invertY: false, volume: 0.75, muted: false };
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return {
      sensitivity: Math.min(2.5, Math.max(0.3, Number(raw.sensitivity) || defaults.sensitivity)),
      invertY: Boolean(raw.invertY),
      volume: Math.min(1, Math.max(0, raw.volume === undefined ? defaults.volume : Number(raw.volume))),
      muted: Boolean(raw.muted),
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}
