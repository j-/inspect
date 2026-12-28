import { useState } from 'react';

type RequestOptionsState<T> = {
  options: Partial<T>;
  revision: number;
};

export const useRequestOptions = <T extends object>(id: string, onChange?: () => void, initial: Partial<T> = {}) => {
  const [{ options, revision }, setState] = useState<RequestOptionsState<T>>({ options: initial, revision: 0 });

  const field = <K extends keyof T & string>(name: K) => ({
    id: `${id}/${name}`,
    label: name,
    value: options[name],
    onChange: (value: T[K] | undefined) => {
      if (Object.is(options[name], value)) return;
      onChange?.();
      setState((current) => {
        const next = { ...current.options };
        if (value === undefined) delete next[name];
        else next[name] = value;
        return { options: next, revision: current.revision + 1 };
      });
    },
  });

  // Key the result by revision so edits reset the invocation without remounting its fields.
  return { field, revision, options: Object.keys(options).length ? options : undefined };
};
