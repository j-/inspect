export type PropertyRead = { value: unknown } | { error: string; value?: never };

export const readProperty = (object: object, key: PropertyKey): PropertyRead => {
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
