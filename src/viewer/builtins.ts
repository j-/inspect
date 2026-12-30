export const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null;

const getter = (prototype: object | undefined, key: string) =>
  prototype && Object.getOwnPropertyDescriptor(prototype, key)?.get;

// Use an intrinsic getter or method to check the receiver across realms.
// The key check avoids throwing on every unrelated object. Neither step
// reads the object's own implementation of the property.
const acceptsReceiver = (value: unknown, key: string, read?: () => unknown) => {
  if (!isObject(value) || !read) return false;
  try {
    if (!(key in value)) return false;
    read.call(value);
    return true;
  } catch {
    return false;
  }
};

const mapSize = getter(Map.prototype, 'size');
const setSize = getter(Set.prototype, 'size');
const regexpSource = getter(RegExp.prototype, 'source');

export const isMap = (value: unknown): value is Map<unknown, unknown> =>
  acceptsReceiver(value, 'entries', mapSize);

export const isSet = (value: unknown): value is Set<unknown> =>
  acceptsReceiver(value, 'values', setSize);

export const isDate = (value: unknown): value is Date =>
  acceptsReceiver(value, 'getTime', Date.prototype.getTime);

export const isRegExp = (value: unknown): value is RegExp =>
  value !== RegExp.prototype && acceptsReceiver(value, 'source', regexpSource);

const exceptionName = getter(globalThis.DOMException?.prototype, 'name');

export const isError = (value: unknown): value is Error => {
  if (!isObject(value)) return false;
  if (acceptsReceiver(value, 'name', exceptionName)) return true;
  if ('isError' in Error && typeof Error.isError === 'function') return Error.isError(value);

  // Without a custom tag, Object.prototype.toString uses the native Error brand.
  return value instanceof Error ||
    (!(Symbol.toStringTag in value) && Object.prototype.toString.call(value) === '[object Error]');
};

const nodeType = getter(globalThis.Node?.prototype, 'nodeType');
const collectionLength = getter(globalThis.HTMLCollection?.prototype, 'length');
const nodeListLength = getter(globalThis.NodeList?.prototype, 'length');
const ownerRule = getter(globalThis.CSSStyleSheet?.prototype, 'ownerRule');
const windowGetter = getter(globalThis, 'window');

// A cross-origin WindowProxy hides its prototype. The native window getter is
// still accessible and checks its receiver without reading frame contents.
export const isCrossOriginWindow = (value: unknown) => {
  if (!windowGetter || !isObject(value) || Object.getPrototypeOf(value) !== null) return false;
  try {
    return windowGetter.call(value) === value;
  } catch {
    return false;
  }
};

// A frame has its own DOM constructors. Keep nested DOM values compact across frames.
export const isDOMReference = (value: unknown) => {
  if (typeof window === 'undefined') return false;
  // document.all is the legacy object whose typeof is 'undefined'.
  if (typeof value === 'undefined') return value !== undefined;
  if (!isObject(value)) return false;
  if (typeof Window === 'function' && value instanceof Window) return true;
  if (typeof CSSStyleSheet === 'function' && value instanceof CSSStyleSheet) return true;

  if (
    acceptsReceiver(value, 'nodeType', nodeType) ||
    acceptsReceiver(value, 'length', collectionLength) ||
    acceptsReceiver(value, 'length', nodeListLength) ||
    acceptsReceiver(value, 'ownerRule', ownerRule)
  ) return true;

  // Window.window is a non-configurable own accessor, unlike most Web IDL attributes.
  const windowProperty = Object.getOwnPropertyDescriptor(value, 'window');
  if (!windowProperty?.get) return false;
  if (windowProperty.configurable) return isCrossOriginWindow(value);
  const prototype = Object.getPrototypeOf(value);
  return prototype !== null && Object.getOwnPropertyDescriptor(prototype, Symbol.toStringTag)?.value === 'Window';
};
