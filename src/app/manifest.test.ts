import sharp from 'sharp';
import { expect, it } from 'vitest';
import manifest from './manifest';

it('launches the guarded dashboard with standalone app icons', async () => {
  const app = manifest();
  expect(app).toMatchObject({
    name: 'OneClick Credentials',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
  });
  expect(app.icons?.map(icon => icon.sizes)).toEqual(['192x192', '512x512', '512x512']);
  for (const icon of app.icons ?? []) {
    const { width, height, format } = await sharp(`public${icon.src}`).metadata();
    expect(`${width}x${height}`).toBe(icon.sizes);
    expect(format).toBe('png');
  }
  expect(await sharp('src/app/apple-icon.png').metadata()).toMatchObject({
    width: 180, height: 180, hasAlpha: false,
  });
});
