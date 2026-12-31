import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';

import { guides } from './guides.en';
import { guides as filipino } from './guides.fil';

it('keeps the Filipino guides aligned with the English steps and screenshots', () => {
  expect(filipino.map(({ id }) => id)).toEqual(guides.map(({ id }) => id));
  for (const [index, guide] of guides.entries()) {
    const translated = filipino[index];
    expect(translated.title).not.toBe(guide.title);
    expect(translated.steps).toHaveLength(guide.steps.length);
    for (const [stepIndex, step] of guide.steps.entries()) {
      const { instruction, note, visual } = translated.steps[stepIndex];
      expect(instruction.trim()).not.toBe('');
      expect(instruction).not.toBe(step.instruction);
      expect(Boolean(note?.trim())).toBe(Boolean(step.note));
      expect(visual?.key).toBe(step.visual?.key);
      expect(visual?.kind).toBe(step.visual?.kind);
      if (visual?.kind === 'capture' && step.visual?.kind === 'capture') {
        expect(visual.alt.trim()).not.toBe('');
        expect(visual.alt).not.toBe(step.visual.alt);
        expect(visual.height).toBe(step.visual.height);
      } else if (visual?.kind === 'example') {
        expect(visual.label).toBe('Halimbawa');
      }
    }
  }
});

it('ships complete guides with readable steps and local illustrations', () => {
  expect(guides.map((guide) => guide.id)).toEqual([
    'sign-in',
    'otp',
    'install',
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

it('covers both phones and iCloud Junk in both languages', () => {
  for (const language of [guides, filipino]) {
    const text = (id: string) => JSON.stringify(language.find(guide => guide.id === id)?.steps);
    for (const term of ['Android', 'Chrome', 'iPhone', 'Safari', 'Install app', 'Add to Home Screen']) {
      expect(text('install')).toContain(term);
    }
    for (const id of ['otp', 'notifications', 'troubleshooting']) {
      expect(text(id)).toMatch(/iCloud.*Junk.*Inbox/);
    }
  }
});

it('names both payment status controls and the registrar in both languages', () => {
  for (const language of [guides, filipino]) {
    const payment = language.find(({ id }) => id === 'payment');
    const notes = payment?.steps.map(({ note }) => note).join(' ');
    expect(notes).toContain('Check payment status');
    expect(notes).toContain('Refresh status');
    expect(notes).toContain('registrar');
  }
});
