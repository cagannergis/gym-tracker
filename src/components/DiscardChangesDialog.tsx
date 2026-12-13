import { AlertDialog, Button } from '@heroui/react'
import type { DiscardGuard } from '../lib/useDiscardGuard'

/**
 * Asked when leaving an editor with unsaved changes (Back button or Android back).
 * A centered alert dialog (not a bottom sheet): it's a yes/no question that interrupts
 * navigation, so it sits in the middle of the screen and can't be dragged away.
 */
export function DiscardChangesDialog({ what, guard }: { what: 'workout' | 'goal'; guard: DiscardGuard }) {
  return (
    // Opaque (not "blur") backdrop: blurring the whole page is expensive on phones.
    <AlertDialog.Backdrop
      variant="opaque"
      isOpen={guard.isAsking}
      onOpenChange={(open) => !open && guard.keepEditing()}
    >
      <AlertDialog.Container placement="center">
        <AlertDialog.Dialog>
          <AlertDialog.Header>
            <AlertDialog.Heading>Discard changes?</AlertDialog.Heading>
          </AlertDialog.Header>
          <AlertDialog.Body>
            <p>Your edits to this {what} haven't been saved.</p>
          </AlertDialog.Body>
          <AlertDialog.Footer>
            <Button variant="secondary" onPress={guard.keepEditing}>
              Keep editing
            </Button>
            <Button variant="danger" onPress={guard.discard}>
              Discard
            </Button>
          </AlertDialog.Footer>
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  )
}
