// HTML heads-up display and messages.

import * as THREE from 'three';
import { X, Z } from './units.js';
import { G, kAddOnLock, kAddOnCop, kAddOnTurbo, kAddOnSpikes } from '../sim/state.js';
import { takeTextFX, fxToText, kEffectTiny, kEffectAbsPos } from '../sim/textfx.js';

const $ = (s) => document.querySelector(s);
const kMph = 200 / 89.408; // the original speedometer's scale

const kNoRecord = 1e6; // seconds; a level without a best time has a huge placeholder

const time = (t) => {
  const s = Math.max(0, t);
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}.${Math.floor((s * 10) % 10)}`;
};
const text = (el, value) => {
  if (el.textContent !== value) el.textContent = value;
};

const addOns = [[kAddOnLock, 'Lock'], [kAddOnCop, 'Jammer'], [kAddOnTurbo, 'Turbo'], [kAddOnSpikes, 'Spikes']];

export class Hud {
  constructor(camera) {
    this.camera = camera;
    this.popups = [];
    this.v = new THREE.Vector3();
  }

  update(dt, chase) {
    const p = G.playerObj;
    const speed = p.velo.x * Math.sin(p.dir) + p.velo.y * Math.cos(p.dir);
    text($('#speed b'), String(Math.round(Math.abs(speed) * kMph)));
    $('#needle').style.transform = `rotate(${Math.min(1.02, Math.abs(speed) / 89.408) * 240 - 120}deg)`;
    text($('#gear'), G.roadInfo.water ? '' : p.input.reverse ? 'R' : 'D');
    $('#gear').classList.toggle('reverse', !!p.input.reverse);
    text($('#time'), time(G.levelData.time - G.gameTime));
    $('#time').classList.toggle('low', G.levelData.time - G.gameTime < 10);
    text($('#score'), String(G.displayScore));
    text($('#lives'), String(G.playerLives));
    text($('#level'), String(G.levelID + 1));
    const items = addOns.filter(([bit]) => G.playerAddOns & bit).map(([, n]) => n);
    if (G.playerBonus > 1) items.push(`Bonus ×${G.playerBonus}`);
    if (G.numMines) items.push(`${G.numMines} mines`);
    if (G.numMissiles) items.push(`${G.numMissiles} missiles`);
    text($('#items'), items.join(' · '));
    $('#progress i').style.width = `${Math.min(100, (p.pos.y / G.levelData.levelEnd) * 100)}%`;

    const t = G.tally;
    $('#tally').hidden = !t;
    if (t) {
      text($('#tally-time'), time(t.time));
      text($('#tally-best'), t.best < kNoRecord ? time(t.best) : '–');
      text($('#tally-left'), time(t.left));
      text($('#tally-bonus'), `${t.bonus}${t.multiplier > 1 ? ` (×${t.multiplier})` : ''}`);
    }

    for (const fx of takeTextFX()) this.message(fx);
    for (const m of this.popups) {
      m.age += dt;
      if (m.world) {
        this.v.copy(m.world).project(this.camera);
        m.el.style.left = `${(this.v.x + 1) * 50}%`;
        m.el.style.top = `${(1 - this.v.y) * 50}%`;
        m.el.style.visibility = this.v.z < 1 ? '' : 'hidden';
      }
      if (m.age > m.life) m.el.remove();
    }
    this.popups = this.popups.filter((m) => m.age <= m.life);
    $('#reversing').hidden = !(chase.reverse.on && chase.settings.reverseTurn && chase.view.turn);
  }

  message(fx) {
    const el = document.createElement('div');
    const small = fx.effectFlags & kEffectTiny;
    const s = fxToText(fx.text);
    // "LEVEL COMPLETED" is added again on every tick after the finish.
    if (!small && this.popups.some((m) => !m.world && m.text === s)) return;
    el.className = small ? 'popup' : 'message';
    el.textContent = small ? `+${s}` : s;
    $('#messages').append(el);
    const world = fx.effectFlags & kEffectAbsPos ? new THREE.Vector3(X(fx.x), 2.5, Z(fx.y)) : null;
    this.popups.push({ el, world, text: s, age: 0, life: small ? 1 : 2 });
  }

  clear() {
    takeTextFX();
    for (const m of this.popups) m.el.remove();
    this.popups = [];
  }
}
