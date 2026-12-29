export type InstallAction = {
  prompt?: () => Promise<void>;
  instructions?: string;
} | null;

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function instructionsFor(userAgent: string): InstallAction {
  if (/iPhone|iPad|iPod/.test(userAgent)) {
    return { instructions: 'In Safari, tap Share, then Add to Home Screen and Add.' };
  }
  if (/Android/.test(userAgent) && /Chrome\//.test(userAgent) &&
      !/SamsungBrowser|EdgA|OPR\/|;\s*wv\b/.test(userAgent)) {
    return {
      instructions: 'In Chrome, open the ⋮ menu, tap Add to Home screen, then Install.',
    };
  }
  return null;
}

// Keep the one-use event outside the drawer, which unmounts when closed.
export function watchInstallation(browser: Window, update: (action: InstallAction) => void) {
  const display = browser.matchMedia('(display-mode: standalone)');
  const navigator = browser.navigator as Navigator & { standalone?: boolean };
  const fallback = instructionsFor(navigator.userAgent);
  let installed = false;
  let pending: InstallEvent | undefined;

  function refresh() {
    if (installed || display.matches || navigator.standalone) {
      pending = undefined;
      update(null);
    } else {
      update(pending ? { prompt } : fallback);
    }
  }

  async function prompt() {
    const event = pending;
    if (!event) return;
    pending = undefined;
    update(null);
    try {
      const choice = await event.prompt();
      if (choice?.outcome === 'accepted') installed = true;
    } catch {
      // A browser may withdraw the event. Restore manual instructions if available.
    }
    refresh();
  }

  function capture(event: Event) {
    event.preventDefault();
    pending = event as InstallEvent;
    refresh();
  }

  function complete() {
    installed = true;
    refresh();
  }

  refresh();
  display.addEventListener('change', refresh);
  browser.addEventListener('beforeinstallprompt', capture);
  browser.addEventListener('appinstalled', complete);
  return () => {
    display.removeEventListener('change', refresh);
    browser.removeEventListener('beforeinstallprompt', capture);
    browser.removeEventListener('appinstalled', complete);
  };
}
