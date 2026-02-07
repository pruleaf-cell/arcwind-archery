# Arcwind Archery

Arcwind Archery is a vanilla JavaScript browser game with two game modes, dynamic wind physics, target archetypes, progression, and persistent leaderboards.

Live: https://pruleaf-cell.github.io/arcwind-archery/

## Features

- `Arcade` mode with escalating difficulty, time/life pressure, and high-score chase.
- `Challenges` mode with 12 deterministic presets and a daily-style featured challenge.
- Target classes: `standard`, `sprinter`, `armored`, `bonus`, and `penalty`.
- Combo and multiplier system with decay.
- Power-ups: `steady_hands`, `double_score`, and `time_boost`.
- Persistent player profile and leaderboards using versioned `localStorage` contracts.
- Accessibility options: high-contrast mode, reduced motion, and keyboard-first play path.
- WebAudio-generated sound effects (no external audio files).

## Controls

- Aim: mouse/touch drag, or `Arrow Keys` / `WASD`
- Shoot: hold and release left click/touch, or hold/release `Space`
- Pause/resume: `Escape`
- Menu confirm shortcut: `Enter`

## Modes

- `Arcade`
  - Survive until time runs out or lives deplete.
  - Difficulty increases every 15 seconds.
  - Winds and spawn pressure scale over time.
- `Challenges`
  - Each challenge defines deterministic rules and a win condition.
  - Featured challenge is deterministic by day-of-year.

## URL Interface

- `?mode=arcade`
- `?mode=challenge&challenge=<id>`

Examples:

- `http://localhost:8080/?mode=arcade`
- `http://localhost:8080/?mode=challenge&challenge=bullseye-burst`

## Debug API

In browser devtools:

- `window.ArcwindDebug.startMode('arcade')`
- `window.ArcwindDebug.startMode('challenge')`
- `window.ArcwindDebug.setDifficulty(5)`
- `window.ArcwindDebug.clearStorage()`

## Storage Contracts

- `ProfileV1`: `{ xp, level, unlockedCosmetics, lastPlayedAt }`
- `SettingsV1`: `{ masterVolume, muted, highContrast, reducedMotion }`
- `LeaderboardsV1`: `{ arcadeTop10, challengeTop10ById }`

Versioned keys:

- `arcwind.profile.v1`
- `arcwind.settings.v1`
- `arcwind.leaderboards.v1`

## Architecture

- `index.html` / `styles.css`: app shell, menus, responsive styling.
- `js/main.js`: orchestration, mode flow, game loop integration, persistence updates.
- `js/config.js`: balancing constants, defaults, utilities.
- `js/core/`: game loop, input, renderer.
- `js/systems/`: physics, spawning, scoring, storage, audio.
- `js/ui/`: screen management and HUD updates.
- `js/data/`: challenge catalog and cosmetic unlock metadata.

## Local Run

```bash
cd "/Users/gray/Documents/Archery Game"
python3 -m http.server 8080
```

Open [http://localhost:8080](http://localhost:8080).

## Smoke Test

```bash
cd "/Users/gray/Documents/Archery Game"
python3 tests/smoke_test.py
```

## Deploy to GitHub Pages

1. Create a new public repo named `arcwind-archery`.
2. Push the `main` branch.
3. Pages workflow in `.github/workflows/pages.yml` auto-deploys from repo root.
4. Live URL format: `https://<github-username>.github.io/arcwind-archery/`

## License

MIT (`LICENSE`).
