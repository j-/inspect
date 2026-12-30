import { useMemo, useState } from 'react';
import { eager, listen } from '#/resource';

// Subscribe to the value the panel actually read. A missing or throwing
// property belongs in the panel and must not leave a waiting message behind.
export const useChangeEvent = (read: () => EventTarget | undefined, eventType = 'change') => {
  const [listening, setListening] = useState(false);
  const [change, setChange] = useState<Event>();
  const resource = useMemo(() => eager(read, {
    subscribeToValue: (target, { refresh }) => {
      if (typeof target?.addEventListener !== 'function') return () => {};
      const unsubscribe = listen(target, (event) => {
        setChange(event);
        refresh();
      }, eventType);
      setListening(true);
      return () => {
        setListening(false);
        setChange(undefined);
        unsubscribe();
      };
    },
  }), [read, eventType]);

  const changeResource = useMemo(() => change && eager(() => change), [change]);
  return { resource, change, changeResource, listening };
};
