import { clamp } from '../config.js';

function drawSky(ctx, width, height, time, highContrast) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (highContrast) {
    sky.addColorStop(0, '#101820');
    sky.addColorStop(0.52, '#1b2a41');
    sky.addColorStop(0.53, '#253529');
    sky.addColorStop(1, '#1a2614');
  } else {
    sky.addColorStop(0, '#8fd3ff');
    sky.addColorStop(0.53, '#def2ff');
    sky.addColorStop(0.54, '#86bf78');
    sky.addColorStop(1, '#648f49');
  }

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.globalAlpha = highContrast ? 0.15 : 0.22;
  ctx.fillStyle = '#fff';
  const drift = time * 18;
  for (let i = 0; i < 5; i += 1) {
    const x = ((i * 320 + drift) % (width + 280)) - 140;
    const y = 80 + i * 16;
    ctx.beginPath();
    ctx.ellipse(x, y, 78, 24, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 50, y + 6, 56, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 55, y + 6, 42, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = highContrast ? '#ffe66d' : 'rgba(255, 241, 158, 0.9)';
  ctx.beginPath();
  ctx.arc(width - 120, 88, 40, 0, Math.PI * 2);
  ctx.fill();
}

function drawField(ctx, width, height, highContrast) {
  ctx.fillStyle = highContrast ? '#2a4025' : '#577f41';
  ctx.fillRect(0, height * 0.55, width, height * 0.45);

  ctx.fillStyle = highContrast ? '#33552d' : '#77a15a';
  ctx.fillRect(0, height * 0.62, width, height * 0.08);

  ctx.strokeStyle = highContrast ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 6; i += 1) {
    const y = height * 0.55 + i * 48;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

function drawWindFlag(ctx, state, highContrast) {
  const mastX = 72;
  const mastY = state.height * 0.58;
  ctx.fillStyle = '#8b5e34';
  ctx.fillRect(mastX, mastY - 95, 6, 100);

  const windFactor = clamp(state.wind / 250, -1, 1);
  const flap = Math.sin(state.globalTime * 8) * 4;

  ctx.fillStyle = windFactor > 0 ? '#ff7a35' : '#3a86ff';
  if (highContrast) {
    ctx.fillStyle = windFactor > 0 ? '#ff9f1c' : '#46c2ff';
  }

  ctx.beginPath();
  ctx.moveTo(mastX + 6, mastY - 91);
  ctx.quadraticCurveTo(mastX + 40 + windFactor * 34, mastY - 84 + flap, mastX + 84 + windFactor * 52, mastY - 71 + flap);
  ctx.lineTo(mastX + 6, mastY - 58);
  ctx.closePath();
  ctx.fill();
}

function drawBow(ctx, state, input) {
  const angle = clamp(Math.atan2(input.aimY - state.bow.y, input.aimX - state.bow.x), -1.3, 0.58);
  const pullDistance = state.charge.active ? 14 + (state.charge.value / 1.2) * 34 : 0;

  const topX = state.bow.x + Math.cos(angle - Math.PI / 2) * 88;
  const topY = state.bow.y + Math.sin(angle - Math.PI / 2) * 88;
  const bottomX = state.bow.x + Math.cos(angle + Math.PI / 2) * 88;
  const bottomY = state.bow.y + Math.sin(angle + Math.PI / 2) * 88;

  const curveX = state.bow.x + Math.cos(angle) * 18;
  const curveY = state.bow.y + Math.sin(angle) * 18;
  const nockX = state.bow.x - Math.cos(angle) * pullDistance;
  const nockY = state.bow.y - Math.sin(angle) * pullDistance;

  ctx.strokeStyle = state.cosmetics.bowColor;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(topX, topY);
  ctx.quadraticCurveTo(curveX, curveY, bottomX, bottomY);
  ctx.stroke();

  ctx.strokeStyle = '#f1e8cf';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(topX, topY);
  ctx.lineTo(nockX, nockY);
  ctx.lineTo(bottomX, bottomY);
  ctx.stroke();

  if (state.charge.active) {
    drawProjectile(ctx, {
      x: nockX + Math.cos(angle) * 3,
      y: nockY + Math.sin(angle) * 3,
      rotation: angle,
      length: 38,
      alpha: 0.96,
    });
  }

  if (state.modeState === 'playing') {
    const guideLength = state.charge.active ? 80 + state.charge.value * 70 : 108;
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(state.bow.x, state.bow.y);
    ctx.lineTo(state.bow.x + Math.cos(angle) * guideLength, state.bow.y + Math.sin(angle) * guideLength);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawProjectile(ctx, projectile) {
  ctx.save();
  ctx.translate(projectile.x, projectile.y);
  ctx.rotate(projectile.rotation);
  ctx.globalAlpha = projectile.alpha ?? 1;

  ctx.strokeStyle = '#5a3b1f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(projectile.length, 0);
  ctx.stroke();

  ctx.fillStyle = '#ced6df';
  ctx.beginPath();
  ctx.moveTo(projectile.length + 8, 0);
  ctx.lineTo(projectile.length - 2, -5);
  ctx.lineTo(projectile.length - 2, 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1f7a8c';
  ctx.beginPath();
  ctx.moveTo(-3, 0);
  ctx.lineTo(-14, -5);
  ctx.lineTo(-11, 0);
  ctx.lineTo(-14, 5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawProjectiles(ctx, projectiles, trailColor, reducedMotion) {
  for (const projectile of projectiles) {
    if (!reducedMotion) {
      const tailX = projectile.x - Math.cos(projectile.rotation) * 25;
      const tailY = projectile.y - Math.sin(projectile.rotation) * 25;
      ctx.strokeStyle = `${trailColor}99`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(projectile.x, projectile.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }

    drawProjectile(ctx, projectile);
  }
}

function drawTarget(ctx, target, highContrast) {
  const x = target.position.x;
  const y = target.position.y;

  ctx.save();
  ctx.translate(x, y);

  if (target.type === 'standard' || target.type === 'armored') {
    const rings = [1, 0.82, 0.64, 0.46, 0.3, 0.12];
    const colors = highContrast
      ? ['#ffffff', '#000000', '#ff3b30', '#ffd60a', '#ff3b30', '#ffffff']
      : ['#f5f5f5', '#1e4974', '#e34b4b', '#ffcf56', '#e34b4b', '#fff'];

    for (let i = 0; i < rings.length; i += 1) {
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.arc(0, 0, target.radius * rings[i], 0, Math.PI * 2);
      ctx.fill();
    }

    if (target.type === 'armored') {
      ctx.strokeStyle = '#92a6b8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, target.radius + 3, 0, Math.PI * 2);
      ctx.stroke();

      const hpRatio = target.hp / target.maxHp;
      ctx.fillStyle = '#243447';
      ctx.fillRect(-target.radius, -target.radius - 19, target.radius * 2, 7);
      ctx.fillStyle = '#74c0fc';
      ctx.fillRect(-target.radius, -target.radius - 19, target.radius * 2 * hpRatio, 7);
    }
  }

  if (target.type === 'sprinter') {
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath();
    ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, target.radius * 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2b2d42';
    for (let i = 0; i < 4; i += 1) {
      const a = (Math.PI / 2) * i;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * target.radius * 1.06, Math.sin(a) * target.radius * 1.06);
      ctx.lineTo(Math.cos(a + 0.23) * target.radius * 1.5, Math.sin(a + 0.23) * target.radius * 1.5);
      ctx.lineTo(Math.cos(a - 0.23) * target.radius * 1.5, Math.sin(a - 0.23) * target.radius * 1.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (target.type === 'bonus') {
    const pulse = 1 + Math.sin(target.wobblePhase * 2) * 0.06;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ff922b';
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = (Math.PI * 2 * i) / 10;
      const r = i % 2 === 0 ? target.radius * 0.95 : target.radius * 0.45;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
    ctx.fill();
  }

  if (target.type === 'penalty') {
    ctx.fillStyle = '#2d1e2f';
    ctx.beginPath();
    ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ff4d6d';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-target.radius * 0.5, -target.radius * 0.5);
    ctx.lineTo(target.radius * 0.5, target.radius * 0.5);
    ctx.moveTo(target.radius * 0.5, -target.radius * 0.5);
    ctx.lineTo(-target.radius * 0.5, target.radius * 0.5);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawTargets(ctx, targets, highContrast) {
  for (const target of targets) {
    drawTarget(ctx, target, highContrast);
  }
}

function drawPowerups(ctx, powerups, reducedMotion) {
  for (const powerup of powerups) {
    const pulse = reducedMotion ? 1 : 1 + Math.sin(powerup.pulse * 2) * 0.08;
    ctx.save();
    ctx.translate(powerup.x, powerup.y);
    ctx.scale(pulse, pulse);

    ctx.fillStyle = '#f8f9fa';
    ctx.beginPath();
    ctx.arc(0, 0, powerup.radius, 0, Math.PI * 2);
    ctx.fill();

    if (powerup.type === 'steady_hands') {
      ctx.strokeStyle = '#4dabf7';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (powerup.type === 'double_score') {
      ctx.fillStyle = '#ff922b';
      ctx.font = 'bold 20px Manrope';
      ctx.textAlign = 'center';
      ctx.fillText('2X', 0, 7);
    } else {
      ctx.fillStyle = '#38d9a9';
      ctx.font = 'bold 22px Manrope';
      ctx.textAlign = 'center';
      ctx.fillText('+T', 0, 8);
    }

    ctx.restore();
  }
}

function drawReticle(ctx, aimX, aimY, modeState) {
  if (modeState !== 'playing') {
    return;
  }

  ctx.strokeStyle = 'rgba(26, 36, 52, 0.62)';
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.arc(aimX, aimY, 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(aimX - 18, aimY);
  ctx.lineTo(aimX + 18, aimY);
  ctx.moveTo(aimX, aimY - 18);
  ctx.lineTo(aimX, aimY + 18);
  ctx.stroke();
}

function drawChargeMeter(ctx, state) {
  if (!state.charge.active || state.modeState !== 'playing') {
    return;
  }

  const meterX = 26;
  const meterY = state.height * 0.24;
  const meterH = 206;
  const meterW = 14;
  const ratio = clamp((state.charge.value - 0.2) / (1.2 - 0.2), 0, 1);

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(meterX, meterY, meterW, meterH);

  const fillH = meterH * ratio;
  const fillY = meterY + meterH - fillH;
  const grad = ctx.createLinearGradient(0, fillY, 0, fillY + fillH);
  grad.addColorStop(0, '#ff7a35');
  grad.addColorStop(1, '#ffd166');

  ctx.fillStyle = grad;
  ctx.fillRect(meterX, fillY, meterW, fillH);

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.strokeRect(meterX, meterY, meterW, meterH);
}

function drawParticles(ctx, particles) {
  for (const particle of particles) {
    ctx.globalAlpha = clamp(particle.life / particle.maxLife, 0, 1);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloatingTexts(ctx, floatingTexts) {
  for (const text of floatingTexts) {
    const alpha = clamp(text.life / text.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#fff8e7';
    ctx.font = '700 32px Manrope';
    ctx.textAlign = 'center';
    ctx.fillText(text.value, text.x, text.y);
    ctx.restore();
  }
}

function drawHint(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.font = '600 18px Manrope';
  if (state.modeState === 'playing') {
    ctx.fillText('Esc to pause. Chain combos and avoid penalty targets.', 20, 33);
  } else {
    ctx.fillText('Use menu or Enter to begin.', 20, 33);
  }
  ctx.restore();
}

export function createRenderer(ctx, width, height) {
  function render(state, input) {
    const highContrast = Boolean(state.settings.highContrast);
    const reducedMotion = Boolean(state.settings.reducedMotion);

    const shakeStrength = reducedMotion ? 0 : state.cameraShake;
    const offsetX = (Math.random() - 0.5) * shakeStrength;
    const offsetY = (Math.random() - 0.5) * shakeStrength;

    ctx.save();
    ctx.translate(offsetX, offsetY);

    drawSky(ctx, width, height, state.globalTime, highContrast);
    drawField(ctx, width, height, highContrast);
    drawWindFlag(ctx, { wind: state.wind, globalTime: state.globalTime, height }, highContrast);
    drawTargets(ctx, state.targets, highContrast);
    drawPowerups(ctx, state.powerups, reducedMotion);
    drawProjectiles(ctx, state.projectiles, state.cosmetics.trailColor, reducedMotion);
    drawBow(ctx, {
      bow: state.bow,
      charge: state.charge,
      modeState: state.modeState,
      cosmetics: state.cosmetics,
    }, input);
    drawReticle(ctx, input.aimX, input.aimY, state.modeState);
    drawChargeMeter(ctx, {
      charge: state.charge,
      modeState: state.modeState,
      height,
    });
    drawParticles(ctx, state.particles);
    drawFloatingTexts(ctx, state.floatingTexts);
    drawHint(ctx, { modeState: state.modeState });

    ctx.restore();
  }

  return { render };
}
