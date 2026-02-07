import {
  DEFAULT_LEADERBOARDS,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  clamp,
  getLevelFromXp,
} from '../config.js';
import { getLatestCosmetic, mergeUnlocked } from '../data/unlocks.js';

function safeJsonParse(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function migrateStorage(fromVersion, toVersion, payload) {
  // Stub migration path for future schema upgrades.
  if (fromVersion === 0 && toVersion === 1) {
    return payload;
  }
  return payload;
}

function normalizeProfile(payload) {
  const base = deepClone(DEFAULT_PROFILE);
  const parsed = payload && typeof payload === 'object' ? payload : {};

  const xp = Number.isFinite(parsed.xp) ? Math.max(0, Math.floor(parsed.xp)) : 0;
  const level = getLevelFromXp(xp);
  const unlocked = mergeUnlocked(parsed.unlockedCosmetics, level);

  base.xp = xp;
  base.level = level;
  base.unlockedCosmetics = unlocked;
  base.activeBow = unlocked.includes(parsed.activeBow)
    ? parsed.activeBow
    : getLatestCosmetic(unlocked, 'bow', 'classic-bow');
  base.activeTrail = unlocked.includes(parsed.activeTrail)
    ? parsed.activeTrail
    : getLatestCosmetic(unlocked, 'trail', 'ember-trail');
  base.lastPlayedAt = typeof parsed.lastPlayedAt === 'string' ? parsed.lastPlayedAt : null;

  return base;
}

function normalizeSettings(payload) {
  const base = deepClone(DEFAULT_SETTINGS);
  const parsed = payload && typeof payload === 'object' ? payload : {};

  base.masterVolume = clamp(Number(parsed.masterVolume) || DEFAULT_SETTINGS.masterVolume, 0, 1);
  base.muted = Boolean(parsed.muted);
  base.highContrast = Boolean(parsed.highContrast);
  base.reducedMotion = Boolean(parsed.reducedMotion);

  return base;
}

function normalizeLeaderboardEntries(entries) {
  if (!Array.isArray(entries)) {
    return [];
  }

  return entries
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => ({
      name: typeof entry.name === 'string' ? entry.name.slice(0, 20) : 'Ranger',
      score: Number.isFinite(entry.score) ? Math.max(0, Math.floor(entry.score)) : 0,
      accuracy: Number.isFinite(entry.accuracy) ? clamp(entry.accuracy, 0, 100) : 0,
      combo: Number.isFinite(entry.combo) ? Math.max(0, Math.floor(entry.combo)) : 0,
      date: typeof entry.date === 'string' ? entry.date : new Date().toISOString(),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

function normalizeLeaderboards(payload) {
  const base = deepClone(DEFAULT_LEADERBOARDS);
  const parsed = payload && typeof payload === 'object' ? payload : {};

  base.arcadeTop10 = normalizeLeaderboardEntries(parsed.arcadeTop10);

  const challengeTop10ById = parsed.challengeTop10ById;
  if (challengeTop10ById && typeof challengeTop10ById === 'object') {
    for (const [challengeId, entries] of Object.entries(challengeTop10ById)) {
      base.challengeTop10ById[challengeId] = normalizeLeaderboardEntries(entries);
    }
  }

  return base;
}

function loadRaw(key) {
  try {
    return safeJsonParse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeRaw(key, payload) {
  try {
    localStorage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

function ensureSchemaVersion(payload, normalizeFn) {
  const source = payload && typeof payload === 'object' ? payload : {};
  const sourceVersion = Number.isFinite(source.schemaVersion) ? source.schemaVersion : 0;
  const migrated = migrateStorage(sourceVersion, 1, source);
  const normalized = normalizeFn(migrated);
  normalized.schemaVersion = 1;
  return normalized;
}

export function loadStorageState() {
  const rawProfile = loadRaw(STORAGE_KEYS.profile);
  const rawSettings = loadRaw(STORAGE_KEYS.settings);
  const rawLeaderboards = loadRaw(STORAGE_KEYS.leaderboards);

  const profile = ensureSchemaVersion(rawProfile, normalizeProfile);
  const settings = ensureSchemaVersion(rawSettings, normalizeSettings);
  const leaderboards = ensureSchemaVersion(rawLeaderboards, normalizeLeaderboards);

  writeRaw(STORAGE_KEYS.profile, profile);
  writeRaw(STORAGE_KEYS.settings, settings);
  writeRaw(STORAGE_KEYS.leaderboards, leaderboards);

  return { profile, settings, leaderboards };
}

export function saveProfile(profile) {
  const normalized = ensureSchemaVersion(profile, normalizeProfile);
  writeRaw(STORAGE_KEYS.profile, normalized);
  return normalized;
}

export function saveSettings(settings) {
  const normalized = ensureSchemaVersion(settings, normalizeSettings);
  writeRaw(STORAGE_KEYS.settings, normalized);
  return normalized;
}

export function saveLeaderboards(leaderboards) {
  const normalized = ensureSchemaVersion(leaderboards, normalizeLeaderboards);
  writeRaw(STORAGE_KEYS.leaderboards, normalized);
  return normalized;
}

export function recordArcadeScore(leaderboards, entry) {
  const next = deepClone(leaderboards);
  next.arcadeTop10 = normalizeLeaderboardEntries([...(next.arcadeTop10 || []), entry]);
  return saveLeaderboards(next);
}

export function recordChallengeScore(leaderboards, challengeId, entry) {
  const next = deepClone(leaderboards);
  if (!next.challengeTop10ById[challengeId]) {
    next.challengeTop10ById[challengeId] = [];
  }
  next.challengeTop10ById[challengeId] = normalizeLeaderboardEntries([
    ...next.challengeTop10ById[challengeId],
    entry,
  ]);
  return saveLeaderboards(next);
}

export function clearAllStorage() {
  try {
    localStorage.removeItem(STORAGE_KEYS.profile);
    localStorage.removeItem(STORAGE_KEYS.settings);
    localStorage.removeItem(STORAGE_KEYS.leaderboards);
  } catch {
    // ignore
  }
}
