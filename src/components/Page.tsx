import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { stagger } from '../lib/motion'
import { PageHeader } from './PageHeader'

interface PageProps {
  title: string
  /** Optional element on the right of the title, in the same floating row (see PageHeader). */
  action?: ReactNode
  children?: ReactNode
}

/**
 * Standard tab page layout: floating title capsule + content. Direct children that use the
 * `fadeUp` variant appear one after another (stagger) when the page mounts.
 */
export function Page({ title, action, children }: PageProps) {
  return (
    <motion.div variants={stagger(0.06, 0.05)} initial="hidden" animate="show" className="flex flex-col gap-4">
      <PageHeader title={title} action={action} />
      {children}
    </motion.div>
  )
}
