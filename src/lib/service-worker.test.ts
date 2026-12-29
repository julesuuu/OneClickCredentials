import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

const origin = 'https://example.org';
const source = readFileSync('public/sw.js', 'utf8');

function worker() {
  const handlers: Record<string, (event: object) => void> = {};
  const fallback = new Response('Offline');
  const cache = { add: vi.fn(), match: vi.fn().mockResolvedValue(fallback) };
  const caches = {
    open: vi.fn().mockResolvedValue(cache),
    keys: async () => ['unrelated', 'oneclick-offline-v0', 'oneclick-offline-v1'],
    delete: vi.fn(),
  };
  const fetch = vi.fn();
  const self = {
    location: { origin },
    registration: { showNotification: vi.fn() },
    clients: { claim: vi.fn(), openWindow: vi.fn(), matchAll: async () => [] },
    addEventListener: (name: string, handler: (event: object) => void) => {
      handlers[name] = handler;
    },
  };
  runInNewContext(source, { self, caches, fetch, URL, Request });
  function navigate(path = '/dashboard?tab=2', method = 'GET', mode = 'navigate') {
    const respondWith = vi.fn();
    handlers.fetch({ request: { url: new URL(path, origin).href, method, mode }, respondWith });
    return respondWith.mock.calls[0]?.[0];
  }
  return { handlers, navigate, fetch, caches, cache, fallback, self };
}

it('displays push messages and only opens the local tracker', async () => {
  const { handlers, self } = worker();
  const waitUntil = vi.fn();
  handlers.push({ data: { text: () => 'Pickup booked' }, waitUntil });
  expect(self.registration.showNotification).toHaveBeenCalledWith(
    'OneClickCredentials', expect.objectContaining({ body: 'Pickup booked' }),
  );
  handlers.notificationclick({
    notification: { close: vi.fn(), data: { url: 'https://example.net' } }, waitUntil,
  });
  await waitUntil.mock.calls.at(-1)?.[0];
  expect(self.clients.openWindow).toHaveBeenCalledWith(`${origin}/dashboard/transactions`);
});

it('stores only the public offline page and removes only obsolete offline caches', async () => {
  const { handlers, caches, cache } = worker();
  for (const name of ['install', 'activate']) {
    const waitUntil = vi.fn();
    handlers[name]({ waitUntil });
    await waitUntil.mock.calls[0][0];
  }
  expect(cache.add).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    url: `${origin}/offline.html`, credentials: 'omit', redirect: 'error',
  }));
  expect(caches.delete).toHaveBeenCalledExactlyOnceWith('oneclick-offline-v0');
});

it('leaves API, submission, cross-origin and background requests alone', () => {
  const { navigate, fetch } = worker();
  expect(navigate('/api')).toBeUndefined();
  expect(navigate('/api/checkout')).toBeUndefined();
  expect(navigate('/dashboard', 'POST')).toBeUndefined();
  expect(navigate('https://other.example/')).toBeUndefined();
  expect(navigate('/dashboard', 'GET', 'cors')).toBeUndefined();
  expect(fetch).not.toHaveBeenCalled();
});

it('falls back only on network failure, without storing any navigation response', async () => {
  const { navigate, fetch, cache, fallback } = worker();
  for (const status of [200, 302, 403, 500]) {
    const response = new Response(null, { status });
    fetch.mockResolvedValueOnce(response);
    expect(await navigate()).toBe(response);
  }
  expect(cache.match).not.toHaveBeenCalled();
  fetch.mockRejectedValueOnce(new TypeError('offline'));
  expect(await navigate()).toBe(fallback);
  expect(cache.match).toHaveBeenCalledWith('/offline.html');
  expect(cache.add).not.toHaveBeenCalled();
});
