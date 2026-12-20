export const SESSION_COOKIE_NAME = 'frostlink_sid';
const COOKIE_MAX_AGE_SECONDS = 30 * 24 * 60 * 60; // 30 days

/**
 * Generates an opaque, randomized session identifier containing no PII, tokens, or secrets.
 * Used for URL/cookie session tracking and rotated on every new login.
 */
export function generateOpaqueSessionId(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `fls_${hex}`;
}

export function setSessionCookie(sid: string): void {
  if (typeof document === 'undefined') return;
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(sid)}; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}; SameSite=Lax${secureFlag}`;
}

export function getSessionCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${SESSION_COOKIE_NAME}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      const raw = decodeURIComponent(trimmed.slice(prefix.length));
      if (/^fls_[a-f0-9]{24}$/.test(raw)) return raw;
    }
  }
  return null;
}

export function clearSessionCookie(): void {
  if (typeof document === 'undefined') return;
  const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const secureFlag = isHttps ? '; Secure' : '';
  document.cookie = `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
}

/** Rotate to a fresh opaque session ID on every new sign-in. */
export function rotateSession(): string {
  const sid = generateOpaqueSessionId();
  setSessionCookie(sid);
  return sid;
}

/** Ensure the current URL shows the obfuscated session ID without reloading or polluting history. */
export function syncSessionUrl(sid: string): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('sid') !== sid) {
      url.searchParams.set('sid', sid);
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore history API restrictions
  }
}

export function clearSessionUrl(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('sid')) {
      url.searchParams.delete('sid');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore history API restrictions
  }
}
