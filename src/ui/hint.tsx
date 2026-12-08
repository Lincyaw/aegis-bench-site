import * as Tooltip from '@radix-ui/react-tooltip';
import { clsx } from 'clsx';
import { useRef, useState, type ReactElement, type ReactNode } from 'react';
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

/**
 * The full text of a trigger that ends in an ellipsis, in the same card as other hints; while the text fits, nothing
 * opens. The trigger is the element whose text is cut.
 */
export function CutHint({ text, children }: { text: ReactNode; children: ReactElement }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const isCut = () => trigger.current !== null && trigger.current.scrollWidth > trigger.current.clientWidth;
  return (
    <Tooltip.Root open={open} onOpenChange={next => setOpen(next && isCut())}>
      <Tooltip.Trigger asChild ref={trigger}>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={clsx(styles.popover, styles.card)} sideOffset={6} collisionPadding={12}>{text}</Tooltip.Content>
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
