/**
 * Who this window is, which is a different question from whose browser it is.
 *
 * Supabase keeps one session per browser, so every window of it signs in as the
 * same account. That is right for the guestbook, where one visitor is one
 * signature. It is wrong for the room: presence is keyed by id, so a second
 * window using the account id replaced the first one instead of joining it.
 *
 * The first window takes the account id, which keeps its name matching the
 * guestbook on every later visit. Any window opened while that one is still
 * here gets an id of its own. No extra account is made for it.
 *
 * A Web Lock decides which window is first. The browser releases it when the
 * window closes, reloads or crashes, and a duplicated tab does not inherit it,
 * which is where an id kept in sessionStorage goes wrong.
 */
let claimed: Promise<string> | null = null

export function claimIdentity(accountId: string): Promise<string> {
  claimed ??= new Promise((resolve) => {
    if (!('locks' in navigator)) {
      resolve(freshId())
      return
    }
    navigator.locks
      .request(`room-identity:${accountId}`, { ifAvailable: true }, (lock) => {
        resolve(lock ? accountId : freshId())
        // Never settles, so the lock is held for as long as this window lives.
        return lock ? new Promise<void>(() => {}) : undefined
      })
      .catch(() => resolve(freshId()))
  })
  return claimed
}

/** One sign-in at a time, or two windows opened together make two accounts. */
export function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  if (!('locks' in navigator)) return work()
  return navigator.locks.request('room-sign-in', work) as Promise<T>
}

/** Not crypto.randomUUID(), which does not exist on a plain http address such
 *  as a dev server opened from a phone. */
export function freshId(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
    n.toString(16).padStart(8, '0'),
  ).join('-')
}
