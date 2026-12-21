import { useRef } from 'react'

import type { LayoutChangeEvent } from 'react-native'
import type { KeyboardAwareScrollViewRef } from 'react-native-keyboard-controller'

/** Scrolls a keyboard-aware scroll view to the top of the sections it tracks, less `margin`. */
export const useSectionScroll = <Section extends string>(margin: number) => {
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null)
  const offsetsRef = useRef<{ [Key in Section]?: number }>({})

  return {
    scrollRef,
    scrollTo: (section?: Section) => {
      const offset = section === undefined ? undefined : offsetsRef.current[section]

      if (offset !== undefined) {
        scrollRef.current?.scrollTo({ y: Math.max(0, offset - margin) })
      }
    },
    trackOffset: (section: Section) => {
      return ({ nativeEvent }: LayoutChangeEvent) => {
        offsetsRef.current[section] = nativeEvent.layout.y
      }
    },
  }
}
