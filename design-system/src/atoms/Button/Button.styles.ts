/**
 * Button component styles
 */

import { StyleSheet } from 'react-native-unistyles'

import { radius } from '../../tokens/radius/radius'
import { size } from '../../tokens/size/size'
import { spacing } from '../../tokens/spacing/spacing'

export const styles = StyleSheet.create((theme) => {
  return {
    container: ({ pressed }: { pressed: boolean; }) => {
      return {
        _web: {
          '_focus-visible': {
            outlineColor: theme.colors.border.active,
            outlineOffset: 2,
            outlineStyle: 'solid',
            outlineWidth: 2,
          },
          'cursor': 'pointer',
        },
        alignItems: 'center',
        borderRadius: radius.md,
        compoundVariants: [
          {
            isDisabled: true,
            styles: {
              _web: {
                _active: {
                  backgroundColor: theme.colors.background.default,
                },
                _hover: {
                  backgroundColor: theme.colors.background.default,
                },
              },
              backgroundColor: theme.colors.background.default,
            },
          },
        ],
        justifyContent: 'center',
        variants: {
          fullWidth: {
            false: {
              width: 'auto',
            },
            true: {
              width: '100%',
            },
          },
          isDisabled: {
            false: {},
            true: {
              _web: {
                cursor: 'default',
              },
            },
          },
          size: {
            large: {
              minHeight: size.control.lg,
              paddingHorizontal: spacing['4'],
              paddingVertical: spacing['2'],
            },
            medium: {
              minHeight: size.control.md,
              paddingHorizontal: spacing['3'],
              paddingVertical: spacing['2'],
            },
            small: {
              minHeight: size.control.sm,
              paddingHorizontal: spacing['2'],
              paddingVertical: spacing['1'],
            },
          },
          variant: {
            destructive: {
              _web: {
                _active: {
                  backgroundColor: theme.colors.background.destructiveStrong,
                },
                _hover: {
                  backgroundColor: theme.colors.background.destructiveStrong,
                },
              },
              backgroundColor: pressed ? theme.colors.background.destructiveStrong : theme.colors.background.destructive,
              borderColor: 'transparent',
              borderWidth: 1,
            },
            ghost: {
              borderColor: 'transparent',
              borderWidth: 1,
            },
            primary: {
              _web: {
                _active: {
                  backgroundColor: theme.colors.background.accentStrong,
                },
                _hover: {
                  backgroundColor: theme.colors.background.accentWeak,
                },
              },
              backgroundColor: pressed ? theme.colors.background.accentStrong : theme.colors.background.accent,
              borderColor: 'transparent',
              borderWidth: 1,
            },
            secondary: {
              _web: {
                _active: {
                  backgroundColor: theme.colors.background.defaultStrong,
                },
                _hover: {
                  backgroundColor: theme.colors.background.surface,
                },
              },
              backgroundColor: pressed ? theme.colors.background.defaultStrong : theme.colors.background.default,
              borderColor: theme.colors.border.default,
              borderWidth: 1,
            },
          },
        },
      }
    },
  }
})
