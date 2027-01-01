# 2D platforming sandbox (TypeScript, Vite, PixiJS 8)

A browser game built around tight, snappy movement. Hardware floor: MacBook Air M5 with an Xbox controller.

## Commands

- `npm run dev`: dev server with live reload.
- `npm run check`: types, tests, unused code and build. Run before pushing; CI runs it on every PR.

## Layout

- `src/main.ts`: wires everything together and runs the frame loop.
- `src/core/step-clock.ts`: frame times → fixed steps of `STEP` (1/120 s).
- `src/player/player.ts`: all movement and collision rules. `tuning.ts` holds their numbers, `preset-store.ts` the presets.
- `src/level/level.ts`: the room, and `parseLevel()` for level files. `tiles.ts` says what each tile type does.
- `src/input/controls.ts`: merges `gamepad.ts` and `keyboard.ts` into one `PlayerInput` per step.
- `src/render/view.ts`: everything PixiJS. `camera.ts` picks what is on screen.
- `src/dev/tuning-panel.ts`: sliders, presets, export and import.

## Conventions

- One tile is one world unit, `y` counts down, and the player's position is the middle of the feet.
- **Movement never touches the screen, devices or the clock.** `Player` gets a `PlayerInput`, a `Tuning` and a `Level`, so
  tests drive it directly.
- **Every number that shapes the feel is a setting in `SETTINGS`,** in tiles and seconds, with plain wording for its slider.
  Tests derive their expectations from the presets, so changing the feel doesn't break them.
- `Player` reports moments such as landing as a `PlayerEvent`. Effects and sound should hang off those.
- No physics engine, on purpose: platforming needs exact rules, not simulated forces.
- Drawing blends between the last two steps, so motion is smooth on any display.

## Movement rules that are easy to break

- Jump heights are exact: `launchSpeed()` allows for the lighter gravity near the top.
- A jump press picks the ground jump first, then the wall jump, then the double jump.
- A double jump pressed a moment before landing waits for the ground instead.
- Touching a wall gives back the double jump.
- A trigger already held doesn't stop a rising jump beside a wall. It catches once the jump tops out. A new pull catches at once.

## Level files

JSON with `format`, `version`, `name`, `legend`, `spawn` and `rows`. Each character in `rows` is one tile, named by the
legend. Raise `VERSION` when old files would stop loading correctly.
