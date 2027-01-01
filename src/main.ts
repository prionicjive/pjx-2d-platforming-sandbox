import './style.css';
import { STEP, StepClock } from './core/step-clock';
import { TuningPanel } from './dev/tuning-panel';
import { Command, Controls } from './input/controls';
import { isReadable } from './input/gamepad';
import { parseLevel } from './level/level';
import firstRoom from './level/rooms/first-room.json';
import { Player } from './player/player';
import { PresetStore } from './player/preset-store';
import { View } from './render/view';

const HINTS = {
  keyboard: 'Move: arrows or A D · Jump: Space · Cling: hold K or X · Restart: R · Tuning: T',
  controller: 'Move: stick or D-pad · Jump: A · Cling: hold a trigger · Presets: bumpers · Restart: View · Tuning: Menu',
};

/** Blocked storage throws as soon as it is touched, so this falls back to forgetting everything. */
function browserStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

const isTextField = (target: EventTarget | null) => target instanceof HTMLInputElement && target.type === 'text';

function listenToKeyboard({ keyboard }: Controls) {
  // Capturing keeps the game's keys from also moving a slider or pressing a button that was clicked before.
  window.addEventListener('keydown', (event) => {
    if (isTextField(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (keyboard.press(event.code, event.repeat)) event.preventDefault();
  }, { capture: true });
  window.addEventListener('keyup', (event) => {
    keyboard.release(event.code);
    // A focused button is pressed when Space comes up, not when it goes down.
    if (event.code === 'Space' && !isTextField(event.target)) event.preventDefault();
  }, { capture: true });
  window.addEventListener('blur', () => keyboard.releaseAll());
}

function describeControllers(pads: readonly (Gamepad | null)[]): string {
  const connected = pads.filter((pad) => pad !== null);
  if (connected.length === 0) return 'No controller yet. Press a button on it.';
  return connected.some(isReadable) ? 'Controller ready' : 'This browser does not know the controller\'s layout. Try Chrome.';
}

async function start(host: HTMLElement) {
  const level = parseLevel(firstRoom);
  const store = new PresetStore(browserStorage());
  const panel = new TuningPanel(store);
  document.body.append(panel.element);
  const hint = Object.assign(document.createElement('p'), { className: 'hint' });
  const view = await View.create(host, level);
  host.append(hint);

  const clock = new StepClock();
  const controls = new Controls();
  listenToKeyboard(controls);
  let player = new Player(level);
  let before = { x: player.x, y: player.y };

  const commands: Record<Command, () => void> = {
    reset: () => {
      player = new Player(level);
      before = { x: player.x, y: player.y };
      view.cut();
    },
    panel: () => panel.toggle(),
    previousPreset: () => (store.cycle(-1), panel.refresh()),
    nextPreset: () => (store.cycle(1), panel.refresh()),
  };

  let last = performance.now();
  const frame = (now: number) => {
    const seconds = Math.max(0, now - last) / 1000;
    last = now;
    const pads = navigator.getGamepads();
    for (const command of controls.update(pads)) commands[command]();

    const { steps, blend } = clock.advance(seconds);
    for (let i = 0; i < steps; i++) {
      before = { x: player.x, y: player.y };
      for (const event of player.step(STEP, controls.takeStep(), store.tuning)) view.react(event);
    }
    const at = { x: before.x + (player.x - before.x) * blend, y: before.y + (player.y - before.y) * blend };
    view.draw(player, at, seconds);
    panel.update(player, describeControllers(pads));
    const text = pads.some((pad) => pad && isReadable(pad)) ? HINTS.controller : HINTS.keyboard;
    if (hint.textContent !== text) hint.textContent = text;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

start(document.querySelector<HTMLElement>('#game')!).catch((error: unknown) => {
  console.error(error);
  const text = `The game could not start. ${error instanceof Error ? error.message : ''}`;
  document.body.replaceChildren(Object.assign(document.createElement('p'), { className: 'failure', textContent: text }));
});
