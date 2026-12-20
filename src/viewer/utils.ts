import { isDOMReference } from './builtins';

export { isDate, isError, isMap, isObject, isRegExp, isSet } from './builtins';

export const isNull = (value: unknown): value is null =>
  value === null;

export const isUndefined = (value: unknown): value is undefined =>
  value === undefined;

export const isString = (value: unknown): value is string =>
  typeof value === 'string';

export const isNumber = (value: unknown): value is number =>
  typeof value === 'number';

export const isBoolean = (value: unknown): value is boolean =>
  typeof value === 'boolean';

export const isBigInt = (value: unknown): value is bigint =>
  typeof value === 'bigint';

export const isArray = (value: unknown): value is unknown[] =>
  Array.isArray(value);

// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
export const isFunction = (value: unknown): value is Function =>
  typeof value === 'function';

export const getName = (value: unknown, defaultName = 'Object') => {
  if (value == null) return defaultName;
  try {
    const prototype = Object.getPrototypeOf(value);
    const constructor = findPropertyDescriptor(prototype, 'constructor')?.value;
    return (constructor && Object.getOwnPropertyDescriptor(constructor, 'name')?.value)
      ?? findPropertyDescriptor(prototype, 'name')?.value
      ?? Object.getOwnPropertyDescriptor(value, 'name')?.value
      ?? defaultName;
  } catch {
    return defaultName;
  }
};

export const getErrorName = (err: unknown) => getName(err, 'Error');

export const isSymbol = (value: unknown): value is symbol =>
  typeof value === 'symbol';

export const isComplex = (value: unknown): boolean =>
  getName(value) === 'FiberNode' || isDOMReference(value);

export const isNaN = (value: unknown): value is typeof NaN =>
  typeof value === 'number' && globalThis.isNaN(value);

export const isInfinity = (value: unknown): value is typeof Infinity =>
  typeof value === 'number' && (value === Infinity || value === -Infinity);

export const forInKeys = (obj: object): string[] => {
  const keys: string[] = [];
  for (const key in obj) {
    keys.push(key);
  }
  return keys;
};

export const ownKeys = (obj: object) => Reflect.ownKeys(obj);

// Always uninteresting, even if overridden (e.g. every class's own constructor).
const ALWAYS_NOISE_KEYS = ['constructor'];

// Filter these keys only on the built-in prototypes. Subclasses and instances
// can override them, and either prototype can have extra application properties.
const OBJECT_PROTOTYPE_NOISE_KEYS = new Set<PropertyKey>([
  '__proto__',
  '__defineGetter__',
  '__defineSetter__',
  '__lookupGetter__',
  '__lookupSetter__',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
  'toLocaleString',
  'toString',
  'valueOf',
]);

const FUNCTION_PROTOTYPE_NOISE_KEYS = new Set<PropertyKey>([
  'length', 'name', 'arguments', 'caller', 'apply', 'bind', 'call', 'toString', Symbol.hasInstance,
]);

const prototypeNoiseKeys = (prototype: object) => {
  if (prototype === Object.prototype) return OBJECT_PROTOTYPE_NOISE_KEYS;
  if (prototype === Function.prototype) return FUNCTION_PROTOTYPE_NOISE_KEYS;

  // Built-in methods inherit from their own realm's Function.prototype, which
  // in turn inherits from Object.prototype. Neither lookup needs a constructor.
  if (typeof prototype === 'function') {
    const hasInstance = Object.getOwnPropertyDescriptor(prototype, Symbol.hasInstance)?.value;
    if (typeof hasInstance === 'function' && Object.getPrototypeOf(hasInstance) === prototype) {
      return FUNCTION_PROTOTYPE_NOISE_KEYS;
    }
  } else if (Object.getPrototypeOf(prototype) === null) {
    for (const key of OBJECT_PROTOTYPE_NOISE_KEYS) {
      const method = Object.getOwnPropertyDescriptor(prototype, key)?.value;
      if (typeof method !== 'function') continue;
      const functionPrototype = Object.getPrototypeOf(method);
      if (functionPrototype && Object.getPrototypeOf(functionPrototype) === prototype) {
        return OBJECT_PROTOTYPE_NOISE_KEYS;
      }
    }
  }
};

export const ownKeysProto = (obj: object): PropertyKey[] => {
  const keys = new Set<PropertyKey>();
  try {
    for (let prototype = Object.getPrototypeOf(obj); prototype; prototype = Object.getPrototypeOf(prototype)) {
      const noiseKeys = prototypeNoiseKeys(prototype);
      for (const key of ownKeys(prototype)) {
        if (ALWAYS_NOISE_KEYS.includes(String(key))) continue;
        if (noiseKeys?.has(key)) continue;
        keys.add(key);
      }
    }
  } catch {
    // Some host objects prevent access to parts of their prototype chain.
  }
  return [...keys];
};

export const allKeys = (obj: object): PropertyKey[] => {
  const maybeKeys = [
    'name',
    'type',
    'message',
    'code',
    'cause',
    'stack',
    'column',
    'columnNumber',
    'line',
    'lineNumber',
    'sourceURL',
    'fileName',
  ];
  const keys = new Set<PropertyKey>();
  for (const key of forInKeys(obj)) keys.add(key);
  for (const key of ownKeys(obj)) keys.add(key);
  for (const key of ownKeysProto(obj)) keys.add(key);
  for (const key of maybeKeys) if (key in obj) keys.add(key);
  return [...keys.values()];
};

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

const keyCompare = (
  a: string | number | symbol,
  b: string | number | symbol,
) => collator.compare(String(a), String(b));

export type PropertyKind = 'value' | 'get' | 'set';

export type KeyDescriptor = {
  key: PropertyKey;
  kind: PropertyKind;
  // Whether the key is defined directly on the object, vs inherited from the prototype chain.
  own: boolean;
  // Whether the key is enumerable where it's defined (e.g. true for most Web
  // platform getters like Event.prototype.type, even though those are inherited).
  enumerable: boolean;
};

// Walks the prototype chain to find where a key is actually defined, so accessor
// properties (get/set) can be detected without invoking them.
const findPropertyDescriptor = (obj: unknown, key: PropertyKey): PropertyDescriptor | undefined => {
  for (let current = obj; current != null; current = Object.getPrototypeOf(current)) {
    const descriptor = Object.getOwnPropertyDescriptor(current, key);
    if (descriptor) return descriptor;
  }
  return undefined;
};

// A key backed by a getter and/or setter yields one descriptor per accessor.
export const describeKey = (obj: object, key: PropertyKey): KeyDescriptor[] => {
  const descriptor = findPropertyDescriptor(obj, key);
  const own = Object.hasOwn(obj, key);
  const enumerable = descriptor?.enumerable ?? false;
  if (descriptor?.get || descriptor?.set) {
    const descriptors: KeyDescriptor[] = [];
    if (descriptor.get) descriptors.push({ key, kind: 'get', own, enumerable });
    if (descriptor.set) descriptors.push({ key, kind: 'set', own, enumerable });
    return descriptors;
  }
  return [{ key, kind: 'value', own, enumerable }];
};

// Own keys every function carries that are rarely of interest when browsing one as an object.
const EXCLUDED_FUNCTION_KEYS = new Set(['length', 'name', 'prototype', 'arguments', 'caller']);

// Own properties, accessors (get/set — they expose meaningful computed data
// regardless of where they're defined, e.g. Temporal.Instant.prototype's
// non-enumerable getters), and inherited-but-enumerable properties (e.g. Web
// platform getters like Event.prototype.type) are "primary" — everything else
// (typically non-enumerable prototype methods/noise) is secondary.
export const isPrimaryKey = (descriptor: KeyDescriptor): boolean => (
  descriptor.own || descriptor.enumerable || descriptor.kind !== 'value'
);

export const orderedKeys = (obj: object): KeyDescriptor[] => {
  const excludedKeys = isFunction(obj) ? EXCLUDED_FUNCTION_KEYS : null;
  const all = allKeys(obj)
    .filter((key) => !excludedKeys?.has(String(key)))
    .flatMap((key) => describeKey(obj, key));

  const byKey = (a: KeyDescriptor, b: KeyDescriptor) => keyCompare(a.key, b.key);

  // Sorts a group by data-vs-function, then alphabetically within each.
  const sortGroup = (group: KeyDescriptor[]) => {
    // Getters/setters are never classed as functions, since checking would require
    // invoking (and potentially throwing) the accessor.
    const fnKeys = group.filter((d) => (
      d.kind === 'value' && typeof findPropertyDescriptor(obj, d.key)?.value === 'function'
    ));
    const fnKeySet = new Set(fnKeys);
    const rest = group.filter((d) => !fnKeySet.has(d));
    return [...rest.sort(byKey), ...fnKeys.sort(byKey)];
  };

  // Primary (own, or inherited-but-enumerable) properties are grouped before
  // secondary (inherited, non-enumerable) ones, mirroring how browser devtools
  // consoles distinguish an object's own data from uninteresting prototype noise.
  const primary = all.filter(isPrimaryKey);
  const secondary = all.filter((d) => !isPrimaryKey(d));

  return [...sortGroup(primary), ...sortGroup(secondary)];
};

// Matches ECMAScript IdentifierName, so keys like "default" are allowed unquoted.
const JS_IDENTIFIER_NAME_RE = /^[$_\p{ID_Start}][$_\u200C\u200D\p{ID_Continue}]*$/u;

export const canRenderUnquotedPropertyKey = (key: string): boolean => (
  JS_IDENTIFIER_NAME_RE.test(key)
);

export const renderSymbolKey = (key: symbol) => {
  const registeredName = Symbol.keyFor(key);
  if (registeredName !== undefined) return `Symbol.for(${JSON.stringify(registeredName)})`;

  const description = key.description;
  if (description?.startsWith('Symbol.') && Reflect.get(Symbol, description.slice(7)) === key) return description;
  return `Symbol(${description === undefined ? '' : JSON.stringify(description)})`;
};

export const renderFullPath = ([first, ...rest]: (string | number | symbol)[]) =>
  String(first) + rest.map((part) => {
    if (typeof part === 'symbol') return `[${renderSymbolKey(part)}]`;

    // If it's a valid identifier, render as `.identifier`.
    if (typeof part === 'string' && canRenderUnquotedPropertyKey(part)) {
      return `.${part}`;
    }

    // If it's a number or numeric string, render as `[number]`.
    if (typeof part === 'number' || (Number.isSafeInteger(Number(part)) && String(Number(part)) === part)) {
      return `[${String(part)}]`;
    }

    // Otherwise render as an escaped string.
    return `[${JSON.stringify(part)}]`;
  }).join('');

export const getStorageNS = (storage: Storage, ...namespaces: string[]): Storage => {
  const prefix = `${namespaces.join(':')}:`;

  const toKey = (key: string) => `${prefix}${key}`;
  const fromKey = (key: string) => key.slice(prefix.length);
  const isInNamespace = (key: string) => key.startsWith(prefix);

  const api: Storage = {
    get length() {
      let count = 0;
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && isInNamespace(key)) count++;
      }
      return count;
    },

    clear() {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && isInNamespace(key)) keysToRemove.push(key);
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    },

    getItem(key: string) {
      return storage.getItem(toKey(key));
    },

    key(index: number) {
      let seen = 0;
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && isInNamespace(key)) {
          if (seen === index) return fromKey(key);
          seen++;
        }
      }
      return null;
    },

    removeItem(key: string) {
      storage.removeItem(toKey(key));
    },

    setItem(key: string, value: string) {
      storage.setItem(toKey(key), value);
    },
  };

  return api;
};
