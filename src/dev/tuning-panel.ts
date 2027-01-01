import type { Player } from '../player/player';
import type { PresetStore } from '../player/preset-store';
import { SETTING_NAMES, SettingName, SETTINGS } from '../player/tuning';

/** Creates an element with its properties and children set. */
function make<K extends keyof HTMLElementTagNameMap>(
  tag: K, properties: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

/** The sliders, presets and live readings beside the game. */
export class TuningPanel {
  readonly element: HTMLElement;
  private readonly select = make('select', { ariaLabel: 'Preset' });
  private readonly nameField = make('input', { type: 'text', placeholder: 'New preset name', ariaLabel: 'New preset name' });
  private readonly revertButton = make('button', { textContent: 'Undo changes' });
  private readonly deleteButton = make('button', { textContent: 'Delete' });
  private readonly message = make('p', { className: 'message', role: 'status' });
  private readonly readings = make('p', { className: 'readings' });
  private readonly sliders = new Map<SettingName, { slider: HTMLInputElement; value: HTMLOutputElement }>();

  constructor(private readonly store: PresetStore) {
    const saveButton = make('button', { textContent: 'Save as' });
    const exportButton = make('button', { textContent: 'Export' });
    const importButton = make('button', { textContent: 'Import' });
    const file = make('input', { type: 'file', accept: '.json,application/json', hidden: true });

    this.select.onchange = () => this.change(() => store.select(this.select.value));
    this.revertButton.onclick = () => this.change(() => store.select(store.active));
    this.deleteButton.onclick = () => this.change(() => store.delete(store.active));
    const save = () => this.change(() => {
      const name = store.save(this.nameField.value || (store.isSaved(store.active) ? store.active : ''));
      this.nameField.value = '';
      return `Saved "${name}" in this browser.`;
    });
    saveButton.onclick = save;
    this.nameField.onkeydown = ({ key }) => {
      if (key !== 'Enter') return;
      save();
      this.nameField.blur();
    };
    exportButton.onclick = () => this.download();
    importButton.onclick = () => file.click();
    file.onchange = async () => {
      const text = await file.files?.[0]?.text();
      file.value = '';
      if (text !== undefined) this.change(() => `Loaded "${store.importText(text)}".`);
    };

    this.element = make('aside', { className: 'panel' },
      make('div', { className: 'row' }, this.select, this.revertButton),
      make('div', { className: 'row' }, this.nameField, saveButton),
      make('div', { className: 'row' }, exportButton, importButton, this.deleteButton, file),
      this.message, this.readings, ...this.makeSliders());
    this.refresh();
  }

  toggle() {
    this.element.hidden = !this.element.hidden;
  }

  /** Shows the store's numbers. Call after changing them from outside the panel. */
  refresh() {
    const { store } = this;
    this.select.replaceChildren(...store.names.map((name) => make('option', {
      value: name, textContent: name === store.active && store.isEdited ? `${name} (changed)` : name, selected: name === store.active,
    })));
    this.revertButton.disabled = !store.isEdited;
    this.deleteButton.disabled = !store.isSaved(store.active);
    for (const [name, { slider, value }] of this.sliders) {
      slider.valueAsNumber = store.tuning[name];
      value.textContent = String(store.tuning[name]);
    }
  }

  /** Shows what the player is doing and which controllers the browser sees. */
  update(player: Player, controller: string) {
    if (this.element.hidden) return;
    const speed = Math.abs(player.velocityX).toFixed(1);
    const text = `${player.mode}, speed ${speed}\nx ${player.x.toFixed(1)}, y ${player.y.toFixed(1)}\n${controller}`;
    if (this.readings.textContent !== text) this.readings.textContent = text;
  }

  private makeSliders(): HTMLElement[] {
    const groups = new Map<string, HTMLElement>();
    for (const name of SETTING_NAMES) {
      const { group, label, min, max, step } = SETTINGS[name];
      const section = groups.get(group) ?? make('section', {}, make('h2', { textContent: group }));
      groups.set(group, section);
      const value = make('output');
      const slider = make('input', { type: 'range', min: String(min), max: String(max), step: String(step) });
      slider.oninput = () => this.change(() => this.store.set(name, slider.valueAsNumber));
      section.append(make('label', {}, make('span', { textContent: label }), value, slider));
      this.sliders.set(name, { slider, value });
    }
    return [...groups.values()];
  }

  /** Runs a change, then shows its result, or what went wrong. */
  private change(action: () => string | void) {
    try {
      this.message.textContent = action() ?? '';
    } catch (error) {
      this.message.textContent = error instanceof Error ? error.message : String(error);
    }
    this.refresh();
  }

  private download() {
    const url = URL.createObjectURL(new Blob([this.store.exportText()], { type: 'application/json' }));
    const fileName = this.store.active.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'preset';
    make('a', { href: url, download: `${fileName}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
