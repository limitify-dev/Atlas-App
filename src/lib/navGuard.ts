import { router } from 'expo-router';

/**
 * App-wide double-navigation guard.
 *
 * expo-router exposes a single imperative `router` object, and `useRouter()`
 * returns that very same object. Patching its `push`/`navigate` here — once, at
 * startup — therefore guards every navigation in the app without touching the
 * ~80 individual call sites.
 *
 * The problem it solves: a fast double-tap (or a button that fires onPress
 * twice) pushes the same screen onto the stack twice, so the user has to press
 * back twice and briefly sees a duplicated screen. We swallow a repeat push to
 * the *same* target that lands within a short lockout window. Navigating to a
 * *different* target is never blocked, so legitimate quick navigation still
 * works. `replace`/`back`/`dismiss` are left untouched — they don't stack.
 */
const LOCKOUT_MS = 800;

let lastKey: string | null = null;
let lastAt = 0;

function keyOf(href: unknown): string {
  try {
    return typeof href === 'string' ? href : JSON.stringify(href);
  } catch {
    return String(href);
  }
}

/** True when this href is a rapid repeat of the previous navigation. */
function isDuplicate(href: unknown): boolean {
  const key = keyOf(href);
  const now = Date.now();
  if (key === lastKey && now - lastAt < LOCKOUT_MS) return true;
  lastKey = key;
  lastAt = now;
  return false;
}

let installed = false;

export function installNavigationGuard() {
  if (installed) return;
  installed = true;

  const originalPush = router.push.bind(router);
  const originalNavigate = router.navigate.bind(router);

  router.push = ((href: Parameters<typeof router.push>[0], options?: unknown) => {
    if (isDuplicate(href)) return;
    return (originalPush as (h: unknown, o?: unknown) => void)(href, options);
  }) as typeof router.push;

  router.navigate = ((href: Parameters<typeof router.navigate>[0], options?: unknown) => {
    if (isDuplicate(href)) return;
    return (originalNavigate as (h: unknown, o?: unknown) => void)(href, options);
  }) as typeof router.navigate;
}
