// https://www.w3.org/TR/compute-pressure/#idl-index
interface PressureRecord {
  readonly source: string;
  readonly state: 'nominal' | 'fair' | 'serious' | 'critical';
  readonly time: DOMHighResTimeStamp;
  readonly ownContributionEstimate?: number | null;
  toJSON(): object;
}

interface PressureObserverOptions {
  sampleInterval?: number;
}

interface PressureObserver {
  observe(source: string, options?: PressureObserverOptions): Promise<void>;
  unobserve(source: string): void;
  disconnect(): void;
  takeRecords(): PressureRecord[];
}

declare const PressureObserver: {
  new(callback: (records: PressureRecord[], observer: PressureObserver) => void): PressureObserver;
  readonly knownSources: readonly string[];
};

interface Window {
  readonly PressureObserver?: typeof PressureObserver;
  readonly PressureRecord?: { prototype: PressureRecord };
}
