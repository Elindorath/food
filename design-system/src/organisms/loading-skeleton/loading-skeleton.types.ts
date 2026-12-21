/**
 * LoadingSkeleton component types
 */

type LoadingSkeletonProps = {
  height?: number;
  testID?: string;
  type?: SkeletonType;
  width?: number;
}

type SkeletonType = 'card' | 'circle' | 'rect' | 'text'

export type { LoadingSkeletonProps, SkeletonType }
