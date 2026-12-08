import * as Tooltip from '@radix-ui/react-tooltip';
import { clsx } from 'clsx';
import type { ReactElement, ReactNode } from 'react';
import { InfoIcon } from './icons';
import styles from './hint.module.css';

/*
 * Hints keep pages quiet: an explanation or the detail of a mark waits in a card that opens while the pointer rests on
 * its trigger or the trigger has focus, instead of standing on the page as small print.
 */

/** How long the pointer rests on a trigger before its hint opens, and how soon the next one opens while moving between triggers. */
export const HINT_DELAY_MS = 250;
export const HINT_SKIP_DELAY_MS = 400;

/** Lets hints share their delays: once one has opened, the next opens at once. Wraps the whole site. */
export function HintProvider({ children }: { children: ReactNode }) {
  return <Tooltip.Provider delayDuration={HINT_DELAY_MS} skipDelayDuration={HINT_SKIP_DELAY_MS}>{children}</Tooltip.Provider>;
}

/** A card of detail beside its trigger, which must be an element that takes focus. */
export function Hint({ content, side, children }: { content: ReactNode; side?: 'top' | 'right'; children: ReactElement }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={clsx(styles.popover, styles.card)} side={side} sideOffset={6} collisionPadding={12}>{content}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** A small round mark that explains what stands next to it; `label` names it for screen readers. */
export function InfoHint({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Hint content={children}>
      <button type="button" className={styles.info} aria-label={label}>
        <InfoIcon />
      </button>
    </Hint>
  );
}
