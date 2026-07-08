interface SkeletonProps {
  className?: string
  // Circle for rings/avatars, otherwise a rounded block.
  circle?: boolean
}

// A neutral loading/empty placeholder. The pulse is a CSS animation, so the
// reduce-motion kill switch in index.css stops it automatically.
export function Skeleton({ className = '', circle = false }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={`animate-pulse bg-white/6 ${circle ? 'rounded-full' : 'rounded-xl'} ${className}`}
    />
  )
}
