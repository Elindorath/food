import { BottomSheet, Dialog, ListItem } from '@food/design-system'
import { select } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'

import { device } from '@/utils/device'

/** Why no photo came: the camera refused in the system settings, or a photo that cannot be read. */
type PhotoProblem = 'cameraDenied' | 'unreadable'

type PhotoSourceSheetProps = {
  readonly onChooseFromLibrary: () => void;
  readonly onDismiss: () => void;
  readonly onDismissProblem: () => void;
  readonly onOpenSystemSettings: () => void;
  readonly onTakePhoto: () => void;
  readonly visible: boolean;
  readonly bottomInset?: number;
  readonly problem?: PhotoProblem;
  readonly topInset?: number;
}

/** Where the photo of a recipe comes from, and what to do when none came. */
const PhotoSourceSheet = ({
  bottomInset,
  onChooseFromLibrary,
  onDismiss,
  onDismissProblem,
  onOpenSystemSettings,
  onTakePhoto,
  problem,
  topInset,
  visible,
}: PhotoSourceSheetProps) => {
  const { t } = useLingui()

  return (
    <>
      <BottomSheet bottomInset={bottomInset} onDismiss={onDismiss} showClose={false} topInset={topInset} visible={visible}>
        <ListItem onPress={onTakePhoto} showDivider>
          {t`Prendre une photo`}
        </ListItem>
        <ListItem onPress={onChooseFromLibrary}>
          {t`Choisir dans la photothèque`}
        </ListItem>
      </BottomSheet>
      <Dialog
        actions={
          [
            { label: t`Annuler`, onPress: onDismissProblem, variant: 'secondary' },
            { label: t`${select(device, { android: 'Paramètres', other: 'Réglages' })}`, onPress: onOpenSystemSettings, variant: 'primary' },
          ]
        }
        message={
          t`${select(device, {
            android: 'Autorisez l’appareil photo pour Food dans les paramètres de l’appareil.',
            ipad: 'Autorisez l’appareil photo pour Food dans les réglages de l’iPad.',
            iphone: 'Autorisez l’appareil photo pour Food dans les réglages de l’iPhone.',
            other: 'Autorisez l’appareil photo pour Food dans les réglages de l’appareil.',
          })}`
        }
        onDismiss={onDismissProblem}
        title={t`Appareil photo désactivé`}
        visible={problem === 'cameraDenied'}
      />
      <Dialog
        actions={[{ label: t`Fermer`, onPress: onDismissProblem, variant: 'primary' }]}
        message={t`Réessayez ou choisissez une autre photo.`}
        onDismiss={onDismissProblem}
        title={t`Photo illisible`}
        visible={problem === 'unreadable'}
      />
    </>
  )
}

export { PhotoSourceSheet }
export type { PhotoProblem, PhotoSourceSheetProps }
