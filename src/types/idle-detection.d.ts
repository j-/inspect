// https://wicg.github.io/idle-detection/#idl-index
interface IdleOptions {
  threshold?: number;
  signal?: AbortSignal;
}

interface IdleDetector extends EventTarget {
  readonly userState: 'active' | 'idle' | null;
  readonly screenState: 'locked' | 'unlocked' | null;
  onchange: ((this: IdleDetector, event: Event) => void) | null;
  start(options?: IdleOptions): Promise<void>;
}

declare const IdleDetector: {
  new(): IdleDetector;
  requestPermission(): Promise<PermissionState>;
};

interface Window {
  readonly IdleDetector: typeof IdleDetector;
}
