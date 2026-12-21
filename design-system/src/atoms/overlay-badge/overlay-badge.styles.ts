/**
 * OverlayBadge component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    flexDirection: 'row',
    gap: spacing['1'],
    minHeight: size.control.sm,
    overflow: 'hidden',
    paddingHorizontal: spacing['3'],
    paddingVertical: spacing['1'],
  },
})
