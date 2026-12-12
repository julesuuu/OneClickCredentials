import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';

import { guides } from './guides.en';

it('ships complete guides with readable steps and local illustrations', () => {
  expect(guides.map((guide) => guide.id)).toEqual([
    'sign-in',
    'otp',
    'request',
    'payment',
    'tracking',
    'notifications',
    'pickup',
    'troubleshooting',
  ]);
  for (const { steps } of guides) {
    expect(steps.some((step) => step.visual)).toBe(true);
    for (const { instruction, visual } of steps) {
      expect(instruction.trim()).not.toBe('');
      if (!visual) continue;
      expect(visual.key).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      if (visual.kind === 'capture') {
        expect(visual.alt.trim()).not.toBe('');
        expect(existsSync(`public/help/en/${visual.key}.webp`), visual.key).toBe(true);
      } else {
        expect(visual.label).toBe('Example');
      }
    }
  }
});
