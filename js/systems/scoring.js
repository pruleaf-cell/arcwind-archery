import { ARCADE_MEDALS, MULTIPLIER_TIERS, TARGET_TYPES } from '../config.js';

export function multiplierFromCombo(combo) {
  let value = MULTIPLIER_TIERS[0].value;
  for (const tier of MULTIPLIER_TIERS) {
    if (combo >= tier.combo) {
      value = tier.value;
    }
  }
  return value;
}

function scoreByRing(distanceRatio) {
  if (distanceRatio <= 0.12) return 17;
  if (distanceRatio <= 0.28) return 13;
  if (distanceRatio <= 0.44) return 10;
  if (distanceRatio <= 0.62) return 7;
  if (distanceRatio <= 0.82) return 4;
  return 2;
}

export function classifyRing(distanceRatio) {
  if (distanceRatio <= 0.12) return 'perfect';
  if (distanceRatio <= 0.44) return 'inner';
  if (distanceRatio <= 0.82) return 'outer';
  return 'edge';
}

export function calculateHitScore({ targetType, distanceRatio, combo, doubleScore }) {
  const archetype = TARGET_TYPES[targetType] || TARGET_TYPES.standard;

  if (targetType === 'penalty') {
    return {
      points: -180,
      base: -180,
      multiplier: 1,
      ring: 'penalty',
      isPenalty: true,
      centerHit: false,
      comboTier: multiplierFromCombo(combo),
    };
  }

  const ringBase = scoreByRing(distanceRatio);
  let base = Math.round(ringBase * archetype.scoreScale * 10);

  if (targetType === 'armored' && distanceRatio > 0.55) {
    base = Math.round(base * 0.7);
  }

  const multiplier = multiplierFromCombo(combo);
  let points = Math.round(base * multiplier);

  if (doubleScore) {
    points *= 2;
  }

  return {
    points,
    base,
    multiplier,
    ring: classifyRing(distanceRatio),
    isPenalty: false,
    centerHit: distanceRatio <= 0.15,
    comboTier: multiplier,
  };
}

export function calculateXpGain({ score, mode, won, hits, bestCombo, objectiveCompleted }) {
  const baseFromScore = Math.floor(score / 11);
  const accuracyBonus = Math.floor(hits * 2.2);
  const comboBonus = bestCombo * 7;
  const modeBonus = mode === 'challenge' ? 65 : 35;
  const objectiveBonus = objectiveCompleted ? 90 : 0;
  const winBonus = won ? 55 : 0;
  return Math.max(20, baseFromScore + accuracyBonus + comboBonus + modeBonus + objectiveBonus + winBonus);
}

export function medalForArcade(score) {
  if (score >= ARCADE_MEDALS.gold) {
    return 'gold';
  }
  if (score >= ARCADE_MEDALS.silver) {
    return 'silver';
  }
  if (score >= ARCADE_MEDALS.bronze) {
    return 'bronze';
  }
  return 'none';
}

export function medalForChallenge(score, challenge, objectiveCompleted) {
  if (!challenge?.medals) {
    return objectiveCompleted ? 'bronze' : 'none';
  }

  const { bronze, silver, gold } = challenge.medals;
  if (score >= gold) {
    return 'gold';
  }
  if (score >= silver) {
    return 'silver';
  }
  if (score >= bronze || objectiveCompleted) {
    return 'bronze';
  }
  return 'none';
}
