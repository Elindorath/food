import { LoadingSkeleton, spacing } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

const ROWS = [
  { name: 120, caption: 90, value: 36 },
  { name: 90, value: 24 },
  { name: 150, caption: 80, value: 40 },
]

/** Two locations of three items while the stock loads. */
export const InventorySkeleton = () => {
  const { t } = useLingui()

  return (
    <View accessibilityLabel={t`Chargement du stock`} style={styles.container}>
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
              <View style={styles.text}>
                <LoadingSkeleton height={NAME_HEIGHT} type="text" width={row.name} />
                {row.caption !== undefined && <LoadingSkeleton height={CAPTION_HEIGHT} type="text" width={row.caption} />}
              </View>
              <LoadingSkeleton height={NAME_HEIGHT} type="text" width={row.value} />
            </View>
          )
        })
      }
    </View>
  )
}

const TITLE_WIDTH = 120
const TITLE_HEIGHT = 20
const NAME_HEIGHT = 16
const CAPTION_HEIGHT = 12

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
