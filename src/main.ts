import './style.css';
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { Game } from './game/game';
import { InputManager } from './game/input';
import { AudioManager } from './game/audio';
import { clamp, type Action } from './game/constants';
import type { MatchResult } from './game/types';
import type { AIDifficulty } from './game/ai';

/* ------------------------------------------------------------------ */
/*  DOM references                                                     */
/* ------------------------------------------------------------------ */

const $id = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
const app = $id('app');
const canvas = $id<HTMLCanvasElement>('gameCanvas');
const menuScreen = $id('menuScreen');
const howToScreen = $id('howToScreen');
const pauseScreen = $id('pauseScreen');
const resultScreen = $id('resultScreen');
const calloutEl = $id('callout');
const clashOverlay = $id('clashOverlay');

/* ------------------------------------------------------------------ */
/*  Systems                                                            */
/* ------------------------------------------------------------------ */

const input = new InputManager();
const audio = new AudioManager();
const game = new Game(canvas, input, audio);

type UIScreen = 'menu' | 'howto' | 'play' | 'pause' | 'result';
let screen: UIScreen = 'menu';
let mode: 'ai' | 'pvp' = 'ai';
let difficulty: AIDifficulty = 'normal';
let howtoReturn: 'menu' | 'pause' = 'menu';
let soundOn = true;
let musicOn = true;
let lastResult: MatchResult | null = null;
let resultTimer = 0;

function setDataScreen(s: UIScreen) {
  screen = s;
  app.dataset.screen = s;
}

/* ------------------------------------------------------------------ */
/*  Touch control builder                                              */
/* ------------------------------------------------------------------ */

const ICONS: Record<string, string> = {
  arrow:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 15l7-7 7 7"/></svg>',
  punch:
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.2 12.6V6.4a1.4 1.4 0 0 1 2.8 0v4.1V4.9a1.4 1.4 0 0 1 2.8 0v5.6V5.8a1.4 1.4 0 0 1 2.8 0v4.7V8.2a1.4 1.4 0 0 1 2.8 0v6.3c0 4.3-2.8 7.2-7.2 7.2h-.9c-2.9 0-4.8-1.4-6.2-3.9l-1.9-3.3c-.7-1.3.3-2.8 1.8-2.4l1.4.5z"/></svg>',
  dash:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l6 6-6 6M12 6l6 6-6 6M19 6v12"/></svg>',
  block:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5l8 3v6c0 5-3.2 8.6-8 10.8-4.8-2.2-8-5.8-8-10.8v-6z"/><path d="M12 6.5v9.5M8.4 9.5h7.2"/></svg>',
  blast:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="15.5" cy="12" r="4.6" fill="currentColor" stroke="none"/><path d="M8.5 12H2.5M9.5 8.5L4.5 6M9.5 15.5l-5 2.5"/></svg>',
  charge:
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 2L4.5 13.5h5.6L9 22l9.5-12.2h-5.8z"/></svg>',
  super:
    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8l2.3 6.2 6.6.4-5.2 4.2 1.7 6.4L12 15.4 6.6 19l1.7-6.4L3.1 8.4l6.6-.4z"/></svg>',
  ultimate:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/><path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4M4.8 4.8l2.4 2.4M16.8 16.8l2.4 2.4M19.2 4.8l-2.4 2.4M7.2 16.8l-2.4 2.4"/></svg>',
};

const ACTION_BUTTONS: { action: Action; label: string; cls: string; icon: string }[] = [
  { action: 'charge', label: 'CHARGE', cls: 'btn-charge', icon: ICONS.charge },
  { action: 'super', label: 'SUPER', cls: 'btn-super', icon: ICONS.super },
  { action: 'ultimate', label: 'ULTIMATE', cls: 'btn-ultimate', icon: ICONS.ultimate },
  { action: 'blast', label: 'KI BLAST', cls: 'btn-blast', icon: ICONS.blast },
  { action: 'punch', label: 'PUNCH', cls: 'btn-punch', icon: ICONS.punch },
  { action: 'dash', label: 'DASH', cls: 'btn-dash', icon: ICONS.dash },
  { action: 'block', label: 'GUARD', cls: 'btn-block', icon: ICONS.block },
];

const touchButtons: HTMLButtonElement[] = [];

function buildControls(player: number) {
  const root = $id(player === 0 ? 'p1Controls' : 'p2Controls');
  const dp = `data-player="${player}"`;
  root.innerHTML = `
    <div class="dpad" ${dp}>
      <button class="dbtn up tbtn" ${dp} data-action="up" aria-label="Move up">${ICONS.arrow}</button>
      <button class="dbtn down tbtn" ${dp} data-action="down" aria-label="Move down">${ICONS.arrow}</button>
      <button class="dbtn left tbtn" ${dp} data-action="left" aria-label="Move left">${ICONS.arrow}</button>
      <button class="dbtn right tbtn" ${dp} data-action="right" aria-label="Move right">${ICONS.arrow}</button>
      <div class="dpad-center"></div>
    </div>
    <div class="actions" ${dp}>
      ${ACTION_BUTTONS.map(
        (b) =>
          `<button class="abtn tbtn ${b.cls}" ${dp} data-action="${b.action}" aria-label="${b.label}">${b.icon}<span>${b.label}</span></button>`
      ).join('')}
    </div>`;
}

function clearPressedVisuals() {
  for (const b of touchButtons) b.classList.remove('pressed');
}

function bindTouchControls() {
  document.querySelectorAll<HTMLButtonElement>('.tbtn').forEach((btn) => {
    touchButtons.push(btn);
    const player = Number(btn.dataset.player);
    const action = btn.dataset.action as Action;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      const src = `ptr${e.pointerId}`;
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        /* pointer capture can fail on some browsers; input still works while the finger stays on the button */
      }
      input.press(player, action, src);
      btn.classList.add('pressed');
    });
    const release = (e: PointerEvent) => {
      input.releaseSource(player, action, `ptr${e.pointerId}`);
      if (!input.held(player, action)) btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    btn.addEventListener('dragstart', (e) => e.preventDefault());
  });
}

/* ------------------------------------------------------------------ */
/*  Keyboard (optional desktop / test convenience)                     */
/* ------------------------------------------------------------------ */

const KEYMAP: Record<string, [number, Action]> = {
  KeyA: [0, 'left'],
  KeyD: [0, 'right'],
  KeyW: [0, 'up'],
  KeyS: [0, 'down'],
  KeyJ: [0, 'punch'],
  KeyK: [0, 'dash'],
  KeyL: [0, 'block'],
  KeyU: [0, 'super'],
  KeyI: [0, 'ultimate'],
  KeyO: [0, 'charge'],
  KeyP: [0, 'blast'],
  ArrowLeft: [1, 'left'],
  ArrowRight: [1, 'right'],
  ArrowUp: [1, 'up'],
  ArrowDown: [1, 'down'],
  Numpad1: [1, 'punch'],
  Numpad2: [1, 'dash'],
  Numpad3: [1, 'block'],
  Numpad4: [1, 'super'],
  Numpad5: [1, 'ultimate'],
  Numpad6: [1, 'charge'],
  Numpad7: [1, 'blast'],
};

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') {
    if (screen === 'play') pauseGame();
    else if (screen === 'pause') resumeGame();
    else if (screen === 'howto') closeHowTo();
    return;
  }
  if (e.code === 'KeyM') {
    toggleSound();
    return;
  }
  const m = KEYMAP[e.code];
  if (!m) return;
  e.preventDefault();
  if (e.repeat) return;
  if (screen === 'play') {
    audio.unlock();
    input.press(m[0], m[1], `key:${e.code}`);
  }
});

window.addEventListener('keyup', (e) => {
  const m = KEYMAP[e.code];
  if (!m) return;
  input.release(m[0], m[1], `key:${e.code}`);
});

/* ------------------------------------------------------------------ */
/*  Screen flow                                                        */
/* ------------------------------------------------------------------ */

function resetBattleUi() {
  lastResult = null;
  lastCalloutKey = -1;
  lastCombo = [-1, -1];
  lastClashPress = [-1, -1];
  calloutEl.classList.remove('show');
  clashOverlay.classList.add('hidden');
  for (const c of comboEls) c.classList.remove('show', 'bump');
  clearPressedVisuals();
  input.releaseAll();
}

function startGame(nextMode: 'ai' | 'pvp') {
  mode = nextMode;
  app.dataset.mode = mode;
  app.dataset.difficulty = difficulty;
  menuScreen.classList.add('hidden');
  howToScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  resultScreen.classList.add('hidden');
  resetBattleUi();
  setDataScreen('play');
  resultTimer = 0;
  game.startMatch({ mode, difficulty });
  audio.unlock();
  audio.click();
}

function pauseGame() {
  if (screen !== 'play') return;
  if (game.phase === 'over') return;
  setDataScreen('pause');
  pauseScreen.classList.remove('hidden');
  howToScreen.classList.add('hidden');
  $id('pauseSub').textContent =
    mode === 'ai'
      ? `VS AI · ${difficulty.toUpperCase()} · First to K.O. or higher health at time up.`
      : 'Local 2-player battle. Both players use their own side of the screen.';
  input.releaseAll();
  clearPressedVisuals();
  audio.click();
}

function resumeGame() {
  if (screen !== 'pause') return;
  pauseScreen.classList.add('hidden');
  howToScreen.classList.add('hidden');
  howtoReturn = 'menu';
  setDataScreen('play');
  audio.unlock();
  audio.click();
}

function quitToMenu() {
  pauseScreen.classList.add('hidden');
  resultScreen.classList.add('hidden');
  howToScreen.classList.add('hidden');
  menuScreen.classList.remove('hidden');
  app.dataset.mode = 'ai';
  resetBattleUi();
  setDataScreen('menu');
  game.enterMenu();
  audio.stopMusic();
  audio.click();
}

function openHowTo(from: 'menu' | 'pause') {
  howtoReturn = from;
  if (from === 'menu') {
    setDataScreen('howto');
  } else {
    pauseScreen.classList.add('hidden');
    app.dataset.screen = 'howto';
    screen = 'pause'; // keep simulation paused while reading
  }
  howToScreen.classList.remove('hidden');
  audio.click();
}

function closeHowTo() {
  howToScreen.classList.add('hidden');
  if (howtoReturn === 'pause') {
    pauseScreen.classList.remove('hidden');
    app.dataset.screen = 'pause';
    screen = 'pause';
  } else {
    menuScreen.classList.remove('hidden');
    setDataScreen('menu');
  }
  howtoReturn = 'menu';
  audio.click();
}

function toggleSound() {
  soundOn = !soundOn;
  audio.unlock();
  audio.setMuted(!soundOn);
  const btn = $id('btnSound');
  btn.setAttribute('aria-pressed', String(soundOn));
  btn.textContent = soundOn ? '🔊 SOUND' : '🔇 MUTED';
  if (soundOn) audio.click();
}

function toggleMusic() {
  musicOn = !musicOn;
  audio.unlock();
  audio.setMusicEnabled(musicOn);
  const btn = $id('btnMusic');
  btn.setAttribute('aria-pressed', String(musicOn));
  btn.textContent = musicOn ? '♪ MUSIC' : '♪ MUSIC OFF';
  audio.click();
}

function showResult(r: MatchResult) {
  lastResult = r;
  const w = r.winner;
  resultScreen.classList.remove('hidden');
  setDataScreen('result');
  $id<HTMLImageElement>('resultPortrait').src = w === 1 ? './assets/portrait-vegeta.png' : './assets/portrait-goku.png';
  const title = w === 0 ? 'GOKU WINS!' : w === 1 ? 'VEGETA WINS!' : 'DRAW!';
  const reason = r.reason === 'ko' ? 'K.O.' : r.reason === 'time' ? 'TIME UP' : 'DOUBLE K.O.';
  let kicker = 'MATCH COMPLETE';
  let sub = reason;
  if (mode === 'ai') {
    kicker = w === 0 ? 'VICTORY' : w === 1 ? 'DEFEAT' : 'DRAW';
    sub = `${reason} · ${w === 0 ? 'VICTORY — THE DESERT IS YOURS' : w === 1 ? 'DEFEAT — TRAIN AND RETURN' : 'NO CONTEST'}`;
  } else {
    kicker = 'LOCAL VERSUS';
    sub = `${reason} · ${w === -1 ? 'EVENLY MATCHED' : `PLAYER ${w + 1} WINS`}`;
  }
  $id('resultTitle').textContent = title;
  $id('resultKicker').textContent = kicker;
  $id('resultSub').textContent = sub;
  $id('statDmg0').textContent = `${r.stats.damage[0]} : ${r.stats.damage[1]}`;
  $id('statCombo').textContent = String(Math.max(r.stats.maxCombo[0], r.stats.maxCombo[1]));
  $id('statClash').textContent = `${r.stats.clashesWon[0]} : ${r.stats.clashesWon[1]}`;
  $id('statTime').textContent = `${r.stats.time}s`;
  input.releaseAll();
  clearPressedVisuals();
}

game.onResult = (r) => {
  lastResult = r;
  resultTimer = 0.45;
};

/* ------------------------------------------------------------------ */
/*  HUD sync                                                           */
/* ------------------------------------------------------------------ */

const hpEls = [$id('hp0'), $id('hp1')];
const hpLagEls = [$id('hpLag0'), $id('hpLag1')];
const kiEls = [$id('ki0'), $id('ki1')];
const kiNumEls = [$id('kiNum0'), $id('kiNum1')];
const timerEl = $id('matchTimer');
const comboEls = [$id('combo0'), $id('combo1')];
const comboNums = comboEls.map((el) => el.querySelector('.combo-num') as HTMLElement);
const clashTitle = $id('clashTitle');
const clashSub = $id('clashSub');
const clashTimer = $id('clashTimer');
const clashCounts = [$id('clashCount0'), $id('clashCount1')];
const clashTug = $id('clashTug');
const clashSides = Array.from(clashOverlay.querySelectorAll<HTMLElement>('.clash-side'));

const CALLOUT_COLORS: Record<string, [string, string]> = {
  KAIOKEN: ['#ffb28a', '#ff2a1a'],
  'GALICK GUN': ['#e0b8ff', '#7a2cff'],
  'SPIRIT BOMB': ['#aeeaff', '#1f7dff'],
  'FINAL FLASH': ['#fff4a8', '#ff8f00'],
};

let lastCalloutKey = -1;
let lastCombo: [number, number] = [-1, -1];
let lastClashPress: [number, number] = [-1, -1];

function restartClass(el: Element, cls: string) {
  el.classList.remove(cls);
  void (el as HTMLElement).offsetWidth;
  el.classList.add(cls);
}

function syncHud() {
  const hud = game.getHudState();

  for (let i = 0; i < 2; i++) {
    const hpPct = clamp(hud.hp[i], 0, 100);
    hpEls[i].style.width = `${hpPct}%`;
    hpLagEls[i].style.width = `${hpPct}%`;
    hpEls[i].classList.toggle('low', hpPct > 0 && hpPct < 25);
    const kiPct = clamp(hud.ki[i], 0, 100);
    kiEls[i].style.width = `${kiPct}%`;
    kiEls[i].classList.toggle('full', kiPct >= 99.5);
    kiEls[i].classList.toggle('charging', hud.charging[i]);
    kiNumEls[i].textContent = String(Math.floor(kiPct));
  }

  const t = hud.timer;
  timerEl.textContent = String(t);
  timerEl.classList.toggle('low', t <= 10 && t > 0);

  // Combo popups.
  for (let i = 0; i < 2; i++) {
    const n = hud.clash ? 0 : hud.combo[i];
    if (n >= 2) {
      if (!comboEls[i].classList.contains('show')) comboEls[i].classList.add('show');
      if (n !== lastCombo[i]) {
        comboNums[i].textContent = String(n);
        restartClass(comboEls[i], 'bump');
      }
      lastCombo[i] = n;
    } else {
      comboEls[i].classList.remove('show');
      lastCombo[i] = -1;
    }
  }

  // Move callout.
  if (game.callout && !hud.clash && screen === 'play') {
    const c = game.callout;
    if (c.key !== lastCalloutKey) {
      lastCalloutKey = c.key;
      calloutEl.textContent = c.text;
      const colors = CALLOUT_COLORS[c.text] ?? ['#ffe6a8', '#ff5a2a'];
      calloutEl.style.setProperty('--c1', colors[0]);
      calloutEl.style.setProperty('--c2', colors[1]);
      restartClass(calloutEl, 'show');
    }
  } else {
    if (lastCalloutKey !== -1) {
      lastCalloutKey = -1;
      calloutEl.classList.remove('show');
    }
  }

  // Clash interface.
  const c = hud.clash;
  if (c && screen === 'play') {
    app.dataset.clash = '1';
    clashOverlay.classList.remove('hidden');
    const ult = c.kind === 'ultimate';
    if (clashTitle.dataset.kind !== c.kind) {
      clashTitle.dataset.kind = c.kind;
      clashTitle.textContent = ult ? 'ULTIMATE CLASH!' : 'DASH CLASH!';
      clashSub.innerHTML = ult ? 'MASH <b>PUNCH</b> — SPIRIT BOMB VS FINAL FLASH!' : 'MASH <b>PUNCH</b> TO WIN THE CLASH!';
      lastClashPress = [-1, -1];
    }
    const fighting = c.phase === 'fight';
    clashSub.innerHTML = fighting
      ? ult
        ? 'MASH <b>PUNCH</b> — SPIRIT BOMB VS FINAL FLASH!'
        : 'MASH <b>PUNCH</b> TO WIN THE CLASH!'
      : '<b>FINISHING BLOW!</b>';
    clashTimer.textContent = fighting ? c.timeLeft.toFixed(1) : '0.0';
    clashTimer.classList.toggle('urgent', fighting && c.timeLeft <= 2.0);
    for (let i = 0; i < 2; i++) {
      if (c.presses[i] !== lastClashPress[i]) {
        clashCounts[i].textContent = String(c.presses[i]);
        if (c.presses[i] > 0) restartClass(clashSides[i], 'bump');
      }
      lastClashPress[i] = c.presses[i];
    }
    const share = ((c.presses[0] + 0.6) / (c.presses[0] + c.presses[1] + 1.2)) * 100;
    clashTug.style.width = `${clamp(share, 8, 92)}%`;
  } else {
    delete app.dataset.clash;
    clashOverlay.classList.add('hidden');
    lastClashPress = [-1, -1];
  }
}

/* ------------------------------------------------------------------ */
/*  Loop, resize, lifecycle                                            */
/* ------------------------------------------------------------------ */

function applyResize() {
  const w = app.clientWidth || window.innerWidth || 960;
  const h = app.clientHeight || window.innerHeight || 540;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  game.resize(w, h, dpr);
  if (w < h && screen === 'play') {
    // Landscape is required for touch play; pause automatically when the device is rotated upright.
    pauseGame();
  }
}

let lastTs = performance.now();
let pausedToast = 0;

function frame(now: number) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
  lastTs = now;

  if (screen === 'play') {
    game.update(dt);
    if (game.phase === 'over' && game.result) {
      // The result callback arms a short delay so the victory pose can register first.
      if (resultTimer > 0) resultTimer -= dt;
      else showResult(game.result);
    }
  } else if (screen === 'menu' || screen === 'result') {
    game.update(dt);
  } else if (screen === 'pause') {
    // Frozen simulation; the menu attract loop keeps running only while reading How To Play from the title.
    if (!howToScreen.classList.contains('hidden') && howtoReturn === 'menu') game.update(dt);
  }

  game.render();
  if (screen === 'play' || screen === 'pause') syncHud();
  requestAnimationFrame(frame);
}

function initEvents() {
  buildControls(0);
  buildControls(1);
  bindTouchControls();

  $id('btnVsAi').addEventListener('click', () => startGame('ai'));
  $id('btnPvp').addEventListener('click', () => startGame('pvp'));
  $id('btnHowTo').addEventListener('click', () => openHowTo('menu'));
  $id('btnHowToClose').addEventListener('click', closeHowTo);
  $id('btnHowToClose2').addEventListener('click', closeHowTo);
  $id('btnPause').addEventListener('click', pauseGame);
  $id('btnResume').addEventListener('click', resumeGame);
  $id('btnRestart').addEventListener('click', () => startGame(mode));
  $id('btnPauseHowTo').addEventListener('click', () => openHowTo('pause'));
  $id('btnQuit').addEventListener('click', quitToMenu);
  $id('btnRematch').addEventListener('click', () => startGame(mode));
  $id('btnResultQuit').addEventListener('click', quitToMenu);
  $id('btnSound').addEventListener('click', toggleSound);
  $id('btnMusic').addEventListener('click', toggleMusic);

  document.querySelectorAll<HTMLButtonElement>('#diffRow .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      difficulty = (chip.dataset.diff as AIDifficulty) ?? 'normal';
      app.dataset.difficulty = difficulty;
      document.querySelectorAll('#diffRow .chip').forEach((c) => c.classList.toggle('active', c === chip));
      audio.unlock();
      audio.click();
    });
  });

  window.addEventListener('resize', applyResize);
  window.addEventListener('orientationchange', () => window.setTimeout(applyResize, 250));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', applyResize);
  window.addEventListener('blur', () => {
    input.releaseAll();
    clearPressedVisuals();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      input.releaseAll();
      clearPressedVisuals();
      if (screen === 'play') pauseGame();
    }
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());
}

async function initNative() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.hide();
  } catch {
    /* StatusBar is optional; the game still runs without it. */
  }
  document.documentElement.classList.add('native-app');
}

initEvents();
applyResize();
void initNative();
requestAnimationFrame(frame);

// Development-only debug handle for automated play-testing. It is removed from production builds.
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__DBG__ = {
    game,
    input,
    audio,
    startGame,
    pauseGame,
    resumeGame,
    quitToMenu,
    showResult,
    get screen() {
      return screen;
    },
  };
}
