import { BottomSheet } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'

import { FiltersPanel } from './filters-panel'

import type { ButtonGroupItem } from '@food/design-system'

import type { FiltersPanelProps } from './filters-panel'

type FiltersSheetProps = {
  /** Undefined while the panel is closed. */
  readonly state: FiltersSheetState | undefined;
  readonly bottomInset?: number;
  readonly topInset?: number;
}

/** The Filtres panel while it is open: its sections and the actions of the sheet that holds it. */
type FiltersSheetState = {
  actions: ButtonGroupItem[];
  onDismiss: () => void;
  panel: FiltersPanelProps;
}

/** The Filtres panel in a sheet of its own, closed by its cross. */
const FiltersSheet = ({ bottomInset, state, topInset }: FiltersSheetProps) => {
  const { t } = useLingui()

  return (
    <BottomSheet
      actions={state?.actions}
      bottomInset={bottomInset}
      onDismiss={
        () => {
          state?.onDismiss()
        }
      }
      title={t`Filtres`}
      topInset={topInset}
      visible={state !== undefined}
      showActionsDivider
    >
      {state !== undefined && <FiltersPanel {...state.panel} />}
    </BottomSheet>
  )
}

export { FiltersSheet }
export type { FiltersSheetState }
