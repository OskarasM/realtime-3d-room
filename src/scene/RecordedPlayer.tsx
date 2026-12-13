import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { Avatar } from './Avatar'
import { NameTag } from './NameTag'
import { Replay } from '../net/replay'
import { useRoomStore } from '../state/useRoomStore'

/** --series-c, the colour this site uses for the packet stream itself. */
const RECORDED_COLOUR = '#7f9cff'

/**
 * Company for somebody who is here on their own.
 *
 * The smoothing switch changes how other people are drawn, so with nobody else
 * in the room it appears to do nothing. This walks the committed recording in
 * src/data/packet-trace.json through the same buffer and the same two methods
 * RemotePlayer uses, so the switch does to it exactly what it does to a person.
 *
 * It is never a person. It is not in the roster, it is not counted towards the
 * eight, nothing about it is sent, and its label says what it is.
 */
export function RecordedPlayer() {
  const group = useRef<Group>(null)
  const replay = useRef<Replay>(null)
  replay.current ??= new Replay()
  const clock = useRef(0)

  useFrame((_, delta) => {
    const g = group.current
    if (!g || !replay.current) return
    const { smoothing, recordingPlaying, markTried } = useRoomStore.getState()

    // Its own clock, so a pause holds the recording where it was. Capped for
    // the same reason the local player's step is: a backgrounded tab can hand
    // over several seconds at once.
    if (recordingPlaying) clock.current += Math.min(delta, 0.1) * 1000
    replay.current.pump(clock.current, { lossPct: 0 })

    const { buffer } = replay.current
    const s = smoothing ? buffer.sample(clock.current) : buffer.sampleRaw()
    if (!s) return
    if (g.position.x !== s.x || g.position.z !== s.z) markTried('met')
    g.position.set(s.x, 0, s.z)
    g.rotation.y = s.ry
  })

  return (
    // The recording's first position, so it does not start on top of you.
    <group ref={group} position={[-4, 0, -4]}>
      <Avatar colour={RECORDED_COLOUR} />
      <NameTag>Recording</NameTag>
    </group>
  )
}
