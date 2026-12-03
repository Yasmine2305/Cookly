// Turns any thrown value into a short message a user can act on, and reports it as a toast.
import { tr } from './i18n';

/** Human message for network / database / unknown errors. */
export function errorMessage(e: unknown): string {
  const raw = String((e as { message?: string })?.message ?? e ?? '').trim();
  const m = raw.toLowerCase();
  if (!raw) return tr('err.generic');
  if (m.includes('failed to fetch') || m.includes('network request failed') || m.includes('networkerror') || m.includes('load failed') || m.includes('timeout')) {
    return tr('err.offline');
  }
  if (m.includes('row-level security') || m.includes('permission denied')) return tr('err.forbidden');
  if (m.includes('jwt') || m.includes('refresh token')) return tr('err.session');
  if (m.includes('duplicate key')) return tr('err.duplicate');
  return raw.length > 140 ? raw.slice(0, 137) + '…' : raw;
}

type Sink = (msg: string) => void;
let sink: Sink = msg => console.warn(msg);

/** The app provider plugs its toast in here so any code can report an error. */
export function setErrorSink(s: Sink) { sink = s; }

/** Show the error to the user (never throws). */
export function reportError(e: unknown) {
  if (__DEV__) console.warn('[cookly]', e);
  sink(errorMessage(e));
}

/** Run an async action and report its failure instead of leaving an unhandled rejection. */
export function safely(fn: () => unknown) {
  try {
    const r = fn();
    if (r && typeof (r as Promise<unknown>).then === 'function') (r as Promise<unknown>).catch(reportError);
  } catch (e) { reportError(e); }
}
