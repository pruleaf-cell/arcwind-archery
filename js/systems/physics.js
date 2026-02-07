import { GAME_CONFIG, clamp } from '../config.js';

export function createProjectile({ bowX, bowY, aimX, aimY, power }) {
  const rawAngle = Math.atan2(aimY - bowY, aimX - bowX);
  const angle = clamp(rawAngle, -1.35, 0.6);
  const speed = GAME_CONFIG.minShotSpeed + (GAME_CONFIG.maxShotSpeed - GAME_CONFIG.minShotSpeed) * power;

  return {
    x: bowX + Math.cos(angle) * 46,
    y: bowY + Math.sin(angle) * 46,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    rotation: angle,
    length: 44,
    age: 0,
    alive: true,
  };
}

export function updateProjectile(projectile, dt, wind, steadyHandsActive) {
  const windScale = steadyHandsActive ? 0.48 : 1;
  projectile.vx += wind * 0.16 * windScale * dt;
  projectile.vy += GAME_CONFIG.gravity * dt;
  projectile.x += projectile.vx * dt;
  projectile.y += projectile.vy * dt;
  projectile.rotation = Math.atan2(projectile.vy, projectile.vx);
  projectile.age += dt;
}

export function getProjectileTip(projectile) {
  return {
    x: projectile.x + Math.cos(projectile.rotation) * projectile.length,
    y: projectile.y + Math.sin(projectile.rotation) * projectile.length,
  };
}

export function checkProjectileTargetHit(projectile, target) {
  const tip = getProjectileTip(projectile);
  const dx = tip.x - target.position.x;
  const dy = tip.y - target.position.y;
  const distance = Math.hypot(dx, dy);
  const hit = distance <= target.radius;

  if (!hit) {
    return { hit: false, distance, distanceRatio: 1, tip };
  }

  const distanceRatio = distance / target.radius;
  return { hit: true, distance, distanceRatio, tip };
}

export function isProjectileOffscreen(projectile, width, height) {
  return (
    projectile.x < -150 ||
    projectile.x > width + 150 ||
    projectile.y < -150 ||
    projectile.y > height + 150
  );
}
