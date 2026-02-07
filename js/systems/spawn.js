import { GAME_CONFIG, TARGET_TYPES, clamp, pickRandom, rand } from '../config.js';

let targetIdCounter = 1;
let powerupIdCounter = 1;

function weightedChoice(weightMap) {
  const entries = Object.entries(weightMap).filter(([, weight]) => weight > 0);
  const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let cursor = Math.random() * totalWeight;

  for (const [key, weight] of entries) {
    cursor -= weight;
    if (cursor <= 0) {
      return key;
    }
  }

  return entries[entries.length - 1]?.[0] || 'standard';
}

function getArcadeWeights(difficulty) {
  const nonStandardBoost = clamp((difficulty - 1) / (GAME_CONFIG.maxDifficulty - 1), 0, 1);
  return {
    standard: 56 - nonStandardBoost * 24,
    sprinter: 17 + nonStandardBoost * 11,
    armored: 14 + nonStandardBoost * 8,
    bonus: 9 + nonStandardBoost * 3,
    penalty: 4 + nonStandardBoost * 5,
  };
}

function getChallengeWeights(allowedTypes, difficulty) {
  const base = {
    standard: 0,
    sprinter: 0,
    armored: 0,
    bonus: 0,
    penalty: 0,
  };

  const spread = Array.isArray(allowedTypes) && allowedTypes.length > 0 ? allowedTypes : ['standard'];
  const pressure = clamp(difficulty / GAME_CONFIG.maxDifficulty, 0.2, 1);

  for (const type of spread) {
    if (!(type in base)) {
      continue;
    }
    base[type] = 25;
  }

  if (base.penalty > 0) {
    base.penalty = Math.round(base.penalty * (0.6 + pressure * 0.6));
  }

  return base;
}

export function pickTargetType(mode, difficulty, challenge) {
  if (mode === 'challenge') {
    const allowedTypes = challenge?.rules?.allowedTypes;
    return weightedChoice(getChallengeWeights(allowedTypes, difficulty));
  }
  return weightedChoice(getArcadeWeights(difficulty));
}

export function createTarget({ mode, difficulty, challenge, width, height }) {
  const type = pickTargetType(mode, difficulty, challenge);
  const archetype = TARGET_TYPES[type] || TARGET_TYPES.standard;

  const radiusScale = Number(challenge?.rules?.radiusScale) || 1;
  const radius = archetype.radius * radiusScale;
  const speedBonus = 1 + difficulty * 0.06;
  const verticalSpeed = rand(archetype.baseSpeed[0], archetype.baseSpeed[1]) * speedBonus;
  const horizontalDrift = rand(-archetype.horizontalDrift, archetype.horizontalDrift);

  const xRange = challenge?.rules?.spawnXRange || [0.72, 0.92];
  const minX = width * xRange[0];
  const maxX = width * xRange[1];

  return {
    id: `target-${targetIdCounter++}`,
    type,
    position: {
      x: rand(minX, maxX),
      y: rand(110, height - 120),
    },
    velocity: {
      x: horizontalDrift,
      y: verticalSpeed * (Math.random() > 0.5 ? 1 : -1),
    },
    radius,
    hp: archetype.hp,
    maxHp: archetype.hp,
    ttl: archetype.ttl,
    wobblePhase: rand(0, Math.PI * 2),
    wobbleSpeed: rand(1.4, 2.5),
    wobbleAmp: rand(8, 18),
    scoringProfile: {
      scale: archetype.scoreScale,
      missPenalty: archetype.missPenalty,
    },
  };
}

export function updateTarget(target, dt, difficulty, width, height, reducedMotion) {
  const difficultyScale = 1 + difficulty * 0.05;
  target.position.y += target.velocity.y * difficultyScale * dt;
  target.position.x += target.velocity.x * dt;

  if (target.position.y < 95) {
    target.position.y = 95;
    target.velocity.y *= -1;
  }
  if (target.position.y > height - 105) {
    target.position.y = height - 105;
    target.velocity.y *= -1;
  }

  const minX = width * 0.65;
  const maxX = width * 0.96;
  if (target.position.x < minX || target.position.x > maxX) {
    target.velocity.x *= -1;
    target.position.x = clamp(target.position.x, minX, maxX);
  }

  if (!reducedMotion) {
    target.wobblePhase += target.wobbleSpeed * dt;
    target.position.x += Math.sin(target.wobblePhase) * target.wobbleAmp * dt;
  }

  target.ttl -= dt;
}

export function shouldDespawnTarget(target) {
  return target.ttl <= 0;
}

export function getNextSpawnDelay(mode, difficulty, challenge) {
  if (mode === 'challenge' && challenge?.rules?.spawnInterval) {
    const [min, max] = challenge.rules.spawnInterval;
    return rand(min, max);
  }

  const baseMin = 0.7;
  const baseMax = 1.35;
  const pressure = clamp((difficulty - 1) / 7, 0, 1);
  const min = Math.max(0.45, baseMin - pressure * 0.2);
  const max = Math.max(0.85, baseMax - pressure * 0.25);
  return rand(min, max);
}

export function getNextPowerupDelay(mode, challenge) {
  const interval = mode === 'challenge' ? challenge?.rules?.powerupInterval : null;
  const [min, max] = Array.isArray(interval) ? interval : [11, 18];
  return rand(min, max);
}

export function spawnPowerup(mode, challenge, width, height) {
  const options = ['steady_hands', 'double_score', 'time_boost'];
  const type = pickRandom(options);

  return {
    id: `powerup-${powerupIdCounter++}`,
    type,
    x: rand(width * 0.5, width * 0.9),
    y: rand(150, height - 140),
    radius: 28,
    ttl: mode === 'challenge' ? 11 : 13,
    pulse: rand(0, Math.PI * 2),
    vy: rand(-20, 20),
  };
}

export function updatePowerup(powerup, dt, reducedMotion) {
  powerup.ttl -= dt;
  powerup.pulse += dt * 3.4;

  if (!reducedMotion) {
    powerup.y += Math.sin(powerup.pulse) * 10 * dt;
  }

  powerup.y += powerup.vy * dt;
  if (powerup.y < 100 || powerup.y > 620) {
    powerup.vy *= -1;
  }
}

export function shouldDespawnPowerup(powerup) {
  return powerup.ttl <= 0;
}
