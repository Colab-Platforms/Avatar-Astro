// Where to send someone after they sign in. Registration spans several pages and can include a Google profile step, so router
// state is lost on the way; this lives in sessionStorage (this tab only) for an hour. Only pages on this site are accepted.
const KEY = "mb_return_to";
const MAX_AGE_MS = 60 * 60_000;
const SIGN_IN_PAGES = /^\/(login|register|verify-otp|forgot-password|reset-password|google-onboarding)(\/|$)/;

function ownPath(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500 || !/^\/(?!\/)/.test(value)) return null;
  // Browsers read a backslash as a slash and drop control characters, so either could turn a path into another site's address.
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u0020\u007f]/.test(value)) return null;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin && !url.pathname.startsWith("//") && !SIGN_IN_PAGES.test(url.pathname) ? value : null;
  } catch {
    return null;
  }
}

export function rememberReturnPath(path: string): void {
  if (!ownPath(path)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    /* storage blocked: they land on the home page instead */
  }
}

/** Reads without removing: several redirects can run for one sign-in. The page they return to clears it. */
export function peekReturnPath(): string | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { path?: unknown; at?: unknown } | null;
    if (!saved || typeof saved.at !== "number" || Date.now() - saved.at > MAX_AGE_MS) return null;
    return ownPath(saved.path);
  } catch {
    return null;
  }
}

export function clearReturnPath(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* nothing was stored */
  }
}
