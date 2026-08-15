import type { ReactNode } from 'react';
import Panel from './Panel';

interface Props {
  icon: ReactNode;
  title: string;
  description: ReactNode;
  action?: ReactNode;
}

const EmptyState = ({ icon, title, description, action }: Props) => (
  <Panel className="flex flex-col items-center gap-3 px-6 py-12 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft text-accent">
      {icon}
    </span>
    <h2 className="text-lg font-semibold text-ink">{title}</h2>
    <p className="max-w-md text-sm text-muted">{description}</p>
    {action}
  </Panel>
);

export default EmptyState;
