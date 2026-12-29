import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'OneClick Credentials',
    short_name: 'OneClick',
    description: 'Request school documents and track their status.',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    background_color: '#fafafa',
    theme_color: '#fafafa',
    icons: [
      { src: '/pwa/192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa/512.png', sizes: '512x512', type: 'image/png' },
      { src: '/pwa/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
