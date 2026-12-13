import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { stagger } from '../lib/motion'
import { PageHeader, type PageHeaderProps } from './PageHeader'

interface PageProps {
  title: string
  /** Pages below a tab: the round back button (see PageHeader). */
  back?: PageHeaderProps['back']
  /** Optional element on the right of the title, in the same floating row (see PageHeader). */
  action?: ReactNode
  children?: ReactNode
}

/**
 * Standard page layout: floating title capsule + content, for the tabs and for simple pages
 * below them (with `back`; no tab bar there, so they bring their own bottom space). Direct children that use the
 * `fadeUp` variant appear one after another (stagger) when the page mounts.
 */
export function Page({ title, back, action, children }: PageProps) {
  return (
    <motion.div
      variants={stagger(0.06, 0.05)}
      initial="hidden"
      animate="show"
      className={`flex flex-col gap-4 ${back ? 'pb-[calc(env(safe-area-inset-bottom)+2rem)]' : ''}`}
    >
      <PageHeader title={title} back={back} action={action} />
      {children}
    </motion.div>
  )
}
