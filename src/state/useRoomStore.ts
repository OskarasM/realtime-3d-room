import { create } from 'zustand'
import type { PresenceMeta } from '../net/protocol'

export type Status = 'booting' | 'connecting' | 'ready' | 'full' | 'error'

export type Stats = {
  /** Broadcasts we sent in the last second. */
  out: number
  /** Broadcasts we received in the last second, from everybody. */
  in: number
  /** Inbound packets refused by parseMove in the last second. */
  bad: number
  /**
   * Median gap between two consecutive packets from the same sender, over the
   * last five seconds. Zero until somebody else is moving. This is the same
   * quantity the spike reports as inter-arrival p50, measured live. The
   * recorded visitor is not a sender and never contributes to it.
   */
  gapMs: number
  fps: number
}

/** The three things the panel under the room asks a visitor to try. */
export type Tried = { moved: boolean; met: boolean; compared: boolean }

type RoomState = {
  status: Status
  error: string | null
  me: PresenceMeta | null
  /** The Supabase account behind this browser. Not the same as me.id in a
   *  second window, and null when there is no account to be had. */
  accountId: string | null
  /** Everyone tracked in presence, including you. Changes on join and leave only. */
  roster: Record<string, PresenceMeta>
  /** True once we know who is here, or have waited long enough to stop asking. */
  settled: boolean
  /** Off shows the unsmoothed failure case. It is a demo control, not a setting. */
  smoothing: boolean
  recordingPlaying: boolean
  tried: Tried
  stats: Stats

  setStatus: (status: Status, error?: string | null) => void
  setMe: (me: PresenceMeta, accountId?: string | null) => void
  setRoster: (roster: Record<string, PresenceMeta>) => void
  setSettled: () => void
  setStats: (stats: Partial<Stats>) => void
  toggleSmoothing: () => void
  toggleRecording: () => void
  markTried: (step: 'moved' | 'met') => void
}

const prefersStill =
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const useRoomStore = create<RoomState>((set, get) => ({
  status: 'booting',
  error: null,
  me: null,
  accountId: null,
  roster: {},
  settled: false,
  smoothing: true,
  // Motion nobody asked for waits to be asked for when the system says so.
  recordingPlaying: !prefersStill,
  tried: { moved: false, met: false, compared: false },
  stats: { out: 0, in: 0, bad: 0, gapMs: 0, fps: 0 },

  setStatus: (status, error = null) =>
    // Losing the connection empties the room. The alternative is everybody
    // frozen mid-step, still listed as here. The next sync fills it again.
    set(status === 'error' ? { status, error, roster: {}, settled: true } : { status, error }),
  setMe: (me, accountId = null) => set({ me, accountId }),
  setRoster: (roster) => set({ roster }),
  setSettled: () => {
    if (!get().settled) set({ settled: true })
  },
  setStats: (stats) => set((s) => ({ stats: { ...s.stats, ...stats } })),
  toggleSmoothing: () =>
    set((s) => ({
      smoothing: !s.smoothing,
      // Done once they have seen it both ways, so on the way back to on.
      tried: s.smoothing ? s.tried : { ...s.tried, compared: true },
    })),
  toggleRecording: () => set((s) => ({ recordingPlaying: !s.recordingPlaying })),
  // Called from the frame loop, so it has to cost nothing once it is done.
  markTried: (step) => {
    const { tried } = get()
    // Watching somebody else is the second step, so it waits for the first.
    if (tried[step] || (step === 'met' && !tried.moved)) return
    set({ tried: { ...tried, [step]: true } })
  },
}))

/** Everyone in the room including you, in join order, for stable list rendering. */
export function useOccupants(): PresenceMeta[] {
  const roster = useRoomStore((s) => s.roster)
  return Object.values(roster).sort((a, b) => a.joinedAt - b.joinedAt)
}

/**
 * Whether to show the recorded visitor: only when nobody else is here.
 *
 * Waits for `settled`, or it would appear for the moment between the page
 * opening and the first presence sync and then vanish as real people arrived.
 */
export function useRecordedCompany(): boolean {
  return useRoomStore(
    (s) =>
      s.settled && s.status !== 'full' && !Object.keys(s.roster).some((id) => id !== s.me?.id),
  )
}
