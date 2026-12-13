import { useEffect, useRef, useState } from 'react'
import { Band } from '../ui/Band'
import { More } from '../ui/More'
import probe from '../data/rate-probe.json'
import { SOURCE } from '../site'

/**
 * What presence does when you go past its call allowance.
 *
 * This is the measurement that decided the architecture, and the summary form
 * of it ("five of twelve succeeded") loses the half that matters: the seven
 * failures do not fail fast, they hang for ten seconds each. Drawn to scale,
 * that is a minute and a quarter of a bar chart in which almost nothing
 * happens, which is the correct impression.
 *
 * The data is a recording, in src/data/rate-probe.json, produced by
 * npm run record against a real project. Nothing here calls Supabase.
 */

const SPEED = 10 // replay rate, so seventy five seconds of it takes seven and a half

const refused = probe.calls.filter((call) => call.result !== 'ok')
const REFUSED_SECONDS = Math.round(
  refused.reduce((sum, call) => sum + call.durationMs, 0) / refused.length / 1000,
)

export function Presence() {
  const [elapsed, setElapsed] = useState<number | null>(null)
  const raf = useRef(0)

  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  const play = () => {
    cancelAnimationFrame(raf.current)
    const started = performance.now()
    const step = () => {
      const at = (performance.now() - started) * SPEED
      if (at >= probe.totalMs) {
        setElapsed(probe.totalMs)
        return
      }
      setElapsed(at)
      raf.current = requestAnimationFrame(step)
    }
    setElapsed(0)
    raf.current = requestAnimationFrame(step)
  }

  const showAll = elapsed === null
  const clock = showAll ? probe.totalMs : elapsed
  const reached = (call: (typeof probe.calls)[number]) => showAll || clock >= call.startedMs

  return (
    <Band
      id="presence"
      mark={`${probe.ok} per 30 s`}
      title="The ready-made route is too slow for movement"
      lede={
        <>
          Supabase has a feature for showing who is online, called Presence. It accepts five calls
          per person every 30 seconds, and walking needs ten a second. This is what happened when I
          went over the limit.
        </>
      }
    >
      <div className="controls">
        <button className="button is-primary" type="button" onClick={play}>
          Replay the test
        </button>
        <p className="controls-note" role="status">
          {showAll
            ? `${probe.attempts} calls, 400 ms apart. Recorded ${probe.recordedAt}.`
            : `${(clock / 1000).toFixed(1)} s of ${(probe.totalMs / 1000).toFixed(0)} s, at ${SPEED} times the speed.`}
        </p>
      </div>

      <div className="probe" role="table" aria-label="Twelve presence calls, drawn to scale">
        <div className="probe-head" role="row">
          <span role="columnheader">call</span>
          <span role="columnheader">result</span>
          <span role="columnheader">how long it took, to scale</span>
          <span role="columnheader">ms</span>
        </div>

        {probe.calls.map((call) => {
          const failed = call.result !== 'ok'
          return (
            <div
              className={`probe-row${reached(call) ? '' : ' is-pending'}${failed ? ' is-failed' : ''}`}
              role="row"
              key={call.call}
            >
              <span className="probe-index" role="cell">
                {String(call.call).padStart(2, '0')}
              </span>
              <span className="probe-result" role="cell">
                {reached(call) ? call.result : 'waiting'}
              </span>
              <span className="probe-track" role="cell">
                <span
                  className="probe-bar"
                  style={{
                    // Every bar is drawn against the same seventy five seconds,
                    // so the five that succeeded are correctly almost invisible.
                    width: `${(call.durationMs / probe.totalMs) * 100}%`,
                    marginLeft: `${(call.startedMs / probe.totalMs) * 100}%`,
                    visibility: reached(call) ? 'visible' : 'hidden',
                  }}
                />
              </span>
              <span className="probe-ms" role="cell">
                {reached(call) ? call.durationMs.toLocaleString('en-GB') : '--'}
              </span>
            </div>
          )
        })}
      </div>

      <div className="findings">
        <Finding value={`${probe.ok} of ${probe.attempts}`} label="calls were answered" />
        <Finding value={`${REFUSED_SECONDS} s`} label="lost waiting on each refused call" warn />
        <Finding value={`${(probe.totalMs / 1000).toFixed(0)} s`} label="for all twelve" warn />
      </div>

      <More label="What this decided, and how it was measured">
        <p>
          Twelve calls 400 ms apart should take under five seconds. A refused <code>track()</code>{' '}
          returns no error: it waits for the client to time out. Putting position on Presence would
          have dropped most updates and stalled for ten seconds at a time while doing it.
        </p>
        <p>
          So Presence carries identity, which changes once, and position goes over Broadcast, which
          has no per-person call limit and where losing one message does not matter. The limit is the
          same on the paid plan, so paying does not change the decision.
        </p>
        <p>
          The recording is{' '}
          <a href={SOURCE('src/data/rate-probe.json')}>src/data/rate-probe.json</a>, made by{' '}
          <a href={SOURCE('spike/record-trace.ts')}>spike/record-trace.ts</a>. Run{' '}
          <code>npm run record</code> to repeat it on your own project.
        </p>
      </More>
    </Band>
  )
}

function Finding({ value, label, warn }: { value: string; label: string; warn?: boolean }) {
  return (
    <div className={`finding${warn ? ' is-warn' : ''}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  )
}
