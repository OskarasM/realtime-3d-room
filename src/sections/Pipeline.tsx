import { Band } from '../ui/Band'
import { RENDER_DELAY_MS, TICK_HZ } from '../net/protocol'

/**
 * The whole architecture in one picture.
 *
 * Three lanes, because three things travel, and each lane is drawn on the
 * site's own time axis with one mark for every message sent in a second. The
 * difference between the first two lanes is the reason they are separate, and
 * it is easier to see than to say. Each lane links to the section that backs
 * it up.
 */
export function Pipeline() {
  return (
    <Band
      id="pipeline"
      mark="3 routes"
      title="How it works"
      lede={
        <>
          Your browser sends three things, each by its own route through Supabase, a hosted database
          and messaging service. The marks on each line show how often it is sent.
        </>
      }
    >
      <div className="flow">
        <div className="flow-head" aria-hidden="true">
          <span>Your browser sends</span>
          <span>Supabase carries it</span>
          <span>Everyone else gets</span>
        </div>

        <ol>
          <Lane
            sent="Who you are"
            detail="A name and a colour"
            often="Once, when you arrive"
            route="Presence"
            marks={1}
            got="You appear in their list, and leave it when you go."
            href="#presence"
            link="Why this route is not used for movement"
          />
          <Lane
            sent="Where you are"
            detail="A position and a direction"
            often={`${TICK_HZ} times a second as you walk`}
            route="Broadcast"
            marks={TICK_HZ}
            got={`Your character, drawn ${RENDER_DELAY_MS} ms late so that it moves smoothly.`}
            href="#interpolation"
            link="Why late looks better"
          />
          <Lane
            sent="Your signature"
            detail="A line in the guestbook"
            often="Once per browser"
            route="Postgres"
            marks={1}
            got="A record that stays after you leave, and that nobody can change."
            href="#policy"
            link="Try to change it"
          />
        </ol>
      </div>

      <p className="aside">
        No game server sits in the middle. Each browser decides where its own character stands, which
        suits a shared room and would not suit a competitive game.
      </p>
    </Band>
  )
}

function Lane({
  sent,
  detail,
  often,
  route,
  marks,
  got,
  href,
  link,
}: {
  sent: string
  detail: string
  often: string
  route: string
  marks: number
  got: string
  href: string
  link: string
}) {
  return (
    <li className="lane">
      <div className="lane-end">
        <h3>{sent}</h3>
        <p>{detail}</p>
      </div>

      <div className="lane-route">
        <span>{often}</span>
        <svg viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true">
          <line x1="0" y1="12" x2="400" y2="12" className="lane-line" />
          {Array.from({ length: marks }, (_, i) => (
            <line key={i} x1={20 + i * 40} y1="3" x2={20 + i * 40} y2="21" className="lane-mark" />
          ))}
        </svg>
        <span className="lane-term">{route}</span>
      </div>

      <div className="lane-end">
        <p>{got}</p>
        <a href={href}>{link}</a>
      </div>
    </li>
  )
}
