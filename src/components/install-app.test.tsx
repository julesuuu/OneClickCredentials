import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { watchInstallation, type InstallAction } from '@/lib/install-app';
import { InstallApp } from './install-app';
import { InstallContext } from './pwa-provider';
import { SidebarProvider } from './ui/sidebar';
import { TooltipProvider } from './ui/tooltip';

function setup(userAgent: string, standalone = false) {
  const display = Object.assign(new EventTarget(), { matches: standalone });
  const browser = Object.assign(new EventTarget(), {
    navigator: { userAgent },
    matchMedia: () => display,
  });
  let current: InstallAction = null;
  const stop = watchInstallation(browser as unknown as Window, action => { current = action; });
  const read = (): InstallAction => current;
  return { browser, read, stop };
}

it('retains an install prompt while the menu is closed and consumes it once', async () => {
  const { browser, read, stop } = setup('Android Chrome/130');
  const prompt = vi.fn().mockResolvedValue({ outcome: 'dismissed' });
  browser.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
  expect(prompt).not.toHaveBeenCalled();
  const action = read();
  if (!action?.prompt) throw new Error('Missing install prompt');
  await action.prompt();
  await action.prompt();
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(read()?.instructions).toContain('Home screen');
  browser.dispatchEvent(new Event('appinstalled'));
  expect(read()).toBeNull();
  stop();
});

it('renders iPhone instructions and hides installation in standalone mode', () => {
  const ua = 'iPhone Version/18.0 Mobile Safari/604.1';
  const { read } = setup(ua);
  expect(read()?.instructions).toContain('Add to Home Screen');
  expect(read()?.instructions).toContain('Open as Web App');
  const menu = (value: InstallAction) => renderToStaticMarkup(
    <SidebarProvider>
      <TooltipProvider>
        <InstallContext.Provider value={value}><InstallApp /></InstallContext.Provider>
      </TooltipProvider>
    </SidebarProvider>,
  );
  expect(menu(read())).toContain('Install app');
  expect(menu(setup(ua, true).read())).not.toContain('Install app');
  expect(menu(setup('unknown').read())).not.toContain('Install app');
});

it.each([
  ['Android 14; Mobile; rv:135.0 Gecko/135.0 Firefox/135.0', 'Firefox'],
  ['Android SamsungBrowser/25 Chrome/130', 'Samsung Internet'],
  ['Android Chrome/130 EdgA/130', 'Edge'],
  ['iPhone FxiOS/130 Mobile Safari/604.1', 'Share'],
  ['Android Chrome/130 OPR/84', 'Home screen'],
])('provides manual installation in %s until a native prompt is available', (ua, label) => {
  const { read, browser, stop } = setup(ua);
  expect(read()?.instructions).toContain(label);
  browser.dispatchEvent(new Event('beforeinstallprompt'));
  expect(read()?.prompt).toBeTypeOf('function');
  stop();
  expect(setup(ua, true).read()).toBeNull();
});

it('restores the menu instructions when the browser withdraws an install event', async () => {
  const { browser, read, stop } = setup('Android Chrome/130');
  const prompt = vi.fn().mockRejectedValue(new Error('no longer available'));
  browser.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt }));
  await read()?.prompt?.();
  expect(prompt).toHaveBeenCalledOnce();
  expect(read()?.instructions).toContain('In Chrome');
  stop();
});
