import { ContentSection, ScreenLayout, Text } from '@food/design-system'
import { useLingui } from '@lingui/react/macro'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { ChoiceList } from '@/components/choice-list'

import type { Option } from '@/account/settings'

export type OptionScreenProps<Value extends string> = {
  readonly onChange: (value: Value) => void;
  readonly options: Array<Option<Value>>;
  readonly sectionTitle: string;
  readonly title: string;
  readonly value: Value;

  /** Explains the choice, under the options. */
  readonly footnote?: string;
  readonly onBack?: () => void;
  readonly testID?: string;
}

/** Single choice among a few options, with a check on the chosen one. */
export const OptionScreen = <Value extends string>({
  testID,
  footnote,
  onBack,
  onChange,
  options,
  sectionTitle,
  title,
  value,
}: OptionScreenProps<Value>) => {
  const insets = useSafeAreaInsets()
  const { t } = useLingui()

  return (
    <ScreenLayout
      bottomInset={insets.bottom}
      header={{ leftActions: onBack === undefined ? [] : [{ icon: 'chevronLeft', label: t`Retour`, onPress: onBack }], title }}
      testID={testID}
      topInset={insets.top}
    >
      <ContentSection title={sectionTitle}>
        <ChoiceList onSelect={onChange} options={options} selected={value} />
      </ContentSection>
      {
        footnote !== undefined && (
          <Text textColor="secondary" variant="bodySmall">
            {footnote}
          </Text>
        )
      }
    </ScreenLayout>
  )
}
