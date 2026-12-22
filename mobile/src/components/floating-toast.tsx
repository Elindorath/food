import { spacing, Toast } from '@food/design-system'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

import type { ToastProps, ToastVariant } from '@food/design-system'

type FloatingToastProps = {
  readonly toast: ScreenToast;
  readonly onDismiss?: () => void;
}

/** A message of a screen, shown in a Toast. */
type ScreenToast = {
  message: string;
  variant: ToastVariant;
  action?: ToastProps['action'];

  /** In milliseconds; the Toast's own default when absent. */
  duration?: number;
}

/** A Toast over the bottom of its parent. */
const FloatingToast = ({ onDismiss, toast }: FloatingToastProps) => {
  return (
    <View pointerEvents="box-none" style={styles.toast}>
      <Toast
        action={toast.action}
        duration={toast.duration}
        key={toast.message}
        message={toast.message}
        onDismiss={onDismiss}
        testID="screen-toast"
        variant={toast.variant}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  toast: {
    bottom: spacing['3'],
    left: spacing['4'],
    position: 'absolute',
    right: spacing['4'],
  },
})

export { FloatingToast }
export type { ScreenToast }
