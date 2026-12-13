import { animate, useMotionValue, useReducedMotionConfig, type MotionValue } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { spring } from './motion'

/**
 * The settle spring, ended as soon as the highlight looks still. The default thresholds
 * wait for invisible movement, and the page only opens once it has ended.
 */
const SETTLE = { ...spring.snappy, restDelta: 0.01, restSpeed: 0.1 }

interface TabDrag {
  /** Active tab when the drag started. */
  from: number
  /** Tab under the highlight. */
  over: number
  /** false once the finger is up and the highlight is settling. */
  lifted: boolean
}

/**
 * Moves the tab bar's highlight: springs it to the active tab, and lets it be
 * dragged to another tab. There is no hold delay: it lifts on touch and follows right away.
 * A plain tap simply lifts it and puts it back.
 *
 * The horizontal position is a motion value, so following the finger doesn't re-render.
 * State only changes on pick-up, on passing onto another tab and on release.
 */
export function useTabDrag({
  active,
  count,
  hidden,
  onSelect,
}: {
  active: number
  count: number
  /** The bar is out of view: ends a drag without selecting anything. */
  hidden: boolean
  /** Called once the highlight has settled on a tab other than the active one. */
  onSelect: (index: number) => void
}): {
  /** Where the highlight is, in tabs: 0 = first, 1.5 = halfway between the second and third. */
  position: MotionValue<number>
  drag: TabDrag | null
  /** Picks the highlight up, from a pointerdown on the active tab. `step` = px between tabs. */
  startDrag: (down: PointerEvent, step: number) => void
} {
  const reducedMotion = useReducedMotionConfig()
  const position = useMotionValue(active)
  const [drag, setDrag] = useState<TabDrag | null>(null)
  // Removes the listeners of the drag in progress.
  const stopListening = useRef<(() => void) | null>(null)

  // The selected tab's page has opened (or something else navigated), or the bar went away:
  // the drag is over. Cleared here, in the same render, so the icons never flash back.
  if (drag && (hidden || drag.from !== active)) setDrag(null)

  useEffect(() => {
    if (reducedMotion) position.jump(active)
    else animate(position, active, spring.snappy)
    return () => {
      stopListening.current?.()
      position.stop() // also drops a pending onSelect
    }
  }, [active, hidden, reducedMotion, position])

  function startDrag(down: PointerEvent, step: number) {
    stopListening.current?.()
    position.stop()
    const start = position.get()
    let over = active

    function move(e: PointerEvent) {
      if (e.pointerId !== down.pointerId) return
      const next = Math.min(count - 1, Math.max(0, start + (e.clientX - down.clientX) / step))
      position.set(next)
      if (Math.round(next) === over) return
      over = Math.round(next)
      navigator.vibrate?.(10)
      setDrag({ from: active, over, lifted: true })
    }

    /** Lets go: the highlight settles on `target`, then that tab is selected. */
    function settle(target: number) {
      stopListening.current?.()
      setDrag({ from: active, over: target, lifted: false })
      const done = () => (target === active ? setDrag(null) : onSelect(target))
      if (reducedMotion) {
        position.jump(target)
        done()
      } else {
        animate(position, target, { ...SETTLE, onComplete: done })
      }
    }

    const up = (e: PointerEvent) => e.pointerId === down.pointerId && settle(over)
    const cancel = (e: PointerEvent) => e.pointerId === down.pointerId && settle(active)
    const background = () => document.hidden && settle(active)

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    document.addEventListener('visibilitychange', background)
    stopListening.current = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      document.removeEventListener('visibilitychange', background)
      stopListening.current = null
    }

    navigator.vibrate?.(10) // a short tick, where supported (Android Chrome)
    setDrag({ from: active, over, lifted: true })
  }

  return { position, drag, startDrag }
}
