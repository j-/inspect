// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/EyeDropper()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/EyeDropper()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('reports a missing constructor without evaluating the action', async () => {
  const { container } = await act(async () => render(<Inspector />));
  expect(container.textContent).toContain('ReferenceError: EyeDropper is not defined');
  expect(screen.queryByRole('button', { name: 'result.open()' })).toBeNull();
});

it('only opens the inspected instance on click', async () => {
  const instances: TestEyeDropper[] = [];
  class TestEyeDropper {
    constructor() { instances.push(this); }
    open = vi.fn<EyeDropper['open']>().mockResolvedValue({ sRGBHex: '#ab12cd' });
  }
  vi.stubGlobal('EyeDropper', TestEyeDropper);
  const { container } = await act(async () => render(<Inspector />));
  const [instance] = instances;
  expect(instance.open).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'result.open()' })); });
  expect(instance.open).toHaveBeenCalledExactlyOnceWith();
  expect(container.textContent).toContain('#ab12cd');
});
