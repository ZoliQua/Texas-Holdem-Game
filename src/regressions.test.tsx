import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldemGame } from './HoldemGame';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
/** A mouse press focuses the control (browsers focus on pointer down), then the click. */
const mouseClick = (el: HTMLElement) =>
  act(() => {
    fireEvent.pointerDown(el, { button: 0 });
    el.focus();
    fireEvent.pointerUp(el, { button: 0 });
    fireEvent.click(el);
  });
/** The key pressed while `el` has focus (the event targets it and bubbles to window). */
const keyOn = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k }));

function midGame() {
  render(<HoldemGame />);
  act(() => void fireEvent.click(screen.getByRole('button', { name: /Deal me in/ })));
  tick(3000);
  return screen.getByRole('button', { name: 'New tournament' });
}

describe('overlay shortcuts after a mouse click', () => {
  it('Enter on the abandon card confirms after a click on New tournament', () => {
    const btn = midGame();
    mouseClick(btn);
    expect(screen.getByRole('dialog', { name: 'Abandon this tournament?' })).toBeTruthy();
    keyOn(btn, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Abandon this tournament?' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'New tournament' })).toBeTruthy();
  });

  // Enter on a keyboard-focused New tournament opens the abandon card; the next Enter confirms it (no re-click).
  it('Enter confirms the abandon card opened with the keyboard from New tournament', () => {
    const btn = midGame() as HTMLButtonElement;
    // Tab reaches the button: a key press, then the focus.
    act(() => {
      fireEvent.keyDown(window, { key: 'Tab' });
      btn.focus();
    });
    // The browser turns Enter on a focused button into a click.
    act(() => {
      fireEvent.keyDown(btn, { key: 'Enter' });
      fireEvent.click(btn);
    });
    expect(screen.getByRole('dialog', { name: 'Abandon this tournament?' })).toBeTruthy();
    expect(btn.disabled).toBe(true);
    keyOn(btn, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Abandon this tournament?' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'New tournament' })).toBeTruthy();
  });
});

describe('a button that had keyboard focus and is then clicked', () => {
  it('gives Enter to the abandon card', () => {
    const btn = midGame();
    act(() => btn.focus());
    act(() => {
      fireEvent.pointerDown(btn, { button: 0 });
      fireEvent.pointerUp(btn, { button: 0 });
      fireEvent.click(btn);
    });
    expect(screen.getByRole('dialog', { name: 'Abandon this tournament?' })).toBeTruthy();
    keyOn(btn, 'Enter');
    expect(screen.queryByRole('dialog', { name: 'Abandon this tournament?' })).toBeNull();
  });
});
