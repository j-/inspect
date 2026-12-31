import { canRenderUnquotedPropertyKey, isFunction, isObject, renderFullPath } from './viewer/utils';

// Keep the part we can inspect even if a proxy throws or reports a cycle.
export const prototypeChain = (value: unknown) => {
  const seen = new Set<object>();
  try {
    while ((isObject(value) || isFunction(value)) && !seen.has(value)) {
      seen.add(value);
      value = Object.getPrototypeOf(value);
    }
    return { prototypes: [...seen] };
  } catch (error) {
    return { prototypes: [...seen], error };
  }
};

// Discover non-enumerable globals too, without calling window getters or constructors.
export function* constructorPrototypes(scope: object) {
  for (const key of Reflect.ownKeys(scope)) {
    const constructor = Object.getOwnPropertyDescriptor(scope, key)?.value;
    if (!isFunction(constructor)) continue;
    let prototype: unknown;
    try {
      prototype = Object.getOwnPropertyDescriptor(constructor, 'prototype')?.value;
      if (!isObject(prototype) && !isFunction(prototype)) continue;
      // Generators also have prototypes. Using the candidate only as newTarget
      // checks for [[Construct]] without calling it.
      Reflect.construct(Object, [], constructor);
    } catch {
      // A non-constructor or inaccessible proxy shouldn't prevent other inspections.
      continue;
    }

    const name = typeof key === 'string' && canRenderUnquotedPropertyKey(key) ? key : renderFullPath(['window', key]);
    yield { key, name, constructor, prototype };
  }
}
