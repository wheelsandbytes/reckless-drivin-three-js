// Starting level, vehicle and cheats, on the menu and pause screens. Like the 2D game's customization
// panel, changing any of them means no best times. What they do to the game is up to main.js.

import { kAddOnTurbo, kAddOnSpikes, kAddOnCop, kAddOnLock, kNormalPlayerCarID } from '../sim/state.js';

const $ = (s) => document.querySelector(s);
const kKey = 'rd3d-cheats';
const kAllAddOns = kAddOnTurbo | kAddOnSpikes | kAddOnCop | kAddOnLock;
const kNumbers = { lives: [1, 99], mines: [0, 99], missiles: [0, 99] }; // the 2D game's limits

export const defaultCheats = { level: 1, car: kNormalPlayerCarID, addOns: 0, lives: 3, mines: 0, missiles: 0, endless: false };
export const isChanged = (c) => Object.keys(defaultCheats).some((k) => c[k] !== defaultCheats[k]);

// Missing or damaged fields come back as the defaults. cars: the vehicle IDs to choose from
export function loadCheats(storage, numLevels, cars) {
  const c = { ...defaultCheats };
  try {
    const saved = JSON.parse(storage.getItem(kKey)) ?? {};
    const whole = (k, min, max) => Number.isInteger(saved[k]) && saved[k] >= min && saved[k] <= max;
    if (whole('level', 1, numLevels)) c.level = saved.level;
    if (cars.includes(saved.car)) c.car = saved.car;
    if (Number.isInteger(saved.addOns)) c.addOns = saved.addOns & kAllAddOns;
    if (typeof saved.endless === 'boolean') c.endless = saved.endless;
    for (const [k, [min, max]] of Object.entries(kNumbers)) if (whole(k, min, max)) c[k] = saved[k];
  } catch {
    // damaged or unavailable; use the defaults
  }
  return c;
}

// onChange(names of what changed) is called after every change.
export function initCheats(numLevels, onChange) {
  const cars = [...$('#vehicle-select').options].map((o) => Number(o.value));
  const settings = loadCheats(localStorage, numLevels, cars);
  const boxes = [...document.querySelectorAll('[name=addon]')];

  $('#level-select').replaceChildren(...Array.from({ length: numLevels }, (_, i) => new Option(`Level ${i + 1}`, i + 1)));

  // amounts: what the player has now, while paused
  const show = (amounts = {}) => {
    const c = { ...settings, ...amounts };
    $('#level-select').value = c.level;
    $('#vehicle-select').value = c.car;
    for (const k of Object.keys(kNumbers)) {
      $(`#cheat-${k}`).value = c[k];
      $(`#cheat-${k}`).removeAttribute('aria-invalid');
    }
    $('#cheat-endless').checked = c.endless;
    for (const b of boxes) b.checked = !!(settings.addOns & Number(b.value));
  };
  const change = (values) => {
    Object.assign(settings, values);
    try {
      if (isChanged(settings)) localStorage.setItem(kKey, JSON.stringify(settings));
      else localStorage.removeItem(kKey);
    } catch {
      // storage unavailable (e.g. private mode)
    }
    onChange(Object.keys(values));
  };

  for (const [id, k] of [['#level-select', 'level'], ['#vehicle-select', 'car']]) $(id).onchange = (e) => {
    e.target.blur();
    change({ [k]: Number(e.target.value) });
  };
  for (const [k, [min, max]] of Object.entries(kNumbers)) {
    const el = $(`#cheat-${k}`);
    Object.assign(el, { min, max });
    let good;
    el.onfocus = () => (good = el.value);
    el.oninput = () => {
      const n = Number(el.value);
      const ok = el.value !== '' && Number.isInteger(n) && n >= min && n <= max;
      el.setAttribute('aria-invalid', !ok);
      if (!ok) return;
      good = el.value;
      change({ [k]: n });
    };
    // Something else than a number in the range goes back to the last one that was.
    el.onblur = () => {
      if (el.getAttribute('aria-invalid') === 'true') el.value = good;
      el.setAttribute('aria-invalid', false);
    };
  }
  for (const b of boxes) b.onchange = () => change({ addOns: boxes.reduce((m, x) => (x.checked ? m | Number(x.value) : m), 0) });
  $('#cheat-endless').onchange = (e) => change({ endless: e.target.checked });
  $('#cheats-reset').onclick = () => {
    change({ ...defaultCheats });
    show();
  };
  // Keys pressed in these controls stay there, except Esc, which resumes.
  $('#overlay').addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') e.stopPropagation();
  });
  show();
  return { settings, show };
}
