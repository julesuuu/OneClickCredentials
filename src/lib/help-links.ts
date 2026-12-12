import type { HelpGuideId } from '@/app/help/guide-data';

/**
 * Maps a Better Auth view path (`/auth/<path>`) to the student help guide
 * that matches what the student is stuck on in that view.
 */
export function helpGuideForAuthPath(path: string): HelpGuideId {
  switch (path) {
    case 'email-otp':
    case 'email-verification':
      return 'otp';
    case 'forgot-password':
    case 'reset-password':
    case 'recover-account':
      return 'troubleshooting';
    default:
      return 'sign-in';
  }
}
