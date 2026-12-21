import { Icon, IconButton, Input, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import { MAX_INSTRUCTION_LENGTH } from './recipe-form'

import type { AccessibilityActionEvent } from 'react-native'

export type StepInputRowProps = {

  readonly duration: string;
  readonly instruction: string;
  readonly onDurationChange: (duration: string) => void;
  readonly onInstructionChange: (instruction: string) => void;

  /** Starting at 1. */
  readonly position: number;
  readonly stepCount: number;

  /** -1 moves the step up, 1 down. */
  readonly onMove?: (offset: -1 | 1) => void;
  readonly onRemove?: () => void;
  readonly testID?: string;
}

const DURATION_WIDTH = 128

export const StepInputRow = ({
  testID,
  duration,
  instruction,
  onDurationChange,
  onInstructionChange,
  onMove,
  onRemove,
  position,
  stepCount,
}: StepInputRowProps) => {
  const { theme } = useUnistyles()
  const { t } = useLingui()
  const actions = [
    ...(position > 1 ? [{ name: 'moveUp', label: t`Monter` }] : []),
    ...(position < stepCount ? [{ name: 'moveDown', label: t`Descendre` }] : []),
  ]

  const handleAction = ({ nativeEvent }: AccessibilityActionEvent) => {
    onMove?.(nativeEvent.actionName === 'moveUp' ? -1 : 1)
  }

  return (
    <View style={styles.row} testID={testID}>
      <View
        accessibilityActions={actions}
        accessibilityLabel={t`Réordonner l'étape ${position}`}
        onAccessibilityAction={handleAction}
        style={styles.handle}
        accessible
      >
        <Icon color={theme.colors.icon.secondary} name="gripVertical" />
      </View>
      <View style={styles.content}>
        <Input
          accessibilityLabel={t`Texte de l'étape ${position}`}
          maxLength={MAX_INSTRUCTION_LENGTH}
          onChangeText={onInstructionChange}
          placeholder={t`Décrivez l'étape`}
          value={instruction}
          multiline
        />
        <View style={styles.meta}>
          <View style={styles.duration}>
            <Input
              accessibilityLabel={t`Durée de l'étape ${position}`}
              keyboardType="number-pad"
              onChangeText={onDurationChange}
              placeholder={t`Durée`}
              suffix={t`min`}
              value={duration}
            />
          </View>
          <IconButton accessibilityLabel={t`Supprimer l'étape ${position}`} icon="trash2" onPress={onRemove} />
        </View>
      </View>
    </View>
  )
}

const HANDLE_HEIGHT = 44

const styles = StyleSheet.create({
  content: {
    flex: 1,
    gap: spacing['2'],
  },
  duration: {
    width: DURATION_WIDTH,
  },
  handle: {
    height: HANDLE_HEIGHT,
    justifyContent: 'center',
  },
  meta: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  row: {
    flexDirection: 'row',
    gap: spacing['3'],
  },
})
