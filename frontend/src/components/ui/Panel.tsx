import type { HTMLAttributes } from 'react';
import { cx } from './cx';

const Panel = ({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cx('glass', className)} {...rest}>
    {children}
  </div>
);

export default Panel;
