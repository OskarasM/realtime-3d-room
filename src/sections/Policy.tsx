import { useState, type ReactNode } from 'react'
import { Band } from '../ui/Band'
import { Guestbook } from '../ui/Guestbook'
import { More } from '../ui/More'
import { CodeCard } from '../chrome'
import { supabase } from '../lib/supabase'
import { SOURCE } from '../site'

const POLICY_SQL = `-- Without this line every policy below is decoration.
alter table public.guestbook enable row level security;

create policy "guestbook is world readable"
  on public.guestbook for select
  to anon, authenticated
  using (true);

create policy "you may sign only as yourself"
  on public.guestbook for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

-- There is deliberately no update policy and no delete policy.
-- RLS denies anything a policy does not explicitly allow, so the
-- absence of those two is what makes the guestbook append only.`

type Attempt = { code: string; message: string; status: number; rows: number }

/**
 * Two attacks on the guestbook, run from the visitor's own browser.
 *
 * The publishable key is in the JavaScript bundle and anybody can take it, so
 * the table is defended by a Postgres policy rather than by client code. The
 * way to show that is to attack it and print exactly what comes back. Each one
 * says what it proves before it is pressed.
 */
export function Policy() {
  const [insert, setInsert] = useState<Attempt | null>(null)
  const [update, setUpdate] = useState<Attempt | null>(null)
  const [busy, setBusy] = useState<'insert' | 'update' | null>(null)
  const [attacks, setAttacks] = useState(0)

  const signAsSomeoneElse = async () => {
    setBusy('insert')
    // Deliberately sign as somebody who is not us. The publishable key is happy
    // to send this. Postgres is not.
    const { error, status } = await supabase
      .from('guestbook')
      .insert({ user_id: crypto.randomUUID(), name: 'not me', colour: '#ff0000' })
    setInsert({
      code: error?.code || 'none',
      message: error?.message || 'none',
      status,
      rows: error ? 0 : 1,
    })
    setAttacks((n) => n + 1)
    setBusy(null)
  }

  const editSomeoneElse = async () => {
    setBusy('update')
    // The interesting one. There is no update policy at all, so this is not
    // rejected: it matches nothing, changes nothing, and succeeds.
    const { data, error, status } = await supabase
      .from('guestbook')
      .update({ name: 'edited' })
      .neq('user_id', '00000000-0000-4000-8000-000000000000')
      .select()
    setUpdate({
      code: error?.code || 'none',
      message: error?.message || 'none',
      status,
      rows: data?.length ?? 0,
    })
    setAttacks((n) => n + 1)
    setBusy(null)
  }

  return (
    <Band
      id="policy"
      mark="0 rows"
      title="Try to break into the guestbook"
      lede={
        <>
          Every visitor signs one guestbook, and the key that reaches it is public, as it is on any
          site like this. The rules live in the database, so having the key is not enough to change
          anybody else&apos;s signature. Run both attacks and see.
        </>
      }
    >
      <div className="attacks">
        <article className="attack">
          <h3>Sign as somebody else</h3>
          <p>
            Sends a signature with another person&apos;s id on it. If the rules work, the database
            refuses it with an error.
          </p>
          <button
            className="button is-primary"
            type="button"
            onClick={signAsSomeoneElse}
            disabled={busy !== null}
          >
            {busy === 'insert' ? 'Sending' : 'Forge a signature'}
          </button>
          <Response
            result={insert}
            verdict={(result) =>
              result.rows > 0
                ? { safe: false, text: 'It went through. The rule that stops this is missing.' }
                : { safe: true, text: 'Refused. The id did not match yours, so nothing was written.' }
            }
          />
        </article>

        <article className="attack">
          <h3>Rename everybody</h3>
          <p>
            Asks to change the name on every signature. If the rules work, you will be told it
            succeeded, and no name will have changed.
          </p>
          <button
            className="button is-primary"
            type="button"
            onClick={editSomeoneElse}
            disabled={busy !== null}
          >
            {busy === 'update' ? 'Sending' : 'Rename everybody'}
          </button>
          <Response
            result={update}
            verdict={(result) =>
              result.rows > 0
                ? { safe: false, text: 'Names changed. The table is missing its protection.' }
                : {
                    safe: true,
                    text: 'Reported as a success, with 0 rows changed. Code that only checks for an error would miss that.',
                  }
            }
          />
        </article>

        <Guestbook attacks={attacks} />
      </div>

      <More label="The rules that did it">
        <p>
          The feature is called Row Level Security. It refuses anything no rule allows. There is no
          rule for changing or deleting a signature, so those requests run against the rows you are
          allowed to change, which is none of them, and changing nothing counts as a success.
        </p>
        <p>
          The lesson for your own project is to check the rows that come back as well as the error.
          One signature per visitor is enforced by the table itself, through a primary key on{' '}
          <code>user_id</code>.
        </p>
        <CodeCard filename="supabase/migrations/0001_guestbook.sql" status="extract">
          {POLICY_SQL}
        </CodeCard>
        <p>
          <a href={SOURCE('supabase/migrations/0001_guestbook.sql')}>Read the full migration</a>.
        </p>
      </More>
    </Band>
  )
}

type Verdict = { safe: boolean; text: string }

/** The result in words first, then exactly what the database sent. Fixed height
 *  whether or not it has run, so pressing the button does not shove the rest of
 *  the section down the page. */
function Response({
  result,
  verdict,
}: {
  result: Attempt | null
  verdict: (result: Attempt) => Verdict
}) {
  let body: ReactNode = <p>Not run yet.</p>

  if (result && result.status === 0) {
    // The request never reached a database, which proves nothing either way.
    body = (
      <p>No answer from the database. It is offline, so this has not tested anything. Try again later.</p>
    )
  } else if (result) {
    const { safe, text } = verdict(result)
    body = (
      <>
        <p className={safe ? 'is-safe' : 'is-unsafe'}>{text}</p>
        <dl>
          <div>
            <dt>HTTP status</dt>
            <dd>{result.status}</dd>
          </div>
          <div>
            <dt>Rows changed</dt>
            <dd>{result.rows}</dd>
          </div>
          <div>
            <dt>Error code</dt>
            <dd>{result.code}</dd>
          </div>
          <div className="response-message">
            <dt>Error message</dt>
            <dd>{result.message}</dd>
          </div>
        </dl>
      </>
    )
  }

  return (
    <div className="response" role="status">
      {body}
    </div>
  )
}
