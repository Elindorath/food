import { Icon, opacity, radius, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

/** Shortcut to the recipes that use the stock, under « À consommer bientôt ». */
export const CookWithStock = ({ onPress }: { readonly onPress: () => void; }) => {
  const { theme } = useUnistyles()
  const { t } = useLingui()

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        onPress={
          () => {
            onPress()
          }
        }
        style={
          ({ pressed }) => {
            return [styles.card, styles.pressable(pressed)]
          }
        }
      >
        <Icon color={theme.colors.icon.default} name="shoppingBasket" />
        <View style={styles.text}>
          <Text variant="bodyStrong">
            {t`Cuisiner avec ce que j’ai`}
          </Text>
          <Text textColor="secondary" variant="caption">
            <Trans>
              {'Choisissez vos ingrédients, on trouve les recettes.'}
            </Trans>
          </Text>
        </View>
        <Icon color={theme.colors.icon.secondary} name="chevronRight" />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    card: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.surface,
      borderRadius: radius.lg,
      flexDirection: 'row',
      gap: spacing['3'],
      padding: spacing['4'],
    },
    text: {
      flex: 1,
    },
    wrap: {
      paddingTop: spacing['3'],
    },
    pressable: (isPressed: boolean) => {
      return {
        opacity: isPressed ? opacity.pressed : 1,
      }
    },
  }
})
