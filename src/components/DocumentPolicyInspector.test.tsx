// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DocumentPolicyInspector } from './DocumentPolicyInspector';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(document, 'featurePolicy');
  Reflect.deleteProperty(document, 'permissionsPolicy');
});

it.each(['featurePolicy', 'permissionsPolicy'] as const)('uses document.%s and only passes a supplied origin', async (api) => {
  const allowsFeature = vi.fn().mockReturnValue(false);
  Object.defineProperty(document, api, { configurable: true, value: { allowsFeature, features: () => ['geolocation'] } });
  await act(async () => { render(<DocumentPolicyInspector api={api} />); });
  expect(document.body.textContent).toContain(`document.${api}.getAllowlistForFeature is not a function`);
  expect(document.body.textContent).toContain(`document.${api}.allowsFeature("geolocation")`);
  expect(allowsFeature).toHaveBeenCalledExactlyOnceWith('geolocation');
  expect(document.body.textContent).toContain('false // Possibly disabled by an ad blocker');

  await act(async () => {
    fireEvent.change(screen.getByLabelText('origin'), { target: { value: 'https://example.org' } });
  });
  expect(document.body.textContent).toContain(`document.${api}.allowsFeature("geolocation", "https://example.org")`);
  expect(allowsFeature).toHaveBeenLastCalledWith('geolocation', 'https://example.org');
  expect(document.body.textContent).not.toContain('ad blocker');
});

it('checks the features missing from allowedFeatures() with the API being inspected', async () => {
  const blocked = [
    'compute-pressure', 'private-state-token-issuance', 'idle-detection',
    'keyboard-map', 'unload', 'private-state-token-redemption',
  ];
  const features = vi.fn(() => ['camera', ...blocked]);
  const allowedFeatures = vi.fn(() => ['camera']);
  const allowsFeature = vi.fn((name: string) => !blocked.includes(name));
  const other = vi.fn();
  Object.defineProperty(document, 'featurePolicy', { configurable: true, value: { allowsFeature: other } });
  Object.defineProperty(document, 'permissionsPolicy', {
    configurable: true,
    value: { features, allowedFeatures, allowsFeature },
  });
  await act(async () => { render(<DocumentPolicyInspector api="permissionsPolicy" />); });

  const checks = screen.getAllByTitle('Blocked by Permissions Policy');
  expect(checks.map((icon) => icon.closest('summary')?.querySelector('code')?.textContent)).toEqual(
    blocked.map((name) => `document.permissionsPolicy.allowsFeature("${name}")`),
  );
  expect(features).toHaveBeenCalledTimes(1);
  expect(allowedFeatures).toHaveBeenCalledTimes(1);
  expect(allowsFeature).not.toHaveBeenCalledWith('camera');
  expect(other).not.toHaveBeenCalled();
});
