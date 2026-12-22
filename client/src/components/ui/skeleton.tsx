/** Grey pulsing placeholder; the caller sets the size and shape. */
export const Skeleton = ({ className = "" }: { className?: string }) => (
  <div aria-hidden className={`animate-pulse rounded-thumb bg-surface-100 ${className}`} />
);
