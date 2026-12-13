import { useEffect, useRef } from 'react'

const KEYS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
}

export type Held = { up: boolean; down: boolean; left: boolean; right: boolean }

/**
 * Whether a key press is meant for the room.
 *
 * The listener is on the window so nobody has to click the canvas first, which
 * means it also hears keys meant for everything else. Taking those broke three
 * things: arrow keys on the sliders, arrow keys for scrolling once the room was
 * off screen, and browser shortcuts such as Ctrl+D.
 */
function wanted(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false
  if (e.target instanceof Element && e.target.closest('input, textarea, select, pre, [tabindex="0"]')) {
    return false
  }
  const stage = document.querySelector('.stage-canvas')?.getBoundingClientRect()
  return Boolean(stage && stage.bottom > 0 && stage.top < window.innerHeight)
}

/**
 * Held keys in a ref, not in state. A keydown that re-rendered the tree would
 * be a re-render on every keypress for something only useFrame ever reads.
 *
 * Keyed off event.code rather than event.key, so WASD still lands on the same
 * physical keys for someone on an AZERTY or Dvorak layout.
 */
export function useKeyboard(onInput?: () => void) {
  const held = useRef<Held>({ up: false, down: false, left: false, right: false })

  useEffect(() => {
    const set = (code: string, value: boolean) => {
      const dir = KEYS[code]
      if (!dir) return false
      held.current[dir] = value
      return true
    }

    const down = (e: KeyboardEvent) => {
      if (!wanted(e)) return
      // Repeats count. They stop a held arrow scrolling the page out from under
      // somebody who is walking, and they are all there is to go on when the key
      // went down before the room had finished loading.
      if (set(e.code, true)) {
        e.preventDefault()
        onInput?.()
      }
    }
    const up = (e: KeyboardEvent) => set(e.code, false)
    // Alt-tabbing away with a key held would otherwise leave you walking forever.
    const blur = () => (held.current = { up: false, down: false, left: false, right: false })

    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
    }
  }, [onInput])

  return held
}
