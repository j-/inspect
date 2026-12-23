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

declare const Accelerometer: SensorConstructor;
declare const LinearAccelerationSensor: SensorConstructor;
declare const GravitySensor: SensorConstructor;
declare const Gyroscope: SensorConstructor;
declare const Magnetometer: SensorConstructor;
declare const UncalibratedMagnetometer: SensorConstructor;
declare const AbsoluteOrientationSensor: SensorConstructor;
declare const RelativeOrientationSensor: SensorConstructor;
declare const AmbientLightSensor: SensorConstructor;
declare const ProximitySensor: SensorConstructor;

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

export const hasSensorConstructor = (name: SensorName) => typeof Reflect.get(window, name) === 'function';

// Resolve the global only on evaluation. A missing identifier throws a native
// ReferenceError, whereas constructing a missing window property throws a TypeError.
export const createSensor = (name: SensorName, ...args: [options?: SensorOptions]): SensorInstance => {
  switch (name) {
    case 'Accelerometer': return new Accelerometer(...args);
    case 'LinearAccelerationSensor': return new LinearAccelerationSensor(...args);
    case 'GravitySensor': return new GravitySensor(...args);
    case 'Gyroscope': return new Gyroscope(...args);
    case 'Magnetometer': return new Magnetometer(...args);
    case 'UncalibratedMagnetometer': return new UncalibratedMagnetometer(...args);
    case 'AbsoluteOrientationSensor': return new AbsoluteOrientationSensor(...args);
    case 'RelativeOrientationSensor': return new RelativeOrientationSensor(...args);
    case 'AmbientLightSensor': return new AmbientLightSensor(...args);
    case 'ProximitySensor': return new ProximitySensor(...args);
  }
};
