import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { WEBGL_AVAILABLE } from '../scene/webgl'
import { Hud } from '../ui/Hud'
import { Notice } from '../ui/Notice'
import { TryIt } from '../ui/TryIt'
import { SiteHeader } from '../chrome'
import { BRAND, NAV, REPO_URL } from '../site'

/**
 * The first screen: what this is, the room itself, and three things to do.
 *
 * Four rows divided by one hairline each, in the order somebody needs them.
 * The title used to sit under the canvas, where a first-time visitor met a
 * dark grid and a set of readouts before anything said what they were.
 *
 * The room itself arrives in its own chunk. Three.js and React Three Fiber are
 * about a megabyte, and while they were in the entry chunk the browser had to
 * parse all of it before it painted anything at all. Now the frame, the title
 * and the instructions paint first and the scene fills in behind them.
 */
const Room = lazy(() => import('../scene/Room').then((m) => ({ default: m.Room })))

export function Stage() {
  const ref = useRef<HTMLDivElement>(null)
  const [running, setRunning] = useState(true)

  // A WebGL scene that keeps rendering while you read the rest of the page is
  // spending your battery to draw something nobody is looking at.
  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setRunning(Boolean(entry?.isIntersecting)), {
      threshold: 0,
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <section className="stage" aria-labelledby="stage-title">
      <div className="stage-shell">
        <SiteHeader name={BRAND} nav={NAV} sourceUrl={REPO_URL} />
      </div>

      <div className="stage-shell">
        <div className="hero">
          <h1 id="stage-title">
            Walk around a 3D room with other people, <em className="voice">live</em>
          </h1>
          <p>
            Everyone with this page open is in the same room. Move, and they see you move on their
            own screen. There is nothing to install or sign up for.
          </p>
        </div>
      </div>

      <div className="stage-canvas" ref={ref}>
        {WEBGL_AVAILABLE ? (
          <Suspense fallback={null}>
            <Room frameloop={running ? 'always' : 'never'} />
          </Suspense>
        ) : null}

        <div className="stage-panels">
          <Hud />
          <Notice />
        </div>
      </div>

      {WEBGL_AVAILABLE ? (
        <div className="stage-shell">
          <TryIt />
        </div>
      ) : null}
    </section>
  )
}
