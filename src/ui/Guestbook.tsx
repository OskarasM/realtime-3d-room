import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { colourFor, nameFor } from '../lib/colour'
import { useRoomStore } from '../state/useRoomStore'

type Entry = { user_id: string; name: string; colour: string; signed_at: string }

const SHOWN = 5

/**
 * The one thing here that outlives the session, and the thing the two tests
 * beside it attack.
 *
 * Everything else is presence and broadcast, which exist only while the socket
 * does. This is a Postgres table. It is read again after every attack, so the
 * page shows the rows surviving rather than asking to be believed.
 */
export function Guestbook({ attacks }: { attacks: number }) {
  const accountId = useRoomStore((s) => s.accountId)
  const [entries, setEntries] = useState<Entry[]>([])
  const [total, setTotal] = useState<number | null>(null)

  const load = useCallback(async () => {
    const { data, count, error } = await supabase
      .from('guestbook')
      .select('user_id, name, colour, signed_at', { count: 'exact' })
      .order('signed_at', { ascending: false })
      .limit(SHOWN)
    if (error) return
    setEntries(data ?? [])
    setTotal(count)
  }, [])

  useEffect(() => {
    if (!accountId) return

    void (async () => {
      // Signed as the account, not as this window, so a second window adds
      // nothing. ignoreDuplicates because signing twice is not an error, it is
      // the primary key on user_id doing its job.
      await supabase.from('guestbook').upsert(
        { user_id: accountId, name: nameFor(accountId), colour: colourFor(accountId) },
        { onConflict: 'user_id', ignoreDuplicates: true },
      )
      await load()
    })()
  }, [accountId, load])

  useEffect(() => {
    if (attacks > 0) void load()
  }, [attacks, load])

  return (
    <aside className="guestbook" aria-label="Guestbook">
      <h3>The guestbook</h3>
      {total === null ? (
        <p>Out of reach while the live room is offline.</p>
      ) : (
        <>
          <p>
            <strong>{total.toLocaleString('en-GB')}</strong>{' '}
            {total === 1 ? 'signature' : 'signatures'}
            {attacks > 0 ? ', read again after your last test' : ''}. Yours was added when you
            arrived, under a made-up name.
          </p>
          <ul className="roster">
            {entries.map((e) => (
              <li key={e.user_id}>
                <span className="swatch" style={{ backgroundColor: e.colour }} aria-hidden="true" />
                <span className="roster-name">{e.name}</span>
                <span className="roster-tag">
                  {e.user_id === accountId ? 'you' : ago(e.signed_at)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  )
}

function ago(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  const days = Math.floor(s / 86400)
  return days === 1 ? 'yesterday' : `${days} days ago`
}
