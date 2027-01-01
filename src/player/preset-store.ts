import { BUILT_IN_PRESETS, cleanTuning, DEFAULT_PRESET, SETTING_NAMES, SettingName, Tuning } from './tuning';

const STORAGE_KEY = 'platforming-sandbox.tuning';
const FORMAT = 'pjx-tuning';
const VERSION = 1;

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The numbers in use, the presets to pick from, and what the browser remembers between visits. */
export class PresetStore {
  /** The numbers in use. Changes take effect on the next step. */
  tuning: Tuning;
  active = DEFAULT_PRESET;
  private saved: Record<string, Tuning> = {};

  constructor(private readonly storage: Storage) {
    this.tuning = { ...BUILT_IN_PRESETS[DEFAULT_PRESET]! };
    this.restore();
  }

  get names(): string[] {
    return [...Object.keys(BUILT_IN_PRESETS), ...Object.keys(this.saved)];
  }

  get isEdited(): boolean {
    const preset = this.find(this.active);
    return SETTING_NAMES.some((name) => this.tuning[name] !== preset[name]);
  }

  /** True for presets that the player saved, which can be replaced and deleted. */
  isSaved(name: string): boolean {
    return Object.hasOwn(this.saved, name);
  }

  select(name: string) {
    this.tuning = { ...this.find(name) };
    this.active = this.names.includes(name) ? name : DEFAULT_PRESET;
    this.remember();
  }

  /** Steps through the presets, so two feels can be compared without putting the controller down. */
  cycle(direction: -1 | 1) {
    const { names } = this;
    this.select(names[(names.indexOf(this.active) + direction + names.length) % names.length]!);
  }

  set(name: SettingName, value: number) {
    this.tuning[name] = value;
    this.remember();
  }

  /** Saves the numbers in use. Returns the name it used, since built-in presets can't be replaced. */
  save(wanted: string): string {
    const base = wanted.trim() || 'My preset';
    const name = Object.hasOwn(BUILT_IN_PRESETS, base) ? `${base} (mine)` : base;
    this.saved = { ...this.saved, [name]: { ...this.tuning } };
    this.active = name;
    this.remember();
    return name;
  }

  delete(name: string) {
    const { [name]: _, ...rest } = this.saved;
    this.saved = rest;
    if (this.active === name) this.select(DEFAULT_PRESET);
    else this.remember();
  }

  /** The numbers in use as the text of a preset file. */
  exportText(): string {
    return `${JSON.stringify({ format: FORMAT, version: VERSION, name: this.active, tuning: this.tuning }, null, 2)}\n`;
  }

  /** Saves and selects the preset in a file. Throws an error that says what is wrong with it. */
  importText(text: string): string {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    if (!isRecord(data) || data.format !== FORMAT) throw new Error('That is not a preset file.');
    if (data.version !== VERSION) throw new Error('That preset comes from a newer version of the game.');
    this.tuning = cleanTuning(data.tuning);
    return this.save(typeof data.name === 'string' ? data.name : '');
  }

  private find(name: string): Tuning {
    if (this.isSaved(name)) return this.saved[name]!;
    return Object.hasOwn(BUILT_IN_PRESETS, name) ? BUILT_IN_PRESETS[name]! : BUILT_IN_PRESETS[DEFAULT_PRESET]!;
  }

  private remember() {
    // Unedited numbers are left out, so a built-in preset that improves later isn't held back by an old copy.
    const edited = this.isEdited ? this.tuning : undefined;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify({ active: this.active, edited, saved: this.saved }));
    } catch {
      // Private windows can refuse storage. Tuning still works until the page closes.
    }
  }

  private restore() {
    try {
      const data: unknown = JSON.parse(this.storage.getItem(STORAGE_KEY) ?? 'null');
      if (!isRecord(data)) return;
      if (isRecord(data.saved)) {
        this.saved = Object.fromEntries(Object.entries(data.saved).map(([name, tuning]) => [name, cleanTuning(tuning)]));
      }
      if (typeof data.active === 'string' && this.names.includes(data.active)) this.active = data.active;
      this.tuning = data.edited === undefined ? { ...this.find(this.active) } : cleanTuning(data.edited);
    } catch {
      // Unreadable leftovers: start fresh.
    }
  }
}
