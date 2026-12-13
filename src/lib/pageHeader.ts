import { createContext } from 'react'

/**
 * Where the floating title row (PageHeader) sits: 12px below the status bar, as an offset
 * inside a page (for the gap under it and for sticky elements). Such offsets count from the
 * page's top padding (see AnimatedOutlet), so that padding is subtracted.
 */
export const HEADER_TOP = 'calc(env(safe-area-inset-top) + 0.75rem - max(1.5rem, env(safe-area-inset-top)))'

/** Sticky offset for something that stops 8px below the title row (3.25rem = the row's height, h-13). */
export const BELOW_HEADER = `calc(${HEADER_TOP} + 3.25rem + 0.5rem)`

/**
 * The fixed layer above the pages that PageHeader draws into (provided by AppLayout).
 * null until the layer is on screen.
 */
export const HeaderLayerContext = createContext<HTMLElement | null>(null)
