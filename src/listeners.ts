import { canRenderUnquotedPropertyKey, renderFullPath } from './viewer/utils';

export type ListenerMap = Map<string, object[]>;

// Keep one name per prototype. Prefer HTMLImageElement over aliases such as Image.
const eventTargetPrototypes = (scope: object) => {
  const names = new Map<object, string>();
  for (const key of Reflect.ownKeys(scope)) {
    const constructor = Object.getOwnPropertyDescriptor(scope, key)?.value;
    if (typeof constructor !== 'function') continue;
    const prototype = Object.getOwnPropertyDescriptor(constructor, 'prototype')?.value;
    if (prototype !== EventTarget.prototype && !(prototype instanceof EventTarget)) continue;
    if (names.has(prototype)) {
      if (Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value !== constructor) continue;
      if (Object.getOwnPropertyDescriptor(constructor, 'name')?.value !== key) continue;
    }
    const name = typeof key === 'string' && canRenderUnquotedPropertyKey(key) ? key : renderFullPath(['window', key]);
    names.set(prototype, name);
  }
  return names;
};

export const inspectListeners = (scope: object, inherited: boolean) => {
  const names = eventTargetPrototypes(scope);
  const handlers: ListenerMap = new Map();
  const targets = [...names].sort(([, a], [, b]) => a.localeCompare(b));
  for (const [target] of targets) {
    const seen = new Set<string>();
    for (let current: object | null = target; current; current = Object.getPrototypeOf(current)) {
      for (const key of Object.getOwnPropertyNames(current)) {
        if (!key.startsWith('on') || key.length === 2 || seen.has(key)) continue;
        // A nearer descriptor can hide an inherited event handler.
        seen.add(key);
        // Event handler attributes are readable and writable. Check both without invoking either.
        const descriptor = Object.getOwnPropertyDescriptor(current, key);
        if (!descriptor?.get || !descriptor.set) continue;
        const prototypes = handlers.get(key);
        if (prototypes) prototypes.push(target);
        else handlers.set(key, [target]);
      }
      if (!inherited || current === EventTarget.prototype) break;
    }
  }
  return { names, handlers: new Map([...handlers].sort(([a], [b]) => a.localeCompare(b))) };
};
