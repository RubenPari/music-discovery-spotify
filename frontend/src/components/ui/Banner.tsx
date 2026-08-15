import type { ReactNode } from 'react';
import { cx } from './cx';

const TONES = {
  error: 'bg-danger-soft text-danger border-danger/30',
  success: 'bg-accent-soft text-accent border-accent/30',
  info: 'bg-white/5 text-muted border-line',
} as const;

interface Props {
  tone?: keyof typeof TONES;
  children: ReactNode;
  className?: string;
}

const Banner = ({ tone = 'info', children, className }: Props) => (
  <p
    role={tone === 'error' ? 'alert' : undefined}
    className={cx('rounded-xl border px-4 py-3 text-sm', TONES[tone], className)}
  >
    {children}
  </p>
);

export default Banner;
