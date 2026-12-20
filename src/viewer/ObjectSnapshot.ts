import { type PropertyRead, readProperty } from './readProperty';
import { getName, orderedKeys } from './utils';

// Preserve descriptors and values of browser objects that expire after an event.
export class ObjectSnapshot {
  readonly name: string;
  readonly keys;
  private readonly properties = new Map<PropertyKey, PropertyRead>();

  constructor(object: object, captureValue?: (value: unknown, key: PropertyKey) => unknown) {
    this.name = getName(object);
    this.keys = orderedKeys(object);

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
