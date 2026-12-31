// Loads a screen's code the first time it opens, so the game starts with less to download (extra item I9).
import { Suspense, lazy, type ComponentType } from 'react';

const loaders: Array<() => Promise<unknown>> = [];

export function lazyScreen<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P> {
  loaders.push(load);
  const Lazy = lazy(() => load().then((c) => ({ default: c })));
  function Screen(props: P) {
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    );
  }
  return Screen;
}

/** Fetches every screen in the background once the game is idle, so the first open is instant. */
export function preloadScreens(): void {
  const run = () => loaders.forEach((l) => void l().catch(() => {}));
  const w = globalThis as typeof globalThis & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 8000 });
  else setTimeout(run, 4000);
}
