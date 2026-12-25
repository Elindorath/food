/**
 * BottomSheet component - Sheet anchored to the bottom, over a scrim
 */

import { BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { useEffect, useRef } from 'react'
import { Keyboard } from 'react-native'
import { useUnistyles } from 'react-native-unistyles'

import { elevation } from '../../tokens/elevation/elevation'
import { radius } from '../../tokens/radius/radius'

import { BottomSheetBody } from './bottom-sheet-body'
import { BottomSheetHeader } from './bottom-sheet-header'
import { BottomSheetLayer } from './bottom-sheet-layer'
import { BottomSheetScrim } from './bottom-sheet-scrim'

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
      // Left open by a field behind the sheet, the keyboard would cover it.
      Keyboard.dismiss()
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
   * Gorhom renders this style itself, outside the Unistyles babel transform,
   * so Unistyles styles only go on our own Views.
   */
  const backgroundStyle = {
    backgroundColor: theme.colors.background.default,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  }

  const close = () => {
    modalRef.current?.dismiss()
  }

  const renderBackdrop = (props: BottomSheetBackdropProps) => {
    return (
      <BottomSheetScrim
        {...props}
        closeLabel={closeLabel}
        onClose={close}
        showClose={showClose}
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
        onClose={close}
        showClose={showClose}
        showHandle={showHandle}
        title={title}
      />
    )
  }

  return (
    <BottomSheetModal
      // An accessible sheet is a single element for VoiceOver, which hides its content.
      accessible={false}
      backdropComponent={renderBackdrop}
      // `style` already draws the background; gorhom's own is an element for VoiceOver.
      backgroundComponent={null}
      containerComponent={BottomSheetLayer}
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
        <BottomSheetBody actions={actions} bottomInset={bottomInset} showActionsDivider={showActionsDivider}>
          {children}
        </BottomSheetBody>
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
}
