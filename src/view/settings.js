// The settings panel: camera and sound.

import { SetSirenVolume } from '../sim/sound.js';
import { cameraModes, kLimits, saveCameraSettings } from './camera.js';

const $ = (s) => document.querySelector(s);
const kSoundKey = 'rd3d-sound';
const kDefaultSiren = 50; // percent of the original's volume, which was too loud

// Sliders give up the keyboard after a drag, so that the arrow keys drive again.
const releaseAfterDrag = (el) => {
  el.addEventListener('pointerdown', () => window.addEventListener('pointerup', () => setTimeout(() => el.blur()), { once: true }));
};

export function initCameraControls(chase, canvas, click) {
  const s = chase.settings;
  const flags = ['turn', 'speedZoom', 'reverseTurn'];
  const sync = () => {
    $(`[name=cam-mode][value=${s.mode}]`).checked = true;
    $('#cam-custom').hidden = s.mode !== 'custom';
    $('#cam-reverse-row').hidden = !chase.view.turn;
    for (const k of ['tilt', 'height']) $(`#cam-${k}`).value = s[k];
    $('#cam-tilt-out').textContent = `${Math.round(s.tilt)}°`;
    $('#cam-height-out').textContent = `${s.height.toFixed(1)} m`;
    for (const k of flags) $(`#cam-${k}`).checked = s[k];
    saveCameraSettings(localStorage, s);
  };
  const setMode = (mode) => {
    s.mode = mode;
    sync();
    click();
  };
  const set = (k, v) => {
    s[k] = Math.min(kLimits[k][1], Math.max(kLimits[k][0], v));
    sync();
  };
  for (const el of document.querySelectorAll('[name=cam-mode]')) el.onchange = () => {
    el.blur();
    setMode(el.value);
  };
  for (const k of ['tilt', 'height']) {
    const el = $(`#cam-${k}`);
    [el.min, el.max] = kLimits[k];
    el.oninput = () => set(k, Number(el.value));
    releaseAfterDrag(el);
  }
  for (const k of flags) $(`#cam-${k}`).onchange = (e) => {
    s[k] = e.target.checked;
    e.target.blur();
    sync();
    click();
  };
  // Keys pressed in the panel stay there; Esc gives the keyboard back to the game.
  $('#panel').addEventListener('keydown', (e) => {
    if (e.key === 'Escape') document.activeElement?.blur();
    e.stopPropagation();
  });
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || e.code !== 'KeyC') return;
    setMode(cameraModes[(cameraModes.indexOf(s.mode) + 1) % cameraModes.length]);
  });

  // Dragging and scrolling on the view adjust the custom camera only.
  let y = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (s.mode !== 'custom') return;
    y = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (y === null) return;
    set('tilt', s.tilt + (e.clientY - y) * 0.2);
    y = e.clientY;
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => (y = null));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (s.mode === 'custom') set('height', s.height * Math.exp(e.deltaY * 0.001));
  }, { passive: false });
  sync();
}

export function loadSirenVolume(storage) {
  try {
    const v = JSON.parse(storage.getItem(kSoundKey))?.siren;
    if (Number.isFinite(v) && v >= 0 && v <= 100) return v;
  } catch {
    // damaged or unavailable; use the default
  }
  return kDefaultSiren;
}

export function initSoundControls() {
  const el = $('#siren');
  const show = (v) => {
    SetSirenVolume(v / 100);
    $('#siren-out').textContent = `${v}%`;
    el.setAttribute('aria-valuetext', `${v}%`);
  };
  el.value = loadSirenVolume(localStorage);
  show(Number(el.value));
  el.oninput = () => {
    show(Number(el.value));
    try {
      localStorage.setItem(kSoundKey, JSON.stringify({ siren: Number(el.value) }));
    } catch {
      // storage unavailable (e.g. private mode)
    }
  };
  releaseAfterDrag(el);
}
