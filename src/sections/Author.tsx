import { AUTHOR, REPO_URL } from '../site'

/** Who made this and what it is evidence of. The end of the page, because by
 *  here the claims have all been shown. */
export function Author() {
  return (
    <section className="author" id="author" aria-labelledby="author-title">
      <div>
        <h2 id="author-title">Built by {AUTHOR.name}</h2>
        <p>
          I built this to show how I handle the hard parts of a live, shared web page, and how I
          check that they work.
        </p>
        <div className="author-links">
          <a className="button is-primary" href={AUTHOR.linkedin}>
            LinkedIn
          </a>
          <a className="button" href={AUTHOR.github}>
            GitHub
          </a>
          <a className="button" href={REPO_URL}>
            Read the code
          </a>
        </div>
      </div>

      <dl>
        <div>
          <dt>Live features</dt>
          <dd>People moving together in one 3D room, with no game server to run.</dd>
        </div>
        <div>
          <dt>Security</dt>
          <dd>Rules enforced by the database, with attacks you can run yourself.</dd>
        </div>
        <div>
          <dt>Evidence</dt>
          <dd>Decisions checked against measurements, with the scripts included.</dd>
        </div>
        <div>
          <dt>Reliability</dt>
          <dd>Works by keyboard or touch, and keeps going when the live service is down.</dd>
        </div>
      </dl>
    </section>
  )
}
