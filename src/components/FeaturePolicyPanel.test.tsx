// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { FeaturePolicyPanel } from './FeaturePolicyPanel';
import { PermissionPanel } from './PermissionPanel';
import { Route as KeyboardRoute } from '#/routes/navigator[.]keyboard';
import { selectResultAction } from '#/test/selectResultAction';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'featurePolicy');
  Reflect.deleteProperty(document, 'permissionsPolicy');
});

const setPolicy = (api: 'featurePolicy' | 'permissionsPolicy', value: Partial<FeaturePolicy>) => {
  Object.defineProperty(document, api, { configurable: true, value });
};

it('keeps a false result visible beside a failed permission query and re-evaluates only the selected API', async () => {
  const query = vi.fn().mockRejectedValue(new TypeError('Unknown permission'));
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { permissions: { query }, clipboard: { writeText } });
  const allowsFeature = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
  const other = vi.fn();
  setPolicy('featurePolicy', { allowsFeature, features: () => ['fullscreen'] });
  setPolicy('permissionsPolicy', { allowsFeature: other });

  await act(async () => {
    render(<StrictMode><PermissionPanel id="permission" name="fullscreen" /></StrictMode>);
  });
  expect(screen.getByTitle('Permission query failed')).toBeTruthy();
  const summary = screen.getByTitle('Blocked by Permissions Policy').closest('summary')!;
  expect(summary.querySelector('code')?.textContent).toBe('document.featurePolicy.allowsFeature("fullscreen")');
  const panel = summary.closest('details')!;
  expect(panel.open).toBe(false);
  expect(allowsFeature).toHaveBeenCalledExactlyOnceWith('fullscreen');

  fireEvent.click(summary);
  await within(panel).findByText('false');
  expect(panel.textContent).toContain('false // Possibly disabled by an ad blocker');
  await selectResultAction('Copy to clipboard', within(panel));
  expect(writeText).toHaveBeenCalledExactlyOnceWith('false');
  fireEvent.click(within(panel).getByRole('button', { name: 'Re-evaluate' }));
  expect(await within(panel).findByText('true')).toBeTruthy();
  expect(panel.textContent).not.toContain('ad blocker');
  expect(screen.getByTitle('Allowed by Permissions Policy')).toBeTruthy();
  expect(allowsFeature).toHaveBeenCalledTimes(2);
  expect(query).toHaveBeenCalledTimes(1);
  expect(other).not.toHaveBeenCalled();
});

it('uses the available policy spelling and checks the keyboard map independently of keyboard lock', async () => {
  const query = vi.fn().mockRejectedValue(new TypeError('Unknown permission'));
  vi.stubGlobal('navigator', { permissions: { query } });
  const allowsFeature = vi.fn().mockReturnValue(true);
  setPolicy('permissionsPolicy', { allowsFeature });
  const Keyboard = KeyboardRoute.options.component!;
  await act(async () => { render(<Keyboard />); });
  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'keyboard-lock' });
  expect(allowsFeature).toHaveBeenCalledExactlyOnceWith('keyboard-map');
  expect(document.body.textContent).toContain('document.permissionsPolicy.allowsFeature("keyboard-map")');
});

it('does not present unrecognized policy names as blocked', async () => {
  const allowsFeature = vi.fn().mockReturnValue(false);
  setPolicy('featurePolicy', { features: () => ['camera'], allowsFeature });
  await act(async () => { render(<FeaturePolicyPanel id="policy" name="notifications" />); });
  expect(document.querySelector('details')).toBeNull();
  expect(allowsFeature).not.toHaveBeenCalled();
});

it.each([
  { reason: 'throws', call: () => { throw new TypeError('Unavailable'); } },
  { reason: 'returns undefined', call: () => undefined },
  { reason: 'returns a truthy non-boolean', call: () => 'false' },
])('omits the panel when the selected method $reason', async ({ call }) => {
  const other = vi.fn().mockReturnValue(true);
  setPolicy('featurePolicy', { allowsFeature: vi.fn().mockImplementation(call) });
  setPolicy('permissionsPolicy', { allowsFeature: other });
  await act(async () => { render(<FeaturePolicyPanel id="policy" name="idle-detection" />); });
  expect(document.querySelector('details, [role=alert]')).toBeNull();
  expect(other).not.toHaveBeenCalled();
});
