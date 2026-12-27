import { useEffect, useRef } from 'react';
import { ARCADE_KEYS, isKey, shouldIgnoreKey } from '../arcade';

export type HoldemKeyHandlers = {
  /** A dialog is open: Enter confirms, Esc cancels; nothing else. */
  dialog: boolean;
  onDialogConfirm(): void;
  onDialogCancel(): void;
  /** Enter / Space outside the table: start, resume, next. */
  onPrimary(): void;
  onFold(): void;
  onCheckCall(): void;
  onFocusRaise(): void;
  onNudge(steps: number): void;
  onAllIn(): void;
  onConfirm(): void;
  onTogglePause(): void;
  /** True while an overlay card (pause, abandon confirm, result) is shown. */
  overlayUp?(): boolean;
};

/**
 * Whether Enter / Space belong to the focused button rather than to the game. While an overlay card is shown, a
 * button outside it that took focus from a pointer press (`clickFocused`) gives the keys up to the card, so the
 * card's shortcut works and the key does not re-click that button. A button reached with the keyboard, or one
 * inside the card, keeps them; a control of the locked board (a square, a cell, a pile) never does.
 * (`:focus-visible` cannot tell: Chrome turns it on with the key press itself.)
 */
function keyStaysOnButton(target: EventTarget | null, overlayUp: boolean, clickFocused: EventTarget | null): boolean {
  // A disabled button answers nothing.
  if ((target as HTMLElement | null)?.tagName !== 'BUTTON' || (target as HTMLButtonElement).disabled) return false;
  if (!overlayUp) return true;
  const el = target as HTMLElement;
  if (el.closest('.arc-overlay')) return true;
  // A control of the (locked) board never answers while a card is up, even with keyboard focus: the card takes it.
  if (el.closest('.arc-game__board')) return false;
  return target !== clickFocused;
}

/** One window listener for the game's hotkeys (handlers through a ref; ignores typing and modifiers). */
export function useHoldemKeys(h: HoldemKeyHandlers): void {
  const ref = useRef(h);
  ref.current = h;
  useEffect(() => {
    // The element a pointer press focused (a clicked button); a key press or keyboard focus clears it.
    let pressing = false;
    let clickFocused: EventTarget | null = null;
    const onPointerDown = (e: PointerEvent) => {
      pressing = true;
      // A press on the control that already has focus fires no focusin: it is click-focused from now on.
      const active = document.activeElement;
      if (active && active !== document.body && e.target instanceof Node && active.contains(e.target)) clickFocused = active;
    };
    const onFocusIn = (e: FocusEvent) => {
      clickFocused = pressing ? e.target : null;
      pressing = false;
    };
    const onKey = (e: KeyboardEvent) => {
      pressing = false;
      if (shouldIgnoreKey(e)) return;
      const k = ref.current;
      const onButton = keyStaysOnButton(e.target, k.overlayUp?.() ?? false, clickFocused);
      // A click-focused button gives the key up: drop its focus so the key's release cannot click it as well.
      const release = () => {
        if (e.target === clickFocused && (e.target as HTMLElement | null)?.tagName === 'BUTTON') (e.target as HTMLElement).blur();
      };
      if (k.dialog) {
        if (e.key === 'Escape') {
          e.preventDefault();
          k.onDialogCancel();
        } else if (e.key === 'Enter' && !onButton) {
          e.preventDefault();
          release();
          k.onDialogConfirm();
        }
        return;
      }
      if (isKey(e, ARCADE_KEYS.pause)) {
        e.preventDefault();
        k.onTogglePause();
        return;
      }
      switch (e.key) {
        case 'f':
        case 'F':
          k.onFold();
          break;
        case 'c':
        case 'C':
          k.onCheckCall();
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          k.onFocusRaise();
          break;
        case 'a':
        case 'A':
          k.onAllIn();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          k.onNudge(-1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          k.onNudge(1);
          break;
        case 'Enter':
          // A focused button handles Enter natively (one click).
          if (onButton) return;
          e.preventDefault();
          release();
          k.onConfirm();
          break;
        case ' ':
          if (onButton) return;
          e.preventDefault();
          release();
          k.onPrimary();
          break;
        default:
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('focusin', onFocusIn, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('focusin', onFocusIn, true);
    };
  }, []);
}
