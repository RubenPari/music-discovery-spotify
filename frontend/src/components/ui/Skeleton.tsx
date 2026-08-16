import { cx } from './cx';

const Skeleton = ({ className }: { className?: string }) => (
  <div
    className={cx(
      'animate-pulse rounded-[var(--radius-card)] border border-line bg-white/5',
      className
    )}
  />
);

export default Skeleton;
