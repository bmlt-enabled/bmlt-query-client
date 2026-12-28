/**
 * User agent handling. Browsers identify themselves, and setting our own header there costs
 * Firefox and Safari an extra CORS preflight per request, so it is only sent when it differs.
 */

/** Set at build time from package.json (see vite.config.ts) */
declare const __VERSION__: string;

/** The browser's own user agent, or undefined outside browsers */
function browserUserAgent(): string | undefined {
  const own = typeof navigator === 'undefined' ? undefined : navigator.userAgent;
  return own?.startsWith('Mozilla/') ? own : undefined;
}

/** The browser's own user agent, or the library's name and version outside browsers */
export function defaultUserAgent(): string {
  return browserUserAgent() ?? `bmlt-query-client/${__VERSION__}`;
}

/** Request headers for a user agent; empty when the browser already sends that one itself */
export function userAgentHeaders(userAgent: string): Record<string, string> {
  return userAgent === browserUserAgent() ? {} : { 'User-Agent': userAgent };
}
