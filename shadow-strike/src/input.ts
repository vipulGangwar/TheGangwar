import { InputState } from './types';

export class InputController {
  private keys = new Set<string>();
  private mouseDown = false;
  private mouseX = window.innerWidth * 0.7;
  private mouseY = window.innerHeight * 0.5;
  private usingMouse = false;
  private pauseQueued = false;
  private reloadQueued = false;
  private grenadeQueued = false;
  private weaponQueued = -1;

  // Multi-touch Android state
  private touchMoveX = 0;
  private touchAimX = 1;
  private touchAimY = 0;
  private lastFacing = 1;
  private touchJump = false;
  private touchShoot = false;
  private touchCrouch = false;
  private touchSprint = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (e.code === 'Escape' || e.code === 'KeyP') this.pauseQueued = true;
      if (e.code === 'KeyR') this.reloadQueued = true;
      if (e.code === 'KeyQ') this.grenadeQueued = true;
      if (e.code === 'Digit1') this.weaponQueued = 0;
      if (e.code === 'Digit2') this.weaponQueued = 1;
      if (e.code === 'Digit3') this.weaponQueued = 2;
      if (e.code === 'Digit4') this.weaponQueued = 3;
      if (e.code === 'Digit5') this.weaponQueued = 4;
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.mouseX = e.clientX;
    this.mouseY = e.clientY;
    this.usingMouse = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, .overlay, .touch-controls')) return;
      this.mouseDown = true;
      this.usingMouse = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseDown = false;
    this.touchJump = false;
    this.touchShoot = false;
    this.touchMoveX = 0;
  };

  public setTouchJoy(dx: number, dy: number): void {
    this.usingMouse = false;
    this.touchMoveX = Math.abs(dx) > 0.14 ? dx : 0;
    this.touchCrouch = dy > 0.55;
    this.touchSprint = Math.abs(dx) > 0.85;
    if (Math.hypot(dx, dy) > 0.2) {
      const len = Math.hypot(dx, dy);
      // 8-way aim; pulling straight down crouches and fires level
      const step = Math.PI / 4;
      const a = Math.round(Math.atan2(-dy / len, dx / len) / step) * step;
      this.touchAimX = Math.cos(a);
      this.touchAimY = Math.sin(a);
      if (this.touchCrouch && Math.abs(dx) < 0.4) {
        this.touchAimX = this.touchAimX < -0.1 ? -1 : this.touchAimX > 0.1 ? 1 : this.lastFacing;
        this.touchAimY = 0;
      }
      if (Math.abs(this.touchAimX) > 0.1) this.lastFacing = Math.sign(this.touchAimX);
    } else {
      this.touchAimX = this.lastFacing;
      this.touchAimY = 0;
    }
  }

  public setTouchAction(action: 'jump' | 'shoot' | 'reload' | 'grenade', pressed: boolean): void {
    if (action === 'jump') this.touchJump = pressed;
    else if (action === 'shoot') this.touchShoot = pressed;
    else if (action === 'reload' && pressed) this.reloadQueued = true;
    else if (action === 'grenade' && pressed) this.grenadeQueued = true;
  }

  public getMouseScreen(): { x: number; y: number } {
    return { x: this.mouseX, y: this.mouseY };
  }

  public sample(): InputState {
    const keyMoveX =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);

    const moveX = keyMoveX !== 0 ? keyMoveX : this.touchMoveX;
    const state: InputState = {
      moveX,
      aimX: this.touchAimX,
      aimY: this.touchAimY,
      jump: this.keys.has('Space') || this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchJump,
      crouch: this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchCrouch,
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchSprint,
      shoot: this.mouseDown || this.keys.has('KeyF') || this.touchShoot,
      reload: this.reloadQueued,
      grenade: this.grenadeQueued,
      pause: this.pauseQueued,
      weaponSelect: this.weaponQueued,
      usingMouseAim: this.usingMouse,
    };

    this.pauseQueued = false;
    this.reloadQueued = false;
    this.grenadeQueued = false;
    this.weaponQueued = -1;
    return state;
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
