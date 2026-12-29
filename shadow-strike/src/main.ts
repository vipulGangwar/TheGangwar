import { ShadowStrikeGame } from './game';
import { QualityPreset } from './types';

const $ = (id: string) => document.getElementById(id)!;

const canvasHost = $('canvasHost');
const titleOverlay = $('titleOverlay');
const pauseOverlay = $('pauseOverlay');
const endOverlay = $('endOverlay');
const hud = $('hud');
const touchControls = $('touchControls');

const hpFill = $('hpFill');
const hpText = $('hpText');
const livesText = $('livesText');
const scoreText = $('scoreText');
const weaponText = $('weaponText');
const ammoText = $('ammoText');
const grenadeText = $('grenadeText');
const objectiveText = $('objectiveText');
const bossBarWrap = $('bossBarWrap');
const bossFill = $('bossFill');
const endTitle = $('endTitle');
const endScore = $('endScore');

const isTouch =
  window.matchMedia?.('(pointer: coarse)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0;
let padVisible = isTouch;

const game = new ShadowStrikeGame(canvasHost, {
  onHudUpdate: (d) => {
    const isPlay = d.phase === 'playing' || d.phase === 'paused';
    titleOverlay.classList.toggle('hidden', d.phase !== 'menu');
    pauseOverlay.classList.toggle('hidden', d.phase !== 'paused');
    endOverlay.classList.toggle('hidden', d.phase !== 'victory' && d.phase !== 'gameover');
    hud.classList.toggle('hidden', !isPlay);
    touchControls.classList.toggle('hidden', !(padVisible && d.phase === 'playing'));

    hpFill.style.width = `${Math.max(0, (d.hp / d.maxHp) * 100)}%`;
    hpText.textContent = `${Math.ceil(d.hp)}/${d.maxHp}`;
    livesText.textContent = `LIVES ${d.lives}`;
    scoreText.textContent = String(d.score).padStart(6, '0');
    weaponText.textContent = `[${d.weaponIndex + 1}] ${d.weaponName}`;
    ammoText.textContent = d.reloading ? 'RELOADING...' : `${d.ammo} / ${d.magSize}`;
    grenadeText.textContent = `GREN ${d.grenades}`;
    objectiveText.textContent = d.objective;

    bossBarWrap.classList.toggle('hidden', !d.bossActive);
    if (d.bossActive) {
      bossFill.style.width = `${Math.max(0, (d.bossHp / d.bossMaxHp) * 100)}%`;
    }

    if (d.phase === 'victory') {
      endTitle.textContent = 'MISSION ACCOMPLISHED';
      endScore.textContent = `FINAL SCORE: ${String(d.score).padStart(6, '0')}`;
    } else if (d.phase === 'gameover') {
      endTitle.textContent = 'OPERATION FAILED';
      endScore.textContent = `FINAL SCORE: ${String(d.score).padStart(6, '0')}`;
    }
  },
});

$('btnPlay').addEventListener('click', () => game.startGame());
$('btnResume').addEventListener('click', () => game.togglePause());
$('btnRestart').addEventListener('click', () => game.startGame());
$('btnMenu').addEventListener('click', () => game.returnToMenu());
$('btnPlayAgain').addEventListener('click', () => game.startGame());
$('btnEndMenu').addEventListener('click', () => game.returnToMenu());
$('btnPause').addEventListener('click', () => game.togglePause());

$('btnMute').addEventListener('click', () => {
  const muted = game.toggleMute();
  $('btnMute').textContent = muted ? 'MUTE' : 'SFX';
});

$('btnPad').addEventListener('click', () => {
  padVisible = !padVisible;
  $('btnPad').textContent = padVisible ? 'PAD ON' : 'PAD';
  touchControls.classList.toggle('hidden', !padVisible);
});

$('qualitySelect').addEventListener('change', (e) => {
  const val = (e.target as HTMLSelectElement).value as QualityPreset;
  game.setQuality(val);
});

// Multi-touch Android virtual joystick & buttons
const input = game.getInputController();
const joyArea = $('touchJoystick');
const joyKnob = $('touchKnob');
let joyPointerId: number | null = null;

const updateJoy = (clientX: number, clientY: number) => {
  const rect = joyArea.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = rect.width * 0.36;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
  }
  joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  input.setTouchJoy(dx / maxR, dy / maxR);
};

joyArea.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (joyPointerId !== null) return;
  joyPointerId = e.pointerId;
  joyArea.setPointerCapture(e.pointerId);
  updateJoy(e.clientX, e.clientY);
});
joyArea.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  e.preventDefault();
  updateJoy(e.clientX, e.clientY);
});
const resetJoy = () => {
  joyPointerId = null;
  joyKnob.style.transform = 'translate(0px, 0px)';
  input.setTouchJoy(0, 0);
};
joyArea.addEventListener('pointerup', resetJoy);
joyArea.addEventListener('pointercancel', resetJoy);

const bindTouch = (id: string, action: 'jump' | 'shoot' | 'reload' | 'grenade') => {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    el.classList.add('active');
    input.setTouchAction(action, true);
  });
  const release = () => {
    el.classList.remove('active');
    input.setTouchAction(action, false);
  };
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
};

bindTouch('tJump', 'jump');
bindTouch('tFire', 'shoot');
bindTouch('tReload', 'reload');
bindTouch('tGrenade', 'grenade');

$('tSwap').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  game.cycleWeapon();
});
