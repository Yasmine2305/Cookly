// Sends on/off states (like, favourite, follow, ticked item…) to the server safely.
//
// The UI flips instantly; this module makes sure the server ends up in the LAST state the
// user chose, even after fast repeated taps: writes for the same key never run in parallel,
// and taps made while a write is in flight are merged into one final write.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

type Pending = { want: boolean; promise: Promise<void> };
const pending = new Map<string, Pending>();

/** Failed write: `confirmed` is the state the server is known to be in, to roll the screen back to. */
export type SyncError = Error & { confirmed: boolean };

/**
 * `want` is the new state; the state before it is taken to be `!want` (it is a toggle).
 * On failure the promise rejects with a SyncError (see `rollbackTo`).
 */
export function syncState(key: string, want: boolean, write: (value: boolean) => Promise<unknown>): Promise<void> {
  const cur = pending.get(key);
  if (cur) { cur.want = want; return cur.promise; }
  const p: Pending = { want, promise: Promise.resolve() };
  pending.set(key, p);
  p.promise = (async () => {
    let confirmed = !want; // what the server holds before this burst of taps
    try {
      let sent: boolean | undefined;
      while (sent !== p.want) {
        sent = p.want;
        await write(sent);
        confirmed = sent;
      }
    } catch (e) {
      throw Object.assign(e instanceof Error ? e : new Error(String(e)), { confirmed });
    } finally {
      pending.delete(key);
    }
  })();
  return p.promise;
}

/** The state to show again after a failed sync (works offline: no reload needed). */
export function rollbackTo(e: unknown, fallback: boolean): boolean {
  const v = (e as Partial<SyncError>)?.confirmed;
  return typeof v === 'boolean' ? v : fallback;
}

/** Light tap feedback on phones (no-op on web). */
export function tapFeedback() {
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => { /* haptics unavailable */ });
}
