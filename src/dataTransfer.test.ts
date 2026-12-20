// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { observeDataTransfers, type TransferInspection } from '#/dataTransfer';
import type { ObjectSnapshot } from '#/viewer/ObjectSnapshot';

let stopObserving: (() => void) | undefined;

afterEach(() => {
  stopObserving?.();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const startObserving = () => {
  let nextFrame = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const requestFrame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    const id = nextFrame++;
    frames.set(id, callback);
    return id;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => { frames.delete(id); });
  const onChange = vi.fn<(inspection: TransferInspection | undefined) => void>();
  stopObserving = observeDataTransfers(window, onChange);
  return {
    onChange,
    requestFrame,
    paint() {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback(0);
    },
  };
};

const fireTransfer = (target: EventTarget, type: string, transfer?: object | null) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, type === 'paste' ? 'clipboardData' : 'dataTransfer', { value: transfer });
  target.dispatchEvent(event);
  return event;
};

class ItemList {
  [0]: object;

  constructor(item: object) {
    this[0] = item;
  }

  get length() { return 1; }
}

describe('transfer inspection', () => {
  it('samples one dragover per frame and publishes only changed metadata', () => {
    const { onChange, requestFrame, paint } = startObserving();
    const getData = vi.fn();
    const transfer = {
      dropEffect: 'copy',
      effectAllowed: 'all',
      types: ['text/plain'],
      items: new ItemList({ kind: 'string', type: 'text/plain' }),
      files: [],
      getData,
    };

    expect(fireTransfer(window, 'dragover', transfer).defaultPrevented).toBe(true);
    for (let index = 0; index < 200; index++) fireTransfer(window, 'dragover', transfer);
    expect(requestFrame).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    paint();
    expect(onChange.mock.lastCall?.[0]?.value?.read('dropEffect')).toEqual({ value: 'copy' });

    fireTransfer(window, 'dragover', { ...transfer });
    paint();
    expect(onChange).toHaveBeenCalledTimes(1);

    fireTransfer(window, 'dragover', { ...transfer, dropEffect: 'link' });
    paint();
    expect(onChange.mock.lastCall?.[0]?.value?.read('dropEffect')).toEqual({ value: 'link' });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(getData).not.toHaveBeenCalled();
  });

  it('captures drop contents before the event objects expire and cancels queued hover output', () => {
    const { onChange, paint } = startObserving();
    let readable = true;
    const file = new File(['contents'], 'example.txt');
    const item = {
      get kind() { return readable ? 'file' : ''; },
      getAsFile: () => readable ? file : null,
      getAsFileSystemHandle: () => Promise.resolve(undefined),
    };
    const items = new ItemList(item);
    const transfer = {
      get dropEffect() { return readable ? 'copy' : 'none'; },
      get types() { return readable ? ['text/plain', 'Files'] : []; },
      get items() { return readable ? items : new ItemList({}); },
      get files() { return readable ? [file] : []; },
      getData: vi.fn(() => readable ? 'dropped text' : ''),
    };

    fireTransfer(window, 'dragover', transfer);
    expect(fireTransfer(window, 'drop', transfer).defaultPrevented).toBe(true);
    readable = false;
    paint();

    expect(onChange).toHaveBeenCalledTimes(1);
    const inspection = onChange.mock.lastCall?.[0];
    expect(inspection?.type).toBe('drop');
    expect(inspection?.value?.keys).toContainEqual(expect.objectContaining({ key: 'dropEffect', kind: 'get' }));
    expect(inspection?.value?.read('dropEffect')).toEqual({ value: 'copy' });
    expect(inspection?.value?.read('types')).toEqual({ value: ['text/plain', 'Files'] });
    const capturedItems = inspection?.value?.read('items')?.value as ObjectSnapshot;
    const capturedItem = capturedItems.read('0')?.value as ObjectSnapshot;
    expect(capturedItem.read('kind')).toEqual({ value: 'file' });
    const capturedFiles = inspection?.value?.read('files')?.value as ObjectSnapshot;
    expect(capturedFiles.read('0')).toEqual({ value: file });
    expect(transfer.getData).toHaveBeenCalledExactlyOnceWith('text/plain');
    expect(inspection?.dataCalls[0].result).toEqual({ value: 'dropped text' });
    expect(inspection?.fileCalls.map(({ result }) => result)).toEqual([
      { value: file }, { value: undefined }, { value: expect.any(Promise) },
    ]);
  });

  it('captures a file without calling its own then or catch methods', () => {
    const { onChange } = startObserving();
    const file = Object.assign(new File([], 'example.txt'), { then: vi.fn(), catch: vi.fn() });
    fireTransfer(window, 'paste', {
      items: new ItemList({ kind: 'file', getAsFile: () => file }),
    });

    expect(onChange.mock.lastCall?.[0]?.fileCalls[0].result).toEqual({ value: file });
    expect(file.then).not.toHaveBeenCalled();
    expect(file.catch).not.toHaveBeenCalled();
  });

  it('restores the previous paste after leaving the window and stops on cleanup', () => {
    const { onChange, paint } = startObserving();
    const transfer = { types: ['text/html'], getData: () => '<b>clipboard</b>' };
    const nextTarget = document.body.appendChild(document.createElement('div'));
    expect(fireTransfer(document.body, 'paste', transfer).defaultPrevented).toBe(true);
    const paste = onChange.mock.lastCall?.[0];
    expect(paste?.receiver).toBe('event.clipboardData');
    expect(paste?.dataCalls[0].result).toEqual({ value: '<b>clipboard</b>' });

    fireTransfer(document.body, 'dragover', transfer);
    paint();
    fireTransfer(nextTarget, 'dragenter');
    fireTransfer(document.body, 'dragleave');
    expect(onChange.mock.lastCall?.[0]?.type).toBe('dragover');
    fireTransfer(nextTarget, 'dragleave');
    expect(onChange.mock.lastCall?.[0]).toBe(paste);

    fireTransfer(window, 'dragover', transfer);
    stopObserving?.();
    paint();
    expect(fireTransfer(window, 'paste', null).defaultPrevented).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('keeps null transfers and errors from individual data reads inspectable', () => {
    const { onChange } = startObserving();
    const error = new DOMException('Access denied', 'SecurityError');
    fireTransfer(window, 'paste', null);
    expect(onChange.mock.lastCall?.[0]?.value).toBeNull();

    fireTransfer(window, 'paste', {
      types: ['text/html', 'text/plain'],
      getData: (format: string) => {
        if (format === 'text/html') throw error;
        return '';
      },
    });
    const calls = onChange.mock.lastCall?.[0]?.dataCalls;
    expect(calls?.map(({ argument, result }) => [argument, result])).toEqual([
      ['text/html', { error }],
      ['text/plain', { value: '' }],
    ]);
  });
});
