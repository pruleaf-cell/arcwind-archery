import { clamp } from '../config.js';

export function createAudioEngine(initialSettings) {
  let context = null;
  let masterGain = null;
  let muted = Boolean(initialSettings?.muted);
  let volume = clamp(Number(initialSettings?.masterVolume) || 0.7, 0, 1);

  function ensureContext() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) {
        return null;
      }
      context = new AudioContextClass();
      masterGain = context.createGain();
      masterGain.connect(context.destination);
      applyOutputState();
    }
    if (context.state === 'suspended') {
      context.resume().catch(() => {});
    }
    return context;
  }

  function applyOutputState() {
    if (!masterGain) {
      return;
    }
    masterGain.gain.value = muted ? 0 : volume;
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    applyOutputState();
  }

  function setVolume(nextVolume) {
    volume = clamp(Number(nextVolume) || 0, 0, 1);
    applyOutputState();
  }

  function pulse({
    frequency = 440,
    type = 'sine',
    duration = 0.1,
    gain = 0.2,
    attack = 0.005,
    release = 0.06,
    frequencyEnd = null,
  }) {
    const ctx = ensureContext();
    if (!ctx || !masterGain) {
      return;
    }

    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    if (frequencyEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, frequencyEnd), ctx.currentTime + duration);
    }

    env.gain.setValueAtTime(0.0001, ctx.currentTime);
    env.gain.linearRampToValueAtTime(gain, ctx.currentTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration + release);

    osc.connect(env);
    env.connect(masterGain);

    osc.start();
    osc.stop(ctx.currentTime + duration + release + 0.01);
  }

  function playUiClick() {
    pulse({ frequency: 520, type: 'triangle', duration: 0.06, gain: 0.16, frequencyEnd: 780 });
  }

  function playCharge(level = 0.5) {
    const frequency = 220 + level * 170;
    pulse({ frequency, type: 'sawtooth', duration: 0.06, gain: 0.08, frequencyEnd: frequency + 50 });
  }

  function playRelease(level = 0.5) {
    const frequency = 240 + level * 280;
    pulse({ frequency, type: 'triangle', duration: 0.1, gain: 0.2, frequencyEnd: frequency * 0.82 });
  }

  function playHit(tier = 'normal') {
    if (tier === 'perfect') {
      pulse({ frequency: 820, type: 'sine', duration: 0.09, gain: 0.2, frequencyEnd: 1080 });
      pulse({ frequency: 470, type: 'triangle', duration: 0.12, gain: 0.16, frequencyEnd: 600 });
      return;
    }

    if (tier === 'heavy') {
      pulse({ frequency: 240, type: 'square', duration: 0.12, gain: 0.2, frequencyEnd: 180 });
      return;
    }

    pulse({ frequency: 590, type: 'triangle', duration: 0.08, gain: 0.16, frequencyEnd: 740 });
  }

  function playPenalty() {
    pulse({ frequency: 170, type: 'square', duration: 0.13, gain: 0.24, frequencyEnd: 90 });
  }

  function playComboTier(comboTier) {
    const frequency = 340 + comboTier * 90;
    pulse({ frequency, type: 'sine', duration: 0.08, gain: 0.16, frequencyEnd: frequency + 140 });
  }

  function playPowerup(type) {
    if (type === 'time_boost') {
      pulse({ frequency: 330, type: 'triangle', duration: 0.07, gain: 0.16, frequencyEnd: 680 });
      pulse({ frequency: 680, type: 'triangle', duration: 0.06, gain: 0.14, frequencyEnd: 920 });
      return;
    }

    pulse({ frequency: 470, type: 'sine', duration: 0.09, gain: 0.17, frequencyEnd: 920 });
  }

  return {
    ensureContext,
    setMuted,
    setVolume,
    playUiClick,
    playCharge,
    playRelease,
    playHit,
    playPenalty,
    playComboTier,
    playPowerup,
  };
}
