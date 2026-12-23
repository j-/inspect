import { useCallback, useEffect, useRef, useState } from 'react';
import type { SensorInstance } from '#/sensors';

type SensorErrorEvent = Event & { error: DOMException };

export type SensorActivity = {
  phase: 'created' | 'starting' | 'active' | 'stopped' | 'error' | 'failed';
  activate?: Event;
  reading?: Event;
  error?: SensorErrorEvent;
};

// Keep only the latest event of each kind. A reading event is a notification,
// and the actual measurements remain on the live sensor.
export const useSensorEvents = (sensor: SensorInstance) => {
  const [activity, setActivity] = useState<SensorActivity>({ phase: 'created' });
  const started = useRef(false);

  useEffect(() => {
    const onActivate = (event: Event) => {
      if (started.current) setActivity((current) => ({ ...current, phase: 'active', activate: event }));
    };
    const onReading = (event: Event) => {
      if (started.current) setActivity((current) => ({ ...current, phase: 'active', reading: event }));
    };
    const onError = (event: Event) => {
      if (!started.current) return;
      started.current = false;
      setActivity((current) => ({ ...current, phase: 'error', error: event as SensorErrorEvent }));
    };

    sensor.addEventListener('activate', onActivate);
    sensor.addEventListener('reading', onReading);
    sensor.addEventListener('error', onError);
    return () => {
      sensor.removeEventListener('activate', onActivate);
      sensor.removeEventListener('reading', onReading);
      sensor.removeEventListener('error', onError);
      if (started.current) {
        started.current = false;
        try {
          sensor.stop();
        } catch (error) {
          console.error('Failed to stop the previous sensor', error);
        }
      }
    };
  }, [sensor]);

  const start = useCallback(() => {
    // Starting an already active sensor leaves its readings and listeners intact.
    if (started.current) return sensor.start();
    started.current = true;
    setActivity({ phase: 'starting' });
    try {
      return sensor.start();
    } catch (error) {
      started.current = false;
      setActivity({ phase: 'failed' });
      throw error;
    }
  }, [sensor]);

  const stop = useCallback(() => {
    const result = sensor.stop();
    started.current = false;
    setActivity((current) => ({ ...current, phase: 'stopped' }));
    return result;
  }, [sensor]);

  return { activity, start, stop };
};
