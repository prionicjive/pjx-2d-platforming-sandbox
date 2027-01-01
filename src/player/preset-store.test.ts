import { describe, expect, it } from 'vitest';
import { PresetStore } from './preset-store';
import { BUILT_IN_PRESETS, cleanTuning, DEFAULT_PRESET, SETTING_NAMES, SETTINGS } from './tuning';

function fakeStorage(initial: string | null = null) {
  let text = initial;
  return { getItem: () => text, setItem: (_: string, value: string) => void (text = value) };
}

it.each(Object.entries(BUILT_IN_PRESETS))('keeps %s within the sliders', (_, tuning) => {
  expect(cleanTuning(tuning)).toEqual(tuning);
  for (const name of SETTING_NAMES) {
    const { min, step } = SETTINGS[name];
    const steps = (tuning[name] - min) / step;
    expect(Math.abs(steps - Math.round(steps)), name).toBeLessThan(1e-6);
  }
});

describe('PresetStore', () => {
  it('remembers edits and saved presets after a reload', () => {
    const storage = fakeStorage();
    const store = new PresetStore(storage);
    store.set('runSpeed', 14);
    store.save('Zippy');
    store.set('runSpeed', 15);

    const reloaded = new PresetStore(storage);
    expect([reloaded.active, reloaded.tuning.runSpeed, reloaded.isEdited]).toEqual(['Zippy', 15, true]);
    reloaded.select('Zippy');
    expect(reloaded.tuning.runSpeed).toBe(14);
  });

  it('never changes a built-in preset', () => {
    const store = new PresetStore(fakeStorage());
    const before = BUILT_IN_PRESETS[DEFAULT_PRESET]!.runSpeed;
    store.set('runSpeed', 20);
    expect(store.save(DEFAULT_PRESET)).toBe(`${DEFAULT_PRESET} (mine)`);
    store.select(DEFAULT_PRESET);
    expect(store.tuning.runSpeed).toBe(before);
  });

  it('carries a preset to another browser through a file', () => {
    const from = new PresetStore(fakeStorage());
    from.set('jumpHeight', 5);
    from.save('Moon');
    const to = new PresetStore(fakeStorage());
    expect(to.importText(from.exportText())).toBe('Moon');
    expect(to.tuning).toEqual(from.tuning);
  });

  it('refuses other files and repairs odd numbers', () => {
    const store = new PresetStore(fakeStorage());
    expect(() => store.importText('hello')).toThrow('not a preset file');
    store.importText(JSON.stringify({ format: 'pjx-tuning', version: 1, name: 'Odd', tuning: { runSpeed: 9999, jumpHeight: 'x' } }));
    expect(store.tuning.runSpeed).toBe(SETTINGS.runSpeed.max);
    expect(store.tuning.jumpHeight).toBe(BUILT_IN_PRESETS[DEFAULT_PRESET]!.jumpHeight);
  });

  it('cycles around, and falls back after deleting the active preset', () => {
    const store = new PresetStore(fakeStorage());
    store.save('Mine');
    store.cycle(1);
    expect(store.active).toBe(DEFAULT_PRESET);
    store.cycle(-1);
    expect(store.active).toBe('Mine');
    store.delete('Mine');
    expect([store.active, store.isSaved('Mine')]).toEqual([DEFAULT_PRESET, false]);
  });

  it('starts fresh when the remembered text is broken', () => {
    expect(new PresetStore(fakeStorage('{oops')).active).toBe(DEFAULT_PRESET);
  });
});
