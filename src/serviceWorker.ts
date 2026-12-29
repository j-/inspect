import { listen, type ResourceUpdates } from './resource';

// The same worker can move between slots during installation and activation.
export const watchRegistration = (registration: ServiceWorkerRegistration, { refresh }: ResourceUpdates) => {
  const removers = new Map<ServiceWorker, () => void>();
  const update = () => {
    const workers = [registration.installing, registration.waiting, registration.active];
    for (const [worker, remove] of removers) {
      if (workers.includes(worker)) continue;
      remove();
      removers.delete(worker);
    }
    for (const worker of workers) {
      if (worker && !removers.has(worker)) removers.set(worker, listen(worker, update, 'statechange'));
    }
    refresh();
  };
  const unsubscribe = listen(registration, update, 'updatefound');
  update();
  return () => {
    unsubscribe();
    for (const remove of removers.values()) remove();
  };
};
