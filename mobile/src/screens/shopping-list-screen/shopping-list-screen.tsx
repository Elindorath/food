import { Banner, ErrorState, Header, ScreenLayout } from '@food/design-system'
import { ph } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'

import { ShoppingItemEditor } from '@/components/shopping/shopping-item-editor'
import { ShoppingListContent } from '@/components/shopping/shopping-list-content'
import { useSheet } from '@/hooks/use-sheet'
import { formatDateTime } from '@/utils/formatters'

import type { UnitOption } from '@/components/recipe/recipe-form'
import type { Aisle, AisleOption, ShoppingItem, StockedIngredient } from '@/components/shopping/shopping'
import type { IngredientSuggestion } from '@/components/shopping/shopping-item-autocomplete'
import type { ShoppingItemChange } from '@/components/shopping/shopping-item-sheet'
import type { LocationOption, StockLocation } from '@/components/stock/stock'

const NO_AISLE_LOCATIONS = new Map<Aisle, StockLocation>()

type ShoppingListScreenProps = {

  /** Last day of the planned meals the list covers. */
  readonly until: Temporal.PlainDate;

  /** Where the items of each aisle are usually put away, by aisle code; the pantry for an aisle missing here. */
  readonly aisleLocations?: Map<Aisle, StockLocation>;

  /** Labels of the aisles, by code. */
  readonly aisles?: AisleOption[];

  /** A change could not be saved; shown in a Toast until onDismissError. */
  readonly changeError?: string;

  /** The list could not be loaded. */
  readonly hasError?: boolean;
  readonly isLoading?: boolean;
  readonly items?: ShoppingItem[];

  /** Where checked items can be put away. */
  readonly locations?: LocationOption[];

  /** Date of the shown list while offline. */
  readonly offlineSince?: Temporal.Instant;
  readonly onAddIngredient?: (id: string) => void;
  readonly onChangeItem?: (id: string, change: ShoppingItemChange) => void;

  /** Makes the period pressable, to choose its last day. */
  readonly onChangePeriod?: () => void;
  readonly onCheckItem?: (id: string, isChecked: boolean) => void;

  /** Offers « Créer « … » » for the typed text; `add` puts the ingredient created in the list. */
  readonly onCreateIngredient?: (name: string, add: (ingredientId: string) => void) => void;
  readonly onDismissError?: () => void;
  readonly onOpenPlanning?: () => void;

  /** Moves the checked items to the stock. */
  readonly onPutAway?: (locations: { [id: string]: StockLocation; }) => void;
  readonly onQueryChange?: (query: string) => void;

  /** Called at once; the Toast then offers onRestoreItem for a few seconds. */
  readonly onRemoveItem?: (id: string) => void;
  readonly onRestoreItem?: (item: ShoppingItem) => void;
  readonly onRetry?: () => void;

  /** Puts a stocked ingredient back in the list. */
  readonly onUnstock?: (id: string) => void;

  /** Ingredients of the planned meals that the stock already covers. */
  readonly stocked?: StockedIngredient[];

  /** Known ingredients matching the typed text. */
  readonly suggestions?: IngredientSuggestion[];
  readonly testID?: string;
  readonly units?: UnitOption[];
}

const ShoppingListScreen = ({
  testID,
  aisleLocations = NO_AISLE_LOCATIONS,
  aisles = [],
  changeError,
  hasError = false,
  isLoading = false,
  items = [],
  locations = [],
  offlineSince,
  onAddIngredient,
  onChangeItem,
  onChangePeriod,
  onCheckItem,
  onCreateIngredient,
  onDismissError,
  onOpenPlanning,
  onPutAway,
  onQueryChange,
  onRemoveItem,
  onRestoreItem,
  onRetry,
  onUnstock,
  stocked = [],
  suggestions,
  units = [],
  until,
}: ShoppingListScreenProps) => {
  const insets = useSafeAreaInsets()
  const { i18n, t } = useLingui()
  const itemSheet = useSheet<ShoppingItem>()

  if (hasError) {
    return (
      <View style={styles.errorScreen(insets.top)} testID={testID}>
        <Header title={t`Courses`} />
        <View style={styles.error}>
          <ErrorState
            message={t`Vérifiez votre connexion, puis réessayez.`}
            onRetry={onRetry}
            title={t`Impossible de charger la liste`}
          />
        </View>
      </View>
    )
  }

  const shownItem = items.find(({ id }) => {
    return id === itemSheet.content?.id
  }) ?? itemSheet.content

  return (
    <View style={styles.screen} testID={testID}>
      <ScreenLayout bottomInset={insets.bottom} header={{ title: t`Courses` }} topInset={insets.top}>
        {
          offlineSince !== undefined && (
            <Banner
              message={t`Vous pouvez cocher et ajouter des articles : vos changements seront enregistrés au retour du réseau.`}
              title={t`Hors ligne · liste du ${ph({ date: formatDateTime(i18n, offlineSince) })}`}
              variant="warning"
            />
          )
        }
        <ShoppingListContent
          aisleLocations={aisleLocations}
          aisles={aisles}
          bottomInset={insets.bottom}
          isLoading={isLoading}
          items={items}
          locations={locations}
          onAddIngredient={onAddIngredient}
          onChangePeriod={onChangePeriod}
          onCheckItem={onCheckItem}
          onCreateIngredient={onCreateIngredient}
          onOpenItem={itemSheet.open}
          onOpenPlanning={onOpenPlanning}
          onPutAway={onPutAway}
          onQueryChange={onQueryChange}
          onUnstock={onUnstock}
          stocked={stocked}
          suggestions={suggestions}
          topInset={insets.top}
          units={units}
          until={until}
        />
      </ScreenLayout>
      <ShoppingItemEditor
        bottomInset={insets.bottom}
        changeError={changeError}
        item={shownItem}
        onChangeItem={onChangeItem}
        onDismiss={itemSheet.close}
        onDismissError={onDismissError}
        onRemoveItem={onRemoveItem}
        onRestoreItem={onRestoreItem}
        topInset={insets.top}
        units={units}
        visible={itemSheet.visible}
      />
    </View>
  )
}

const styles = StyleSheet.create((theme) => {
  return {
    error: {
      flex: 1,
      justifyContent: 'center',
    },
    screen: {
      flex: 1,
    },
    errorScreen: (topInset: number) => {
      return {
        backgroundColor: theme.colors.background.default,
        flex: 1,
        paddingTop: topInset,
      }
    },
  }
})

export { ShoppingListScreen }
export type { ShoppingListScreenProps }
