// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route } from '#/routes/BarcodeDetector()';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/BarcodeDetector()' }),
}));

const Inspector = Route.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = async (name: string) => {
  await act(async () => { fireEvent.click(screen.getByRole('button', { name })); });
};

const setup = async () => {
  const getSupportedFormats = vi.fn().mockResolvedValue(['qr_code', 'ean_13']);
  const construct = vi.fn((options?: { formats?: string[] }) => {
    if (options?.formats?.length === 0) throw new TypeError('Empty formats');
  });
  const detect = vi.fn().mockResolvedValue([{ format: 'qr_code', rawValue: 'sample value' }]);
  vi.stubGlobal('BarcodeDetector', class {
    static getSupportedFormats = getSupportedFormats;
    constructor(...args: ConstructorParameters<typeof BarcodeDetector>) { construct(...args); }
    detect = detect;
  });
  const view = await act(async () => render(<Inspector />));
  return { ...view, getSupportedFormats, construct, detect };
};

it('shows native errors for the static method and constructor when the API is missing', async () => {
  await act(async () => { render(<Inspector />); });
  expect(screen.getByText('undefined')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('ReferenceError: BarcodeDetector is not defined');
  await click('new BarcodeDetector()');
  expect(screen.getAllByRole('alert')).toHaveLength(2);
});

it('queries formats on load and passes omitted, custom and empty formats exactly as shown', async () => {
  const { container, getSupportedFormats, construct, detect } = await setup();
  expect(getSupportedFormats).toHaveBeenCalledExactlyOnceWith();
  expect(construct).not.toHaveBeenCalled();
  await click('new BarcodeDetector()');
  expect(construct).toHaveBeenCalledExactlyOnceWith();
  expect(detect).not.toHaveBeenCalled();
  await click('detect()');
  expect(detect).toHaveBeenCalledExactlyOnceWith(screen.getByRole('img'));
  expect(container.textContent).toContain('sample value');

  const enabled = screen.getByRole('checkbox', { name: 'formats' });
  fireEvent.click(enabled);
  expect(container.textContent).not.toContain('sample value');
  const input = screen.getByRole('textbox', { name: 'formats' });
  fireEvent.change(input, { target: { value: 'qr_code, custom' } });
  expect(container.textContent).toContain('formats: [\n    "qr_code",\n    "custom",');
  await click('new BarcodeDetector(…)');
  expect(construct).toHaveBeenLastCalledWith({ formats: ['qr_code', 'custom'] });
  fireEvent.change(input, { target: { value: '' } });
  expect(container.textContent).toContain('formats: []');
  await click('new BarcodeDetector(…)');
  expect(construct).toHaveBeenLastCalledWith({ formats: [] });
  expect(screen.getByRole('alert').textContent).toBe('TypeError: Empty formats');
  fireEvent.click(enabled);
  expect(screen.queryByRole('alert')).toBeNull();
  await click('new BarcodeDetector()');
  expect(construct).toHaveBeenLastCalledWith();
  expect(getSupportedFormats).toHaveBeenCalledTimes(1);
});

it('ignores late detections, preserves the image across detector changes and releases its URL', async () => {
  const createObjectURL = vi.fn().mockReturnValue('blob:selected');
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = createObjectURL;
    static revokeObjectURL = revokeObjectURL;
  });
  const { container, detect, unmount } = await setup();
  await click('new BarcodeDetector()');
  let finish!: (results: unknown[]) => void;
  detect.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
  await click('detect()');
  expect(container.textContent).toContain('Promise(pending)');
  const file = new File(['data'], 'selected.png', { type: 'image/png' });
  const choose = () => fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
  choose();
  expect(createObjectURL).toHaveBeenCalledWith(file);
  await act(async () => { finish([{ rawValue: 'previous result' }]); });
  expect(container.textContent).not.toContain('previous result');
  expect(container.textContent).not.toContain('Promise(pending)');
  fireEvent.click(screen.getByRole('checkbox', { name: 'formats' }));
  await click('new BarcodeDetector(…)');
  const image = screen.getByRole('img', { name: file.name });
  expect(image.getAttribute('src')).toBe('blob:selected');
  detect.mockRejectedValueOnce(new DOMException('Image error', 'InvalidStateError'));
  await click('detect()');
  expect(detect).toHaveBeenLastCalledWith(image);
  expect(container.textContent).toContain('Promise(rejected)');
  expect(container.textContent).toContain('Image error');
  await click('Use sample');
  expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:selected');
  expect(container.textContent).not.toContain('Image error');
  choose();
  unmount();
  expect(revokeObjectURL).toHaveBeenCalledTimes(2);
});
