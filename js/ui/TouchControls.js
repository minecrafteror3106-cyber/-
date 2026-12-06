// Multi-Touch Mobile Controls (Standoff 2 Button Layout) + Desktop Keyboard/Mouse Support

export class TouchControls {
  constructor({ rootEl, canvasEl, getSettings, callbacks = {} }) {
    this.rootEl = rootEl;
    this.canvasEl = canvasEl;
    this.getSettings = getSettings;
    this.callbacks = callbacks;

    // Continuous state read each frame
    this.moveForward = 0;
    this.moveRight = 0;
    this.lookDeltaYaw = 0;
    this.lookDeltaPitch = 0;

    this.fireRightDown = false;
    this.fireLeftDown = false;
    this.mouseFireDown = false;
    this.heavyKnifePulse = false;
    this.jumpDown = false;
    this.crouchToggled = false;
    this.crouchHeld = false;
    this.plantDefuseHeld = false;

    // Pointer tracking IDs for simultaneous multi-touch (2/3/4-finger claw!)
    this.joyPointerId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.joyMaxRadius = 54;

    this.lookPointers = new Map(); // pointerId -> { lastX, lastY }
    this.keys = new Set();

    this.bindJoystick();
    this.bindLookAndFire();
    this.bindActionButtons();
    this.bindDesktopControls();
  }

  vibrate(ms = 8) {
    try {
      if (navigator.vibrate) navigator.vibrate(ms);
    } catch (_) {}
  }

  resetState() {
    this.moveForward = 0;
    this.moveRight = 0;
    this.lookDeltaYaw = 0;
    this.lookDeltaPitch = 0;
    this.fireRightDown = false;
    this.fireLeftDown = false;
    this.mouseFireDown = false;
    this.heavyKnifePulse = false;
    this.jumpDown = false;
    this.crouchHeld = false;
    this.plantDefuseHeld = false;
    this.joyPointerId = null;
    this.lookPointers.clear();
    this.keys.clear();
    this.resetJoystickVisual();
    this.updateActiveClasses();
  }

  bindJoystick() {
    const zone = this.rootEl.querySelector('#joystick-zone');
    const base = this.rootEl.querySelector('#joystick-base');
    const knob = this.rootEl.querySelector('#joystick-knob');
    if (!zone || !base || !knob) return;

    const updateStick = (clientX, clientY) => {
      const dx = clientX - this.joyOrigin.x;
      const dy = clientY - this.joyOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, this.joyMaxRadius);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;

      knob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;

      const normX = kx / this.joyMaxRadius;
      const normY = ky / this.joyMaxRadius;
      const deadzone = 0.1;
      this.moveRight = Math.abs(normX) > deadzone ? normX : 0;
      this.moveForward = Math.abs(normY) > deadzone ? -normY : 0;
    };

    zone.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onAnyGesture?.();
      this.joyPointerId = e.pointerId;
      zone.setPointerCapture?.(e.pointerId);

      const rect = base.getBoundingClientRect();
      this.joyOrigin = {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5
      };
      this.joyMaxRadius = Math.max(38, rect.width * 0.42);
      base.classList.add('active');
      updateStick(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    const endJoy = (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.moveForward = 0;
      this.moveRight = 0;
      this.resetJoystickVisual();
    };
    zone.addEventListener('pointerup', endJoy);
    zone.addEventListener('pointercancel', endJoy);
  }

  resetJoystickVisual() {
    const base = this.rootEl.querySelector('#joystick-base');
    const knob = this.rootEl.querySelector('#joystick-knob');
    if (base) base.classList.remove('active');
    if (knob) knob.style.transform = 'translate(-50%, -50%)';
  }

  bindLookAndFire() {
    const lookZone = this.rootEl.querySelector('#look-zone');
    const fireRight = this.rootEl.querySelector('#btn-fire-right');
    const fireLeft = this.rootEl.querySelector('#btn-fire-left');

    const startLookTrack = (e, el) => {
      this.lookPointers.set(e.pointerId, { lastX: e.clientX, lastY: e.clientY });
      el.setPointerCapture?.(e.pointerId);
    };

    const moveLookTrack = (e) => {
      const st = this.lookPointers.get(e.pointerId);
      if (!st) return;
      const dx = e.clientX - st.lastX;
      const dy = e.clientY - st.lastY;
      st.lastX = e.clientX;
      st.lastY = e.clientY;

      const cfg = this.getSettings();
      const sens = 0.0046 * (cfg.sensitivity || 1.0);
      this.lookDeltaYaw -= dx * sens;
      this.lookDeltaPitch -= dy * sens;
    };

    const stopLookTrack = (e) => {
      this.lookPointers.delete(e.pointerId);
    };

    if (lookZone) {
      lookZone.addEventListener('pointerdown', (e) => {
        // On desktop mouse click on lookZone, optionally engage pointer lock
        if (e.pointerType === 'mouse' && e.button === 0) {
          this.callbacks.onAnyGesture?.();
          if (document.pointerLockElement !== this.canvasEl && this.canvasEl.requestPointerLock) {
            this.canvasEl.requestPointerLock?.();
          }
          return;
        }
        e.preventDefault();
        this.callbacks.onAnyGesture?.();
        startLookTrack(e, lookZone);
      });
      lookZone.addEventListener('pointermove', moveLookTrack);
      lookZone.addEventListener('pointerup', stopLookTrack);
      lookZone.addEventListener('pointercancel', stopLookTrack);
    }

    // Right Fire Button: fires AND lets thumb drag to aim/control recoil simultaneously!
    if (fireRight) {
      let fireRightPointer = null;
      fireRight.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onAnyGesture?.();
        this.vibrate(10);
        fireRightPointer = e.pointerId;
        this.fireRightDown = true;
        fireRight.classList.add('pressed');
        startLookTrack(e, fireRight);
      });
      fireRight.addEventListener('pointermove', (e) => {
        if (e.pointerId === fireRightPointer) moveLookTrack(e);
      });
      const releaseRight = (e) => {
        if (e.pointerId !== fireRightPointer) return;
        fireRightPointer = null;
        this.fireRightDown = false;
        fireRight.classList.remove('pressed');
        stopLookTrack(e);
      };
      fireRight.addEventListener('pointerup', releaseRight);
      fireRight.addEventListener('pointercancel', releaseRight);
    }

    // Left Claw Fire Button (pure trigger without camera drag)
    if (fireLeft) {
      let fireLeftPointer = null;
      fireLeft.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onAnyGesture?.();
        this.vibrate(10);
        fireLeftPointer = e.pointerId;
        this.fireLeftDown = true;
        fireLeft.classList.add('pressed');
        fireLeft.setPointerCapture?.(e.pointerId);
      });
      const releaseLeft = (e) => {
        if (e.pointerId !== fireLeftPointer) return;
        fireLeftPointer = null;
        this.fireLeftDown = false;
        fireLeft.classList.remove('pressed');
      };
      fireLeft.addEventListener('pointerup', releaseLeft);
      fireLeft.addEventListener('pointercancel', releaseLeft);
    }
  }

  bindActionButtons() {
    const bindTap = (selector, handler) => {
      const el = this.rootEl.querySelector(selector);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onAnyGesture?.();
        this.vibrate(8);
        el.classList.add('pressed');
        handler(e);
      });
      const clear = () => el.classList.remove('pressed');
      el.addEventListener('pointerup', clear);
      el.addEventListener('pointercancel', clear);
      el.addEventListener('pointerleave', clear);
    };

    const bindHold = (selector, onChange) => {
      const el = this.rootEl.querySelector(selector);
      if (!el) return;
      let pid = null;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onAnyGesture?.();
        this.vibrate(8);
        pid = e.pointerId;
        el.setPointerCapture?.(e.pointerId);
        el.classList.add('pressed');
        onChange(true);
      });
      const up = (e) => {
        if (pid !== null && e.pointerId !== pid) return;
        pid = null;
        el.classList.remove('pressed');
        onChange(false);
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };

    // Scope / Secondary Knife Stab
    bindTap('#btn-scope', () => {
      const handledScope = this.callbacks.onScopeOrAlt?.();
      if (!handledScope) {
        this.heavyKnifePulse = true;
      }
    });

    // Jump
    bindHold('#btn-jump', (down) => {
      this.jumpDown = down;
    });

    // Crouch (supports Toggle or Hold)
    const crouchBtn = this.rootEl.querySelector('#btn-crouch');
    if (crouchBtn) {
      let crouchPid = null;
      crouchBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.callbacks.onAnyGesture?.();
        this.vibrate(8);
        const cfg = this.getSettings();
        if (cfg.crouchToggle) {
          this.crouchToggled = !this.crouchToggled;
          this.updateActiveClasses();
        } else {
          crouchPid = e.pointerId;
          crouchBtn.setPointerCapture?.(e.pointerId);
          this.crouchHeld = true;
          this.updateActiveClasses();
        }
      });
      const upCrouch = (e) => {
        if (crouchPid !== null && e.pointerId === crouchPid) {
          crouchPid = null;
          this.crouchHeld = false;
          this.updateActiveClasses();
        }
      };
      crouchBtn.addEventListener('pointerup', upCrouch);
      crouchBtn.addEventListener('pointercancel', upCrouch);
    }

    // Reload, Inspect, Drop, Buy Shop, Scoreboard, Pause, Fullscreen
    bindTap('#btn-reload', () => this.callbacks.onReload?.());
    bindTap('#btn-inspect', () => this.callbacks.onInspect?.());
    bindTap('#btn-drop', () => this.callbacks.onDrop?.());
    bindTap('#btn-shop', () => this.callbacks.onToggleShop?.());
    bindTap('#hud-top-score', () => this.callbacks.onToggleScoreboard?.());
    bindTap('#btn-pause', () => this.callbacks.onPause?.());
    bindTap('#btn-fullscreen', () => this.callbacks.onToggleFullscreen?.());

    // Contextual Plant / Defuse C4 Hold Button
    bindHold('#btn-c4-action', (down) => {
      this.plantDefuseHeld = down;
    });

    // Weapon Quick-Switch Slot Cards (1..5)
    for (let slot = 1; slot <= 5; slot++) {
      bindTap(`#slot-${slot}`, () => this.callbacks.onSelectSlot?.(slot));
    }
  }

  bindDesktopControls() {
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      const code = e.code;
      this.keys.add(code);

      if (code === 'Digit1') this.callbacks.onSelectSlot?.(1);
      else if (code === 'Digit2') this.callbacks.onSelectSlot?.(2);
      else if (code === 'Digit3') this.callbacks.onSelectSlot?.(3);
      else if (code === 'Digit4') this.callbacks.onSelectSlot?.(4);
      else if (code === 'Digit5') this.callbacks.onSelectSlot?.(5);
      else if (code === 'KeyR') this.callbacks.onReload?.();
      else if (code === 'KeyF') this.callbacks.onInspect?.();
      else if (code === 'KeyG') this.callbacks.onDrop?.();
      else if (code === 'KeyB') this.callbacks.onToggleShop?.();
      else if (code === 'KeyC') {
        this.crouchToggled = !this.crouchToggled;
        this.updateActiveClasses();
      } else if (code === 'Tab') {
        e.preventDefault();
        this.callbacks.onToggleScoreboard?.(true);
      } else if (code === 'KeyP' || code === 'Escape') {
        this.callbacks.onPause?.();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Tab') {
        this.callbacks.onToggleScoreboard?.(false);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvasEl) {
        const cfg = this.getSettings();
        const sens = 0.0022 * (cfg.sensitivity || 1.0);
        this.lookDeltaYaw -= e.movementX * sens;
        this.lookDeltaPitch -= e.movementY * sens;
      }
    });

    this.canvasEl.addEventListener('mousedown', (e) => {
      this.callbacks.onAnyGesture?.();
      if (document.pointerLockElement !== this.canvasEl) {
        this.canvasEl.requestPointerLock?.();
        return;
      }
      if (e.button === 0) {
        this.mouseFireDown = true;
      } else if (e.button === 2) {
        const handled = this.callbacks.onScopeOrAlt?.();
        if (!handled) this.heavyKnifePulse = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFireDown = false;
    });

    this.canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  updateActiveClasses() {
    const crouchBtn = this.rootEl.querySelector('#btn-crouch');
    if (crouchBtn) {
      crouchBtn.classList.toggle('active', this.crouchToggled || this.crouchHeld);
    }
  }

  /**
   * Consume accumulated look deltas and sample combined Touch + Keyboard inputs
   */
  sampleFrameInput(zoomFactor = 1.0) {
    const cfg = this.getSettings();
    const zoomScale = zoomFactor > 1.05 ? (cfg.scopeSensitivity || 0.65) / zoomFactor : 1.0;

    const dYaw = this.lookDeltaYaw * zoomScale;
    const dPitch = this.lookDeltaPitch * zoomScale;
    this.lookDeltaYaw = 0;
    this.lookDeltaPitch = 0;

    let fwd = this.moveForward;
    let right = this.moveRight;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) fwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) fwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;

    fwd = Math.max(-1, Math.min(1, fwd));
    right = Math.max(-1, Math.min(1, right));

    const jump = this.jumpDown || this.keys.has('Space');
    const crouch = this.crouchToggled || this.crouchHeld || this.keys.has('ControlLeft') || this.keys.has('ShiftLeft');
    const fire = this.fireRightDown || this.fireLeftDown || this.mouseFireDown;
    const heavyKnife = this.heavyKnifePulse;
    this.heavyKnifePulse = false;

    const holdObj = this.plantDefuseHeld || this.keys.has('KeyE');

    return {
      dYaw,
      dPitch,
      forward: fwd,
      right,
      jump,
      crouch,
      fire,
      heavyKnife,
      plantHold: holdObj,
      defuseHold: holdObj
    };
  }
}
