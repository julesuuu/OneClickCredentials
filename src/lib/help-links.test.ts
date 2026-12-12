import { describe, expect, it } from 'vitest';

import { HELP_GUIDE_IDS, isHelpGuideId } from '@/app/help/guide-data';

import { helpGuideForAuthPath } from './help-links';

describe('helpGuideForAuthPath', () => {
  it.each([
    'sign-in',
    'sign-up',
    'two-factor',
    'magic-link',
    'accept-invitation',
  ])('maps %s to the sign-in guide', (path) => {
    expect(helpGuideForAuthPath(path)).toBe('sign-in');
  });

  it.each(['email-otp', 'email-verification'])('maps %s to otp', (path) => {
    expect(helpGuideForAuthPath(path)).toBe('otp');
  });

  it.each(['forgot-password', 'reset-password', 'recover-account'])(
    'maps %s to troubleshooting',
    (path) => {
      expect(helpGuideForAuthPath(path)).toBe('troubleshooting');
    },
  );

  it('defaults unknown paths to sign-in', () => {
    expect(helpGuideForAuthPath('whatever')).toBe('sign-in');
  });
});

describe('isHelpGuideId', () => {
  it('accepts the eight ids and rejects everything else', () => {
    for (const id of HELP_GUIDE_IDS) {
      expect(isHelpGuideId(id)).toBe(true);
    }
    expect(isHelpGuideId('xyz')).toBe(false);
    expect(isHelpGuideId('')).toBe(false);
    expect(isHelpGuideId(undefined)).toBe(false);
    expect(isHelpGuideId(['otp'])).toBe(false);
  });
});
