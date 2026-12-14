# Into the Wilds

A single-screen 2D game built with the HTML5 Canvas API, CSS, and vanilla JavaScript. It has no game engine, framework, package installation, or build step.

## Features

- Responsive 1280 x 720 logical Canvas with a procedurally drawn, layered environment.
- Keyboard movement with directional idle and walk animations.
- Three enemy types with idle/chasing AI, configurable hitboxes, and boundary constraints.
- AABB player/enemy collision checks, overlap response, damage cooldown, and temporary invulnerability.
- Health, score, session-best score, persistent best score, and a three-minute countdown.
- Collectible coins, crystals, and potions, plus health, speed, and invulnerability power-ups.
- Start menu, pause/resume, restart, and game-over screens.
- Synthesized sound effects and background music using Web Audio, with mute and volume controls.
- Reusable, capped particle effects, damage feedback, camera shake/zoom, and state transitions.
- Optional collision-boundary visualization for debugging.

## Run locally

The project has no dependencies or build step.

1. Open `index.html` directly in a modern browser, or serve the project directory locally.
2. For a local server, open a terminal in the project directory and run:

   ```powershell
   python -m http.server 8000
   ```

3. Visit <http://localhost:8000>.

Serving over localhost is recommended for consistent browser `localStorage` behavior. Audio starts after the first user interaction to comply with browser autoplay restrictions.

## Controls

| Action | Control |
| --- | --- |
| Move | Arrow keys or W, A, S, D |
| Pause or resume | Escape, or the Pause/Resume button |
| Start, resume, or restart | Use the matching on-screen button |
| Return to the menu | Menu button |
| Mute and adjust volume | Sound controls in the lower corner |

Returning to the menu does not reset the current run. Restarting resets the player, enemies, collectibles, temporary effects, score, and timer. The saved best score remains.

The current keyboard controls do not include a player attack. Enemy-defeat score rewards are supported by the game systems but are not bound to a player input; the playable loop currently focuses on movement, survival, and collecting items.

## Gameplay details

- Player health starts at 4. Enemy contact damages the player, with a cooldown and temporary invulnerability to prevent repeated frame-by-frame damage.
- Collectibles award points and respawn after 24 seconds. Their configured values are 25, 50, and 75 points.
- Health power-ups restore one health point. Speed boosts last 7.5 seconds; invulnerability power-ups last 3.5 seconds.
- The timer counts down from 3 minutes, pauses while the game is paused, and ends the run at zero. Reaching zero health also ends the run.
- Enemy movement speed begins increasing after 30 seconds and reaches its configured maximum after a further 120 seconds.
- The best score is stored in browser `localStorage` under `canvas-wilds-best-score`.

## Project structure

- `index.html` contains the Canvas element, HUD, audio controls, and menu/state overlays.
- `style.css` provides the responsive game frame, HUD, controls, overlays, focus/interaction states, and reduced-motion styling.
- `game.js` contains the gameplay configuration and the game state, input, rendering, collision, entity, health, score, audio, particle, and screen-effect systems. The Canvas scene is rendered at a fixed logical resolution and scaled for the display.

## Diagnostics and checks

Append `?debug=1` to the page URL to show player and enemy collision bounds. For example, use `http://localhost:8000/?debug=1` when running the local server.

There is no package-based test runner. A JavaScript syntax check can be run with:

```powershell
node --check game.js
```

For a manual smoke test, start a run, move and collect an item, touch an enemy, verify the HUD and damage feedback, pause and resume, restart, and continue until the timer or health ends the run.
