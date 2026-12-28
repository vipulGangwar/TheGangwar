import { GAME_W, GAME_H, PLAYER_DASH_COOLDOWN, START_LIVES } from './constants.js';
import { sfx } from './audio.js';
import { InputManager, emptyInput } from './input.js';
import { GameEngine } from './engine.js';
import { ComicRenderer } from './renderer.js';
import { NetClient } from './net.js';

const $ = (id) => document.getElementById(id);

const canvas = $('gameCanvas');
canvas.width = GAME_W;
canvas.height = GAME_H;

const ui = {
  hud: $('hudOverlay'),
  hudP2: $('hudP2'),
  p1Weapon: $('p1Weapon'),
  p1Reserve: $('p1Reserve'),
  p2Weapon: $('p2Weapon'),
  p2Reserve: $('p2Reserve'),
  p1Score: $('p1Score'),
  p2Score: $('p2Score'),
  p1Lives: $('p1Lives'),
  p2Lives: $('p2Lives'),
  p1Dash: $('p1Dash'),
  p2Dash: $('p2Dash'),
  stageLabel: $('stageLabel'),
  bossBarWrap: $('bossBarWrap'),
  bossFill: $('bossFill'),
  netChip: $('netChip'),
  touchToggleBtn: $('touchToggleBtn'),
  muteBtn: $('muteBtn'),
  pauseBtn: $('pauseBtn'),
  touchControls: $('touchControls'),
  touchJoystick: $('touchJoystick'),
  touchStickKnob: $('touchStickKnob'),
  touchShootBtn: $('touchShootBtn'),
  touchJumpBtn: $('touchJumpBtn'),
  touchDashBtn: $('touchDashBtn'),
  touchSwapBtn: $('touchSwapBtn'),
  touchOverloadBtn: $('touchOverloadBtn'),
  titleScreen: $('titleScreen'),
  onlineLobby: $('onlineLobby'),
  lobbyChoice: $('lobbyChoice'),
  lobbyActive: $('lobbyActive'),
  activeRoomCode: $('activeRoomCode'),
  slotP1Text: $('slotP1Text'),
  slotP2Text: $('slotP2Text'),
  btnStartOnline: $('btnStartOnline'),
  lobbyStatus: $('lobbyStatus'),
  roomCodeInput: $('roomCodeInput'),
  pauseScreen: $('pauseScreen'),
  endScreen: $('endScreen'),
  endStamp: $('endStamp'),
  endTitle: $('endTitle'),
  endSummary: $('endSummary'),
  endP1Score: $('endP1Score'),
  endP2Box: $('endP2Box'),
  endP2Score: $('endP2Score'),
};

const input = new InputManager();
const renderer = new ComicRenderer(canvas);

let screen = 'title'; // 'title' | 'lobby' | 'playing' | 'paused' | 'end'
let remoteInput = emptyInput();
let lastFrameTime = performance.now();
let netSyncAccum = 0;

function handleSfx(name, arg) {
  if (name === 'shoot') sfx.shoot(arg);
  else if (name === 'jump') sfx.jump();
  else if (name === 'dash') sfx.dash();
  else if (name === 'hit') sfx.hit();
  else if (name === 'explosion') sfx.explosion(!!arg);
  else if (name === 'pickup') sfx.pickup();
  else if (name === 'hurt') sfx.hurt();
  else if (name === 'bossAlert') sfx.bossAlert();
  else if (name === 'victory') sfx.victory();
}

function showEndScreen(phase) {
  screen = 'end';
  ui.pauseScreen.classList.add('hidden');
  ui.endScreen.classList.remove('hidden');
  updateTouchControlsVisibility();

  if (phase === 'victory') {
    ui.endStamp.textContent = 'VICTORY';
    ui.endTitle.textContent = 'MISSION COMPLETE!';
    ui.endSummary.textContent = 'The Iron Juggernaut is scrap metal!';
  } else {
    ui.endStamp.textContent = 'K.O.';
    ui.endTitle.textContent = 'SQUAD DOWN!';
    ui.endSummary.textContent = 'Regroup, reload, and hit them harder.';
  }

  const p1 = engine.players[0];
  const p2 = engine.players[1];
  ui.endP1Score.textContent = String(p1 ? p1.score : 0).padStart(5, '0');
  if (p2) {
    ui.endP2Box.classList.remove('hidden');
    ui.endP2Score.textContent = String(p2.score).padStart(5, '0');
  } else {
    ui.endP2Box.classList.add('hidden');
  }
}

const engine = new GameEngine({
  onSfx: handleSfx,
  onEnd: showEndScreen,
});

const net = new NetClient({
  onRoomCreated: (code) => {
    ui.lobbyChoice.classList.add('hidden');
    ui.lobbyActive.classList.remove('hidden');
    ui.activeRoomCode.textContent = code;
    ui.slotP1Text.textContent = 'YOU (HOST) — READY';
    ui.slotP2Text.textContent = 'WAITING FOR PLAYER...';
    ui.btnStartOnline.disabled = true;
    ui.lobbyStatus.textContent = 'Share the room code or copy the link for Player 2.';
  },
  onRoomJoined: (code) => {
    ui.lobbyChoice.classList.add('hidden');
    ui.lobbyActive.classList.remove('hidden');
    ui.activeRoomCode.textContent = code;
    ui.slotP1Text.textContent = 'HOST — READY';
    ui.slotP2Text.textContent = 'YOU (P2) — READY';
    ui.btnStartOnline.disabled = true;
    ui.lobbyStatus.textContent = 'Connected! Waiting for the host to click DROP IN.';
  },
  onPeerJoined: () => {
    ui.slotP2Text.textContent = 'PLAYER 2 — READY!';
    ui.btnStartOnline.disabled = false;
    ui.lobbyStatus.textContent = 'Squad complete! Click DROP IN to launch.';
  },
  onPeerLeft: (role) => {
    if (screen === 'playing' || screen === 'paused') {
      ui.lobbyStatus.textContent = role === 'host' ? 'Host disconnected.' : 'Player 2 left the match.';
      openMenu();
    } else if (role === 'guest') {
      ui.slotP2Text.textContent = 'WAITING FOR PLAYER...';
      ui.btnStartOnline.disabled = true;
      ui.lobbyStatus.textContent = 'Player 2 disconnected.';
    } else {
      resetLobbyView();
      ui.lobbyStatus.textContent = 'Host closed the room.';
    }
  },
  onGameStarted: () => {
    const mode = net.role === 'host' ? 'online_host' : 'online_guest';
    startMatch(mode);
  },
  onGameRestarted: () => {
    const mode = net.role === 'host' ? 'online_host' : 'online_guest';
    startMatch(mode);
  },
  onRemoteInput: (inp) => {
    remoteInput = inp || emptyInput();
  },
  onState: (snap) => {
    if (engine.mode === 'online_guest') {
      engine.applySnapshot(snap);
    }
  },
  onError: (msg) => {
    ui.lobbyStatus.textContent = msg;
  },
  onClose: () => {
    if (screen === 'lobby') {
      ui.lobbyStatus.textContent = 'Disconnected from server.';
    }
  },
});

const isTouchDevice =
  window.matchMedia?.('(pointer: coarse)').matches ||
  'ontouchstart' in window ||
  navigator.maxTouchPoints > 0;
let touchEnabled = isTouchDevice;

function updateTouchControlsVisibility() {
  const show = touchEnabled && screen === 'playing';
  ui.touchControls.classList.toggle('hidden', !show);
  ui.touchToggleBtn.textContent = touchEnabled ? 'PAD ON' : 'PAD OFF';
  if (!show) {
    input.resetTouch();
    ui.touchStickKnob.style.transform = 'translate(0px, 0px)';
    ui.touchShootBtn.classList.remove('is-pressed');
    ui.touchJumpBtn.classList.remove('is-pressed');
    ui.touchDashBtn.classList.remove('is-pressed');
  }
}

function setOverlayVisibility() {
  ui.titleScreen.classList.toggle('hidden', screen !== 'title');
  ui.onlineLobby.classList.toggle('hidden', screen !== 'lobby');
  ui.pauseScreen.classList.toggle('hidden', screen !== 'paused');
  ui.endScreen.classList.toggle('hidden', screen !== 'end');
  ui.hud.classList.toggle('hidden', screen !== 'playing' && screen !== 'paused' && screen !== 'end');
  updateTouchControlsVisibility();
}

function resetLobbyView() {
  ui.lobbyChoice.classList.remove('hidden');
  ui.lobbyActive.classList.add('hidden');
  ui.lobbyStatus.textContent = '';
  ui.btnStartOnline.disabled = true;
}

function startMatch(mode) {
  sfx.unlock();
  remoteInput = emptyInput();
  engine.reset(mode);
  screen = 'playing';
  setOverlayVisibility();

  const isOnline = mode === 'online_host' || mode === 'online_guest';
  ui.netChip.classList.toggle('hidden', !isOnline);
  if (isOnline) {
    ui.netChip.textContent = `ROOM ${net.roomCode || ''} · ${net.role === 'host' ? 'P1' : 'P2'}`;
  }
  ui.hudP2.classList.toggle('hidden', mode === 'solo');
  lastFrameTime = performance.now();
}

function openMenu() {
  if (net.roomCode) {
    net.leaveRoom();
  }
  screen = 'title';
  engine.reset('solo');
  setOverlayVisibility();
}

function togglePause() {
  if (engine.mode === 'online_host' || engine.mode === 'online_guest') return;
  if (screen === 'playing') {
    screen = 'paused';
    setOverlayVisibility();
  } else if (screen === 'paused') {
    screen = 'playing';
    lastFrameTime = performance.now();
    setOverlayVisibility();
  }
}

function renderHearts(el, lives) {
  let html = '';
  for (let i = 0; i < START_LIVES; i++) {
    html += `<span class="heart${i < lives ? '' : ' empty'}"></span>`;
  }
  el.innerHTML = html;
}

function formatSlot(slot) {
  if (!slot) return 'R';
  const short = slot.id === 'RAPID' ? 'M' : slot.id[0];
  return slot.level >= 2 ? `${short}★` : short;
}

function updateHud() {
  const p1 = engine.players[0];
  const p2 = engine.players[1];

  if (p1) {
    const active1 = p1.weapons?.[p1.activeSlot] || { id: p1.weapon, level: p1.weaponLevel || 1 };
    const reserve1 = p1.weapons?.[p1.activeSlot === 0 ? 1 : 0] || { id: 'RIFLE', level: 1 };
    ui.p1Weapon.textContent = formatSlot(active1);
    ui.p1Reserve.textContent = formatSlot(reserve1);
    ui.p1Score.textContent = String(p1.score).padStart(5, '0');
    renderHearts(ui.p1Lives, p1.lives);
    const dashPct = Math.max(0, Math.min(1, 1 - p1.dashCd / PLAYER_DASH_COOLDOWN));
    ui.p1Dash.style.width = `${Math.round(dashPct * 100)}%`;
  }
  if (p2) {
    const active2 = p2.weapons?.[p2.activeSlot] || { id: p2.weapon, level: p2.weaponLevel || 1 };
    const reserve2 = p2.weapons?.[p2.activeSlot === 0 ? 1 : 0] || { id: 'RIFLE', level: 1 };
    ui.p2Weapon.textContent = formatSlot(active2);
    ui.p2Reserve.textContent = formatSlot(reserve2);
    ui.p2Score.textContent = String(p2.score).padStart(5, '0');
    renderHearts(ui.p2Lives, p2.lives);
    const dashPct = Math.max(0, Math.min(1, 1 - p2.dashCd / PLAYER_DASH_COOLDOWN));
    ui.p2Dash.style.width = `${Math.round(dashPct * 100)}%`;
  }

  ui.stageLabel.textContent = engine.sectorName;
  if (engine.boss && !engine.boss.dead) {
    ui.bossBarWrap.classList.remove('hidden');
    ui.bossFill.style.width = `${Math.max(0, (engine.boss.hp / engine.boss.maxHp) * 100)}%`;
  } else {
    ui.bossBarWrap.classList.add('hidden');
  }
}

// Button bindings
$('btnSolo').addEventListener('click', () => startMatch('solo'));
$('btnLocalCoop').addEventListener('click', () => startMatch('local'));
$('btnOnlineCoop').addEventListener('click', () => {
  sfx.unlock();
  resetLobbyView();
  screen = 'lobby';
  setOverlayVisibility();
});

$('btnLobbyBack').addEventListener('click', () => openMenu());
$('btnLeaveRoom').addEventListener('click', () => {
  net.leaveRoom();
  resetLobbyView();
});

$('btnCreateRoom').addEventListener('click', async () => {
  ui.lobbyStatus.textContent = 'Creating squad room...';
  try {
    await net.createRoom();
  } catch (err) {
    ui.lobbyStatus.textContent = err.message;
  }
});

$('btnJoinRoom').addEventListener('click', async () => {
  const code = ui.roomCodeInput.value.trim().toUpperCase();
  if (!code) {
    ui.lobbyStatus.textContent = 'Enter a room code first.';
    return;
  }
  ui.lobbyStatus.textContent = `Joining ${code}...`;
  try {
    await net.joinRoom(code);
  } catch (err) {
    ui.lobbyStatus.textContent = err.message;
  }
});

$('btnCopyLink').addEventListener('click', async () => {
  if (!net.roomCode) return;
  const link = `${location.origin}${location.pathname}?room=${net.roomCode}`;
  try {
    await navigator.clipboard.writeText(link);
    ui.lobbyStatus.textContent = `Copied invite link: ${link}`;
  } catch {
    ui.lobbyStatus.textContent = link;
  }
});

$('btnStartOnline').addEventListener('click', () => {
  net.startGame();
});

$('touchToggleBtn').addEventListener('click', () => {
  touchEnabled = !touchEnabled;
  updateTouchControlsVisibility();
});

// Multi-touch 8-way virtual joystick & action buttons
function setupTouchControls() {
  let joyPointerId = null;

  const updateJoystick = (clientX, clientY) => {
    const rect = ui.touchJoystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    ui.touchStickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;

    const dead = rect.width * 0.14;
    input.setTouchDir(dx < -dead, dx > dead, dy < -dead, dy > dead);
  };

  const resetJoystick = () => {
    joyPointerId = null;
    ui.touchStickKnob.style.transform = 'translate(0px, 0px)';
    input.setTouchDir(false, false, false, false);
  };

  ui.touchJoystick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sfx.unlock();
    if (joyPointerId !== null) return;
    joyPointerId = e.pointerId;
    ui.touchJoystick.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });

  ui.touchJoystick.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  });

  ui.touchJoystick.addEventListener('pointerup', (e) => {
    if (e.pointerId !== joyPointerId) return;
    resetJoystick();
  });

  ui.touchJoystick.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== joyPointerId) return;
    resetJoystick();
  });

  const bindActionButton = (btn, action) => {
    const activePointers = new Set();

    const release = (e) => {
      activePointers.delete(e.pointerId);
      if (activePointers.size === 0) {
        input.setTouchAction(action, false);
        btn.classList.remove('is-pressed');
      }
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sfx.unlock();
      activePointers.add(e.pointerId);
      btn.setPointerCapture?.(e.pointerId);
      input.setTouchAction(action, true);
      btn.classList.add('is-pressed');
    });

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
  };

  bindActionButton(ui.touchShootBtn, 'shoot');
  bindActionButton(ui.touchJumpBtn, 'jump');
  bindActionButton(ui.touchDashBtn, 'dash');
  bindActionButton(ui.touchSwapBtn, 'swap');
  bindActionButton(ui.touchOverloadBtn, 'overload');
}

setupTouchControls();

$('muteBtn').addEventListener('click', () => {
  sfx.unlock();
  const muted = sfx.toggleMute();
  ui.muteBtn.textContent = muted ? 'SFX OFF' : 'SFX ON';
});

$('pauseBtn').addEventListener('click', togglePause);
$('btnResume').addEventListener('click', togglePause);
$('btnRestartPause').addEventListener('click', () => startMatch(engine.mode));
$('btnMenuPause').addEventListener('click', openMenu);

$('btnPlayAgain').addEventListener('click', () => {
  if (engine.mode === 'online_host') {
    net.restartGame();
  } else if (engine.mode === 'online_guest') {
    ui.endSummary.textContent = 'Waiting for host to restart...';
  } else {
    startMatch(engine.mode);
  }
});
$('btnEndMenu').addEventListener('click', openMenu);

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (screen === 'playing' || screen === 'paused') togglePause();
  } else if (e.code === 'KeyM') {
    sfx.unlock();
    const muted = sfx.toggleMute();
    ui.muteBtn.textContent = muted ? 'SFX OFF' : 'SFX ON';
  }
});

// Auto-fill room code from ?room=XXXX share link
const params = new URLSearchParams(location.search);
const presetRoom = params.get('room');
if (presetRoom) {
  ui.roomCodeInput.value = presetRoom.toUpperCase().slice(0, 6);
  resetLobbyView();
  screen = 'lobby';
  setOverlayVisibility();
  ui.lobbyStatus.textContent = `Room ${ui.roomCodeInput.value} ready — click JOIN to drop in!`;
}

// Main render/simulation loop
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  if (screen === 'playing') {
    if (engine.mode === 'solo') {
      engine.step(dt, input.getCombined());
    } else if (engine.mode === 'local') {
      engine.step(dt, input.getLocalP1(), input.getLocalP2());
    } else if (engine.mode === 'online_host') {
      engine.step(dt, input.getCombined(), remoteInput);
      netSyncAccum += dt;
      if (netSyncAccum >= 1 / 24) {
        netSyncAccum = 0;
        net.sendState(engine.getSnapshot());
      }
    } else if (engine.mode === 'online_guest') {
      engine.step(dt);
      netSyncAccum += dt;
      if (netSyncAccum >= 1 / 30) {
        netSyncAccum = 0;
        net.sendInput(input.getCombined());
      }
    }
    updateHud();
  } else if (screen === 'title') {
    // Live animated comic jungle backdrop behind title panel
    engine.time += dt;
    engine.cameraX = 140 + Math.sin(engine.time * 0.12) * 90;
  }

  renderer.render(engine);
  requestAnimationFrame(frame);
}

setOverlayVisibility();
requestAnimationFrame(frame);
