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
  Object.defineProperty(document, api, { configurable: true, value: { allowsFeature, features: () => [] } });
  await act(async () => { render(<DocumentPolicyInspector api={api} />); });
  expect(document.body.textContent).toContain(`document.${api}.getAllowlistForFeature is not a function`);
  expect(document.body.textContent).toContain(`document.${api}.allowsFeature("geolocation")`);
  expect(allowsFeature).toHaveBeenCalledExactlyOnceWith('geolocation');

  await act(async () => {
    fireEvent.change(screen.getByLabelText('origin'), { target: { value: 'https://example.org' } });
  });
  expect(document.body.textContent).toContain(`document.${api}.allowsFeature("geolocation", "https://example.org")`);
  expect(allowsFeature).toHaveBeenLastCalledWith('geolocation', 'https://example.org');
});
