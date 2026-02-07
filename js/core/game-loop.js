export function createGameLoop({ update, render }) {
  let running = false;
  let rafId = 0;
  let lastFrame = performance.now();

  function frame(now) {
    if (!running) {
      return;
    }

    const dt = Math.min(0.033, (now - lastFrame) / 1000 || 0);
    lastFrame = now;

    update(dt, now / 1000);
    render(dt, now / 1000);

    rafId = window.requestAnimationFrame(frame);
  }

  return {
    start() {
      if (running) {
        return;
      }
      running = true;
      lastFrame = performance.now();
      rafId = window.requestAnimationFrame(frame);
    },
    stop() {
      if (!running) {
        return;
      }
      running = false;
      window.cancelAnimationFrame(rafId);
    },
    isRunning() {
      return running;
    },
  };
}
