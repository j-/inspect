export type SensorOptions = {
  frequency?: number;
  referenceFrame?: 'device' | 'screen';
};

export interface SensorInstance extends EventTarget {
  start(): void;
  stop(): void;
  populateMatrix?(matrix: Float32Array): void;
}

type SensorConstructor = new (options?: SensorOptions) => SensorInstance;

type SensorDefinition = {
  permissions: string[];
  referenceFrame: boolean;
  measurements: Record<string, string>;
  orientation?: boolean;
};

// Constructor exposure, permission support and hardware availability are independent.
// https://www.w3.org/TR/generic-sensor/
// https://www.w3.org/TR/orientation-sensor/#model
const axes = (unit: string) => ({ x: unit, y: unit, z: unit });
const acceleration = { permissions: ['accelerometer'], referenceFrame: true, measurements: axes('m/s²') };
const magneticField = { permissions: ['magnetometer'], referenceFrame: true, measurements: axes('µT') };
const orientation = { referenceFrame: true, orientation: true, measurements: { quaternion: '' } };

export const sensors = {
  Accelerometer: acceleration,
  LinearAccelerationSensor: acceleration,
  GravitySensor: acceleration,
  Gyroscope: { permissions: ['gyroscope'], referenceFrame: true, measurements: axes('rad/s') },
  Magnetometer: magneticField,
  UncalibratedMagnetometer: {
    ...magneticField,
    measurements: { ...magneticField.measurements, xBias: 'µT', yBias: 'µT', zBias: 'µT' },
  },
  AbsoluteOrientationSensor: { ...orientation, permissions: ['accelerometer', 'gyroscope', 'magnetometer'] },
  RelativeOrientationSensor: { ...orientation, permissions: ['accelerometer', 'gyroscope'] },
  AmbientLightSensor: { permissions: ['ambient-light-sensor'], referenceFrame: false, measurements: { illuminance: 'lux' } },
  ProximitySensor: { permissions: ['proximity'], referenceFrame: false, measurements: { distance: 'cm', max: 'cm', near: '' } },
} satisfies Record<string, SensorDefinition>;

export type SensorName = keyof typeof sensors;
export const sensorNames = Object.keys(sensors) as SensorName[];

export const sensorConstructor = (name: SensorName) =>
  (window as Window & Partial<Record<SensorName, SensorConstructor>>)[name];
