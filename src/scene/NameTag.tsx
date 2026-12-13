import type { ReactNode, Ref } from 'react'
import { Html } from '@react-three/drei'

/**
 * A name over somebody's head.
 *
 * HTML rather than text in the scene, because drei's Text fetches its default
 * font from a CDN and the content security policy here refuses that, and
 * because real text stays sharp at any distance.
 *
 * Hidden from assistive technology. The same names are in the panel beside the
 * room, as a list, where they do not move.
 */
export function NameTag({ children, ref }: { children: ReactNode; ref?: Ref<HTMLSpanElement> }) {
  return (
    <Html position={[0, 1.75, 0]} center zIndexRange={[5, 0]} pointerEvents="none">
      <span className="name-tag" ref={ref} aria-hidden="true">
        {children}
      </span>
    </Html>
  )
}
