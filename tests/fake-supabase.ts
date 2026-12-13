import { randomUUID } from 'node:crypto'
import type { BrowserContext, Route, WebSocketRoute } from '@playwright/test'

/**
 * Enough of Supabase to put two windows in one room, with no project behind it.
 *
 * The rest of the suite runs with Supabase unconfigured, because that is the
 * state the deployed site is in when the free project is paused. Whether two
 * windows can see each other cannot be asked in that state, and asking it of a
 * real project would add an account and a guestbook row on every run.
 *
 * So this answers the three things the page talks to: anonymous sign-in, the
 * guestbook table, and the realtime socket. It is attached to a browser
 * context, so two pages in that context share one saved session exactly as two
 * windows of one browser do, which is the condition the original bug needed.
 */

/** Matches the URL playwright.config.ts gives the second dev server. */
const HOST = 'supabase.test'

type Meta = Record<string, unknown> & { phx_ref: string }
type Member = { ws: WebSocketRoute; topic: string; key: string; meta: Meta | null }
type Row = { user_id: string; name: string; colour: string; signed_at: string }

export class FakeSupabase {
  /** One entry per account created. Two windows should leave one of these. */
  readonly accounts: string[] = []
  readonly guestbook: Row[] = []
  /** When true every request is refused, which is what a paused project does. */
  down = false

  private members = new Map<WebSocketRoute, Member>()
  private ref = 0

  async attach(context: BrowserContext): Promise<this> {
    await context.route(`http://${HOST}/**`, (route) => this.http(route))
    await context.routeWebSocket(
      (url) => url.hostname === HOST,
      (ws) => this.socket(ws),
    )
    return this
  }

  /** Drop every socket, as a network blip would. Clients reconnect themselves. */
  async dropConnections(): Promise<void> {
    for (const ws of [...this.members.keys()]) {
      this.leave(ws)
      await ws.close({ code: 1012, reason: 'restarting' })
    }
  }

  /** Put somebody in the room who is not one of the test's own windows. */
  addStranger(name: string, joinedAt = 0): void {
    const id = randomUUID()
    const ws = { send: () => {} } as unknown as WebSocketRoute
    const meta = { id, name, colour: '#cccccc', joinedAt, phx_ref: this.nextRef() }
    this.members.set(ws, { ws, topic: 'realtime:room:lobby', key: id, meta })
    this.diff('realtime:room:lobby', { [id]: { metas: [meta] } }, {})
  }

  private async http(route: Route): Promise<void> {
    const request = route.request()
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
      'access-control-expose-headers': '*',
    }
    const reply = (status: number, body: unknown, extra: Record<string, string> = {}) =>
      route.fulfill({
        status,
        headers: { ...headers, 'content-type': 'application/json', ...extra },
        body: JSON.stringify(body),
      })

    if (this.down) return route.abort('connectionrefused')
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })

    const path = new URL(request.url()).pathname

    if (path === '/auth/v1/signup') {
      const id = randomUUID()
      this.accounts.push(id)
      const expires = Math.floor(Date.now() / 1000) + 3600
      return reply(200, {
        access_token: token(id, expires),
        refresh_token: randomUUID(),
        token_type: 'bearer',
        expires_in: 3600,
        expires_at: expires,
        user: { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true },
      })
    }

    if (path === '/rest/v1/guestbook') {
      if (request.method() === 'GET') {
        const rows = [...this.guestbook].reverse()
        const range = rows.length === 0 ? '*/0' : `0-${rows.length - 1}/${rows.length}`
        return reply(200, rows, { 'content-range': range })
      }
      // No update policy: nothing matches, nothing changes, and it succeeds.
      if (request.method() === 'PATCH') return reply(200, [])

      const row = request.postDataJSON() as Omit<Row, 'signed_at'>
      if (row.user_id !== subject(request.headers()['authorization'])) {
        return reply(403, {
          code: '42501',
          message: 'new row violates row-level security policy for table "guestbook"',
        })
      }
      if (!this.guestbook.some((r) => r.user_id === row.user_id)) {
        this.guestbook.push({ ...row, signed_at: new Date().toISOString() })
      }
      return reply(201, null)
    }

    return reply(404, { message: `the fake has no ${path}` })
  }

  private socket(ws: WebSocketRoute): void {
    if (this.down) {
      void ws.close({ code: 1011, reason: 'paused' })
      return
    }

    ws.onMessage((raw) => {
      if (typeof raw !== 'string') return this.relay(ws, raw)

      const [joinRef, ref, topic, event, payload] = JSON.parse(raw)
      const ok = () =>
        ws.send(
          JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} }]),
        )

      if (event === 'phx_join') {
        this.members.set(ws, { ws, topic, key: payload.config.presence.key, meta: null })
        ok()
        ws.send(JSON.stringify([joinRef, null, topic, 'presence_state', this.state(topic)]))
      } else if (event === 'phx_leave') {
        this.leave(ws)
        ok()
      } else if (event === 'presence') {
        const member = this.members.get(ws)
        if (member && payload.event === 'track') {
          const left = member.meta
          member.meta = { ...payload.payload, phx_ref: this.nextRef() } as Meta
          this.diff(
            topic,
            { [member.key]: { metas: [member.meta] } },
            left ? { [member.key]: { metas: [left] } } : {},
          )
        } else if (member) {
          this.untrack(member)
        }
        ok()
      } else if (event === 'heartbeat') {
        ok()
      }
    })

    ws.onClose(() => this.leave(ws))
  }

  /** A position broadcast. Binary on the way in, plain JSON on the way out. */
  private relay(from: WebSocketRoute, raw: Buffer): void {
    const [, joinRef = 0, ref = 0, topicLength = 0, eventLength = 0, metaLength = 0] = raw
    let at = 7 + joinRef + ref
    const topic = raw.subarray(at, (at += topicLength)).toString()
    const event = raw.subarray(at, (at += eventLength)).toString()
    const payload = JSON.parse(raw.subarray(at + metaLength).toString())

    for (const member of this.members.values()) {
      if (member.ws === from || member.topic !== topic) continue
      member.ws.send(
        JSON.stringify([null, null, topic, 'broadcast', { type: 'broadcast', event, payload }]),
      )
    }
  }

  private state(topic: string) {
    const state: Record<string, { metas: Meta[] }> = {}
    for (const { topic: at, key, meta } of this.members.values()) {
      if (at === topic && meta) (state[key] ??= { metas: [] }).metas.push(meta)
    }
    return state
  }

  private diff(topic: string, joins: object, leaves: object): void {
    for (const member of this.members.values()) {
      if (member.topic !== topic) continue
      member.ws.send(JSON.stringify([null, null, topic, 'presence_diff', { joins, leaves }]))
    }
  }

  private untrack(member: Member): void {
    const { meta } = member
    if (!meta) return
    member.meta = null
    this.diff(member.topic, {}, { [member.key]: { metas: [meta] } })
  }

  private leave(ws: WebSocketRoute): void {
    const member = this.members.get(ws)
    if (!member) return
    this.members.delete(ws)
    this.untrack(member)
  }

  private nextRef = () => `ref-${++this.ref}`
}

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** Shaped like a JWT because the client reads the claims out of it. Signed by nobody. */
function token(sub: string, exp: number): string {
  return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub, exp, role: 'authenticated' })}.unsigned`
}

function subject(authorization: string | undefined): string | null {
  const claims = authorization?.split('.')[1]
  if (!claims) return null
  return JSON.parse(Buffer.from(claims, 'base64url').toString()).sub ?? null
}
