// Unified keyboard + mobile touch input handler supporting Double Jump, Swap & Overload

export function emptyInput() {
  return {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    shoot: false,
    dash: false,
    swap: false,
    overload: false,
  };
}

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touch = emptyInput();
    this.onKeyDown = (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      this.keys.add(code);
    };
    this.onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this.onBlur = () => {
      this.keys.clear();
      this.resetTouch();
    };
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  setTouchAction(action, pressed) {
    if (action in this.touch) {
      this.touch[action] = !!pressed;
    }
  }

  setTouchDir(left, right, up, down) {
    this.touch.left = !!left;
    this.touch.right = !!right;
    this.touch.up = !!up;
    this.touch.down = !!down;
  }

  resetTouch() {
    this.touch = emptyInput();
  }

  _has(...codes) {
    for (const c of codes) {
      if (this.keys.has(c)) return true;
    }
    return false;
  }

  getLocalP1() {
    return {
      left: this._has('KeyA') || this.touch.left,
      right: this._has('KeyD') || this.touch.right,
      up: this._has('KeyW') || this.touch.up,
      down: this._has('KeyS') || this.touch.down,
      jump: this._has('KeyG', 'KeyC', 'KeyV') || this.touch.jump,
      shoot: this._has('KeyF', 'Space') || this.touch.shoot,
      dash: this._has('ShiftLeft', 'KeyH') || this.touch.dash,
      swap: this._has('KeyQ') || this.touch.swap,
      overload: this._has('KeyE') || this.touch.overload,
    };
  }

  getLocalP2() {
    return {
      left: this._has('ArrowLeft'),
      right: this._has('ArrowRight'),
      up: this._has('ArrowUp'),
      down: this._has('ArrowDown'),
      jump: this._has('KeyJ', 'Numpad2', 'Slash'),
      shoot: this._has('KeyK', 'Enter', 'Numpad1', 'Period'),
      dash: this._has('KeyL', 'ShiftRight', 'Numpad3'),
      swap: this._has('KeyU', 'Numpad4'),
      overload: this._has('KeyO', 'Numpad5'),
    };
  }

  getCombined() {
    return {
      left: this._has('KeyA', 'ArrowLeft') || this.touch.left,
      right: this._has('KeyD', 'ArrowRight') || this.touch.right,
      up: this._has('KeyW', 'ArrowUp') || this.touch.up,
      down: this._has('KeyS', 'ArrowDown') || this.touch.down,
      jump: this._has('KeyG', 'KeyC', 'KeyJ', 'Space') || this.touch.jump,
      shoot: this._has('KeyF', 'KeyK', 'Enter', 'KeyZ') || this.touch.shoot,
      dash: this._has('ShiftLeft', 'ShiftRight', 'KeyH', 'KeyL') || this.touch.dash,
      swap: this._has('KeyQ', 'KeyU') || this.touch.swap,
      overload: this._has('KeyE', 'KeyO') || this.touch.overload,
    };
  }
}
