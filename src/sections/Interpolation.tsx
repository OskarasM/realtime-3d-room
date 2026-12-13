import { useEffect, useRef, useState } from 'react'
import { Band } from '../ui/Band'
import { More } from '../ui/More'
import { Pane, type PaneHandle } from '../ui/Pane'
import { Replay } from '../net/replay'
import { packetTrace } from '../net/replay'
import { RENDER_DELAY_MS, TICK_HZ } from '../net/protocol'
import { SOURCE, SPIKE } from '../site'

/**
 * The comparison the whole project exists to make.
 *
 * Both panes read one SnapshotBuffer, filled from one recording. The left calls
 * sampleRaw(), which jumps to the newest packet. The right calls sample(), which
 * draws the position RENDER_DELAY_MS in the past, between the two packets either
 * side of that moment. Same data, same buffer, one method apart.
 *
 * It is the app's own src/net/interpolation.ts doing the work, not a
 * reimplementation of it for the page. A demo that reimplements the thing it is
 * demonstrating is only ever demonstrating the demo.
 */
export function Interpolation() {
  const rawPane = useRef<PaneHandle>(null)
  const smoothPane = useRef<PaneHandle>(null)
  const replay = useRef(new Replay())
  const frame = useRef(0)
  const clock = useRef(0)

  // Starts where a full room was measured, not at zero: a lost update is the
  // ordinary case this has to cope with.
  const [lossPct, setLossPct] = useState(Math.round(SPIKE.lossPct))
  const [running, setRunning] = useState(
    // Motion is the content here, so a reduced motion preference turns it into
    // something you start rather than removing it.
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [stats, setStats] = useState({ offered: 0, delivered: 0, p50: 0, p95: 0 })

  // Read from a ref inside the loop rather than from the closure, so moving the
  // slider does not have to tear down and restart the animation frame.
  const options = useRef({ lossPct })
  options.current = { lossPct }

  useEffect(() => {
    const draw = () => {
      replay.current.pump(clock.current, options.current)
      rawPane.current?.draw(replay.current.buffer.sampleRaw())
      smoothPane.current?.draw(replay.current.buffer.sample(clock.current))
    }
    // Once even when paused, or somebody with reduced motion gets two empty
    // squares until they press play.
    draw()
    if (!running) return

    let last = performance.now()
    let lastPublish = 0
    const loop = (now: number) => {
      // Its own clock, so a pause stops the recording instead of letting it
      // run on and then rush to catch up.
      clock.current += Math.min(Math.max(now - last, 0), 100)
      last = now
      draw()

      // The panes are written to every frame; React hears about the numbers
      // four times a second, which is as often as a p95 is worth reading.
      if (now - lastPublish > 250) {
        lastPublish = now
        setStats(replay.current.stats())
      }

      frame.current = requestAnimationFrame(loop)
    }

    frame.current = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame.current)
  }, [running])

  const deliveredPct =
    stats.offered === 0 ? 100 : Math.round((stats.delivered / stats.offered) * 1000) / 10

  return (
    <Band
      id="interpolation"
      mark={`${RENDER_DELAY_MS} ms late`}
      title="Slightly late looks smoother"
      lede={
        <>
          Positions arrive {TICK_HZ} times a second, and a screen redraws more often than that. Draw
          each one as it lands and people jump. Draw them {RENDER_DELAY_MS} ms late and there is
          nearly always a next position to glide towards.
        </>
      }
    >
      <div className="lab">
        <div className="panes">
          <Pane
            ref={rawPane}
            label="Smoothing off"
            note="drawn on arrival"
            tone="warn"
            description="A top-down view of one person walking a square, moved to each position the moment it arrives."
          />
          <Pane
            ref={smoothPane}
            label="Smoothing on"
            note={`drawn ${RENDER_DELAY_MS} ms late`}
            tone="accent"
            description="The same person from the same updates, drawn between the two positions either side of the moment 120 ms ago."
          />
        </div>

        <div className="controls">
          <p>
            One recorded walk, drawn both ways by the code the room uses. Drag the slider to lose more
            of it on the way.
          </p>
          <Slider
            id="loss"
            label="Lost updates"
            value={lossPct}
            min={0}
            max={30}
            step={1}
            unit="%"
            onChange={setLossPct}
          />
          <p>
            A full room of {SPIKE.clients} lost {SPIKE.lossPct}% when I measured it, so the slider
            starts at {Math.round(SPIKE.lossPct)}%.
          </p>
          <button className="button" type="button" onClick={() => setRunning((r) => !r)}>
            {running ? 'Pause' : 'Play'}
          </button>
        </div>
      </div>

      <More label={`The measurements, and why ${RENDER_DELAY_MS} ms`}>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Arrival statistics, scrollable">
        <table className="data-table">
        <caption className="sr-only">
          Live arrival statistics for the replayed packet stream, against the figures measured by the
          spike
        </caption>
        <thead>
          <tr>
            <th scope="col">Measurement</th>
            <th scope="col">This replay, now</th>
            <th scope="col">Measured, 2 clients</th>
            <th scope="col">Measured, {SPIKE.clients} clients</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Typical gap between updates (p50)</th>
            <td className="num">{stats.p50} ms</td>
            <td className="num">{packetTrace.interArrivalMs.p50} ms</td>
            <td className="num">{SPIKE.p50} ms</td>
          </tr>
          <tr>
            <th scope="row">95% of gaps are shorter than (p95)</th>
            <td className="num">{stats.p95} ms</td>
            <td className="num">{packetTrace.interArrivalMs.p95} ms</td>
            <td className="num">{SPIKE.p95} ms</td>
          </tr>
          <tr>
            <th scope="row">Updates that arrived</th>
            <td className="num">{deliveredPct}%</td>
            <td className="num">{packetTrace.deliveredPct}%</td>
            <td className="num">{SPIKE.deliveredPct}%</td>
          </tr>
          </tbody>
        </table>
      </div>

        <p>
          The delay is one full gap at {TICK_HZ} updates a second, plus 20 ms of slack. I chose it
          before measuring. The gap it has to cover then came out at {packetTrace.interArrivalMs.p95}{' '}
          ms between two clients and {SPIKE.p95} ms across a full room.
        </p>
        <p>
          A lost update becomes a longer glide between the two either side of it. When the gap is too
          long to bridge, the character stops where it was last seen. Guessing ahead would look
          smoother until somebody turned, and then they would snap back.
        </p>
        <p>
          The recording itself lost nothing: {packetTrace.received} of {packetTrace.sent} updates
          arrived. Loss only appeared with {SPIKE.clients} clients connected, so the slider adds it
          afterwards.
        </p>
        <p>
          The method is called snapshot interpolation, and it is in{' '}
          <a href={SOURCE('src/net/interpolation.ts')}>src/net/interpolation.ts</a>. The walk is{' '}
          <a href={SOURCE('src/data/packet-trace.json')}>src/data/packet-trace.json</a>, recorded{' '}
          {packetTrace.recordedAt}. The full-room figures are in{' '}
          <a href={SOURCE('spike/RESULTS.md')}>spike/RESULTS.md</a>.
        </p>
      </More>
    </Band>
  )
}

function Slider({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  onChange: (value: number) => void
}) {
  return (
    <div className="slider">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <output htmlFor={id}>
        {value}
        {unit}
      </output>
    </div>
  )
}
