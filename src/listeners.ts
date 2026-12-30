import { constructorPrototypes } from './prototypes';

export type ListenerMap = Map<string, object[]>;

// Keep one name per prototype. Prefer HTMLImageElement over aliases such as Image.
const eventTargetPrototypes = (scope: object) => {
  const names = new Map<object, string>();
  for (const { key, name, constructor, prototype } of constructorPrototypes(scope)) {
    if (prototype !== EventTarget.prototype && !(prototype instanceof EventTarget)) continue;
    if (names.has(prototype)) {
      if (Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value !== constructor) continue;
      if (Object.getOwnPropertyDescriptor(constructor, 'name')?.value !== key) continue;
    }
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
