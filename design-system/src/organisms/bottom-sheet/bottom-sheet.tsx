/**
 * BottomSheet component - Sheet anchored to the bottom, over a scrim
 */

import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet'
import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { Divider } from '../../atoms/divider/divider'
import { ButtonGroup } from '../../molecules/button-group/button-group'
import { elevation } from '../../tokens/elevation/elevation'
import { radius } from '../../tokens/radius/radius'

import { styles } from './bottom-sheet.styles'
import { BottomSheetHeader } from './bottom-sheet-header'

import type { BottomSheetBackdropProps } from '@gorhom/bottom-sheet'

import type { BottomSheetProps } from './bottom-sheet.types'

// Up to the top inset.
const FULL_HEIGHT = ['100%']

// Needs GestureHandlerRootView and BottomSheetModalProvider above it, at the root of the app.
export const BottomSheet = ({
  testID,
  actions,
  backLabel,
  bottomInset = 0,
  children,
  closeLabel,
  fill = false,
  onBack,
  onDismiss,
  showActionsDivider = false,
  showClose = true,
  showHandle = true,
  title,
  topInset = 0,
  visible,
}: BottomSheetProps) => {
  const { theme } = useUnistyles()
  const modalRef = useRef<BottomSheetModal>(null)
  const isPresentedRef = useRef(false)

  useEffect(() => {
    if (visible) {
      isPresentedRef.current = true
      modalRef.current?.present()

      return
    }

    if (isPresentedRef.current) {
      modalRef.current?.dismiss()
    }
  }, [visible])

  // gorhom stays stuck if dismiss() is called on a sheet that is not presented.
  const handleDismiss = () => {
    isPresentedRef.current = false
    onDismiss()
  }

  /*
   * Gorhom renders these styles itself, outside the Unistyles babel transform,
   * so Unistyles styles only go on our own Views.
   */
  const backgroundStyle = {
    backgroundColor: theme.colors.background.default,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  }
  const scrimStyle = { backgroundColor: theme.colors.overlay.scrim }

  const renderBackdrop = (props: BottomSheetBackdropProps) => {
    return (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        pressBehavior="close"
        style={[props.style, scrimStyle]}
      />
    )
  }

  /*
   * Gorhom adds the handle's height to the content's to size the sheet,
   * so the header stays in place while the content scrolls.
   */
  const renderHandle = () => {
    return (
      <BottomSheetHeader
        backLabel={backLabel}
        closeLabel={closeLabel}
        onBack={onBack}
        onClose={
          () => {
            return modalRef.current?.dismiss()
          }
        }
        showClose={showClose}
        showHandle={showHandle}
        title={title}
      />
    )
  }

  return (
    <BottomSheetModal
      backdropComponent={renderBackdrop}
      backgroundStyle={backgroundStyle}
      enableDynamicSizing={!fill}
      handleComponent={renderHandle}
      onDismiss={handleDismiss}
      ref={modalRef}
      snapPoints={fill ? FULL_HEIGHT : undefined}
      // iOS only draws the shadow efficiently on a view with an opaque background.
      style={[elevation.xl, backgroundStyle]}
      topInset={topInset}
    >
      <BottomSheetScrollView testID={testID}>
        <View style={styles.body(bottomInset)}>
          {
            children !== undefined && (
              <View style={styles.content}>
                {children}
              </View>
            )
          }
          {
            actions !== undefined && (
              <>
                {showActionsDivider && <Divider />}
                <ButtonGroup buttons={actions} fullWidth />
              </>
            )
          }
        </View>
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
}
