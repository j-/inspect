import { afterEach, expect, it, vi } from 'vitest';
import { inspectObject } from './inspectObject';
import { ObjectSnapshot } from './ObjectSnapshot';
import { rememberPictureInPictureWindow } from '#/pictureInPicture';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('discovers accessors and methods without invoking them', () => {
  const get = vi.fn(() => undefined);
  const set = vi.fn();
  const action = vi.fn();
  const object = Object.defineProperty({ action }, 'value', { get, set });
  const { keys, read } = inspectObject(object);

  expect(keys.map(({ key, kind }) => [key, kind])).toEqual([
    ['value', 'get'], ['value', 'set'], ['action', 'value'],
  ]);
  expect(get).not.toHaveBeenCalled();
  expect(keys.map(read)).toStrictEqual([{ value: undefined }, undefined, { value: action }]);
  expect(get).toHaveBeenCalledTimes(1);
  expect(set).not.toHaveBeenCalled();
  expect(action).not.toHaveBeenCalled();
});

it('uses the same descriptors for captured and live properties while preserving their values', () => {
  const key = Symbol('state');
  const initial = {};
  const object = { [key]: initial };
  const snapshot = inspectObject(new ObjectSnapshot(object));
  const live = inspectObject(object);
  const replacement = {};
  object[key] = replacement;

  expect(snapshot.keys).toEqual(live.keys);
  expect(snapshot.read(snapshot.keys[0])?.value).toBe(initial);
  expect(live.read(live.keys[0])?.value).toBe(replacement);
});

it('preserves nested snapshots when the viewer modules reload', async () => {
  const kind = vi.fn(() => 'file');
  class Item {
    get kind() { return kind(); }
  }
  const item = new ObjectSnapshot(new Item());
  const items = new ObjectSnapshot([item]);
  kind.mockReturnValue('expired');

  vi.resetModules();
  const { inspectObject: inspectReloaded } = await import('./inspectObject');
  const { ObjectSnapshot: ReloadedSnapshot } = await import('./ObjectSnapshot');
  expect(ReloadedSnapshot).not.toBe(ObjectSnapshot);

  const list = inspectReloaded(items);
  expect(list.name).toBe('Array');
  expect(list.length).toBe(1);
  expect(list.keys).toEqual(items.keys);
  expect(list.read(list.keys[0])?.value).toBe(item);

  const nested = inspectReloaded(item);
  expect(nested.name).toBe('Item');
  expect(nested.keys.map(({ key, kind }) => [key, kind])).toEqual([['kind', 'get']]);
  expect(nested.keys.map(nested.read)).toEqual([{ value: 'file' }]);
  expect(kind).toHaveBeenCalledTimes(1);
});

it('inspects ordinary objects with snapshot-like properties normally', () => {
  const read = vi.fn();
  const object = { name: 'DataTransfer', keys: [], properties: new Map(), read };
  const inspection = inspectObject(object);

  expect(inspection.name).toBe('Object');
  expect(inspection.keys.map(({ key }) => key)).toEqual(['keys', 'name', 'properties', 'read']);
  expect(read).not.toHaveBeenCalled();
});

it('restricts Picture-in-Picture properties before applying the viewer filter', () => {
  const history = vi.fn();
  const document = vi.fn();
  const pip = Object.defineProperties(new EventTarget(), {
    closed: { value: false },
    document: { get: document },
    history: { get: history },
  });
  vi.stubGlobal('window', { documentPictureInPicture: { window: pip } });
  rememberPictureInPictureWindow(pip as unknown as Window);
  const filterKeys = vi.fn(() => true);
  const open = inspectObject(pip, { filterKeys });
  expect(open.keys.some(({ key }) => key === 'document')).toBe(true);
  expect(filterKeys).not.toHaveBeenCalledWith(pip, [], 'history');

  pip.dispatchEvent(new Event('pagehide'));
  filterKeys.mockClear();
  const closed = inspectObject(pip, { filterKeys });
  expect(filterKeys).toHaveBeenCalledExactlyOnceWith(pip, [], 'closed');
  expect(closed.keys.map(closed.read)).toEqual([{ value: false }]);
  expect(history).not.toHaveBeenCalled();
  expect(document).not.toHaveBeenCalled();
});

it('contains errors even when the thrown value cannot be converted to a string', () => {
  const object = {
    get failed() { throw Object.create(null); },
    next: 42,
  };
  const { keys, read } = inspectObject(object);
  expect(keys.map(read)).toEqual([{ error: 'Could not display thrown value' }, { value: 42 }]);
});
