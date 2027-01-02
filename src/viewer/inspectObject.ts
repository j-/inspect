import { ObjectSnapshot } from './ObjectSnapshot';
import { type PropertyRead, readProperty } from './readProperty';
import type { FilterKeysPredicate, ViewerPathStep } from './types';
import { describeKey, getName, type KeyDescriptor, orderedKeys } from './utils';
import { getPictureInPictureWindowKeys } from '#/pictureInPicture';

type InspectionOptions = {
  path?: ViewerPathStep[];
  filterKeys?: FilterKeysPredicate;
  keys?: KeyDescriptor[];
  viewAsPrototype?: boolean;
};

export type ObjectInspection = {
  name: string;
  length?: number;
  keys: KeyDescriptor[];
  // Setters have no read result. A readable property can return { value: undefined }.
  read: (descriptor: KeyDescriptor) => PropertyRead | undefined;
};

// Discover visible keys without invoking getters. Only expanded views read values.
export const inspectObject = (
  object: object,
  { path = [], filterKeys, keys, viewAsPrototype }: InspectionOptions = {},
): ObjectInspection => {
  const snapshot = ObjectSnapshot.is(object) ? object : undefined;
  const allowedKeys = getPictureInPictureWindowKeys(object);
  const descriptors = viewAsPrototype
    ? Reflect.ownKeys(object).flatMap((key) => describeKey(object, key))
    : keys ?? snapshot?.keys ?? orderedKeys(object);
  const length: unknown = snapshot
    ? snapshot.read('length')?.value
    : Object.getOwnPropertyDescriptor(object, 'length')?.value;

  return {
    name: snapshot?.name ?? getName(object),
    length: typeof length === 'number' ? length : undefined,
    keys: descriptors.filter(({ key }) => (
      (!allowedKeys || allowedKeys.has(key)) && (!filterKeys || filterKeys(object, path, key))
    )),
    read: ({ key, kind }) => {
      if (viewAsPrototype) return { value: Object.getOwnPropertyDescriptor(object, key)?.[kind] };
      if (kind === 'set') return undefined;
      return snapshot ? snapshot.read(key) : readProperty(object, key);
    },
  };
};
