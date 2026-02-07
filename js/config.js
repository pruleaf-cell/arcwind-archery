export const GAME_CONFIG = {
  width: 1280,
  height: 720,
  gravity: 900,
  minCharge: 0.2,
  maxCharge: 1.2,
  minShotSpeed: 430,
  maxShotSpeed: 1150,
  maxDifficulty: 8,
  difficultyStepSeconds: 15,
  comboDecayDelay: 2.7,
  comboDecayStep: 1,
  comboDecayInterval: 1.0,
  shakeDecay: 6,
};

// Core balancing constants kept in-repo for easy tuning.
export const ARCADE_RULES = {
  startTime: 90,
  startLives: 5,
  spawnInterval: [0.75, 1.25],
  powerupInterval: [11, 18],
  windInterval: [3.5, 6.5],
  windCap: 240,
};

export const TARGET_TYPE_ORDER = ['standard', 'sprinter', 'armored', 'bonus', 'penalty'];

export const TARGET_TYPES = {
  standard: {
    radius: 62,
    hp: 1,
    baseSpeed: [95, 175],
    horizontalDrift: 20,
    ttl: 999,
    scoreScale: 1,
    missPenalty: 0,
  },
  sprinter: {
    radius: 52,
    hp: 1,
    baseSpeed: [170, 300],
    horizontalDrift: 180,
    ttl: 13,
    scoreScale: 1.3,
    missPenalty: 0,
  },
  armored: {
    radius: 68,
    hp: 2,
    baseSpeed: [70, 145],
    horizontalDrift: 32,
    ttl: 16,
    scoreScale: 1.55,
    missPenalty: 0,
  },
  bonus: {
    radius: 48,
    hp: 1,
    baseSpeed: [80, 150],
    horizontalDrift: 85,
    ttl: 11,
    scoreScale: 0.8,
    missPenalty: 0,
  },
  penalty: {
    radius: 58,
    hp: 1,
    baseSpeed: [95, 170],
    horizontalDrift: 90,
    ttl: 14,
    scoreScale: 0,
    missPenalty: 0,
  },
};

export const POWERUPS = {
  steady_hands: {
    duration: 8,
    label: 'Steady Hands',
  },
  double_score: {
    duration: 10,
    label: 'Double Score',
  },
  time_boost: {
    duration: 0,
    label: 'Time Boost',
    instantSeconds: 6,
  },
};

export const MULTIPLIER_TIERS = [
  { combo: 0, value: 1.0 },
  { combo: 3, value: 1.25 },
  { combo: 6, value: 1.5 },
  { combo: 10, value: 2.0 },
  { combo: 16, value: 2.75 },
];

export const ARCADE_MEDALS = {
  bronze: 2200,
  silver: 4200,
  gold: 7200,
};

export const STORAGE_KEYS = {
  profile: 'arcwind.profile.v1',
  settings: 'arcwind.settings.v1',
  leaderboards: 'arcwind.leaderboards.v1',
};

export const DEFAULT_PROFILE = {
  schemaVersion: 1,
  xp: 0,
  level: 1,
  unlockedCosmetics: ['classic-bow', 'ember-trail'],
  activeBow: 'classic-bow',
  activeTrail: 'ember-trail',
  lastPlayedAt: null,
};

export const DEFAULT_SETTINGS = {
  schemaVersion: 1,
  masterVolume: 0.72,
  muted: false,
  highContrast: false,
  reducedMotion: false,
};

export const DEFAULT_LEADERBOARDS = {
  schemaVersion: 1,
  arcadeTop10: [],
  challengeTop10ById: {},
};

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(start, end, amount) {
  return start + (end - start) * amount;
}

export function rand(min, max) {
  return Math.random() * (max - min) + min;
}

export function pickRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function formatSigned(value) {
  const fixed = value.toFixed(1);
  return `${value >= 0 ? '+' : ''}${fixed}`;
}

export function getDayOfYear(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date - start;
  return Math.floor(diff / 86400000);
}

export function getLevelFromXp(xp) {
  return Math.max(1, Math.floor(Math.sqrt(xp / 140)) + 1);
}

export function getXpForLevel(level) {
  if (level <= 1) {
    return 0;
  }
  return Math.pow(level - 1, 2) * 140;
}

export function getProgressToNextLevel(xp) {
  const level = getLevelFromXp(xp);
  const currentFloor = getXpForLevel(level);
  const nextFloor = getXpForLevel(level + 1);
  const span = Math.max(1, nextFloor - currentFloor);
  return {
    level,
    progress: clamp((xp - currentFloor) / span, 0, 1),
    currentFloor,
    nextFloor,
  };
}

export function getQueryParams(url = window.location.search) {
  return new URLSearchParams(url);
}
