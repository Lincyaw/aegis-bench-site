import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { EditIcon, MinusIcon, PlusIcon } from '../../ui/icons';
import type { ChangeMark } from './frame';
import marks from './marks.module.css';

const CHANGE_ICONS: Record<ChangeMark, ReactNode> = { add: <PlusIcon />, remove: <MinusIcon />, set: <EditIcon /> };

/** The badge of an event's change: a plus where it added, a minus where it removed, a pencil where it changed. */
export function ChangeBadge({ change, className }: { change: ChangeMark; className?: string }) {
  return <span className={clsx(marks.badge, className)} aria-hidden="true">{CHANGE_ICONS[change]}</span>;
}
