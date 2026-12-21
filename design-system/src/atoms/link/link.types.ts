/**
 * Link component types
 */

type LinkProps = {
  children: string;
  disabled?: boolean;
  onPress?: () => void;
  size?: LinkSize;
  testID?: string;
}

type LinkSize = 'default' | 'small'

export type { LinkProps, LinkSize }
