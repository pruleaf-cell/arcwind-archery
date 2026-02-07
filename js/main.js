import {
  ARCADE_RULES,
  GAME_CONFIG,
  POWERUPS,
  TARGET_TYPES,
  clamp,
  getLevelFromXp,
  getQueryParams,
  lerp,
  rand,
} from './config.js';
import { CHALLENGES, getChallengeById, getFeaturedChallengeId } from './data/challenges.js';
import {
  getCosmeticDefinition,
  getLatestCosmetic,
  mergeUnlocked,
} from './data/unlocks.js';
import { createGameLoop } from './core/game-loop.js';
import { createInputController } from './core/input.js';
import { createRenderer } from './core/renderer.js';
import {
  checkProjectileTargetHit,
  createProjectile,
  getProjectileTip,
  isProjectileOffscreen,
  updateProjectile,
} from './systems/physics.js';
import {
  createTarget,
  getNextPowerupDelay,
  getNextSpawnDelay,
  shouldDespawnPowerup,
  shouldDespawnTarget,
  spawnPowerup,
  updatePowerup,
  updateTarget,
} from './systems/spawn.js';
import {
  calculateHitScore,
  calculateXpGain,
  medalForArcade,
  medalForChallenge,
  multiplierFromCombo,
} from './systems/scoring.js';
import { createAudioEngine } from './systems/audio.js';
import {
  clearAllStorage,
  loadStorageState,
  recordArcadeScore,
  recordChallengeScore,
  saveProfile,
  saveSettings,
} from './systems/storage.js';
import { createScreens } from './ui/screens.js';
import { createHud } from './ui/hud.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const storageState = loadStorageState();

const state = {
  width: canvas.width,
  height: canvas.height,
  mode: 'arcade',
  modeState: 'main-menu',
  previousScreen: 'main-menu',
  activeChallengeId: null,
  activeChallenge: null,
  lastRun: { mode: 'arcade', challengeId: null },
  bow: {
    x: 130,
    y: canvas.height * 0.62,
  },
  score: 0,
  timeLeft: 0,
  elapsed: 0,
  lives: 0,
  combo: 0,
  multiplier: 1,
  bestCombo: 0,
  shots: 0,
  hits: 0,
  misses: 0,
  centerHits: 0,
  penaltyHits: 0,
  targetHitsByType: {},
  objectiveText: 'Choose mode',
  objectiveCompleted: false,
  challengeFailedReason: null,
  difficultyLevel: 1,
  nextDifficultyIn: GAME_CONFIG.difficultyStepSeconds,
  wind: 0,
  windTarget: 0,
  nextWindShift: 4,
  nextSpawnIn: 1,
  nextPowerupIn: 12,
  charge: {
    active: false,
    value: GAME_CONFIG.minCharge,
    direction: 1,
    source: null,
  },
  activeEffects: {
    steady_hands: 0,
    double_score: 0,
  },
  lastComboDropIn: 0,
  sinceLastHit: 0,
  projectiles: [],
  targets: [],
  particles: [],
  floatingTexts: [],
  powerups: [],
  cameraShake: 0,
  globalTime: 0,
  profile: storageState.profile,
  settings: storageState.settings,
  leaderboards: storageState.leaderboards,
  cosmetics: {
    bowColor: '#5a3b1f',
    trailColor: '#ff8c42',
  },
};

function updateCosmeticsFromProfile() {
  state.profile.unlockedCosmetics = mergeUnlocked(state.profile.unlockedCosmetics, state.profile.level);

  if (!state.profile.unlockedCosmetics.includes(state.profile.activeBow)) {
    state.profile.activeBow = getLatestCosmetic(state.profile.unlockedCosmetics, 'bow', 'classic-bow');
  }
  if (!state.profile.unlockedCosmetics.includes(state.profile.activeTrail)) {
    state.profile.activeTrail = getLatestCosmetic(state.profile.unlockedCosmetics, 'trail', 'ember-trail');
  }

  const bow = getCosmeticDefinition(state.profile.activeBow);
  const trail = getCosmeticDefinition(state.profile.activeTrail);

  state.cosmetics.bowColor = bow?.color || '#5a3b1f';
  state.cosmetics.trailColor = trail?.color || '#ff8c42';
}

updateCosmeticsFromProfile();

function applyAccessibilityClasses() {
  document.body.classList.toggle('high-contrast', Boolean(state.settings.highContrast));
  document.body.classList.toggle('reduced-motion', Boolean(state.settings.reducedMotion));
}

applyAccessibilityClasses();

const audio = createAudioEngine(state.settings);
audio.setMuted(state.settings.muted);
audio.setVolume(state.settings.masterVolume);

const renderer = createRenderer(ctx, state.width, state.height);
const hud = createHud();

const input = createInputController(canvas, {
  width: state.width,
  height: state.height,
});

function getActivePowerupLabel() {
  const labels = [];
  for (const [key, seconds] of Object.entries(state.activeEffects)) {
    if (seconds > 0) {
      labels.push(`${POWERUPS[key].label} ${seconds.toFixed(1)}s`);
    }
  }
  return labels.length > 0 ? labels.join(' · ') : 'None';
}

function pushParticles(x, y, color, count = 16, speed = [60, 260]) {
  for (let i = 0; i < count; i += 1) {
    const angle = rand(0, Math.PI * 2);
    const velocity = rand(speed[0], speed[1]);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: rand(0.28, 0.85),
      maxLife: 0.85,
      size: rand(1.3, 3.8),
      color,
    });
  }
}

function pushFloatingText(value, x, y, color = '#fff7de') {
  state.floatingTexts.push({
    value,
    x,
    y,
    color,
    life: 0.85,
    maxLife: 0.85,
  });
}

function chooseWindTarget() {
  const cap = state.mode === 'challenge'
    ? state.activeChallenge?.rules?.windCap || ARCADE_RULES.windCap
    : ARCADE_RULES.windCap + state.difficultyLevel * 18;

  state.windTarget = rand(-cap, cap);

  const interval = state.mode === 'challenge'
    ? [3.0, 6.0]
    : ARCADE_RULES.windInterval;

  state.nextWindShift = rand(interval[0], interval[1]);
}

function startCharge(source) {
  if (state.modeState !== 'playing' || state.charge.active) {
    return;
  }
  audio.ensureContext();
  audio.playCharge(0.35);
  state.charge.active = true;
  state.charge.value = GAME_CONFIG.minCharge;
  state.charge.direction = 1;
  state.charge.source = source;
}

function releaseCharge(source) {
  if (!state.charge.active || state.modeState !== 'playing') {
    return;
  }

  if (state.charge.source && source && state.charge.source !== source) {
    return;
  }

  const power = clamp(
    state.charge.value / GAME_CONFIG.maxCharge,
    0.08,
    1,
  );

  const projectile = createProjectile({
    bowX: state.bow.x,
    bowY: state.bow.y,
    aimX: input.state.aimX,
    aimY: input.state.aimY,
    power,
  });

  state.projectiles.push(projectile);
  state.shots += 1;

  audio.playRelease(power);

  state.charge.active = false;
  state.charge.source = null;
}

function clearTransientState() {
  state.projectiles.length = 0;
  state.targets.length = 0;
  state.particles.length = 0;
  state.floatingTexts.length = 0;
  state.powerups.length = 0;
  state.activeEffects.steady_hands = 0;
  state.activeEffects.double_score = 0;
  state.cameraShake = 0;
}

function resetRunMetrics() {
  state.score = 0;
  state.elapsed = 0;
  state.combo = 0;
  state.multiplier = 1;
  state.bestCombo = 0;
  state.shots = 0;
  state.hits = 0;
  state.misses = 0;
  state.centerHits = 0;
  state.penaltyHits = 0;
  state.targetHitsByType = {};
  state.objectiveCompleted = false;
  state.challengeFailedReason = null;
  state.sinceLastHit = 0;
  state.lastComboDropIn = GAME_CONFIG.comboDecayInterval;
  state.difficultyLevel = state.mode === 'challenge'
    ? state.activeChallenge?.rules?.baseDifficulty || 2
    : 1;
  state.nextDifficultyIn = GAME_CONFIG.difficultyStepSeconds;

  state.charge.active = false;
  state.charge.value = GAME_CONFIG.minCharge;
  state.charge.source = null;

  chooseWindTarget();
  state.wind = state.windTarget;

  state.nextSpawnIn = 0.35;
  state.nextPowerupIn = getNextPowerupDelay(state.mode, state.activeChallenge);
}

function objectiveProgressText() {
  if (state.mode !== 'challenge' || !state.activeChallenge) {
    return `Difficulty ${state.difficultyLevel} · Avoid penalty targets`;
  }

  const win = state.activeChallenge.winCondition;
  const accuracy = state.shots > 0 ? (state.hits / state.shots) * 100 : 0;

  if (win.type === 'center_hits') {
    return `Center hits: ${state.centerHits}/${win.target}`;
  }
  if (win.type === 'target_type_hits') {
    const count = state.targetHitsByType[win.targetType] || 0;
    return `${win.targetType} hits: ${count}/${win.target}`;
  }
  if (win.type === 'score') {
    return `Score ${state.score}/${win.target}`;
  }
  if (win.type === 'combo') {
    return `Best combo x${state.bestCombo}/${win.target}`;
  }
  if (win.type === 'survive') {
    return `Survive ${Math.floor(state.elapsed)}/${win.target}s · Acc ${accuracy.toFixed(1)}%`;
  }
  if (win.type === 'accuracy') {
    return `Accuracy ${accuracy.toFixed(1)}%/${win.target}% · Shots ${state.shots}/${win.minShots}`;
  }

  return 'Complete objective';
}

function isChallengeWin() {
  const challenge = state.activeChallenge;
  if (!challenge) {
    return false;
  }

  const win = challenge.winCondition;
  const accuracy = state.shots > 0 ? (state.hits / state.shots) * 100 : 0;

  if (win.type === 'center_hits') {
    return state.centerHits >= win.target;
  }

  if (win.type === 'target_type_hits') {
    return (state.targetHitsByType[win.targetType] || 0) >= win.target;
  }

  if (win.type === 'score') {
    const penaltyOk = typeof win.maxPenaltyHits === 'number'
      ? state.penaltyHits <= win.maxPenaltyHits
      : true;
    return state.score >= win.target && penaltyOk;
  }

  if (win.type === 'combo') {
    return state.bestCombo >= win.target;
  }

  if (win.type === 'survive') {
    const minAccuracy = win.minAccuracy || 0;
    return state.elapsed >= win.target && accuracy >= minAccuracy;
  }

  if (win.type === 'accuracy') {
    return state.shots >= win.minShots && accuracy >= win.target;
  }

  return false;
}

function didChallengeFail() {
  const challenge = state.activeChallenge;
  if (!challenge) {
    return false;
  }

  if (state.timeLeft <= 0) {
    state.challengeFailedReason = 'Time expired';
    return true;
  }

  if (state.lives <= 0) {
    state.challengeFailedReason = 'Out of lives';
    return true;
  }

  const win = challenge.winCondition;
  if (typeof win.maxPenaltyHits === 'number' && state.penaltyHits > win.maxPenaltyHits) {
    state.challengeFailedReason = 'Too many penalty hits';
    return true;
  }

  return false;
}

function applyPowerup(type) {
  if (type === 'time_boost') {
    state.timeLeft = Math.min(130, state.timeLeft + POWERUPS.time_boost.instantSeconds);
    pushFloatingText('+6s', state.width * 0.52, 90);
    audio.playPowerup(type);
    return;
  }

  const duration = POWERUPS[type].duration;
  state.activeEffects[type] = Math.max(state.activeEffects[type], duration);
  pushFloatingText(POWERUPS[type].label, state.width * 0.56, 120);
  audio.playPowerup(type);
}

function handleMiss(x, y) {
  state.combo = 0;
  state.multiplier = multiplierFromCombo(state.combo);
  state.misses += 1;
  state.lives -= 1;
  state.sinceLastHit = 0;

  pushParticles(x, y, '#ff6b6b', 18, [60, 220]);
  pushFloatingText('-1 life', x, y - 28, '#ffd6d6');

  if (state.lives <= 0) {
    finishRun(false, 'Out of lives');
  }
}

function targetHitFeedback(type, x, y) {
  const colors = {
    standard: '#ffd166',
    sprinter: '#ff9f43',
    armored: '#74c0fc',
    bonus: '#ffe066',
    penalty: '#ff4d6d',
  };
  pushParticles(x, y, colors[type] || '#fff', type === 'armored' ? 24 : 20, [90, 260]);
}

function handleTargetHit(projectileIndex, targetIndex, hitInfo) {
  const target = state.targets[targetIndex];
  const projectile = state.projectiles[projectileIndex];
  const tip = hitInfo.tip;
  const previousMultiplier = state.multiplier;

  if (target.type === 'penalty') {
    state.penaltyHits += 1;
    state.score = Math.max(0, state.score - 180);
    state.combo = 0;
    state.multiplier = multiplierFromCombo(state.combo);
    state.lives -= 1;

    targetHitFeedback(target.type, tip.x, tip.y);
    pushFloatingText('Penalty -180', target.position.x, target.position.y - target.radius - 18, '#ffd0d0');
    state.cameraShake = Math.max(state.cameraShake, 8);
    audio.playPenalty();

    state.targets.splice(targetIndex, 1);
    state.projectiles.splice(projectileIndex, 1);

    if (state.lives <= 0) {
      finishRun(false, 'Out of lives');
    }
    return;
  }

  const scoreOutcome = calculateHitScore({
    targetType: target.type,
    distanceRatio: hitInfo.distanceRatio,
    combo: state.combo,
    doubleScore: state.activeEffects.double_score > 0,
  });

  let points = scoreOutcome.points;

  if (target.type === 'armored' && target.hp > 1) {
    target.hp -= 1;
    points = Math.floor(points * 0.5);
    pushFloatingText(`Armor ${points > 0 ? '+' : ''}${points}`, target.position.x, target.position.y - target.radius - 16);
    targetHitFeedback(target.type, tip.x, tip.y);
    state.score = Math.max(0, state.score + points);
    state.hits += 1;
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.multiplier = multiplierFromCombo(state.combo);
    state.sinceLastHit = 0;
    audio.playHit('heavy');
    if (state.multiplier > previousMultiplier) {
      audio.playComboTier(Math.round(state.multiplier * 10));
    }
    state.projectiles.splice(projectileIndex, 1);
    return;
  }

  state.hits += 1;
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  state.multiplier = multiplierFromCombo(state.combo);
  state.sinceLastHit = 0;

  if (scoreOutcome.centerHit) {
    state.centerHits += 1;
  }
  state.targetHitsByType[target.type] = (state.targetHitsByType[target.type] || 0) + 1;

  if (target.type === 'bonus') {
    state.timeLeft = Math.min(130, state.timeLeft + 3.5);
    if (Math.random() > 0.33) {
      const instant = ['steady_hands', 'double_score', 'time_boost'];
      applyPowerup(instant[Math.floor(Math.random() * instant.length)]);
    }
  }

  state.score = Math.max(0, state.score + points);
  targetHitFeedback(target.type, tip.x, tip.y);
  pushFloatingText(`+${points}`, target.position.x, target.position.y - target.radius - 16);

  if (scoreOutcome.ring === 'perfect') {
    state.cameraShake = Math.max(state.cameraShake, 7);
    audio.playHit('perfect');
  } else if (target.type === 'armored') {
    audio.playHit('heavy');
  } else {
    audio.playHit('normal');
  }

  if (state.multiplier > previousMultiplier) {
    audio.playComboTier(Math.round(state.multiplier * 10));
  }

  state.targets.splice(targetIndex, 1);
  state.projectiles.splice(projectileIndex, 1);
}

function updateProjectiles(dt) {
  for (let i = state.projectiles.length - 1; i >= 0; i -= 1) {
    const projectile = state.projectiles[i];
    updateProjectile(projectile, dt, state.wind, state.activeEffects.steady_hands > 0);

    let handled = false;

    const tip = getProjectileTip(projectile);
    for (let p = state.powerups.length - 1; p >= 0; p -= 1) {
      const powerup = state.powerups[p];
      const d = Math.hypot(tip.x - powerup.x, tip.y - powerup.y);
      if (d <= powerup.radius) {
        applyPowerup(powerup.type);
        pushParticles(powerup.x, powerup.y, '#fff5c2', 20, [60, 180]);
        state.powerups.splice(p, 1);
        state.projectiles.splice(i, 1);
        handled = true;
        break;
      }
    }

    if (handled) {
      continue;
    }

    for (let t = state.targets.length - 1; t >= 0; t -= 1) {
      const target = state.targets[t];
      const hitInfo = checkProjectileTargetHit(projectile, target);
      if (!hitInfo.hit) {
        continue;
      }

      handleTargetHit(i, t, hitInfo);
      handled = true;
      break;
    }

    if (handled) {
      continue;
    }

    if (isProjectileOffscreen(projectile, state.width, state.height)) {
      const x = clamp(projectile.x, 50, state.width - 50);
      const y = clamp(projectile.y, 40, state.height - 40);
      handleMiss(x, y);
      state.projectiles.splice(i, 1);
    }
  }
}

function updateTargets(dt) {
  for (let i = state.targets.length - 1; i >= 0; i -= 1) {
    const target = state.targets[i];
    updateTarget(target, dt, state.difficultyLevel, state.width, state.height, state.settings.reducedMotion);
    if (shouldDespawnTarget(target)) {
      if (target.type !== 'penalty' && target.type !== 'bonus') {
        state.combo = 0;
        state.multiplier = multiplierFromCombo(state.combo);
      }
      state.targets.splice(i, 1);
    }
  }
}

function updatePowerups(dt) {
  for (let i = state.powerups.length - 1; i >= 0; i -= 1) {
    const powerup = state.powerups[i];
    updatePowerup(powerup, dt, state.settings.reducedMotion);
    if (shouldDespawnPowerup(powerup)) {
      state.powerups.splice(i, 1);
    }
  }
}

function updateParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const particle = state.particles[i];
    particle.vy += 180 * dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
    if (particle.life <= 0) {
      state.particles.splice(i, 1);
    }
  }

  for (let i = state.floatingTexts.length - 1; i >= 0; i -= 1) {
    const text = state.floatingTexts[i];
    text.y -= 40 * dt;
    text.life -= dt;
    if (text.life <= 0) {
      state.floatingTexts.splice(i, 1);
    }
  }

  state.cameraShake = Math.max(0, state.cameraShake - GAME_CONFIG.shakeDecay * dt);
}

function updateComboDecay(dt) {
  if (state.combo <= 0) {
    return;
  }

  state.sinceLastHit += dt;
  if (state.sinceLastHit < GAME_CONFIG.comboDecayDelay) {
    return;
  }

  state.lastComboDropIn -= dt;
  if (state.lastComboDropIn <= 0) {
    state.combo = Math.max(0, state.combo - GAME_CONFIG.comboDecayStep);
    state.multiplier = multiplierFromCombo(state.combo);
    state.lastComboDropIn = GAME_CONFIG.comboDecayInterval;
  }
}

function updateChallengeProgress() {
  state.objectiveText = objectiveProgressText();

  if (state.mode !== 'challenge' || !state.activeChallenge || state.modeState !== 'playing') {
    return;
  }

  if (!state.objectiveCompleted && isChallengeWin()) {
    state.objectiveCompleted = true;
    finishRun(true, 'Challenge complete');
    return;
  }

  if (didChallengeFail()) {
    finishRun(false, state.challengeFailedReason || 'Challenge failed');
  }
}

function finishRun(won, reason) {
  if (state.modeState !== 'playing') {
    return;
  }

  state.modeState = 'results';
  state.charge.active = false;

  const accuracy = state.shots > 0 ? (state.hits / state.shots) * 100 : 0;
  const challengeObjectiveDone = state.mode === 'challenge' ? state.objectiveCompleted : won;

  let xpGain = calculateXpGain({
    score: state.score,
    mode: state.mode,
    won,
    hits: state.hits,
    bestCombo: state.bestCombo,
    objectiveCompleted: challengeObjectiveDone,
  });

  if (state.mode === 'challenge' && won && state.activeChallenge) {
    xpGain += state.activeChallenge.rewardXp;
  }

  state.profile.xp += xpGain;
  state.profile.level = getLevelFromXp(state.profile.xp);
  state.profile.unlockedCosmetics = mergeUnlocked(state.profile.unlockedCosmetics, state.profile.level);
  state.profile.activeBow = getLatestCosmetic(state.profile.unlockedCosmetics, 'bow', 'classic-bow');
  state.profile.activeTrail = getLatestCosmetic(state.profile.unlockedCosmetics, 'trail', 'ember-trail');
  state.profile.lastPlayedAt = new Date().toISOString();

  state.profile = saveProfile(state.profile);
  updateCosmeticsFromProfile();

  const entry = {
    name: 'Ranger',
    score: state.score,
    accuracy,
    combo: state.bestCombo,
    date: new Date().toISOString(),
  };

  if (state.mode === 'challenge' && state.activeChallenge) {
    state.leaderboards = recordChallengeScore(state.leaderboards, state.activeChallenge.id, entry);
  } else {
    state.leaderboards = recordArcadeScore(state.leaderboards, entry);
  }

  const medal = state.mode === 'challenge'
    ? medalForChallenge(state.score, state.activeChallenge, challengeObjectiveDone)
    : medalForArcade(state.score);

  const title = won ? 'Victory' : 'Run Complete';
  const modeLabel = state.mode === 'challenge'
    ? `Challenge: ${state.activeChallenge?.name || 'Unknown'}`
    : 'Arcade';

  const summary = `${modeLabel} · ${reason}. Score ${state.score}.`;

  screens.renderArcadeBoard(state.leaderboards.arcadeTop10);
  screens.showResults({
    title,
    summary,
    medal,
    accuracy,
    bestCombo: state.bestCombo,
    xpGain,
    level: state.profile.level,
  });

  hud.updateProfile({ level: state.profile.level, xp: state.profile.xp });
}

function startRun(mode, challengeId = null) {
  state.mode = mode;
  state.activeChallengeId = challengeId;
  state.activeChallenge = mode === 'challenge' ? getChallengeById(challengeId) : null;

  state.lastRun.mode = mode;
  state.lastRun.challengeId = challengeId;

  clearTransientState();
  resetRunMetrics();

  state.timeLeft = mode === 'challenge'
    ? state.activeChallenge?.rules?.timeLimit || 80
    : ARCADE_RULES.startTime;

  state.lives = mode === 'challenge'
    ? state.activeChallenge?.rules?.lives || 4
    : ARCADE_RULES.startLives;

  state.objectiveText = mode === 'challenge'
    ? objectiveProgressText()
    : `Arcade · Reach a new high score`;

  state.modeState = 'playing';
  screens.hideAll();
}

function showMainMenu() {
  state.modeState = 'main-menu';
  screens.show('main-menu');
  screens.renderArcadeBoard(state.leaderboards.arcadeTop10);
}

function openSettings(returnScreen) {
  state.previousScreen = returnScreen;
  screens.fillSettingsForm(state.settings);
  state.modeState = returnScreen === 'pause' ? 'paused' : state.modeState;
  screens.show('settings');
}

const screens = createScreens({
  challenges: CHALLENGES,
  getFeaturedChallengeId,
  onOpenMode: () => {
    audio.ensureContext();
    audio.playUiClick();
    state.modeState = 'mode-select';
    screens.show('mode-select');
  },
  onOpenSettings: () => {
    audio.ensureContext();
    audio.playUiClick();
    openSettings(screens.getCurrentScreen());
  },
  onStartArcade: () => {
    audio.ensureContext();
    audio.playUiClick();
    startRun('arcade');
  },
  onOpenChallenges: () => {
    audio.ensureContext();
    audio.playUiClick();
    state.modeState = 'challenge-select';
    screens.renderChallenges(state.activeChallengeId);
    screens.show('challenge-select');
  },
  onBackMain: () => {
    audio.ensureContext();
    audio.playUiClick();
    showMainMenu();
  },
  onStartChallenge: (challengeId) => {
    audio.ensureContext();
    audio.playUiClick();
    startRun('challenge', challengeId);
  },
  onResume: () => {
    audio.ensureContext();
    audio.playUiClick();
    if (state.modeState === 'paused') {
      state.modeState = 'playing';
      screens.hideAll();
    }
  },
  onPauseSettings: () => {
    audio.ensureContext();
    audio.playUiClick();
    openSettings('pause');
  },
  onPauseMenu: () => {
    audio.ensureContext();
    audio.playUiClick();
    showMainMenu();
  },
  onPlayAgain: () => {
    audio.ensureContext();
    audio.playUiClick();
    if (state.lastRun.mode === 'challenge' && state.lastRun.challengeId) {
      startRun('challenge', state.lastRun.challengeId);
      return;
    }
    startRun('arcade');
  },
  onResultsMenu: () => {
    audio.ensureContext();
    audio.playUiClick();
    showMainMenu();
  },
  onSaveSettings: (nextSettings) => {
    audio.ensureContext();
    audio.playUiClick();

    state.settings.masterVolume = clamp(Number(nextSettings.masterVolume), 0, 1);
    state.settings.muted = Boolean(nextSettings.muted);
    state.settings.highContrast = Boolean(nextSettings.highContrast);
    state.settings.reducedMotion = Boolean(nextSettings.reducedMotion);

    state.settings = saveSettings(state.settings);

    audio.setMuted(state.settings.muted);
    audio.setVolume(state.settings.masterVolume);

    applyAccessibilityClasses();

    if (state.previousScreen === 'pause' && state.modeState !== 'playing') {
      state.modeState = 'paused';
      screens.show('pause');
    } else if (state.modeState === 'main-menu' || state.modeState === 'mode-select' || state.modeState === 'challenge-select') {
      screens.show(state.previousScreen || 'main-menu');
    } else {
      showMainMenu();
    }
  },
  onBackSettings: () => {
    audio.ensureContext();
    audio.playUiClick();
    if (state.previousScreen === 'pause') {
      state.modeState = 'paused';
      screens.show('pause');
      return;
    }
    if (state.previousScreen) {
      screens.show(state.previousScreen);
      state.modeState = state.previousScreen;
      return;
    }
    showMainMenu();
  },
});

function updateHud() {
  hud.updateRuntime({
    score: state.score,
    timeLeft: state.timeLeft,
    lives: state.lives,
    combo: state.combo,
    multiplier: state.multiplier,
    wind: state.wind,
    objective: state.objectiveText,
    powerupLabel: getActivePowerupLabel(),
  });

  hud.updateProfile({
    level: state.profile.level,
    xp: state.profile.xp,
  });
}

function updateEffects(dt) {
  for (const key of Object.keys(state.activeEffects)) {
    if (state.activeEffects[key] > 0) {
      state.activeEffects[key] = Math.max(0, state.activeEffects[key] - dt);
    }
  }
}

function updateGame(dt) {
  state.elapsed += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);

  state.nextDifficultyIn -= dt;
  if (state.nextDifficultyIn <= 0) {
    state.difficultyLevel = Math.min(GAME_CONFIG.maxDifficulty, state.difficultyLevel + 1);
    state.nextDifficultyIn = GAME_CONFIG.difficultyStepSeconds;
    pushFloatingText(`Difficulty ${state.difficultyLevel}`, state.width * 0.53, 76);
  }

  state.nextWindShift -= dt;
  if (state.nextWindShift <= 0) {
    chooseWindTarget();
  }
  state.wind = lerp(state.wind, state.windTarget, Math.min(1, dt * 1.3));

  state.nextSpawnIn -= dt;
  if (state.nextSpawnIn <= 0) {
    state.targets.push(
      createTarget({
        mode: state.mode,
        difficulty: state.difficultyLevel,
        challenge: state.activeChallenge,
        width: state.width,
        height: state.height,
      }),
    );
    state.nextSpawnIn = getNextSpawnDelay(state.mode, state.difficultyLevel, state.activeChallenge);
  }

  state.nextPowerupIn -= dt;
  if (state.nextPowerupIn <= 0) {
    state.powerups.push(spawnPowerup(state.mode, state.activeChallenge, state.width, state.height));
    state.nextPowerupIn = getNextPowerupDelay(state.mode, state.activeChallenge);
  }

  if (state.charge.active) {
    state.charge.value += dt * state.charge.direction;
    if (state.charge.value >= GAME_CONFIG.maxCharge) {
      state.charge.value = GAME_CONFIG.maxCharge;
      state.charge.direction = -1;
    }
    if (state.charge.value <= GAME_CONFIG.minCharge) {
      state.charge.value = GAME_CONFIG.minCharge;
      state.charge.direction = 1;
    }
  }

  updateTargets(dt);
  updatePowerups(dt);
  updateProjectiles(dt);
  updateEffects(dt);
  updateComboDecay(dt);

  if (state.mode === 'challenge') {
    updateChallengeProgress();
  } else {
    state.objectiveText = `Arcade · Difficulty ${state.difficultyLevel}`;
    if (state.timeLeft <= 0) {
      finishRun(true, 'Time expired');
      return;
    }
    if (state.lives <= 0) {
      finishRun(false, 'Out of lives');
      return;
    }
  }

  if (state.mode === 'challenge' && state.modeState === 'playing') {
    if (state.timeLeft <= 0 || state.lives <= 0) {
      finishRun(false, state.timeLeft <= 0 ? 'Time expired' : 'Out of lives');
      return;
    }
  }
}

function update(dt) {
  state.globalTime += dt;
  input.update(dt);

  if (state.modeState === 'playing') {
    updateGame(dt);
  }

  updateParticles(dt);
  updateHud();
}

function render() {
  renderer.render(state, input.state);
}

input.onAction((action) => {
  if (action.type === 'charge_start') {
    startCharge(action.source);
    return;
  }

  if (action.type === 'charge_release') {
    releaseCharge(action.source);
    return;
  }

  if (action.type === 'toggle_pause') {
    if (state.modeState === 'playing') {
      state.modeState = 'paused';
      screens.show('pause');
      return;
    }
    if (state.modeState === 'paused') {
      state.modeState = 'playing';
      screens.hideAll();
    }
    return;
  }

  if (action.type === 'confirm') {
    if (state.modeState === 'main-menu') {
      state.modeState = 'mode-select';
      screens.show('mode-select');
      return;
    }

    if (state.modeState === 'mode-select') {
      startRun('arcade');
      return;
    }

    if (state.modeState === 'results') {
      if (state.lastRun.mode === 'challenge' && state.lastRun.challengeId) {
        startRun('challenge', state.lastRun.challengeId);
      } else {
        startRun('arcade');
      }
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.modeState === 'playing') {
    state.modeState = 'paused';
    screens.show('pause');
  }
});

const loop = createGameLoop({
  update: (dt) => update(dt),
  render: () => render(),
});

window.ArcwindDebug = {
  startMode(mode) {
    if (mode === 'arcade') {
      startRun('arcade');
      return;
    }
    if (mode === 'challenge') {
      const featuredId = getFeaturedChallengeId();
      startRun('challenge', featuredId);
    }
  },
  setDifficulty(level) {
    state.difficultyLevel = clamp(Number(level) || 1, 1, GAME_CONFIG.maxDifficulty);
  },
  clearStorage() {
    clearAllStorage();
    window.location.reload();
  },
};

function startFromQuery() {
  const params = getQueryParams();
  const mode = params.get('mode');
  const challengeId = params.get('challenge');

  if (mode === 'arcade') {
    startRun('arcade');
    return;
  }

  if (mode === 'challenge') {
    if (challengeId && getChallengeById(challengeId)) {
      startRun('challenge', challengeId);
      return;
    }
    state.modeState = 'challenge-select';
    screens.renderChallenges(getFeaturedChallengeId());
    screens.show('challenge-select');
    return;
  }

  showMainMenu();
}

screens.renderArcadeBoard(state.leaderboards.arcadeTop10);
screens.fillSettingsForm(state.settings);
updateHud();
startFromQuery();
loop.start();
