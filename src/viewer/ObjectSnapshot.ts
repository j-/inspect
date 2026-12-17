import { getName, orderedKeys } from './utils';

export const readProperty = (object: object, key: PropertyKey) => {
  try {
    return { value: Reflect.get(object, key) };
  } catch (error) {
    try {
      return { error: String(error) };
    } catch {
      return { error: 'Could not display thrown value' };
    }
  }
};

// Preserve descriptors and values of browser objects that expire after an event.
export class ObjectSnapshot {
  readonly name: string;
  readonly keys;
  private readonly properties = new Map<PropertyKey, ReturnType<typeof readProperty>>();

  constructor(object: object, captureValue?: (value: unknown, key: PropertyKey) => unknown) {
    this.name = getName(object);
    this.keys = orderedKeys(object as Record<PropertyKey, unknown>);

    for (const { key, kind } of this.keys) {
      if (kind === 'set') continue;
      const property = readProperty(object, key);
      this.properties.set(key, captureValue && !('error' in property)
        ? { value: captureValue(property.value, key) }
        : property);
    }
  }

  read(key: PropertyKey) {
    return this.properties.get(key);
  }
}
