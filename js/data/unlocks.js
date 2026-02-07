export const COSMETIC_UNLOCKS = [
  {
    id: 'classic-bow',
    type: 'bow',
    level: 1,
    label: 'Classic Bow',
    color: '#5a3b1f',
  },
  {
    id: 'ember-trail',
    type: 'trail',
    level: 1,
    label: 'Ember Trail',
    color: '#ff8c42',
  },
  {
    id: 'forest-bow',
    type: 'bow',
    level: 4,
    label: 'Forest Bow',
    color: '#2f7d4d',
  },
  {
    id: 'glacier-trail',
    type: 'trail',
    level: 6,
    label: 'Glacier Trail',
    color: '#74c0fc',
  },
  {
    id: 'obsidian-bow',
    type: 'bow',
    level: 8,
    label: 'Obsidian Bow',
    color: '#101820',
  },
  {
    id: 'nova-trail',
    type: 'trail',
    level: 10,
    label: 'Nova Trail',
    color: '#ffe066',
  },
];

export function getUnlocksForLevel(level) {
  return COSMETIC_UNLOCKS.filter((unlock) => unlock.level <= level);
}

export function mergeUnlocked(existingIds, level) {
  const current = new Set(Array.isArray(existingIds) ? existingIds : []);
  for (const unlock of getUnlocksForLevel(level)) {
    current.add(unlock.id);
  }
  return Array.from(current);
}

export function getCosmeticDefinition(cosmeticId) {
  return COSMETIC_UNLOCKS.find((unlock) => unlock.id === cosmeticId) || null;
}

export function getLatestCosmetic(unlockedIds, type, fallbackId) {
  const unlockedSet = new Set(unlockedIds);
  const eligible = COSMETIC_UNLOCKS.filter(
    (unlock) => unlock.type === type && unlockedSet.has(unlock.id),
  ).sort((a, b) => a.level - b.level);

  if (eligible.length > 0) {
    return eligible[eligible.length - 1].id;
  }
  return fallbackId;
}
