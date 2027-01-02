// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createOptionSelect } from '#/components/RequestOptionField';
import { Route as ClipboardItemRoute } from '#/routes/ClipboardItem()';
import { Route as ContactsRoute } from '#/routes/navigator[.]contacts';
import { Route as GeolocationRoute } from '#/routes/navigator[.]geolocation';
import { Route as LocksRoute } from '#/routes/navigator[.]locks';
import { Route as MediaRoute } from '#/routes/navigator[.]mediaDevices[.]getUserMedia()';
import { Route as ShareRoute } from '#/routes/navigator[.]share()';
import { Route as CryptoRoute } from '#/routes/window[.]crypto';
import { Route as PictureInPictureRoute } from '#/routes/window[.]documentPictureInPicture';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

const ClipboardItemInspector = ClipboardItemRoute.options.component!;
const Contacts = ContactsRoute.options.component!;
const Crypto = CryptoRoute.options.component!;
const Geolocation = GeolocationRoute.options.component!;
const Locks = LocksRoute.options.component!;
const Media = MediaRoute.options.component!;
const Share = ShareRoute.options.component!;
const PictureInPicture = PictureInPictureRoute.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const selectOption = (name: string, literal: string) => {
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: new RegExp('^' + name) })[0]);
  const option = screen.getAllByRole('option').find((item) => item.textContent === literal);
  if (!option) throw new Error(`No ${literal} option for ${name}`);
  fireEvent.click(option);
};

const button = (name: string) => screen.getAllByText(
  (_, element) => element?.textContent === name,
  { selector: 'button' },
)[0] as HTMLButtonElement;

const click = async (name: string) => {
  await act(async () => { fireEvent.click(button(name)); });
};

const heading = (method: string) => (
  screen.getAllByRole('heading').find((element) => element.textContent?.startsWith(method))?.textContent
);

it('constructs the displayed ClipboardItem with the selected data type and optional presentation style', async () => {
  const construct = vi.fn();
  vi.stubGlobal('ClipboardItem', class {
    static supports() { return true; }
    constructor(...args: ConstructorParameters<typeof ClipboardItem>) { construct(...args); }
  });
  await act(async () => { render(<ClipboardItemInspector />); });
  const data = () => construct.mock.lastCall![0]['text/plain'];
  const constructorHeading = () => heading('const ');
  const select = async (name: string, choice: string) => {
    selectOption(name, choice);
    await act(async () => {});
  };

  expect(construct).toHaveBeenCalledExactlyOnceWith({ 'text/plain': 'Hello' });
  expect(constructorHeading()).not.toContain('presentationStyle');
  await select('items', 'Blob');
  expect(data()).toBeInstanceOf(Blob);
  expect(data().type).toBe('text/plain');
  expect(constructorHeading()).toBe([
    'const blob = new Blob(["Hello"], { type: "text/plain" })',
    'const clipboardItem = new ClipboardItem({',
    '  [blob.type]: blob,',
    '})',
  ].join('\n'));

  await select('items', 'PromiseLike<string>');
  await expect(data()).resolves.toBe('Hello');
  expect(constructorHeading()).toContain('"text/plain": Promise.resolve("Hello")');
  expect(constructorHeading()).not.toContain('const blob');
  await select('items', 'PromiseLike<Blob>');
  await expect(data()).resolves.toBeInstanceOf(Blob);
  expect(constructorHeading()).toContain('const blob = new Blob(');
  expect(constructorHeading()).toContain('[blob.type]: Promise.resolve(blob)');

  for (const presentationStyle of ['unspecified', 'inline', 'attachment']) {
    await select('presentationStyle', JSON.stringify(presentationStyle));
    expect(construct.mock.lastCall![1]).toEqual({ presentationStyle });
    expect(constructorHeading()).toContain('presentationStyle: "' + presentationStyle + '"');
  }
  await select('presentationStyle', 'undefined');
  expect(construct.mock.lastCall).toHaveLength(1);
  expect(constructorHeading()).not.toContain('presentationStyle');
});

it('writes only the current ClipboardItem on click and displays the native promise outcome', async () => {
  const instances: object[] = [];
  vi.stubGlobal('ClipboardItem', class {
    static supports() { return true; }
    constructor() { instances.push(this); }
  });
  const write = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Write denied'));
  vi.stubGlobal('navigator', { clipboard: { write } });
  await act(async () => { render(<ClipboardItemInspector />); });
  const action = 'navigator.clipboard.write([clipboardItem])';
  expect(write).not.toHaveBeenCalled();
  await click(action);
  expect(write).toHaveBeenCalledExactlyOnceWith([instances[0]]);
  expect(write.mock.calls[0][0][0]).toBe(instances[0]);
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();

  selectOption('items', 'Blob');
  await act(async () => {});
  expect(write).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Promise(fulfilled):')).toBeNull();
  await click(action);
  expect(write.mock.calls[1][0][0]).toBe(instances[1]);
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();
  expect(screen.getByText(/Write denied/)).toBeTruthy();
});

it('keeps empty strings and the literal "undefined" distinct from an omitted option', () => {
  const Choice = createOptionSelect(['', 'undefined']);
  const change = vi.fn();
  const { rerender } = render(<Choice id="choice" label="choice" value={undefined} onChange={change} />);
  selectOption('choice', '""');
  expect(change).toHaveBeenLastCalledWith('');
  rerender(<Choice id="choice" label="choice" value="" onChange={change} />);
  selectOption('choice', '"undefined"');
  expect(change).toHaveBeenLastCalledWith('undefined');
  rerender(<Choice id="choice" label="choice" value="undefined" onChange={change} />);
  selectOption('choice', 'undefined');
  expect(change).toHaveBeenLastCalledWith(undefined);
});

it('distinguishes signed zeros and matches NaN in numeric choices', () => {
  const Choice = createOptionSelect([0, -0, NaN]);
  const props = { label: 'number', onChange: vi.fn() };
  const { rerender } = render(<Choice {...props} value={0} />);
  const selected = () => screen.getByRole('combobox').textContent;
  expect(selected()).toBe('0');
  rerender(<Choice {...props} value={-0} />);
  expect(selected()).toBe('-0');
  rerender(<Choice {...props} value={NaN} />);
  expect(selected()).toBe('NaN');
});

it('clears the previous lock result, callback and status when the arguments change', async () => {
  const request = vi.fn((_name, _options, callback) => Promise.resolve(callback(null)));
  vi.stubGlobal('navigator', { locks: { request } });
  await act(async () => { render(<Locks />); });

  selectOption('ifAvailable', 'true');
  await click('request()');
  expect(request).toHaveBeenCalledExactlyOnceWith('foo', { ifAvailable: true }, expect.any(Function));
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
  expect(screen.getByText('null')).toBeTruthy();
  expect(screen.getByText('Lock unavailable')).toBeTruthy();

  selectOption('mode', '"shared"');
  expect(screen.queryByText('Promise(fulfilled):')).toBeNull();
  expect(screen.queryByText('null')).toBeNull();
  expect(screen.queryByText('Lock unavailable')).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

it('uses the two-argument lock overload by default and creates a new signal for each request', async () => {
  const request = vi.fn().mockResolvedValueOnce(undefined)
    .mockImplementation((_name, { signal }: LockOptions) => new Promise((_, reject) => {
      signal?.addEventListener('abort', () => reject(signal.reason));
    }));
  vi.stubGlobal('navigator', { locks: { request } });
  await act(async () => { render(<Locks />); });

  expect(heading('navigator.locks.request')).toBe('navigator.locks.request("foo", callback)');
  await click('request()');
  expect(request).toHaveBeenCalledExactlyOnceWith('foo', expect.any(Function));

  selectOption('mode', '"shared"');
  selectOption('steal', 'false');
  selectOption('signal', 'controller.signal');
  expect(heading('navigator.locks.request')).toBe(
    'navigator.locks.request("foo", {\n  mode: "shared",\n  steal: false,\n  signal: controller.signal,\n}, callback)',
  );
  await click('request()');
  const options = request.mock.calls[1][1];
  expect(options).toStrictEqual({ mode: 'shared', steal: false, signal: expect.any(AbortSignal) });
  await click('controller.abort()');
  expect(options.signal.aborted).toBe(true);
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();

  await click('request()');
  const next = request.mock.calls[2][1];
  expect(next.signal).not.toBe(options.signal);
  expect(next.signal.aborted).toBe(false);
  await click('controller.abort()');
});

it('keeps settlement actions available while the held lock request is pending', async () => {
  const request = vi.fn((name, callback) => callback({ name }));
  vi.stubGlobal('navigator', { locks: { request } });
  await act(async () => { render(<Locks />); });

  const reject = 'reject(new Error("Lock callback rejected"))';
  expect(button('resolve()').disabled).toBe(true);
  await click('request()');
  expect(button('request()').disabled).toBe(true);
  expect(button('request()').getAttribute('aria-busy')).toBe('true');
  expect(screen.getByRole('progressbar', { name: 'Evaluating' })).toBeTruthy();
  expect(button(reject).disabled).toBe(false);
  await click('resolve()');
  expect(screen.getByText('Promise(fulfilled):')).toBeTruthy();
  expect(screen.queryByRole('progressbar')).toBeNull();

  await click('request()');
  await click(reject);
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();
  expect(button('request()').disabled).toBe(false);
  expect(button(reject).disabled).toBe(true);
  expect(request).toHaveBeenCalledTimes(2);
});

it('passes explicit false and zero to geolocation and ignores callbacks after an edit', async () => {
  const getCurrentPosition = vi.fn();
  const watchPosition = vi.fn(() => 0);
  const clearWatch = vi.fn();
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition, watchPosition, clearWatch } });
  await act(async () => { render(<Geolocation />); });

  selectOption('enableHighAccuracy', 'false');
  const [timeout, watchTimeout] = screen.getAllByRole('spinbutton', { name: 'timeout' });
  fireEvent.change(timeout, { target: { value: '0' } });
  expect(heading('navigator.geolocation.getCurrentPosition')).toContain('enableHighAccuracy: false,\n  timeout: 0,');
  await click('getCurrentPosition()');
  expect(getCurrentPosition).toHaveBeenCalledExactlyOnceWith(expect.any(Function), expect.any(Function), {
    enableHighAccuracy: false, timeout: 0,
  });
  fireEvent.change(timeout, { target: { value: '' } });
  act(() => getCurrentPosition.mock.calls[0][0]({ timestamp: 42 }));
  expect(heading('successCallback')).toBeUndefined();
  expect(heading('navigator.geolocation.getCurrentPosition')).not.toContain('timeout');

  await click('watchPosition()');
  expect(watchPosition).toHaveBeenCalledExactlyOnceWith(expect.any(Function), expect.any(Function));
  fireEvent.change(watchTimeout, { target: { value: '5' } });
  expect(clearWatch).toHaveBeenCalledExactlyOnceWith(0);
  expect(watchPosition).toHaveBeenCalledTimes(1);
});

it('replaces the waiting status when a position watch is cleared', async () => {
  const clearWatch = vi.fn();
  vi.stubGlobal('navigator', { geolocation: { watchPosition: () => 0, clearWatch } });
  await act(async () => { render(<Geolocation />); });

  await click('watchPosition()');
  expect(screen.getByRole('status').textContent).toBe('Waiting for a position…');
  await click('clearWatch()');
  expect(clearWatch).toHaveBeenCalledExactlyOnceWith(0);
  expect(screen.getByRole('status').textContent).toBe('Watch cleared.');
});

it('annotates decimal coordinates for both single and watched positions', async () => {
  const getCurrentPosition = vi.fn();
  const watchPosition = vi.fn().mockReturnValue(1);
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition, watchPosition, clearWatch: vi.fn() } });
  await act(async () => { render(<Geolocation />); });

  await click('getCurrentPosition()');
  act(() => getCurrentPosition.mock.calls[0][0]({
    coords: {
      get latitude() { return -12.345678; },
      get longitude() { return 45.125; },
    },
  }));
  expect(screen.getByText('-12.345678')).toBeTruthy();
  expect(screen.getByText('// 12° 20′ 44.44″ S')).toBeTruthy();
  expect(screen.getByText('// 45° 07′ 30.00″ E')).toBeTruthy();

  await click('watchPosition()');
  const update = watchPosition.mock.calls[0][0];
  act(() => update({ coords: { latitude: 1.9999999, longitude: -0.001 } }));
  expect(screen.getByText('// 2° 00′ 00.00″ N')).toBeTruthy();
  expect(screen.getByText('// 0° 00′ 03.60″ W')).toBeTruthy();
  act(() => update({ coords: { latitude: 3.5, longitude: -0.001 } }));
  expect(screen.getByText('// 3° 30′ 00.00″ N')).toBeTruthy();
  expect(screen.queryByText('// 2° 00′ 00.00″ N')).toBeNull();
});

it('omits the contacts options argument when multiple is reset', async () => {
  const select = vi.fn().mockResolvedValue([]);
  vi.stubGlobal('navigator', { contacts: { getProperties: () => Promise.resolve([]), select } });
  await act(async () => { render(<Contacts />); });

  selectOption('multiple', 'false');
  expect(heading('navigator.contacts.select')).toContain('multiple: false');
  await click('select()');
  expect(select).toHaveBeenCalledExactlyOnceWith(['name'], { multiple: false });
  selectOption('multiple', 'undefined');
  expect(heading('navigator.contacts.select')).toBe('navigator.contacts.select([\n  "name",\n])');
  await click('select()');
  expect(select).toHaveBeenLastCalledWith(['name']);
});

it('matches the Picture-in-Picture arguments and removes stale rejections when inputs change', async () => {
  const requestWindow = vi.fn().mockRejectedValue(new Error('invalid dimensions'));
  vi.stubGlobal('documentPictureInPicture', Object.assign(new EventTarget(), { window: null, requestWindow }));
  const matchMedia = vi.fn(() => Object.assign(new EventTarget(), { matches: false }));
  vi.stubGlobal('matchMedia', matchMedia);
  await act(async () => { render(<PictureInPicture />); });
  expect(matchMedia).toHaveBeenCalled();
  matchMedia.mockClear();

  const width = screen.getByRole('spinbutton', { name: 'width' });
  fireEvent.change(width, { target: { value: '0' } });
  selectOption('disallowReturnToOpener', 'true');
  expect(heading('window.documentPictureInPicture.requestWindow')).toContain('width: 0,\n  disallowReturnToOpener: true,');
  await click('requestWindow()');
  expect(requestWindow).toHaveBeenCalledExactlyOnceWith({ width: 0, disallowReturnToOpener: true });
  expect(screen.getByText('Promise(rejected):')).toBeTruthy();

  fireEvent.change(width, { target: { value: '' } });
  expect(screen.queryByText('Promise(rejected):')).toBeNull();
  selectOption('disallowReturnToOpener', 'undefined');
  expect(heading('window.documentPictureInPicture.requestWindow')).toBe('window.documentPictureInPicture.requestWindow()');
  await click('requestWindow()');
  expect(requestWindow).toHaveBeenLastCalledWith();
  expect(matchMedia).not.toHaveBeenCalled();
});

it('keeps share fields visible and restores edits when included again', async () => {
  render(<Share />);
  for (const name of ['title', 'text', 'url']) {
    const field = screen.getByRole<HTMLInputElement | HTMLTextAreaElement>('textbox', { name });
    const include = screen.getByRole('checkbox', { name: 'Include ' + name });
    expect(field.disabled).toBe(true);
    fireEvent.click(include);
    expect(field.disabled).toBe(false);
    fireEvent.change(field, { target: { value: 'updated' } });
    fireEvent.click(include);
    expect(field.disabled).toBe(true);
    expect(field.value).toBe('updated');
    expect(heading('navigator.share')).toBe('navigator.share()');
    fireEvent.click(include);
    expect(heading('navigator.canShare')).toContain(name + ': "updated"');
    fireEvent.click(screen.getByRole('button', { name: 'Clear ' + name }));
    expect(field.value).toBe('');
    expect(heading('navigator.share')).toContain(name + ': ""');
    fireEvent.click(include);
  }
});

it('distinguishes omitted share data from empty text and file arrays in both calls', async () => {
  const canShare = vi.fn().mockReturnValue(true);
  const share = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { canShare, share });
  render(<Share />);

  await click('canShare()');
  expect(canShare).toHaveBeenCalledExactlyOnceWith();
  const toggle = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name: 'Include ' + name }));
  toggle('text');
  const text = screen.getByRole('textbox', { name: 'text' });
  expect((text as HTMLTextAreaElement).value).toBe('Share data text');
  fireEvent.change(text, { target: { value: '' } });
  toggle('files');
  expect(heading('navigator.share')).toBe('navigator.share({\n  text: "",\n  files: [],\n})');
  await click('canShare()');
  await click('share()');
  expect(canShare).toHaveBeenLastCalledWith({ text: '', files: [] });
  expect(share).toHaveBeenCalledExactlyOnceWith({ text: '', files: [] });

  toggle('text');
  await click('Add example file');
  await click('share()');
  expect(share).toHaveBeenLastCalledWith({ files: [expect.any(File)] });
  toggle('files');
  expect(heading('navigator.canShare')).toBe('navigator.canShare()');
  await click('share()');
  expect(share).toHaveBeenLastCalledWith();
});

it('passes selected files through unchanged and supports clearing and choosing again', async () => {
  const canShare = vi.fn().mockReturnValue(true);
  vi.stubGlobal('navigator', { canShare });
  render(<Share />);
  const include = screen.getByRole('checkbox', { name: 'Include files' });
  expect(button('Choose files').matches(':disabled')).toBe(true);
  fireEvent.click(include);

  const input = document.querySelector<HTMLInputElement>('input[type=file]')!;
  const open = vi.spyOn(input, 'click');
  await click('Choose files');
  expect(open).toHaveBeenCalledTimes(1);
  expect(input.multiple).toBe(true);
  const files = [new File(['one'], 'one.txt'), new File(['two'], 'two.txt')];
  fireEvent.change(input, { target: { files } });
  fireEvent.click(include);
  expect(heading('navigator.canShare')).toBe('navigator.canShare()');
  fireEvent.click(include);
  await click('canShare()');
  expect(canShare.mock.calls[0][0].files[0]).toBe(files[0]);
  expect(canShare.mock.calls[0][0].files[1]).toBe(files[1]);

  await click('Clear files');
  await click('canShare()');
  expect(canShare).toHaveBeenLastCalledWith({ files: [] });
  fireEvent.change(input, { target: { files } });
  await click('canShare()');
  expect(canShare).toHaveBeenLastCalledWith({ files });
});

it('keeps custom media constraints in sync across the builder, JSON and the actual call', async () => {
  const stop = vi.fn();
  const stream = Object.assign(new EventTarget(), { getTracks: () => [{ stop }] });
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  render(<Media />);

  await click('getUserMedia()');
  expect(getUserMedia).toHaveBeenCalledExactlyOnceWith();
  selectOption('audio', 'false');
  expect(stop).toHaveBeenCalledTimes(1);
  selectOption('video', 'Custom…');
  await click('getUserMedia()');
  expect(getUserMedia).toHaveBeenLastCalledWith({ audio: false, video: {} });
  selectOption('Add constraint', 'width');
  selectOption('Mode', 'min / max');
  fireEvent.change(screen.getByLabelText('min'), { target: { value: '' } });
  fireEvent.change(screen.getByLabelText('max'), { target: { value: '0' } });
  selectOption('Edit as', 'JSON');
  const input = screen.getByLabelText('video constraints JSON') as HTMLTextAreaElement;
  expect(JSON.parse(input.value)).toEqual({ width: { max: 0 } });
  await click('getUserMedia()');
  expect(getUserMedia).toHaveBeenLastCalledWith({ audio: false, video: { width: { max: 0 } } });

  input.focus();
  fireEvent.change(input, { target: { value: '[]' } });
  expect(document.activeElement).toBe(input);
  expect(screen.getByText('Enter a JSON object.')).toBeTruthy();
  expect(heading('navigator.mediaDevices')).toBe('navigator.mediaDevices.getUserMedia(…)');
  expect(screen.queryByRole('button', { name: 'getUserMedia()' })).toBeNull();
  fireEvent.change(input, { target: { value: '{"torch":true}' } });
  expect(document.activeElement).toBe(input);
  selectOption('audio', 'undefined');
  selectOption('Edit as', 'Builder');
  expect(heading('navigator.mediaDevices')).toContain('torch: true');
  await click('getUserMedia()');
  expect(getUserMedia).toHaveBeenLastCalledWith({ video: { torch: true } });
});

it('preserves required numeric and string choices without adding an undefined option', async () => {
  const getRandomValues = vi.fn();
  const digest = vi.fn().mockResolvedValue(new ArrayBuffer(0));
  vi.stubGlobal('crypto', { getRandomValues, subtle: { digest } });
  await act(async () => { render(<Crypto />); });

  selectOption('length', '32');
  expect(heading('window.crypto.getRandomValues')).toContain('new Uint8Array(32)');
  await click('getRandomValues()');
  expect(getRandomValues).toHaveBeenCalledExactlyOnceWith(new Uint8Array(32));
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /^algorithm/ }));
  const options = screen.getAllByRole('option');
  expect(options.map((option) => option.textContent)).toEqual(['"SHA-1"', '"SHA-256"', '"SHA-384"', '"SHA-512"']);
  fireEvent.click(options[2]);
  fireEvent.change(screen.getByRole('textbox', { name: 'text' }), { target: { value: 'a\nb' } });
  expect(heading('window.crypto.subtle.digest')).toContain('"SHA-384", new TextEncoder().encode("a\\nb")');
  await click('digest()');
  expect(digest).toHaveBeenCalledExactlyOnceWith('SHA-384', new TextEncoder().encode('a\nb'));
});
