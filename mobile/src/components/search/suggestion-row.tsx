import { Icon, IconButton, opacity, size, spacing, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

import type { IconProps } from '@food/design-system'

import type { TextRange } from './word-start-range'

export type SuggestionRowProps = {

  readonly label: string;

  /** The part of the label in bold, e.g. what was typed. */
  readonly highlight?: TextRange;
  readonly icon?: IconProps['name'];
  readonly onPress?: () => void;

  /** Shows a remove button, e.g. to forget a recent search. */
  readonly onRemove?: () => void;
  readonly testID?: string;
}

/** Search line: a glyph, search by default, and a label, with an optional remove button. */
export const SuggestionRow = ({ testID, highlight, icon = 'search', label, onPress, onRemove }: SuggestionRowProps) => {
  const { theme } = useUnistyles()
  const { t } = useLingui()

  return (
    <View style={styles.row} testID={testID}>
      <Pressable
        accessibilityRole="button"
        disabled={onPress === undefined}
        onPress={
          () => {
            onPress?.()
          }
        }
        style={
          ({ pressed }) => {
            return styles.main(pressed)
          }
        }
      >
        <Icon color={theme.colors.icon.secondary} name={icon} size="small" />
        <View style={styles.label}>
          <Text numberOfLines={1}>
            {
              highlight === undefined
                ? label
                : (
                    <>
                      {label.slice(0, highlight.start)}
                      <Text variant="bodyStrong">
                        {label.slice(highlight.start, highlight.end)}
                      </Text>
                      {label.slice(highlight.end)}
                    </>
                  )
            }
          </Text>
        </View>
      </Pressable>
      {
        onRemove !== undefined
        && <IconButton accessibilityLabel={t`Effacer « ${label} »`} icon="x" onPress={onRemove} />
      }
    </View>
  )
}

const styles = StyleSheet.create({
  label: {
    flex: 1,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  main: (isPressed: boolean) => {
    return {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row',
      gap: spacing['3'],
      minHeight: size.touchTarget,
      opacity: isPressed ? opacity.pressed : 1,
    }
  },
})
