import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export type Variant = 'primary' | 'ghost' | 'danger';
export type Size = 'sm' | 'md';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink font-semibold hover:brightness-110 shadow-lg shadow-black/20',
  ghost: 'border border-line text-muted hover:border-line-strong hover:text-ink bg-white/5',
  danger: 'border border-transparent bg-danger-soft text-danger hover:border-danger/40',
};

const SIZES: Record<Size, string> = {
  sm: 'text-xs px-3 py-1.5 gap-1.5',
  md: 'text-sm px-4 py-2.5 gap-2',
};

const ICON_SIZES: Record<Size, string> = { sm: 'p-1.5', md: 'p-2.5' };

/** Classi condivise da <button> e dai link che devono sembrare bottoni. */
export const buttonClass = (variant: Variant = 'ghost', size: Size = 'sm', iconOnly = false) =>
  cx(
    'inline-flex items-center justify-center rounded-full transition',
    'disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant],
    iconOnly ? ICON_SIZES[size] : SIZES[size]
  );

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

const Button = ({ variant = 'ghost', size = 'sm', icon, children, className, ...rest }: Props) => (
  <button type="button" className={cx(buttonClass(variant, size, !children), className)} {...rest}>
    {icon}
    {children}
  </button>
);

export default Button;
