// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/sensors';
import { createSensor, type SensorOptions } from '#/sensors';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/sensors' }),
}));

const Sensors = Route.options.component!;

class TestSensor extends EventTarget {
  activated = false;
  hasReading = false;
  x: number | null = null;
  start = vi.fn();
  stop = vi.fn(() => {
    this.activated = false;
    this.hasReading = false;
    this.x = null;
  });

  read(x: number) {
    if (!this.activated) {
      this.activated = true;
      this.dispatchEvent(new Event('activate'));
    }
    this.hasReading = true;
    this.x = x;
    this.dispatchEvent(new Event('reading'));
  }
}

const setup = async (sensor = new TestSensor()) => {
  const query = vi.fn().mockResolvedValue(Object.assign(new EventTarget(), { state: 'granted' }));
  vi.stubGlobal('navigator', { permissions: { query } });
  const construct = vi.fn();
  vi.stubGlobal('Accelerometer', class {
    constructor(...args: [SensorOptions?]) {
      construct(...args);
      return sensor;
    }
  });
  const view = await act(async () => render(<Sensors />));
  return { ...view, construct, sensor, query };
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const callPanel = (button: string) => {
  const panel = screen.getByRole('button', { name: button }).closest<HTMLElement>('.MuiPaper-root');
  if (!panel) throw new Error(`Missing panel for ${button}`);
  return within(panel);
};

const choose = async (label: string, text: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: new RegExp('^' + label) }));
  const option = screen.getAllByRole('option').find((item) => item.textContent?.startsWith(text));
  if (!option) throw new Error(`No ${text} option`);
  await act(async () => { fireEvent.click(option); });
};

it('separates construction from starting, shows live values, and restarts the same sensor', async () => {
  const { sensor, construct, container, unmount } = await setup();
  expect(construct).not.toHaveBeenCalled();
  expect(container.textContent).toContain('const sensor = new Accelerometer()');
  click('new Accelerometer()');
  expect(construct).toHaveBeenCalledExactlyOnceWith();
  expect(sensor.start).not.toHaveBeenCalled();
  expect(container.textContent).toContain('sensor.addEventListener("reading", onReading)');
  expect(container.textContent).toContain('sensor.xnull');

  click('start()');
  expect(sensor.start).toHaveBeenCalledTimes(1);
  expect(callPanel('start()').getByText('undefined')).toBeTruthy();
  expect(screen.getByRole('status').textContent).toContain('Waiting for an activate');
  act(() => sensor.read(4.5));
  expect(container.textContent).toContain('sensor.x4.5 // m/s²');
  expect(screen.getByRole('heading', { name: 'onActivate(event)' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'onReading(event)' })).toBeTruthy();
  act(() => sensor.read(7.25));
  expect(container.textContent).toContain('sensor.x7.25 // m/s²');
  expect(screen.queryByText('4.5')).toBeNull();

  click('stop()');
  expect(sensor.stop).toHaveBeenCalledTimes(1);
  expect(container.textContent).toContain('sensor.xnull');
  click('start()');
  expect(sensor.start).toHaveBeenCalledTimes(2);
  expect(construct).toHaveBeenCalledTimes(1);
  unmount();
  expect(sensor.stop).toHaveBeenCalledTimes(2);
});

it('passes exactly the displayed options and retires the previous instance when edited', async () => {
  const { sensor, construct, container } = await setup();
  const frequency = screen.getByRole('spinbutton', { name: 'frequency' });
  fireEvent.change(frequency, { target: { value: '0' } });
  await choose('referenceFrame', '"screen"');
  expect(container.textContent).toContain('const sensor = new Accelerometer({\n  frequency: 0,\n  referenceFrame: "screen",\n})');
  click('new Accelerometer(…)');
  expect(construct).toHaveBeenCalledExactlyOnceWith({ frequency: 0, referenceFrame: 'screen' });
  click('start()');
  fireEvent.change(frequency, { target: { value: '' } });
  expect(sensor.stop).toHaveBeenCalledTimes(1);
  act(() => sensor.read(8));
  expect(screen.queryByRole('heading', { name: 'onReading(event)' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'start()' })).toBeNull();
  await choose('referenceFrame', 'undefined');
  click('new Accelerometer()');
  expect(construct).toHaveBeenLastCalledWith();
});

it('distinguishes native construction and start exceptions from asynchronous sensor errors', async () => {
  const { construct, sensor } = await setup();
  construct.mockImplementationOnce(() => { throw new DOMException('blocked', 'SecurityError'); });
  click('new Accelerometer()');
  expect(screen.getByRole('alert').textContent).toBe('SecurityError: blocked');
  expect(sensor.start).not.toHaveBeenCalled();

  click('new Accelerometer()');
  sensor.start.mockImplementationOnce(() => { throw new TypeError('invalid'); });
  click('start()');
  expect(screen.getByRole('alert').textContent).toBe('TypeError: invalid');
  expect(screen.queryByRole('heading', { name: 'onError(event)' })).toBeNull();

  click('start()');
  const error = new DOMException('denied', 'NotAllowedError');
  act(() => { sensor.dispatchEvent(Object.assign(new Event('error'), { error })); });
  expect(screen.getByRole('alert').textContent).toContain('NotAllowedError: denied');
  expect(screen.getByRole('heading', { name: 'onError(event)' })).toBeTruthy();
  expect(callPanel('start()').getByText('undefined')).toBeTruthy();
  expect(sensor.stop).not.toHaveBeenCalled();
  click('start()');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'onError(event)' })).toBeNull();
});

it('shows the orientation permissions, matrix mutation and native return value', async () => {
  const populateMatrix = vi.fn((matrix: Float32Array) => { matrix[0] = 0.75; });
  vi.stubGlobal('AbsoluteOrientationSensor', class extends TestSensor { populateMatrix = populateMatrix; });
  const { query, container } = await setup();
  await choose('Sensor', 'AbsoluteOrientationSensor');
  expect(query.mock.calls.map(([descriptor]) => descriptor.name)).toEqual(['accelerometer', 'gyroscope', 'magnetometer']);
  click('new AbsoluteOrientationSensor()');
  click('populateMatrix()');
  expect(populateMatrix).toHaveBeenCalledExactlyOnceWith(expect.any(Float32Array));
  expect(populateMatrix.mock.calls[0][0]).toHaveLength(16);
  expect(callPanel('populateMatrix()').getByText('undefined')).toBeTruthy();
  expect(container.textContent).toContain('0.75');
});

it('keeps missing sensors selectable and omits referenceFrame for scalar sensors', async () => {
  const { sensor, container } = await setup();
  click('new Accelerometer()');
  click('start()');
  await choose('Sensor', 'AmbientLightSensor');
  expect(sensor.stop).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('combobox', { name: /referenceFrame/ })).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  const heading = screen.getByRole('heading', { name: 'window.AmbientLightSensor' });
  expect(heading.closest('.MuiPaper-root')?.textContent).toContain('undefined');
  expect(container.querySelector('pre')?.textContent).toContain('console.log(sensor.illuminance)');
  click('new AmbientLightSensor()');
  expect(screen.getByRole('alert').textContent).toBe('ReferenceError: AmbientLightSensor is not defined');
  expect(screen.queryByRole('button', { name: 'start()' })).toBeNull();
});

it('distinguishes missing sensor globals from globals that are not constructors', () => {
  expect(() => createSensor('ProximitySensor')).toThrow(ReferenceError);
  expect(() => createSensor('ProximitySensor', { frequency: 1 })).toThrow('ProximitySensor is not defined');

  vi.stubGlobal('ProximitySensor', undefined);
  expect(() => createSensor('ProximitySensor')).toThrow(TypeError);
  expect(() => createSensor('ProximitySensor')).toThrow('ProximitySensor is not a constructor');
});
