import { useRoomStore } from '../state/useRoomStore'
import { ROOM_CAPACITY } from '../net/protocol'
import { WEBGL_AVAILABLE } from '../scene/webgl'

/**
 * Everything that can go wrong, said in English.
 *
 * Only a browser that cannot draw the room gets a card over it. Losing the
 * connection does not stop anybody walking around, so that is a note in the
 * corner, and the recorded visitor takes over in the meantime.
 */
export function Notice() {
  const status = useRoomStore((s) => s.status)
  const error = useRoomStore((s) => s.error)

  // Checked before the connection status, because a browser that cannot draw
  // the room has a problem no amount of successful signalling will fix.
  if (!WEBGL_AVAILABLE) {
    return (
      <div className="stage-overlay" role="status">
        <div className="overlay-card">
          <h2 className="is-warn">This browser cannot draw the 3D room</h2>
          <p>
            It refused to start WebGL, which usually means hardware acceleration is switched off or
            an extension is blocking it.
          </p>
          <p>
            You can still <a href="#interpolation">see the smoothing comparison</a>, which does not
            need it.
          </p>
        </div>
      </div>
    )
  }

  if (status === 'ready') return null

  if (status === 'full') {
    return (
      <div className="panel notice" role="status">
        <h2>The room is full</h2>
        <p>
          {ROOM_CAPACITY} people are in it, which is the limit. You will be let in when somebody
          leaves.
        </p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="panel notice" role="status">
        <h2 className="is-warn">The live room is offline</h2>
        <p>You can still walk around, with a recorded visitor for company.</p>
        <button className="button" type="button" onClick={() => window.location.reload()}>
          Try again
        </button>
        <details>
          <summary>What went wrong</summary>
          <p>{error}</p>
        </details>
      </div>
    )
  }

  return (
    <div className="panel notice" role="status">
      <p>Connecting you to the room.</p>
    </div>
  )
}
