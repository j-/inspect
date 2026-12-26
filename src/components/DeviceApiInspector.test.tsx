// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DeviceApiInspector } from './DeviceApiInspector';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('keeps every Bluetooth call and its independent permission query when Bluetooth is missing', async () => {
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'prompt' }));
  vi.stubGlobal('navigator', { permissions: { query } });
  await act(async () => { render(<DeviceApiInspector api="bluetooth" />); });

  expect(query).toHaveBeenCalledExactlyOnceWith({ name: 'bluetooth' });
  expect(screen.getByTitle('Permission prompt')).toBeTruthy();
  expect(screen.getByText('undefined')).toBeTruthy();
  const errors = () => screen.getAllByRole('alert').map((node) => node.textContent);
  expect(errors()).toEqual([expect.stringContaining('getAvailability'), expect.stringContaining('getDevices')]);
  fireEvent.click(screen.getByText('requestDevice()', { selector: 'button' }));
  expect(errors().at(-1)).toContain('requestDevice');
});

it('isolates a throwing USB getter and keeps device requests manual', async () => {
  const query = vi.fn().mockRejectedValue(new TypeError('Unsupported permission'));
  const read = vi.fn(() => { throw new DOMException('USB blocked', 'SecurityError'); });
  vi.stubGlobal('navigator', Object.defineProperty({ permissions: { query } }, 'usb', { get: read }));
  await act(async () => { render(<DeviceApiInspector api="usb" />); });
  expect(screen.getByTitle('Permission query failed')).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText('requestDevice()', { selector: 'button' }));
  expect(read).toHaveBeenCalledTimes(3);
  expect(screen.getAllByRole('alert').map((node) => node.textContent)).toEqual(Array(3).fill('SecurityError: USB blocked'));
});

it('keeps the device request heading and result in sync with the JSON input', async () => {
  const requestDevice = vi.fn().mockResolvedValue('old result');
  const hid = Object.assign(new EventTarget(), { getDevices: vi.fn().mockResolvedValue([]), requestDevice });
  vi.stubGlobal('navigator', { hid });
  await act(async () => { render(<DeviceApiInspector api="hid" />); });
  const request = () => fireEvent.click(screen.getByText('requestDevice()', { selector: 'button' }));
  await act(async () => { request(); });
  expect(requestDevice).toHaveBeenCalledExactlyOnceWith({ filters: [] });
  expect(document.body.textContent).toContain('old result');

  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '{"filters":[{"vendorId":0}]}' } });
  expect(document.body.textContent).not.toContain('old result');
  const heading = () => screen.getAllByRole('heading').find((node) => node.textContent?.includes('requestDevice'));
  expect(heading()?.textContent).toContain('vendorId: 0');
  await act(async () => { request(); });
  expect(requestDevice).toHaveBeenLastCalledWith({ filters: [{ vendorId: 0 }] });
  fireEvent.change(input, { target: { value: '{' } });
  expect(heading()?.textContent).toBe('navigator.hid.requestDevice(…)');
  expect(screen.queryByText('requestDevice()', { selector: 'button' })).toBeNull();
});

it('reads the live Bluetooth methods again on changes and user actions', async () => {
  const bluetooth = Object.assign(new EventTarget(), {
    getAvailability: vi.fn().mockResolvedValue(true),
    getDevices: vi.fn().mockResolvedValue([]),
    requestDevice: vi.fn(),
  });
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'prompt' }));
  vi.stubGlobal('navigator', { bluetooth, permissions: { query } });
  await act(async () => { render(<DeviceApiInspector api="bluetooth" />); });
  Reflect.deleteProperty(bluetooth, 'getAvailability');
  Reflect.deleteProperty(bluetooth, 'requestDevice');
  await act(async () => {
    bluetooth.dispatchEvent(new Event('availabilitychanged'));
    fireEvent.click(screen.getByText('requestDevice()', { selector: 'button' }));
  });
  expect(document.body.textContent).toContain('navigator.bluetooth.getAvailability is not a function');
  expect(document.body.textContent).toContain('navigator.bluetooth.requestDevice is not a function');
});

it.each(['bluetooth', 'hid', 'usb'] as const)('preserves navigator.%s.getDevices in errors and retries on events', async (api) => {
  const target = Object.assign(new EventTarget(), { getAvailability: vi.fn().mockResolvedValue(true) });
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'prompt' }));
  vi.stubGlobal('navigator', { [api]: target, permissions: { query } });
  await act(async () => { render(<DeviceApiInspector api={api} />); });

  const call = `navigator.${api}.getDevices`;
  expect(screen.getByRole('alert').textContent).toBe(`TypeError: ${call} is not a function`);

  Object.assign(target, {
    getDevices(this: EventTarget) {
      if (this !== target) throw new TypeError('Illegal invocation');
      return Promise.resolve(['device']);
    },
  });
  await act(async () => {
    target.dispatchEvent(new Event(api === 'bluetooth' ? 'availabilitychanged' : 'connect'));
  });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(document.body.textContent).toContain('"device"');
});
