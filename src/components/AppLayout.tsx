import { useState } from 'react'
import { HeaderLayerContext } from '../lib/pageHeader'
import { AnimatedOutlet } from './AnimatedOutlet'
import { BottomNav } from './BottomNav'
import { WorkoutBanner } from './WorkoutBanner'

/**
 * App frame: the current page fills the whole screen; the tab bar (and, during a workout,
 * the "in progress" banner above it) and the page's title row float on top of it.
 */
export function AppLayout() {
  const [headerLayer, setHeaderLayer] = useState<HTMLElement | null>(null)

  return (
    <div className="relative mx-auto h-full max-w-lg">
      {/* Title row of the current page (see PageHeader). It's outside <main>, so it stays put
          while the pages slide. z-20: above the pages. */}
      <div
        ref={setHeaderLayer}
        className="pointer-events-none absolute inset-x-0 top-0 z-20 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
      />
      {/* `overflow-hidden`: pages are absolutely positioned inside and slide within this box. */}
      <main className="absolute inset-0 overflow-hidden">
        <HeaderLayerContext value={headerLayer}>
          <AnimatedOutlet />
        </HeaderLayerContext>
      </main>
      <WorkoutBanner />
      <BottomNav />
    </div>
  )
}
