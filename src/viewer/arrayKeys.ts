// Enumerate the array's own slots once, before reading any getters. A numeric
// spelling like "01" or "4294967295" is a named property, not an array index.
export const arrayKeys = (array: unknown[]) => {
  const indices: number[] = [];
  const properties: (string | symbol)[] = [];
  for (const key of Reflect.ownKeys(array)) {
    if (key === 'length') continue;
    if (typeof key === 'string') {
      const index = Number(key);
      if (Number.isInteger(index) && index >= 0 && index < 2 ** 32 - 1 && String(index) === key) {
        indices.push(index);
        continue;
      }
    }
    properties.push(key);
  }
  // Ordinary arrays already enumerate indices in order. Proxies can reorder them.
  if (indices.some((index, i) => i > 0 && index < indices[i - 1])) indices.sort((a, b) => a - b);
  return { indices, properties };
};
