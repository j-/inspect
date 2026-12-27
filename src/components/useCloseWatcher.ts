import { useCallback, useEffect, useMemo, useRef } from 'react';

export type UseCloseWatcherOptions = {
  open: boolean;
  onClose: VoidFunction;
};

export type UseCloseWatcherResult = {
  supported: boolean;
  onCloseWithWatcher: VoidFunction;
};

export type UseCloseWatcher = {
  (options: UseCloseWatcherOptions): UseCloseWatcherResult;
};

export const useCloseWatcher: UseCloseWatcher = ({
  open,
  onClose,
}) => {
  const watcherRef = useRef<CloseWatcher>(null);

  useEffect(() => {
    if (typeof window.CloseWatcher !== 'function') return;
    if (!open) return;

    const controller = new AbortController();
    const { signal } = controller;

    const watcher = new CloseWatcher({ signal });
    watcher.addEventListener('close', onClose, { signal });
    watcherRef.current = watcher;

    return () => controller.abort();
  }, [open, onClose]);

  const onCloseWithWatcher = useCallback(() => {
    watcherRef.current?.close();
    onClose();
  }, [onClose]);

  return useMemo<UseCloseWatcherResult>(() => ({
    supported: typeof window.CloseWatcher === 'function',
    onCloseWithWatcher,
  }), [
    onCloseWithWatcher,
  ]);
};
