import { useRoom } from './net/useRoom'
import { SiteFooter } from './chrome'
import { Stage } from './sections/Stage'
import { Pipeline } from './sections/Pipeline'
import { Presence } from './sections/Presence'
import { Interpolation } from './sections/Interpolation'
import { Policy } from './sections/Policy'
import { Run } from './sections/Run'
import { Limits } from './sections/Limits'
import { Author } from './sections/Author'
import { BRAND, SIBLING_SITES } from './site'

/**
 * The page, in the order somebody meets it.
 *
 * The room is first and the explanation follows. Everything after the canvas
 * works with no connection at all: the two sections that make measured claims
 * replay committed recordings, so somebody opening this when the room is empty,
 * or when the free project has been paused, still sees the whole argument.
 */
export default function App() {
  useRoom()

  return (
    <>
      <Stage />

      <main id="main">
        <Pipeline />
        <Interpolation />
        <Presence />
        <Policy />
        <Run />
        <Limits />
        <Author />
      </main>

      <SiteFooter
        name={BRAND}
        blurb="A shared 3D room by Oskaras Margevicius."
        links={SIBLING_SITES}
      />
    </>
  )
}
