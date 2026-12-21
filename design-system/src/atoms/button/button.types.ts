/**
 * Button component types
 */

import type { ReactNode } from 'react'
import type { PressableProps } from 'react-native'
import type { Except, Merge } from 'type-fest'

type ButtonProps = Merge<Except<PressableProps, 'style'>, {
  children: ReactNode;
  disabled?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
  onPress?: () => void;
  size?: ButtonSize;
  variant?: ButtonVariant;
}>

type ButtonSize = 'large' | 'medium' | 'small'

type ButtonVariant = 'destructive' | 'ghost' | 'primary' | 'secondary'

export type { ButtonProps, ButtonSize, ButtonVariant }
