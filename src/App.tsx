import { useRoom } from './net/useRoom'
import { AuthorBlock, SiteFooter } from './chrome'
import { Stage } from './sections/Stage'
import { Pipeline } from './sections/Pipeline'
import { Presence } from './sections/Presence'
import { Interpolation } from './sections/Interpolation'
import { Policy } from './sections/Policy'
import { Run } from './sections/Run'
import { Limits } from './sections/Limits'
import { AUTHOR, BRAND, RELATED, REPO_URL } from './site'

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
        <AuthorBlock
          author={AUTHOR}
          project="I measured what the live service could carry, then built this room around those limits."
          sourceUrl={REPO_URL}
        />
      </main>

      <SiteFooter
        name={BRAND}
        blurb="A shared 3D room in your browser. MIT licensed."
        related={RELATED}
      />
    </>
  )
}
