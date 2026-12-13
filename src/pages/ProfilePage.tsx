import { Gear, Person } from '@gravity-ui/icons'
import { useNavigate } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { Page } from '../components/Page'
import { RoundCapsuleButton } from '../components/PageHeader'

/** Profile tab: the way to Settings, and a placeholder until body measurements are built. */
export function ProfilePage() {
  const navigate = useNavigate()

  return (
    <Page
      title="Profile"
      action={
        <RoundCapsuleButton label="Settings" onPress={() => navigate('/profile/settings')}>
          <Gear aria-hidden className="size-6" />
        </RoundCapsuleButton>
      }
    >
      <EmptyState Icon={Person} title="Coming soon" />
    </Page>
  )
}
