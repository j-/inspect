// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/Element[.]requestPointerLock()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/Element.requestPointerLock()' }),
}));

const Inspector = Route.options.component!;

const setup = async () => {
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'prompt' }));
  vi.stubGlobal('navigator', { permissions: { query } });
  const request = vi.fn<(...args: [PointerLockOptions?]) => Promise<void> | void>();
  const exit = vi.fn();
  const current = vi.fn<() => Element | null>(() => null);
  Object.defineProperties(document, {
    exitPointerLock: { configurable: true, value: exit },
    pointerLockElement: { configurable: true, get: current },
  });
  const view = await act(async () => render(<Inspector />));
  const target = screen.getByRole('button', { name: 'Pointer lock target' });
  Object.assign(target, { requestPointerLock: request });
  const change = (element: Element | null) => {
    current.mockReturnValue(element);
    fireEvent(document, new Event('pointerlockchange'));
  };
  return { ...view, request, exit, current, target, change, query };
};

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, 'pointerLockElement');
  Reflect.deleteProperty(document, 'exitPointerLock');
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const click = (label: string) => fireEvent.click(screen.getByText(label, { selector: 'button' }));
const select = (value: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name: value }));
};

it('omits unset options, preserves explicit booleans and shows the native promise outcome', async () => {
  const { container, request, query, target } = await setup();
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'pointer-lock' });
  expect(request).not.toHaveBeenCalled();
  expect(container.textContent).toContain('element.requestPointerLock()');
  let resolve!: () => void;
  request.mockReturnValueOnce(new Promise<void>((finish) => { resolve = finish; }));
  click('requestPointerLock()');
  expect(request).toHaveBeenCalledExactlyOnceWith();
  expect(container.textContent).toContain('Promise(pending)');
  await act(async () => resolve());
  expect(container.textContent).toContain('Promise(fulfilled): undefined');
  expect(target.getAttribute('aria-pressed')).toBe('false');

  for (const value of [false, true]) {
    select(String(value));
    expect(container.textContent).not.toContain('Promise(fulfilled)');
    expect(container.textContent).toContain(`element.requestPointerLock({\n  unadjustedMovement: ${value},\n})`);
    fireEvent.click(target);
    expect(request).toHaveBeenLastCalledWith({ unadjustedMovement: value });
  }
  select('undefined');
  click('requestPointerLock()');
  expect(request).toHaveBeenLastCalledWith();
});

it('follows document events for legacy void requests, grid clicks and browser-initiated releases', async () => {
  const { container, request, exit, target, change } = await setup();
  fireEvent.click(target);
  expect(request).toHaveBeenCalledOnce();
  expect(container.textContent).not.toContain('Promise(');
  expect(container.textContent).toContain('Waiting for a pointerlockchange or pointerlockerror event');
  change(target);
  expect(target.getAttribute('aria-pressed')).toBe('true');
  expect(container.textContent).toContain('document.addEventListener("pointerlockchange", onLockEvent)');
  fireEvent.click(target);
  expect(exit).toHaveBeenCalledExactlyOnceWith();
  expect(target.getAttribute('aria-pressed')).toBe('true');
  change(null);
  expect(target.getAttribute('aria-pressed')).toBe('false');
  change(target);
  change(null);
  expect(exit).toHaveBeenCalledOnce();
  click('exitPointerLock()');
  expect(exit).toHaveBeenCalledTimes(2);
});

it('keeps synchronous errors, rejections and pointerlockerror events separate', async () => {
  const { container, request, target, change } = await setup();
  request.mockRejectedValueOnce(new DOMException('Raw input unavailable', 'NotSupportedError'));
  await act(async () => { click('requestPointerLock()'); });
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Raw input unavailable');
  fireEvent(document, new Event('pointerlockerror'));
  expect(container.textContent).toContain('document.addEventListener("pointerlockerror", onLockEvent)');
  expect(container.textContent).toContain('Raw input unavailable');
  change(document.body);
  expect(target.getAttribute('aria-pressed')).toBe('false');
  Reflect.deleteProperty(target, 'requestPointerLock');
  Reflect.deleteProperty(document, 'exitPointerLock');
  click('requestPointerLock()');
  click('exitPointerLock()');
  expect(container.textContent).not.toContain('Promise(rejected)');
  expect(container.textContent).toContain('element.requestPointerLock is not a function');
  expect(container.textContent).toContain('document.exitPointerLock is not a function');
});

it('applies every movement delta while displaying the latest native coordinates', async () => {
  const { container, target, change } = await setup();
  Object.defineProperties(target, { clientWidth: { value: 100 }, clientHeight: { value: 80 } });
  change(target);
  vi.useFakeTimers();
  const move = (movementX: number, movementY: number) => {
    const event = new MouseEvent('mousemove', { clientX: 12, clientY: 34 });
    Object.defineProperties(event, { movementX: { value: movementX }, movementY: { value: movementY } });
    fireEvent(target, event);
  };
  move(53, 2);
  move(-5, 7);
  act(() => vi.advanceTimersToNextFrame());
  expect(container.textContent).toContain('movementX -5');
  expect(container.textContent).toContain('movementY 7');
  expect(container.textContent).toContain('clientX 12');
  expect(container.textContent).toContain('clientY 34');
  const dot = target.querySelector('span')!;
  expect(dot.style.left).toBe('98px');
  expect(dot.style.top).toBe('49px');
});

it.each([true, false])('releases only its own lock on unmount (owns lock: %s)', async (ownsLock) => {
  const { unmount, exit, target, change, current } = await setup();
  change(ownsLock ? target : document.body);
  unmount();
  expect(exit).toHaveBeenCalledTimes(ownsLock ? 1 : 0);
  current.mockClear();
  change(null);
  expect(current).not.toHaveBeenCalled();
});
