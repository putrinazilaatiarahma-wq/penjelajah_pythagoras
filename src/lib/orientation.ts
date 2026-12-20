interface OrientationController {
  lock?: (orientation: 'landscape' | 'portrait' | 'any') => Promise<void>;
  unlock?: () => void;
}

export function isLikelyMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const hasTouch =
    'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  const smallSide = Math.min(window.innerWidth, window.innerHeight);
  return (hasTouch && smallSide <= 920) || smallSide <= 640;
}

export async function enterLandscapeMode(
  targetEl?: HTMLElement | null
): Promise<boolean> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return false;
  }

  let locked = false;
  const el = targetEl || document.documentElement;

  try {
    if (
      !document.fullscreenElement &&
      document.fullscreenEnabled &&
      typeof el?.requestFullscreen === 'function'
    ) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
    }
  } catch {
    // Fullscreen can be blocked in iframes or Safari; CSS fallback handles it.
  }

  try {
    const orientation = window.screen?.orientation as unknown as
      | OrientationController
      | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
      locked = true;
    }
  } catch {
    // Expected on iOS Safari, desktop browsers, or non-fullscreen contexts.
  }

  return locked;
}

export async function exitLandscapeMode(): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  try {
    const orientation = window.screen?.orientation as unknown as
      | OrientationController
      | undefined;
    if (orientation && typeof orientation.unlock === 'function') {
      orientation.unlock();
    }
  } catch {
    // Ignore unsupported unlock
  }

  try {
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      await document.exitFullscreen();
    }
  } catch {
    // Ignore exit fullscreen error
  }
}
