import { expect, it } from 'vitest';
import { canAnimateTracker } from './tracker-motion';

it.each([
  [{}, false],
  [{ hardwareConcurrency: 4, deviceMemory: 8 }, false],
  [{ hardwareConcurrency: 8, deviceMemory: 2 }, false],
  [{ hardwareConcurrency: 8, connection: { saveData: true } }, false],
  [{ hardwareConcurrency: 6 }, true],
  [{ hardwareConcurrency: 8, deviceMemory: 8 }, true],
] as const)('selects tracker motion for %o', (device, expected) => {
  expect(canAnimateTracker(device)).toBe(expected);
});
