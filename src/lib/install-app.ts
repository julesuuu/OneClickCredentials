export type InstallAction = {
  prompt?: () => Promise<void>;
  instructions?: string;
  ios?: boolean;
} | null;

const REMINDER_KEY = 'oneclick.install.remindAfter';
const REMINDER_DELAY = 14 * 24 * 60 * 60 * 1000;

export function canSuggestInstall(browser: Window, now = Date.now()) {
  try {
    const until = Number(browser.localStorage.getItem(REMINDER_KEY));
    return !Number.isFinite(until) || now >= until;
  } catch {
    return false;
  }
}

export function postponeInstall(browser: Window, now = Date.now()) {
  try {
    browser.localStorage.setItem(REMINDER_KEY, String(now + REMINDER_DELAY));
  } catch {
    // The menu still works when the browser disallows persistent storage.
  }
}

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function instructionsFor({ userAgent, maxTouchPoints }: Navigator): InstallAction {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) {
    return {
      ios: true,
      instructions: 'Tap Share, then Add to Home Screen and Add. If missing, open this page in Safari.',
    };
  }
  if (!/Android/.test(userAgent) || /;\s*wv\b/.test(userAgent)) return null;
  if (/Firefox\//.test(userAgent)) {
    return { instructions: 'Open the Firefox menu (⋮), tap Install or Add to Home screen, then confirm.' };
  }
  if (/SamsungBrowser\//.test(userAgent)) {
    return { instructions: 'In Samsung Internet, tap ☰ → Add page to → Home screen, then confirm.' };
  }
  if (/EdgA\//.test(userAgent)) {
    return { instructions: 'Open the Edge menu, tap Add to phone or Add to Home screen, then confirm.' };
  }
  if (/Chrome\//.test(userAgent) && !/OPR\//.test(userAgent)) {
    return {
      instructions: 'In Chrome, open the ⋮ menu, tap Add to Home screen, then Install.',
    };
  }
  return { instructions: 'Open your browser menu and look for Install or Add to Home screen.' };
}

// Keep the one-use event outside the drawer, which unmounts when closed.
export function watchInstallation(browser: Window, update: (action: InstallAction) => void) {
  const display = browser.matchMedia('(display-mode: standalone)');
  const navigator = browser.navigator as Navigator & { standalone?: boolean };
  const fallback = instructionsFor(navigator);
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
    postponeInstall(browser);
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
    postponeInstall(browser);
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
