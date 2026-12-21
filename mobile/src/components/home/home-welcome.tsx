import { EmptyState } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

export type HomeWelcomeProps = {
  readonly onAddRecipe?: () => void;
  readonly onOpenInventory?: () => void;
  readonly onOpenPlanning?: () => void;
}

/** The first steps offered on a first launch: a recipe, the planning and the stock. */
export const HomeWelcome = ({ onAddRecipe, onOpenInventory, onOpenPlanning }: HomeWelcomeProps) => {
  const { t } = useLingui()

  return (
    <>
      <EmptyState
        action={onAddRecipe && { label: t`Ajouter une recette`, onPress: onAddRecipe }}
        icon="chefHat"
        message={t`Saisissez-la ou importez-la ; elle sera disponible même sans réseau.`}
        size="inline"
        title={t`Ajoutez votre première recette`}
      />
      <EmptyState
        action={onOpenPlanning && { label: t`Ouvrir le planning`, onPress: onOpenPlanning }}
        icon="calendar"
        message={t`Choisissez une recette pour un midi ou un soir de la semaine.`}
        size="inline"
        title={t`Planifiez vos repas`}
      />
      <EmptyState
        action={onOpenInventory && { label: t`Ouvrir le stock`, onPress: onOpenInventory }}
        icon="package"
        message={t`Ajoutez ce que vous avez déjà pour cuisiner avec et être prévenu avant la date.`}
        size="inline"
        title={t`Remplissez votre stock`}
      />
    </>
  )
}
