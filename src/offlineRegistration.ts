import { onPromiseSettled } from './viewer/observePromise';

export const offlineScope = import.meta.env.BASE_URL;
export const offlineScript = offlineScope + 'sw.js';
export const registerOptions = { updateViaCache: 'none' } as const;

// The inspector can mount before the app shell finishes its first registration.
export const offlineChanges = new EventTarget();
export const refreshOffline = () => offlineChanges.dispatchEvent(new Event('change'));

export const registerOfflineWorker = () => {
  const request = navigator.serviceWorker.register(offlineScript, registerOptions);
  onPromiseSettled(request, refreshOffline);
  return request;
};
