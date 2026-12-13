import { useOccupants, useRecordedCompany, useRoomStore } from '../state/useRoomStore'
import { RENDER_DELAY_MS, ROOM_CAPACITY, TICK_HZ } from '../net/protocol'

/**
 * Who is here, over the scene.
 *
 * Opaque, hairline bordered, square cornered. Not a glass panel: blurring the
 * thing you are reading names off costs a compositing pass to make them harder
 * to read, and a translucent panel over a moving 3D scene has no stable
 * contrast ratio at all.
 *
 * The figures are folded away. They are for somebody who already knows what
 * they are looking at, and six of them were the first thing everybody else saw.
 */
export function Hud() {
  const me = useRoomStore((s) => s.me)
  const status = useRoomStore((s) => s.status)
  const stats = useRoomStore((s) => s.stats)
  const occupants = useOccupants()
  const recorded = useRecordedCompany()

  return (
    <section className="panel hud" aria-label="People in the room">
      <header className="panel-head">
        <span className={`status-dot is-${status}`} aria-hidden="true" />
        <h2>In the room</h2>
        <span className="panel-count">
          {status === 'error' ? 'offline' : `${occupants.length} of ${ROOM_CAPACITY}`}
        </span>
      </header>

      <ul className="roster">
        {occupants.map((p) => (
          <li key={p.id}>
            <span className="swatch" style={{ backgroundColor: p.colour }} aria-hidden="true" />
            <span className="roster-name">{p.name}</span>
            {p.id === me?.id ? <span className="roster-tag">you</span> : null}
          </li>
        ))}
        {recorded ? (
          <li className="is-recorded">
            <span className="swatch" aria-hidden="true" />
            <span className="roster-name">Recorded visitor</span>
            <span className="roster-tag">not live</span>
          </li>
        ) : null}
      </ul>

      <details className="readout">
        <summary>Live numbers</summary>
        {/* Fixed row heights: these update once a second, and a panel that
            resizes when a figure gains a digit is hard to read. */}
        <dl>
          <Stat label="Pictures drawn a second" term="fps" value={stats.fps} />
          <Stat label="Updates you send a second" term={`out, up to ${TICK_HZ}`} value={stats.out} />
          <Stat label="Updates you receive a second" term="in" value={stats.in} />
          <Stat
            label="Time between updates"
            term="gap, median"
            value={stats.gapMs === 0 ? '--' : `${stats.gapMs} ms`}
          />
          <Stat label="How late you see others" term="render delay" value={`${RENDER_DELAY_MS} ms`} />
          {/* Only shown once it has happened. A permanent zero invites the
              reader to wonder what is wrong with it. */}
          {stats.bad > 0 ? (
            <Stat label="Broken updates ignored" term="refused" value={stats.bad} warn />
          ) : null}
        </dl>
      </details>
    </section>
  )
}

function Stat({
  label,
  term,
  value,
  warn,
}: {
  label: string
  term: string
  value: string | number
  warn?: boolean
}) {
  return (
    <div className="readout-row">
      <dt>
        {label} <span>{term}</span>
      </dt>
      <dd className={warn ? 'is-warn' : undefined}>{value}</dd>
    </div>
  )
}
