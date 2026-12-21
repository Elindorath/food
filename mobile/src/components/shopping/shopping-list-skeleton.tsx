import { LoadingSkeleton, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

const ROWS = [
  { name: 170, source: 120, value: 24 },
  { name: 130, source: 90, value: 16 },
  { name: 190, source: 140, value: 32 },
]

/** Two aisles of three items while the list loads. */
export const ShoppingListSkeleton = () => {
  const { t } = useLingui()

  return (
    <View accessibilityLabel={t`Chargement de la liste`} style={styles.container}>
      <Section />
      <Section />
    </View>
  )
}

const Section = () => {
  return (
    <View style={styles.section}>
      <LoadingSkeleton height={TITLE_HEIGHT} type="text" width={TITLE_WIDTH} />
      {
        ROWS.map((row, index) => {
          return (
            // eslint-disable-next-line @eslint-react/no-array-index-key -- Constant placeholder rows
            <View key={index} style={styles.row}>
              <LoadingSkeleton height={CHECKBOX_SIZE} width={CHECKBOX_SIZE} />
              <View style={styles.text}>
                <LoadingSkeleton height={NAME_HEIGHT} type="text" width={row.name} />
                <LoadingSkeleton height={SOURCE_HEIGHT} type="text" width={row.source} />
              </View>
              <LoadingSkeleton height={NAME_HEIGHT} type="text" width={row.value} />
            </View>
          )
        })
      }
    </View>
  )
}

const TITLE_WIDTH = 140
const TITLE_HEIGHT = 20
const CHECKBOX_SIZE = 20
const NAME_HEIGHT = 16
const SOURCE_HEIGHT = 12

const styles = StyleSheet.create({
  container: {
    gap: spacing['4'],
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing['3'],
    paddingVertical: spacing['3'],
  },
  section: {
    gap: spacing['1'],
  },
  text: {
    flex: 1,
    gap: spacing['2'],
  },
})
