import { TargetDart } from '@gravity-ui/icons'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'

/** Goals tab: a placeholder until goals are built. */
export function GoalsPage() {
  return (
    <Page title="Goals">
      <EmptyState Icon={TargetDart} title="Coming soon" />
    </Page>
  )
}
