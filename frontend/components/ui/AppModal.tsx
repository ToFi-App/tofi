import { Modal, type ModalProps } from 'react-native'
import { AppLockCover } from '@/components/lock/AppLockCover'

/**
 * React Native's Modal, carrying the app-lock cover. Use it for every modal in the app.
 *
 * A native modal is presented as its own window above the root view, so the cover drawn over the
 * root stack can't reach it: a sheet left open when ToFi goes to the background would show in the
 * app switcher and stay readable behind the lock. Drawing the cover inside each modal too closes that.
 */
export function AppModal({ children, ...props }: ModalProps) {
  return (
    <Modal {...props}>
      {children}
      <AppLockCover />
    </Modal>
  )
}
