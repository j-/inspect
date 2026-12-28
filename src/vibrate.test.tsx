// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/navigator[.]vibrate()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/navigator.vibrate()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  const vibrate = vi.fn<(pattern: VibratePattern) => boolean>().mockReturnValue(true);
  const userActivation = { hasBeenActive: false };
  vi.stubGlobal('navigator', { userActivation, vibrate: (pattern: VibratePattern) => vibrate(pattern) });
  const view = await act(async () => render(<Inspector />));
  return { ...view, vibrate, userActivation };
};

const click = (name: string) => fireEvent.click(screen.getByText(name, { selector: 'button' }));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const select = (name: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(screen.getByRole('option', { name }));
};

it('previews alternating timings without vibrating until asked and clears the result on edits', async () => {
  const { container, vibrate, unmount } = await setup();
  change('Pause 1 (ms)', '75');
  click('Add pause');
  click('Add vibration');
  change('Vibrate 3 (ms)', '0');
  expect(container.textContent).toContain('navigator.vibrate([200, 75, 200, 100, 0])');
  expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Vibrate 200 ms, Pause 75 ms, Vibrate 200 ms, Pause 100 ms, Vibrate 0 ms');
  expect(vibrate).not.toHaveBeenCalled();
  click('vibrate()');
  expect(vibrate).toHaveBeenCalledExactlyOnceWith([200, 75, 200, 100, 0]);
  expect(screen.getByText('true', { selector: 'span' })).toBeTruthy();
  click('Remove last');
  expect(screen.queryByText('true', { selector: 'span' })).toBeNull();
  expect(vibrate).toHaveBeenCalledOnce();
  unmount();
  expect(vibrate).toHaveBeenLastCalledWith(0);
});

it('retains separate inputs and reports a native false without retrying or cancelling', async () => {
  const { vibrate, container, userActivation, unmount } = await setup();
  userActivation.hasBeenActive = true;
  fireEvent.keyDown(window, { key: 'Enter' });
  expect(screen.queryByText('false')).toBeNull();
  vibrate.mockReturnValue(false);
  select('number');
  change('duration (ms)', '125');
  expect(container.textContent).toContain('navigator.vibrate(125)');
  click('vibrate()');
  expect(vibrate).toHaveBeenCalledExactlyOnceWith(125);
  expect(screen.getByText('false')).toBeTruthy();
  select('number[]');
  expect(container.textContent).toContain('navigator.vibrate([200, 100, 200])');
  select('number');
  expect(container.textContent).toContain('navigator.vibrate(125)');
  unmount();
  expect(vibrate).toHaveBeenCalledOnce();
});

it('passes cancellation arguments unchanged and does not cancel twice on unmount', async () => {
  const { vibrate, container, unmount } = await setup();
  click('vibrate()');
  click('vibrate(0)');
  expect(vibrate).toHaveBeenLastCalledWith(0);
  for (let i = 0; i < 3; i++) click('Remove last');
  expect(container.textContent).toContain('navigator.vibrate([])');
  click('vibrate()');
  click('Add vibration');
  change('Vibrate 1 (ms)', '0');
  click('vibrate()');
  unmount();
  expect(vibrate.mock.calls).toEqual([[[200, 100, 200]], [0], [[]], [[0]]]);
});

it('keeps both calls available when the API is absent and displays the native errors', async () => {
  vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } });
  await act(async () => { render(<Inspector />); });
  expect(screen.getByText('undefined')).toBeTruthy();
  click('vibrate()');
  click('vibrate(0)');
  expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual(
    Array(2).fill('TypeError: navigator.vibrate is not a function'),
  );
});
