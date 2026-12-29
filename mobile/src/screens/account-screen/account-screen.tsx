import { Avatar, Banner, Button, ContentSection, Dialog, ListItem, radius, ScreenLayout, spacing, Text } from '@food/design-system'
import { select } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { useState } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { dietOptions, labelOf, languageOptions, seasonPreferenceOptions, themeOptions, unitSystemOptions } from '@/account/settings'
import { device } from '@/utils/device'
import { formatDays, formatHour } from '@/utils/formatters'

import type { Settings } from '@/account/settings'

type AccountProfile = {
  email: string;
  initials: string;
  name: string;
}

type AccountScreenProps = {

  readonly settings: Settings;
  readonly version: string;

  /** Name of the climate zone of the settings; undefined until read. */
  readonly climateZone?: string;

  /** Why the last action on the account failed. */
  readonly error?: string;

  /** Changes made offline wait to be sent: signing out loses them. */
  readonly hasUnsentChanges?: boolean;

  /** With an account; the app works without one. */
  readonly isSignedIn?: boolean;
  readonly onBack?: () => void;

  /** Called once the deletion is confirmed. */
  readonly onDeleteAccount?: () => void;
  readonly onDismissError?: () => void;
  readonly onEraseData?: () => void;
  readonly onExportData?: () => void;
  readonly onOpenFoodPreferences?: () => void;
  readonly onOpenHelp?: () => void;
  readonly onOpenLanguage?: () => void;
  readonly onOpenPrivacy?: () => void;
  readonly onOpenReminders?: () => void;
  readonly onOpenTheme?: () => void;
  readonly onOpenUnitSystem?: () => void;
  readonly onSignIn?: () => void;
  readonly onSignOut?: () => void;

  /** Undefined until read, even once signed in. */
  readonly profile?: AccountProfile;
  readonly testID?: string;
}

const AccountScreen = ({
  testID,
  climateZone,
  error,
  hasUnsentChanges = false,
  isSignedIn = false,
  onBack,
  onDeleteAccount,
  onDismissError,
  onEraseData,
  onExportData,
  onOpenFoodPreferences,
  onOpenHelp,
  onOpenLanguage,
  onOpenPrivacy,
  onOpenReminders,
  onOpenTheme,
  onOpenUnitSystem,
  onSignIn,
  onSignOut,
  profile,
  settings,
  version,
}: AccountScreenProps) => {
  const insets = useSafeAreaInsets()
  const { i18n, t } = useLingui()
  const [isConfirmingDeletion, setIsConfirmingDeletion] = useState(false)
  const [isConfirmingSignOut, setIsConfirmingSignOut] = useState(false)

  const formatReminder = ({ daysBefore, enabled, hour }: Settings['reminder']) => {
    if (!enabled) {
      return t`Désactivé`
    }

    const days = formatDays(i18n, daysBefore)

    const time = formatHour(i18n, hour)

    return t`${time} · ${days}`
  }

  const avoided = settings.avoidedIngredients.map(({ name }) => {
    return name
  }).join(', ')

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={{ leftActions: onBack === undefined ? [] : [{ icon: 'chevronLeft', label: t`Retour`, onPress: onBack }], title: t`Compte` }}
      testID={testID}
      topInset={insets.top}
    >
      {error !== undefined && <Banner message={error} onClose={onDismissError} variant="error" />}
      {
        !isSignedIn && (
          <View style={styles.signIn}>
            <Text variant="bodyStrong">
              <Trans>
                {'Synchronisez vos appareils'}
              </Trans>
            </Text>
            <Text textColor="secondary" variant="bodySmall">
              <Trans>
                {'Sans compte, vos données ne sont accessibles que depuis cet appareil. Avec un compte, vous les retrouvez sur tous vos appareils, même si vous perdez celui-ci.'}
              </Trans>
            </Text>
            <Button onPress={onSignIn} fullWidth>
              <Trans>
                {'Se connecter ou créer un compte'}
              </Trans>
            </Button>
          </View>
        )
      }
      {
        profile !== undefined && (
          <View style={styles.profile}>
            <Avatar initials={profile.initials} size="large" />
            <View style={styles.identity}>
              <Text variant="bodyStrong">
                {profile.name}
              </Text>
              <Text textColor="secondary" variant="bodySmall">
                {profile.email}
              </Text>
            </View>
          </View>
        )
      }
      <ContentSection title={t`Préférences culinaires`}>
        <ListItem onPress={onOpenFoodPreferences} trailingIcon="chevronRight" value={labelOf(dietOptions(i18n), settings.diet)} showDivider>
          {t`Régime`}
        </ListItem>
        <ListItem
          onPress={onOpenFoodPreferences}
          trailingIcon="chevronRight"
          value={labelOf(seasonPreferenceOptions(i18n), settings.seasonPreference)}
          showDivider
        >
          {t`Plats de saison`}
        </ListItem>
        <ListItem onPress={onOpenFoodPreferences} trailingIcon="chevronRight" value={climateZone} showDivider>
          {t`Zone climatique`}
        </ListItem>
        <ListItem onPress={onOpenFoodPreferences} trailingIcon="chevronRight" value={avoided === '' ? t`Aucun` : avoided} showDivider>
          {t`À éviter`}
        </ListItem>
        <ListItem onPress={onOpenFoodPreferences} trailingIcon="chevronRight" value={String(settings.defaultServings)}>
          {t`Portions par défaut`}
        </ListItem>
      </ContentSection>
      <ContentSection title={t`Langue, unités et apparence`}>
        <ListItem onPress={onOpenLanguage} trailingIcon="chevronRight" value={labelOf(languageOptions(i18n), settings.language)} showDivider>
          {t`Langue`}
        </ListItem>
        <ListItem onPress={onOpenUnitSystem} trailingIcon="chevronRight" value={labelOf(unitSystemOptions(i18n), settings.unitSystem)} showDivider>
          {t`Système d’unités`}
        </ListItem>
        <ListItem onPress={onOpenTheme} trailingIcon="chevronRight" value={labelOf(themeOptions(i18n), settings.theme)}>
          {t`Thème`}
        </ListItem>
      </ContentSection>
      <ContentSection title={t`Rappels`}>
        <ListItem onPress={onOpenReminders} trailingIcon="chevronRight" value={formatReminder(settings.reminder)}>
          {t`Rappel de péremption`}
        </ListItem>
      </ContentSection>
      {
        isSignedIn
          ? (
              <ContentSection title={t`Compte et données`}>
                <ListItem onPress={onExportData} trailingIcon="chevronRight" showDivider>
                  {t`Exporter mes données`}
                </ListItem>
                <ListItem
                  onPress={
                    () => {
                      if (hasUnsentChanges) {
                        setIsConfirmingSignOut(true)
                      } else {
                        onSignOut?.()
                      }
                    }
                  }
                  showDivider
                >
                  {t`Se déconnecter`}
                </ListItem>
                <ListItem
                  onPress={
                    () => {
                      setIsConfirmingDeletion(true)
                    }
                  }
                  destructive
                >
                  {t`Supprimer le compte`}
                </ListItem>
              </ContentSection>
            )
          : (
              <ContentSection title={t`Données`}>
                <ListItem onPress={onExportData} trailingIcon="chevronRight" showDivider>
                  {t`Exporter mes données`}
                </ListItem>
                <ListItem onPress={onEraseData} destructive>
                  {
                    t`${select(device, {
                      ipad: 'Effacer les données de cet iPad',
                      iphone: 'Effacer les données de cet iPhone',
                      other: 'Effacer les données de cet appareil',
                    })}`
                  }
                </ListItem>
              </ContentSection>
            )
      }
      <ContentSection title={t`À propos`}>
        <ListItem onPress={onOpenPrivacy} trailingIcon="chevronRight" showDivider>
          {t`Confidentialité`}
        </ListItem>
        <ListItem onPress={onOpenHelp} trailingIcon="chevronRight" showDivider>
          {t`Aide et contact`}
        </ListItem>
        <ListItem value={version}>
          {t`Version`}
        </ListItem>
      </ContentSection>
      <Dialog
        actions={
          [
            { label: t`Annuler`, variant: 'secondary', onPress: () => {
              setIsConfirmingDeletion(false)
            } },
            {
              label: t`Supprimer`,
              variant: 'destructive',
              onPress: () => {
                setIsConfirmingDeletion(false)
                onDeleteAccount?.()
              },
            },
          ]
        }
        message={t`Votre planning, vos courses, votre stock et vos recettes enregistrées seront supprimés. Les recettes que vous avez créées et vos notes restent, sans votre nom. Cette action est définitive.`}
        onDismiss={
          () => {
            setIsConfirmingDeletion(false)
          }
        }
        title={t`Supprimer votre compte ?`}
        visible={isConfirmingDeletion}
      />
      <Dialog
        actions={
          [
            { label: t`Annuler`, variant: 'secondary', onPress: () => {
              setIsConfirmingSignOut(false)
            } },
            {
              label: t`Se déconnecter`,
              variant: 'destructive',
              onPress: () => {
                setIsConfirmingSignOut(false)
                onSignOut?.()
              },
            },
          ]
        }
        message={t`Des changements de votre liste de courses n’ont pas encore été envoyés. Ils seront perdus.`}
        onDismiss={
          () => {
            setIsConfirmingSignOut(false)
          }
        }
        title={t`Se déconnecter ?`}
        visible={isConfirmingSignOut}
      />
    </ScreenLayout>
  )
}

const IDENTITY_GAP = 2

const styles = StyleSheet.create((theme) => {
  return {
    identity: {
      flex: 1,
      gap: IDENTITY_GAP,
    },
    profile: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: spacing['3'],
    },
    signIn: {
      backgroundColor: theme.colors.background.surface,
      borderRadius: radius.md,
      gap: spacing['2'],
      padding: spacing['4'],
    },
  }
})

export { AccountScreen }
export type { AccountProfile, AccountScreenProps }
