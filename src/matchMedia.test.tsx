// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { mediaQueries } from '#/mediaQueries';
import { Route } from '#/routes/window[.]matchMedia()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/window.matchMedia()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const setup = async () => {
  const matchMedia = vi.fn((media: string) => Object.assign(new EventTarget(), { media, matches: false }));
  vi.stubGlobal('matchMedia', matchMedia);
  const view = await act(async () => render(<Inspector />));
  const input = screen.getByLabelText<HTMLInputElement>('query');
  const type = async (value: string) => {
    await act(async () => { fireEvent.change(input, { target: { value } }); });
  };
  return { ...view, matchMedia, input, type };
};

it('offers the editable query list while passing arbitrary text verbatim to the browser', async () => {
  const { matchMedia, input, type } = await setup();
  expect(Array.from(input.list!.options, (option) => option.value)).toEqual(mediaQueries);
  expect(matchMedia).toHaveBeenCalledExactlyOnceWith('');
  await type('(display-mode: fullscreen)');
  expect(matchMedia).toHaveBeenLastCalledWith('(display-mode: fullscreen)');
  const custom = '  screen and (width >= 600px), print  ';
  await type(custom);
  expect(matchMedia).toHaveBeenLastCalledWith(custom);
  expect(screen.getAllByRole('heading')[0].textContent).toBe('window.matchMedia("' + custom + '")');
});

it('refreshes the live MediaQueryList without reissuing the call and removes stale listeners', async () => {
  const { matchMedia, type, container, unmount } = await setup();
  const first = matchMedia.mock.results[0].value;
  const remove = vi.spyOn(first, 'removeEventListener');
  first.matches = true;
  fireEvent(first, new Event('change'));
  expect(container.textContent).toContain('matches: true');
  expect(matchMedia).toHaveBeenCalledOnce();
  await type('(color)');
  expect(remove).toHaveBeenCalledWith('change', expect.any(Function));
  expect(container.textContent).toContain('matches: false');
  const second = matchMedia.mock.results[1].value;
  const unsubscribe = vi.spyOn(second, 'removeEventListener');
  unmount();
  expect(unsubscribe).toHaveBeenCalledWith('change', expect.any(Function));
});

it('shows the latest change event only for the current MediaQueryList', async () => {
  const { matchMedia, type, container } = await setup();
  expect(screen.getAllByRole('heading')[1].textContent).toBe('mediaQueryList.addEventListener("change", onChange)');
  expect(screen.getByRole('status').textContent).toBe('Waiting for a change event.');

  const first = matchMedia.mock.results[0].value;
  const dispatch = (media: string) => fireEvent(first, Object.assign(new Event('change'), { media }));
  dispatch('first event');
  expect(screen.queryByRole('status')).toBeNull();
  expect(container.textContent).toContain('first event');
  dispatch('next event');
  expect(container.textContent).not.toContain('first event');
  expect(container.textContent).toContain('next event');
  expect(matchMedia).toHaveBeenCalledOnce();

  await type('(width >= 600px)');
  dispatch('stale event');
  expect(container.textContent).not.toContain('next event');
  expect(container.textContent).not.toContain('stale event');
  expect(screen.getByRole('status').textContent).toBe('Waiting for a change event.');
});
