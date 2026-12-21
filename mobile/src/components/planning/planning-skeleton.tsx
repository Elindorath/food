import { LoadingSkeleton, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

const DAYS = 4

/** Four days of two slots while the planning loads. */
export const PlanningSkeleton = () => {
  const { t } = useLingui()

  return (
    <View accessibilityLabel={t`Chargement du planning`} style={styles.container}>
      {
        Array.from({ length: DAYS }, (_, index) => {
          return (
            <View key={index} style={styles.day}>
              <LoadingSkeleton height={DAY_HEIGHT} type="text" width={DAY_WIDTH} />
              <Slot />
              <Slot />
            </View>
          )
        })
      }
    </View>
  )
}

const Slot = () => {
  return (
    <View style={styles.slot}>
      <View style={styles.meal}>
        <LoadingSkeleton height={MEAL_HEIGHT} type="text" width={MEAL_LABEL_WIDTH} />
      </View>
      <View style={styles.fill}>
        <LoadingSkeleton height={SLOT_HEIGHT} />
      </View>
    </View>
  )
}

const DAY_WIDTH = 90
const DAY_HEIGHT = 20
const MEAL_WIDTH = 36
const MEAL_LABEL_WIDTH = 26
const MEAL_HEIGHT = 14
const SLOT_HEIGHT = 64

const styles = StyleSheet.create({
  container: {
    gap: spacing['6'],
  },
  day: {
    gap: spacing['2'],
  },
  fill: {
    flex: 1,
  },
  meal: {
    width: MEAL_WIDTH,
  },
  slot: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['3'],
  },
})
