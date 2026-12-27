// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Route as DetectorRoute } from '#/routes/LanguageDetector';
import { Route as TranslatorRoute } from '#/routes/Translator';

vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...await importOriginal<object>(),
  useLocation: () => ({ pathname: '/test' }),
}));

const Detector = DetectorRoute.options.component!;
const Translate = TranslatorRoute.options.component!;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const panel = (heading: string) => {
  const title = screen.getAllByRole('heading', { hidden: true }).find((entry) => entry.textContent === heading);
  return title?.closest('.MuiPaper-root')?.textContent;
};

const click = async (name: string) => {
  const button = screen.getByText((_, element) => element?.textContent === name, { selector: 'button' });
  await act(async () => { fireEvent.click(button); });
};

const change = async (name: string, value: string) => {
  await act(async () => { fireEvent.change(screen.getByLabelText(name), { target: { value } }); });
};

const select = async (label: string, text: string) => {
  fireEvent.mouseDown(screen.getAllByRole('combobox', { name: new RegExp('^' + label) }).at(-1)!);
  const option = screen.getAllByRole('option').find((item) => item.textContent === text);
  await act(async () => { fireEvent.click(option!); });
};

const session = () => ({
  inputQuota: 5000,
  measureInputUsage: vi.fn().mockResolvedValue(12),
  destroy: vi.fn(),
});

it('checks the language pair without downloading and uses the same options for creation', async () => {
  const model = { ...session(), translate: vi.fn().mockResolvedValue('Bonjour') };
  const availability = vi.fn().mockResolvedValueOnce('downloadable').mockResolvedValue('available');
  const create = vi.fn().mockResolvedValue(model);
  vi.stubGlobal('Translator', { availability, create });
  const { container, unmount } = await act(async () => render(<Translate />));
  expect(availability).toHaveBeenCalledExactlyOnceWith({ sourceLanguage: 'en', targetLanguage: 'es' });
  expect(create).not.toHaveBeenCalled();
  expect(container.textContent).toContain('downloadable');

  await change('targetLanguage', 'fr');
  const pair = { sourceLanguage: 'en', targetLanguage: 'fr' };
  expect(availability).toHaveBeenLastCalledWith(pair);
  await click('create()');
  expect(create).toHaveBeenCalledExactlyOnceWith(pair);
  expect(panel('translator.inputQuota')).toContain('5000');
  await change('input', 'Hello');
  expect(container.textContent).toContain('translator.translate("Hello")');
  await click('translate()');
  expect(model.translate).toHaveBeenCalledExactlyOnceWith('Hello');
  expect(panel('translator.translate("Hello")')).toContain('Bonjour');
  await click('measureInputUsage()');
  expect(model.measureInputUsage).toHaveBeenCalledExactlyOnceWith('Hello');
  await change('input', 'new text');
  expect(panel('translator.translate("new text")')).not.toContain('Bonjour');
  expect(model.destroy).not.toHaveBeenCalled();
  await click('destroy()');
  expect(model.destroy).toHaveBeenCalledTimes(1);
  unmount();
  expect(model.destroy).toHaveBeenCalledTimes(1);
});

it('omits empty detector options, passes language tags and shows the native detection results', async () => {
  const detect = vi.fn().mockResolvedValue([{ detectedLanguage: 'fr', confidence: 0.9375 }]);
  const model = { ...session(), detect };
  const availability = vi.fn().mockResolvedValue('available');
  const create = vi.fn().mockResolvedValue(model);
  vi.stubGlobal('LanguageDetector', { availability, create });
  const { container } = await act(async () => render(<Detector />));
  expect(availability).toHaveBeenCalledExactlyOnceWith();
  expect(container.textContent).toContain('LanguageDetector.create()');
  await click('create()');
  expect(create).toHaveBeenCalledExactlyOnceWith();
  await change('input', 'Salut tout le monde');
  await click('detect()');
  expect(detect).toHaveBeenCalledExactlyOnceWith('Salut tout le monde');
  expect(panel('detector.detect("Salut tout le monde")')).toContain('0.9375');

  await change('expectedInputLanguages', 'fr, en-US');
  expect(model.destroy).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('detect()', { selector: 'button' })).toBeNull();
  const languages = { expectedInputLanguages: ['fr', 'en-US'] };
  expect(availability).toHaveBeenLastCalledWith(languages);
  await click('create()');
  expect(create).toHaveBeenLastCalledWith(languages);
});

it('keeps progress and abort signals scoped to each creation attempt', async () => {
  const target = new EventTarget();
  const create = vi.fn(({ monitor, signal }: TranslationCreateOptions) => {
    monitor!(target);
    return new Promise((_, reject) => {
      signal!.addEventListener('abort', () => reject(signal!.reason));
    });
  });
  vi.stubGlobal('LanguageDetector', { availability: vi.fn().mockResolvedValue('downloadable'), create });
  const { container, unmount } = await act(async () => render(<Detector />));
  await select('monitor', 'monitor');
  await select('signal', 'controller.signal');
  expect(container.textContent).toContain('LanguageDetector.create({\n  monitor,\n  signal: controller.signal,\n})');
  await click('create()');
  const first = create.mock.calls[0][0].signal!;
  act(() => { target.dispatchEvent(new ProgressEvent('downloadprogress', { lengthComputable: true, loaded: 1, total: 2 })); });
  expect(container.textContent).toContain('50%');
  await click('controller.abort()');
  expect(first.aborted).toBe(true);
  expect(container.textContent).toContain('rejected');
  await click('create()');
  const second = create.mock.calls[1][0].signal!;
  expect(second.aborted).toBe(false);
  expect(container.textContent).not.toContain('50%');
  unmount();
  expect(second.aborted).toBe(true);
});

it('discards an in-flight creation when editing its options without replacing the fields', async () => {
  let resolve!: (model: TranslationSession) => void;
  const create = vi.fn((_options: TranslationCreateOptions) => (
    new Promise<TranslationSession>((done) => { resolve = done; })
  ));
  vi.stubGlobal('LanguageDetector', { availability: vi.fn().mockResolvedValue('downloadable'), create });
  const { container } = await act(async () => render(<Detector />));
  const monitor = screen.getByRole('combobox', { name: /^monitor/ });
  await select('signal', 'controller.signal');
  await click('create()');
  expect(container.textContent).toContain('Promise(pending)');

  await select('monitor', 'monitor');
  expect(screen.getByRole('combobox', { name: /^monitor/ })).toBe(monitor);
  expect(create.mock.calls[0][0].signal?.aborted).toBe(true);
  expect(container.textContent).not.toContain('Promise(pending)');
  const model = session();
  await act(async () => { resolve(model); });
  expect(model.destroy).toHaveBeenCalledTimes(1);
  expect(panel('detector.inputQuota')).toBeUndefined();
});

it('streams individual chunks and shows the joined translation', async () => {
  let controller!: ReadableStreamDefaultController<string>;
  const stream = new ReadableStream<string>({ start: (value) => { controller = value; } });
  const model = { ...session(), translateStreaming: vi.fn(() => stream) };
  vi.stubGlobal('Translator', { availability: vi.fn().mockResolvedValue('available'), create: vi.fn().mockResolvedValue(model) });
  const { container } = await act(async () => render(<Translate />));
  await click('create()');
  await change('input', 'Hello!');
  await click('translateStreaming()');
  expect(model.translateStreaming).toHaveBeenCalledExactlyOnceWith('Hello!');
  await act(async () => { controller.enqueue('¡Hola'); });
  expect(container.textContent).toContain('¡Hola');
  await act(async () => {
    controller.enqueue('!');
    controller.close();
  });
  expect(container.textContent).toContain('¡Hola!');
  expect(stream.locked).toBe(false);
});

it('aborts an individual detection without terminating the detector', async () => {
  const detect = vi.fn((_input: string, { signal }: TranslationOperationOptions) => new Promise((_, reject) => {
    signal!.addEventListener('abort', () => reject(signal!.reason));
  }));
  const model = { ...session(), detect };
  vi.stubGlobal('LanguageDetector', { availability: vi.fn().mockResolvedValue('available'), create: vi.fn().mockResolvedValue(model) });
  const { container } = await act(async () => render(<Detector />));
  await click('create()');
  await select('signal', 'controller.signal');
  await click('detect()');
  await click('controller.abort()');
  expect(detect.mock.calls[0][1].signal?.aborted).toBe(true);
  expect(container.textContent).toContain('rejected');
  expect(model.destroy).not.toHaveBeenCalled();
});

it('destroys a model that finishes downloading after its route is gone', async () => {
  let resolve!: (model: TranslationSession) => void;
  const create = () => new Promise<TranslationSession>((done) => { resolve = done; });
  vi.stubGlobal('LanguageDetector', { availability: vi.fn().mockResolvedValue('downloading'), create });
  const { unmount } = await act(async () => render(<Detector />));
  await click('create()');
  unmount();
  const model = session();
  await act(async () => { resolve(model); });
  expect(model.destroy).toHaveBeenCalledTimes(1);
});

it('distinguishes synchronous browser errors from rejected model promises', async () => {
  vi.stubGlobal('LanguageDetector', {
    availability() { throw new TypeError('Cannot check availability'); },
    create() { return Promise.reject(new Error('Model rejected')); },
  });
  await act(async () => render(<Detector />));
  expect(panel('LanguageDetector.availability()')).toContain('TypeError: Cannot check availability');
  expect(panel('LanguageDetector.availability()')).not.toContain('Promise(rejected)');
  await click('create()');
  expect(panel('LanguageDetector.create()')).toContain('Promise(rejected)');
  expect(panel('LanguageDetector.create()')).toContain('Model rejected');
  expect(screen.queryByText('detect()', { selector: 'button' })).toBeNull();
});

it('reports synchronous reader and release errors against their own calls', async () => {
  const reader = {
    read() { throw new TypeError('Read failed'); },
    releaseLock() { throw new TypeError('Release failed'); },
  };
  const model = { ...session(), translateStreaming: () => ({ getReader: () => reader }) };
  vi.stubGlobal('Translator', { availability: async () => 'available', create: async () => model });
  await act(async () => render(<Translate />));
  await click('create()');
  await click('translateStreaming()');
  expect(panel('reader.read()')).toContain('TypeError: Read failed');
  expect(panel('reader.read()')).not.toContain('Promise(rejected)');
  expect(panel('reader.releaseLock()')).toContain('TypeError: Release failed');
});

it('preserves streamed text on read failure and cancels a replaced stream', async () => {
  const cancel = vi.fn();
  let controller!: ReadableStreamDefaultController<string>;
  const model = {
    ...session(),
    translateStreaming: () => new ReadableStream<string>({ start(value) { controller = value; }, cancel }),
  };
  vi.stubGlobal('Translator', { availability: async () => 'available', create: async () => model });
  await act(async () => render(<Translate />));
  await click('create()');
  await click('translateStreaming()');
  await act(async () => { controller.enqueue('Partial'); });
  await act(async () => { controller.error(new Error('Stream failed')); });
  expect(panel('reader.read()')).toContain('Promise(rejected)');
  expect(panel('reader.read()')).toContain('Stream failed');
  expect(panel('chunks.join("")')).toContain('Partial');
  await click('translateStreaming()');
  expect(panel('chunks.join("")')).not.toContain('Partial');
  await change('input', 'Other');
  expect(cancel).toHaveBeenCalledTimes(1);
});
