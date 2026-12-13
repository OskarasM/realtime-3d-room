import { useState, type ReactNode } from 'react'
import { useOccupants, useRecordedCompany, useRoomStore, type Status } from '../state/useRoomStore'
import { RENDER_DELAY_MS, TICK_HZ } from '../net/protocol'
import { TOUCH } from './touch'

/**
 * Three things to do, directly under the room.
 *
 * Between them they are the whole project: you move, somebody else moves, and
 * smoothing is the reason the second one looks like the first. Each step ticks
 * itself off when the room sees it happen.
 */
export function TryIt() {
  const tried = useRoomStore((s) => s.tried)
  const smoothing = useRoomStore((s) => s.smoothing)
  const toggleSmoothing = useRoomStore((s) => s.toggleSmoothing)
  const playing = useRoomStore((s) => s.recordingPlaying)
  const toggleRecording = useRoomStore((s) => s.toggleRecording)
  const status = useRoomStore((s) => s.status)
  const offline = status === 'error'
  const me = useRoomStore((s) => s.me)
  const recorded = useRecordedCompany()
  const others = useOccupants().filter((p) => p.id !== me?.id).length

  return (
    <ol className="try-it" aria-label="Try it in three steps">
      <Step n={1} title="Move" done={tried.moved}>
        {TOUCH ? (
          <p>Tap the floor and you walk there. Swipe sideways to look around.</p>
        ) : (
          <>
            <p>Click the floor and you walk there. Drag to look around.</p>
            <p className="step-actions step-keys">
              <Key>W</Key> <Key>A</Key> <Key>S</Key> <Key>D</Key> or the arrow keys
            </p>
          </>
        )}
      </Step>

      <Step n={2} title="See someone else move" done={tried.met}>
        <p>
          {company(status, recorded, others)} {offline ? null : INVITE}
        </p>
        <div className="step-actions">
          {offline ? null : TOUCH ? <ShareLink /> : <SecondWindow />}
          {recorded ? (
            <button className="button" type="button" onClick={toggleRecording}>
              {playing ? 'Pause recording' : 'Play recording'}
            </button>
          ) : null}
        </div>
      </Step>

      <Step n={3} title="Turn smoothing off, then on" done={tried.compared}>
        <p>
          {smoothing
            ? `Others glide, because you see them ${RENDER_DELAY_MS} ms late.`
            : `Others jump, because you see only the ${TICK_HZ} positions that arrive each second.`}
        </p>
        <div className="step-actions">
          <button className="toggle" type="button" onClick={toggleSmoothing} aria-pressed={smoothing}>
            <span>Smoothing</span>
            <span className={smoothing ? 'toggle-on' : 'toggle-off'}>{smoothing ? 'on' : 'off'}</span>
          </button>
        </div>
      </Step>
    </ol>
  )
}

const INVITE = TOUCH
  ? 'Open this page on another device to join yourself.'
  : 'Open a second window to join yourself.'

/** Who the visitor is looking at, and whether they are real. */
function company(status: Status, recorded: boolean, others: number): string {
  if (recorded) {
    return status === 'ready'
      ? 'Nobody else is here, so the blue visitor is a recording.'
      : 'The live room is not answering, so the blue visitor is a recording.'
  }
  if (status === 'full') return 'The room is full, so you are watching until somebody leaves.'
  if (others === 1) return 'One other person is here with you, live.'
  if (others > 1) return `${others} other people are here with you, live.`
  return 'Looking for other people.'
}

function Step({
  n,
  title,
  done,
  children,
}: {
  n: number
  title: string
  done: boolean
  children: ReactNode
}) {
  return (
    <li className={`step${done ? ' is-done' : ''}`}>
      <span className="step-mark" aria-hidden="true">
        {done ? <TickIcon /> : n}
      </span>
      <h2>
        {title}
        {done ? <span className="sr-only"> (done)</span> : null}
      </h2>
      {children}
    </li>
  )
}

/**
 * A window rather than a tab. A browser stops drawing a tab it is not showing,
 * so a second tab hides the first and then freezes it, and the point is to see
 * both at once.
 */
function SecondWindow() {
  const open = () => {
    const width = Math.min(760, Math.round(screen.availWidth / 2))
    const left = screen.availWidth - width
    window.open(
      window.location.href,
      '_blank',
      `popup,noopener,width=${width},height=${screen.availHeight},left=${left},top=0`,
    )
  }

  return (
    <button className="button is-primary" type="button" onClick={open}>
      Open a second window
    </button>
  )
}

/** A phone shows one window at a time, so the second visitor is another device. */
function ShareLink() {
  const [said, setSaid] = useState<string | null>(null)

  const share = async () => {
    const url = window.location.origin
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ url, title: document.title })
      } else {
        await navigator.clipboard.writeText(url)
        setSaid('Link copied')
      }
    } catch (error) {
      // Closing the share sheet rejects too, and that is not a failure.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setSaid('Could not share')
    }
  }

  return (
    <button className="button is-primary" type="button" onClick={share}>
      <span role="status">{said ?? 'Share the link'}</span>
    </button>
  )
}

function Key({ children }: { children: string }) {
  return <kbd className="key">{children}</kbd>
}

function TickIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16">
      <path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  )
}
