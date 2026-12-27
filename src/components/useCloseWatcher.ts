import { useEffect, useEffectEvent } from 'react';

export type UseCloseWatcherOptions = {
  open: boolean;
  onClose: VoidFunction;
};

export type UseCloseWatcherResult = {
  supported: boolean;
};

export type UseCloseWatcher = {
  (options: UseCloseWatcherOptions): UseCloseWatcherResult;
};

export const useCloseWatcher: UseCloseWatcher = ({
  open,
  onClose,
}) => {
  const supported = typeof window !== 'undefined' && typeof window.CloseWatcher === 'function';
  const handleClose = useEffectEvent(() => onClose());

  useEffect(() => {
    if (!open || !supported) return;

    const controller = new AbortController();
    const { signal } = controller;
    const watcher = new CloseWatcher({ signal });
    watcher.addEventListener('close', handleClose, { signal });

    return () => controller.abort();
  }, [open, supported]);

  return { supported };
};
