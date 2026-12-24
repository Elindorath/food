import { Icon, IconButton, Image, radius, spacing, Text } from '@food/design-system'
import { Trans, useLingui } from '@lingui/react/macro'
import { Pressable, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'

export type PhotoPickerProps = {
  readonly imageUrl?: string;
  readonly onPick?: () => void;
  readonly onRemove?: () => void;
  readonly testID?: string;
}

const PHOTO_HEIGHT = 208

export const PhotoPicker = ({ testID, imageUrl, onPick, onRemove }: PhotoPickerProps) => {
  const { theme } = useUnistyles()
  const { t } = useLingui()

  if (imageUrl === undefined) {
    return (
      <Pressable
        accessibilityLabel={t`Ajouter une photo`}
        accessibilityRole="button"
        onPress={
          () => {
            onPick?.()
          }
        }
        style={styles.empty}
        testID={testID}
      >
        <Icon color={theme.colors.icon.secondary} name="image" size="large" />
        <Text variant="labelStrong">
          <Trans>
            {'Ajouter une photo'}
          </Trans>
        </Text>
        <Text textColor="secondary" variant="caption">
          <Trans>
            {'Facultatif'}
          </Trans>
        </Text>
      </Pressable>
    )
  }

  return (
    <View style={styles.filled} testID={testID}>
      <Pressable
        accessibilityLabel={t`Remplacer la photo`}
        accessibilityRole="button"
        onPress={
          () => {
            onPick?.()
          }
        }
        style={styles.image}
      >
        {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- `Image` sets it on the image it renders */}
        <Image accessibilityLabel={t`Photo de la recette`} rounded={false} source={{ uri: imageUrl }} style={styles.image} />
      </Pressable>
      <View style={styles.remove}>
        <IconButton accessibilityLabel={t`Retirer la photo`} icon="trash2" onPress={onRemove} variant="frost" />
      </View>
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    empty: {
      alignItems: 'center',
      backgroundColor: theme.colors.background.surface,
      borderColor: theme.colors.text.secondary,
      borderRadius: radius.lg,
      borderStyle: 'dashed',
      borderWidth: 1,
      gap: spacing['1'],
      height: PHOTO_HEIGHT,
      justifyContent: 'center',
    },
    filled: {
      borderRadius: radius.lg,
      height: PHOTO_HEIGHT,
      overflow: 'hidden',
    },
    image: {
      aspectRatio: 'auto',
      height: '100%',
    },
    remove: {
      position: 'absolute',
      right: spacing['2'],
      top: spacing['2'],
    },
  }
})
