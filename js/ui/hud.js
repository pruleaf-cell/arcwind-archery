import { formatSigned } from '../config.js';

export function createHud() {
  const nodes = {
    score: document.getElementById('hudScore'),
    time: document.getElementById('hudTime'),
    lives: document.getElementById('hudLives'),
    combo: document.getElementById('hudCombo'),
    multiplier: document.getElementById('hudMultiplier'),
    wind: document.getElementById('hudWind'),
    objective: document.getElementById('hudObjective'),
    powerup: document.getElementById('hudPowerup'),
    profileLevel: document.getElementById('profileLevel'),
    profileXp: document.getElementById('profileXp'),
  };

  function updateRuntime({ score, timeLeft, lives, combo, multiplier, wind, objective, powerupLabel }) {
    nodes.score.textContent = String(Math.max(0, Math.floor(score)));
    nodes.time.textContent = timeLeft.toFixed(1);
    nodes.lives.textContent = String(Math.max(0, lives));
    nodes.combo.textContent = `x${Math.max(0, combo)}`;
    nodes.multiplier.textContent = `x${multiplier.toFixed(2)}`;
    nodes.wind.textContent = formatSigned(wind / 10);
    nodes.objective.textContent = objective || 'Stay focused';
    nodes.powerup.textContent = powerupLabel || 'None';
  }

  function updateProfile({ level, xp }) {
    nodes.profileLevel.textContent = String(level);
    nodes.profileXp.textContent = String(Math.floor(xp));
  }

  return {
    updateRuntime,
    updateProfile,
  };
}
