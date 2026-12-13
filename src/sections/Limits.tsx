import { Band } from '../ui/Band'
import { ROOM_CAPACITY, TICK_HZ } from '../net/protocol'
import { SOURCE } from '../site'

const LIMITS = [
  {
    title: 'Positions are trusted',
    body: 'Each browser says where its own character is. Malformed positions are thrown away, but nothing can tell walking from teleporting. A competitive game needs a server that can.',
  },
  {
    title: `The limit of ${ROOM_CAPACITY} is polite`,
    body: `The free plan allows 100 messages a second and each person sends up to ${TICK_HZ}, so the room stops at ${ROOM_CAPACITY}. Each browser enforces that on itself, and a modified one could ignore it.`,
  },
  {
    title: 'The room is public',
    body: 'There is one room, with no accounts and no private spaces. Private rooms would need access rules on the messages as well as on the table.',
  },
] as const

export function Limits() {
  return (
    <Band
      id="limits"
      mark="by design"
      title="What it does not do"
      lede={
        <>
          This is a shared room, and it stops short of being a game engine. These are the gaps I left
          on purpose. <a href={SOURCE('SECURITY.md')}>The security notes</a> cover them in full.
        </>
      }
    >
      <div className="limits">
        {LIMITS.map((limit) => (
          <article key={limit.title}>
            <h3>{limit.title}</h3>
            <p>{limit.body}</p>
          </article>
        ))}
      </div>
    </Band>
  )
}
