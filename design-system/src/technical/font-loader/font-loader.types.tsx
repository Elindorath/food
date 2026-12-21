import type { PropsWithChildren, ReactNode } from 'react'

export type FontLoaderProps = PropsWithChildren<{

  /** Shown instead of the children when the fonts fail to load; nothing by default. */
  errorFallback?: ReactNode;

  /** Called once the fonts are loaded or have failed to load. */
  onFinish?: () => void;
}>
