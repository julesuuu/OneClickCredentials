import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ProfileAvatar } from '@/components/dashboard/profile-avatar';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { notificationQuery } from '@/lib/notifications';

vi.mock('next/image', () => ({ default: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/lib/auth-client', () => ({ authClient: { useSession: () => ({}) } }));
vi.mock('@/utils/uploadthing', () => {
  throw new Error('Rendering a profile should not load the upload client');
});
vi.mock('@/app/(student)/dashboard/profile/image-actions', () => ({
  updateProfileImage: vi.fn(),
}));

it.each([
  [0, '', 'Notifications, 0 unread'],
  [1, '1', 'Notifications, 1 unread'],
  [9, '9', 'Notifications, 9 unread'],
  [10, '9+', 'Notifications, 9+ (10 unread)'],
  [125, '9+', 'Notifications, 9+ (125 unread)'],
] as const)('names the badge and exact count for %i unread notifications', (count, badge, name) => {
  const client = new QueryClient();
  client.setQueryData(notificationQuery('student', false).queryKey, { unreadCount: count });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <NotificationBell userId="student" />
    </QueryClientProvider>,
  );
  expect(html).toContain(`aria-label="${name}"`);
  if (badge) expect(html).toContain(`>${badge}</span>`);
  else expect(html).not.toMatch(/>\d+\+?<\/span>/);
});

it('includes initials only while the photo button displays them', () => {
  const button = (image: string | null) => renderToStaticMarkup(
    <ProfileAvatar name="Mia Santos" image={image} provider="cloudinary" />,
  );
  const fallback = button(null);
  expect(fallback).toContain('>MS</span>');
  expect(fallback).toContain('aria-label="MS: Change profile photo for Mia Santos"');
  expect(button('/api/profile-photo?id=example')).toContain(
    'aria-label="Change profile photo for Mia Santos"',
  );
});

it('uses the same uppercase initials for a multi-part name in both labels', () => {
  const html = renderToStaticMarkup(
    <ProfileAvatar name="mia del Rosario" image={null} provider="uploadthing" />,
  );
  expect(html).toContain('>MD</span>');
  expect(html).toContain('aria-label="MD: Change profile photo for mia del Rosario"');
});
