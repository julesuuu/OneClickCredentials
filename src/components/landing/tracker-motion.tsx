'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface DeviceHints {
  hardwareConcurrency?: number;
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

export function canAnimateTracker(device: DeviceHints) {
  return (
    (device.hardwareConcurrency ?? 0) > 4 &&
    (device.deviceMemory === undefined || device.deviceMemory > 4) &&
    !device.connection?.saveData
  );
}

export function TrackerMotion({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tracker = ref.current;
    if (
      !tracker ||
      !window.IntersectionObserver ||
      !window.matchMedia('(prefers-reduced-motion: no-preference)').matches ||
      !canAnimateTracker(navigator)
    ) {
      return;
    }

    function finish() {
      observer.disconnect();
      tracker?.removeAttribute('data-playing');
      tracker?.removeEventListener('animationend', onEnd);
    }

    function onEnd(event: AnimationEvent) {
      if (event.target instanceof HTMLElement && event.target.hasAttribute('data-stamp')) {
        finish();
      }
    }

    tracker.addEventListener('animationend', onEnd);
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.5) {
          tracker.setAttribute('data-playing', '');
        } else if (tracker.hasAttribute('data-playing')) {
          finish();
          break;
        }
      }
    }, { threshold: 0.5 });
    observer.observe(tracker);
    return finish;
  }, []);

  return (
    <div ref={ref} aria-label="Sample request tracker preview" className="w-full">
      {children}
    </div>
  );
}
