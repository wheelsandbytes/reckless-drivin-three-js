// Game flow without any drawing or waiting: starting, one 60 Hz tick, dying, finishing a level.
// From gameframe.c and gameinitexit.c, plus the end-of-level count from renderframe.c, by way of the
// 2D game. test/reference.test.js checks that it still plays exactly like the 2D game.

import {
  G, kCalcFPS, kFrameDuration, kMaxZoomVelo, kObjectCop, kObjectDriveUp, kNormalPlayerCarID, kNormalPlayerBoatID,
  kAddOnSpikes, kObjectRandomFrameFlag, kObjectHeliFlag,
} from './state.js';
import { RanInt } from './random.js';
import { sin, cos } from './trig.js';
import { VEC2D_Value, VEC2D_DotProduct, P2D } from './vec2d.js';
import {
  MoveObjects, NewObject, KillObject, FireWeapon, GetUniquePos, trackPoint, newSentinel, RemoveObject, InsertObjectGroup,
  SortObjects, ReplaceTraffic,
} from './objects.js';
import { SpriteUnused } from './sprites.js';
import { SetCarSound, SimplePlaySound, StartCarChannels, BeQuiet } from './sound.js';
import { NewTextEffect, ClearTextFX, kEffectSinLines, kEffectMoveDown, kEffectMoveUp, kEffectExplode } from './textfx.js';
import { ExpireParticleFX } from './particlefx.js';
import { InputMode } from './input.js';
import { savePrefs } from './preferences.js';

const kDisplayScoreIncr = 360;
const kZoomAcceleration = 80.0;
const kExtraLiveScore = 5000;
const kPenaltyTime = 0;
const kMinCopDist = 1200;

// Seconds after finishing a level (renderframe.c).
const kShowComplDelay = 4;
const kScrollComplDelay = 1.5;
const kShowBestTimeDelay = 6;
const kStartBonusDelay = 10;
const kCountBonusSpeed = 0.1;
const kCountNoiseSpeed = 0.1;
const kMultiplyDelay = 1;
const kCloseDelay = 3.5;

G.levelLoads = 0; // goes up whenever a level is (re)loaded, so views know to rebuild
G.gamesCompleted = 0;
G.gameOver = false;
G.tally = null; // while the end-of-level count runs: { time, best, left, bonus, multiplier }

export function NumLevels() {
  return G.data.packs.numLevels();
}

export function LoadLevel() {
  G.toReplace = [];
  G.firstObj = newSentinel();
  if (G.levelID >= NumLevels()) {
    G.gamesCompleted++;
    G.levelID = 0;
  }
  const level = G.data.level(G.levelID);
  G.levelData = level.levelData;
  G.marks = level.marks;
  G.markSize = level.markSize;
  G.roadInfo = G.data.roadInfo(G.levelData.roadInfo);
  G.trackUp = level.trackUp;
  G.trackDown = level.trackDown;
  G.roadLength = level.roadLength;
  G.roadData = level.roadData;

  for (const obj of level.objs) {
    const o = NewObject(G.firstObj, obj.typeRes);
    o.dir = obj.dir;
    o.pos.x = obj.x;
    o.pos.y = obj.y;
  }
  for (let i = 0; i < 9; i++) if (G.levelData.objGrps[i].resID) InsertObjectGroup(G.levelData.objGrps[i]);

  G.playerAddOns |= G.forcedAddOns;
  G.playerObj = NewObject(G.firstObj, G.roadInfo.water ? kNormalPlayerBoatID : G.playerCarID);
  G.playerObj.pos.x = G.levelData.xStartPos;
  G.playerObj.pos.y = 500;
  G.playerObj.control = kObjectDriveUp;
  G.playerObj.target = 1;
  G.cameraObj = G.playerObj;
  G.playerBonus = 1;
  G.spikeObj = null;
  G.brakeObj = null;
  CopClear();
  SortObjects();

  G.gameTime = 0;
  G.trackCount = 0;
  G.playerDeathDelay = 0;
  G.finishDelay = 0;
  G.playerBonus = 1;
  G.displayScore = G.playerScore;
  G.xDriftPos = 0;
  G.yDriftPos = 0;
  G.xFrontDriftPos = 0;
  G.yFrontDriftPos = 0;
  G.zoomVelo = kMaxZoomVelo;
  ClearTextFX();
  StartCarChannels();
  G.screenBlitSpecial = true;
  G.levelLoads++;
}

export function DisposeLevel() {
  G.playerObj = null;
  while (G.firstObj.next !== G.firstObj) {
    SpriteUnused(G.firstObj.next.frame);
    RemoveObject(G.firstObj.next);
  }
}

export function CopClear() {
  for (let o = G.firstObj.next; o !== G.firstObj; o = o.next) {
    // Not the player in a police car, who'd end up somewhere random (as in the original).
    if (!(o.type.flags & kObjectCop) || o === G.playerObj) continue;
    for (let tries = 0; Math.abs(o.pos.y - G.playerObj.pos.y) < kMinCopDist && tries < 1000; tries++) {
      const u = GetUniquePos(20, 200, -1);
      o.pos = u.pos;
      o.dir = u.objDir;
      o.control = u.dir;
    }
  }
}

function ResurrectPlayer() {
  const up = G.trackUp;
  let i;
  for (i = 0; i < up.num && up.track[i].y < G.playerObj.pos.y; i++);
  G.playerAddOns |= G.forcedAddOns; // customization panel: forced add-ons survive losing a life
  G.playerObj = NewObject(G.firstObj, G.roadInfo.water ? kNormalPlayerBoatID : G.playerCarID);
  const p = G.playerObj;
  const prev = trackPoint(up, i - 1);
  p.pos.x = prev.x;
  p.pos.y = prev.y;
  p.control = kObjectDriveUp;
  if (p.pos.y >= 500) {
    p.target = i;
    const t = trackPoint(up, i);
    p.dir = p.pos.y - t.y ? Math.atan((p.pos.x - t.x) / (p.pos.y - t.y)) : 0;
  } else {
    p.pos.x = G.levelData.xStartPos;
    p.pos.y = 500;
    p.target = 1;
  }
  G.cameraObj = p;
  G.screenBlitSpecial = true;
  G.zoomVelo = kMaxZoomVelo;
  G.gameTime += kPenaltyTime;
  CopClear();
}

function PlayerHandling() {
  const cam = G.cameraObj;
  const ri = G.roadInfo;
  if (G.playerDeathDelay) {
    G.playerDeathDelay -= kFrameDuration;
    if (G.playerDeathDelay <= 0) {
      G.playerDeathDelay = 0;
      if (G.playerLives) ResurrectPlayer();
      else G.endGame = true;
    }
    SetCarSound(-1, 0, 0, 0);
  } else {
    const engine = Math.abs(cam.throttle) + (ri.water ? cam.input.brake : 0);
    if (!cam.jumpHeight) {
      SetCarSound(engine, (G.playerSlide[0] + G.playerSlide[2]) * 0.5, (G.playerSlide[1] + G.playerSlide[3]) * 0.5, VEC2D_DotProduct(cam.velo, P2D(sin(cam.dir), cos(cam.dir))));
    } else {
      SetCarSound(engine, 0, 0, Math.abs(cam.input.throttle) * 71);
    }
    if (!G.playerObj.jumpHeight) {
      if (G.fire && G.numMines) {
        FireWeapon(G.playerObj, ri.water ? 254 : 206);
        G.numMines--;
      }
      if (G.missile && G.numMissiles) {
        FireWeapon(G.playerObj, ri.water ? 221 : 162);
        G.numMissiles--;
      }
    }
  }
  // time handling
  if (G.finishDelay) G.finishDelay += kFrameDuration;
  else G.gameTime += kFrameDuration;
  const ld = G.levelData;
  if (!(G.frameCount % Math.trunc(kCalcFPS / 10))) {
    if (G.gameTime > ld.time && G.playerScore) G.playerScore -= 1;
    if (!(G.frameCount % kCalcFPS) && !G.finishDelay && G.gameTime >= ld.time - 10) {
      if (G.gameTime < ld.time) SimplePlaySound(144);
      if (Math.trunc(G.gameTime) === Math.trunc(ld.time)) {
        NewTextEffect(320, 240, kEffectSinLines + kEffectMoveDown, 'TIMEhUPee');
        SimplePlaySound(149);
      }
    }
  }
  // score handling
  if (G.displayScore < G.playerScore) {
    G.displayScore = Math.trunc(G.displayScore + kDisplayScoreIncr * kFrameDuration);
    if (G.displayScore > G.playerScore) G.displayScore = G.playerScore;
  }
  if (G.displayScore > G.playerScore) G.displayScore = G.playerScore;
  if (G.playerScore > (G.extraLives + 1) * kExtraLiveScore) {
    NewTextEffect(320, 240, kEffectSinLines + kEffectMoveUp, 'EXTRAhLIFEee');
    G.extraLives++;
    G.playerLives++;
    SimplePlaySound(154);
  }
  // finish detection
  if (G.cameraObj.pos.y < 320) G.cameraObj.pos.y = 320;
  if (G.playerObj.pos.y > ld.levelEnd && !G.playerDeathDelay) {
    NewTextEffect(320, 240, kEffectExplode, 'LEVELhCOMPLETED');
    if (!G.finishDelay) G.finishDelay = 0.001;
  }
  // background drift
  G.xDriftPos += ri.xDrift * kFrameDuration;
  G.yDriftPos += ri.yDrift * kFrameDuration;
  G.xFrontDriftPos += ri.xFrontDrift * kFrameDuration;
  G.yFrontDriftPos += ri.yFrontDrift * kFrameDuration;
  // camera distance
  const pv = VEC2D_Value(G.playerObj.velo);
  if (G.zoomVelo > pv) {
    G.zoomVelo -= kZoomAcceleration * kFrameDuration;
    if (G.zoomVelo < pv) G.zoomVelo = pv;
  } else {
    G.zoomVelo += kZoomAcceleration * kFrameDuration;
    if (G.zoomVelo > pv) G.zoomVelo = pv;
  }
  if (G.zoomVelo > kMaxZoomVelo) G.zoomVelo = kMaxZoomVelo;
  // spike handling
  G.spikeFrame += pv / 20;
  if (G.playerAddOns & kAddOnSpikes && !(G.playerDeathDelay !== 0) && !ri.water) {
    if (!G.spikeObj) G.spikeObj = NewObject(G.playerObj, 207);
    const s = G.spikeObj;
    s.pos = { x: G.playerObj.pos.x, y: G.playerObj.pos.y };
    s.dir = G.playerObj.dir;
    s.jumpHeight = G.playerObj.jumpHeight;
    s.frame = s.type.frame + (Math.trunc(G.spikeFrame) % s.type.numFrames);
  } else if (G.spikeObj) {
    KillObject(G.spikeObj);
    G.spikeObj = null;
  }
  // brake light handling
  if (G.brakeObj) {
    KillObject(G.brakeObj);
    G.brakeObj = null;
  }
  const inp = G.playerObj.input;
  if ((inp.brake || inp.reverse) && !ri.water && !(G.playerDeathDelay !== 0) && G.playerLives) {
    const b = NewObject(G.playerObj, 228);
    if (inp.reverse) b.frame = 394;
    if (!inp.brake) b.frame = 395;
    b.pos = { x: G.playerObj.pos.x, y: G.playerObj.pos.y };
    b.dir = G.playerObj.dir;
    b.jumpHeight = G.playerObj.jumpHeight;
    G.brakeObj = b;
  }
  // invincibility
  G.playerObj.damage = 0;
}

let gBonusCount = 0;
let gNoBonusScore = 0;

// The end-of-level count: time bonus, best time, then the next level. The 2D game did this while
// drawing the frame.
function CompleteLevel() {
  const ld = G.levelData;
  const timeDiff = ld.time - G.gameTime > 0 ? ld.time - G.gameTime : 0;
  const countTime = timeDiff * kCountBonusSpeed;
  const bonus = Math.trunc(timeDiff * 10);
  const fd = G.finishDelay;
  if (fd < kScrollComplDelay) return;
  if (fd < kShowComplDelay) {
    gNoBonusScore = G.playerScore;
    gBonusCount = 0;
  }
  const laps = G.prefs.lapRecords;
  if (fd >= kShowBestTimeDelay && laps[G.levelID] > G.gameTime && !G.customized) {
    laps[G.levelID] = G.gameTime;
    savePrefs();
    SimplePlaySound(155);
  }
  let bonusPerc = 0;
  if (fd >= kStartBonusDelay) {
    bonusPerc = (fd - kStartBonusDelay) / countTime;
    if (bonusPerc > 1) bonusPerc = 1;
    if (bonus * bonusPerc * kCountNoiseSpeed > gBonusCount) {
      gBonusCount++;
      SimplePlaySound(148);
    }
    G.playerScore = Math.trunc(gNoBonusScore + bonus * bonusPerc);
  }
  const multiply = fd >= kStartBonusDelay + countTime + kMultiplyDelay && G.playerBonus !== 1;
  if (multiply && gBonusCount !== 32767) {
    SimplePlaySound(141);
    gBonusCount = 32767;
  }
  G.tally = {
    time: G.gameTime,
    best: laps[G.levelID],
    left: timeDiff * (1 - bonusPerc),
    bonus: Math.trunc(bonus * bonusPerc) * (multiply ? G.playerBonus : 1),
    multiplier: G.playerBonus,
  };
  if (fd >= kStartBonusDelay + countTime + kCloseDelay) {
    G.playerScore = gNoBonusScore + bonus * G.playerBonus;
    DisposeLevel();
    G.levelID++;
    G.tally = null;
    LoadLevel();
  }
}

// Changes the player's car during a level. While it's wrecked, the next one is the new kind; on
// water levels the player always has the boat, as in the original.
export function SetPlayerCar(car) {
  G.playerCarID = car;
  const p = G.playerObj;
  if (!p || G.roadInfo.water || G.playerDeathDelay || p.type.id === car) return;
  const t = G.data.objectType(car);
  p.type = t;
  p.frame = t.frame + (t.flags & kObjectRandomFrameFlag ? RanInt(0, t.numFrames) : 0);
  p.layer = (t.flags2 >> 5) & 3;
  p.jumpHeight = t.flags & kObjectHeliFlag ? 12 : 0;
}

// Turns add-ons on for good (they survive losing a life), or takes them away.
export function ForceAddOns(addOns) {
  const removed = G.forcedAddOns & ~addOns;
  G.forcedAddOns = addOns;
  G.playerAddOns = (G.playerAddOns & ~removed) | addOns;
}

// options: level (1-10), car (object type ID) and the other cheats. Changing any is like the 2D
// game's customization panel: no best times.
export function StartGame({ level = 1, car = kNormalPlayerCarID, addOns = 0, lives = 3, mines = 0, missiles = 0, endless = false } = {}) {
  if (G.playerObj) DisposeLevel();
  G.playerLives = lives;
  G.extraLives = 0;
  G.playerAddOns = 0;
  G.forcedAddOns = addOns;
  G.playerDeathDelay = 0;
  G.finishDelay = 0;
  G.playerScore = 0;
  G.levelID = Math.min(Math.max(level, 1), NumLevels()) - 1;
  G.playerCarID = car;
  G.customized = level !== 1 || car !== kNormalPlayerCarID || addOns !== 0 || lives !== 3 || mines !== 0 || missiles !== 0 || endless;
  G.endlessTraffic = endless;
  G.numMissiles = missiles;
  G.numMines = mines;
  G.gameOn = true;
  G.gameOver = false;
  G.endGame = false;
  G.pauseRequested = false;
  G.tally = null;
  InputMode();
  LoadLevel();
  G.frameCount = 0;
}

// One 60 Hz tick.
export function Tick() {
  ReplaceTraffic(); // before MoveObjects, which sorts them in
  MoveObjects();
  PlayerHandling();
  G.frameCount++;
  if (G.finishDelay && G.playerLives) CompleteLevel();
  ExpireParticleFX();
  if (G.endGame) {
    G.gameOn = false;
    G.gameOver = true;
    BeQuiet();
    SimplePlaySound(152);
  }
}
