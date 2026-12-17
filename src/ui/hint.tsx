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

/** A tap toggles the same detail that hover and focus reveal. Radix closes a tooltip on pointer down. */
export function ToggleHint({ content, children }: { content: ReactNode; children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const wasOpen = useRef(false);
  return (
    <Tooltip.Root open={open} onOpenChange={setOpen}>
      <Tooltip.Trigger
        asChild aria-expanded={open}
        onPointerDown={() => { wasOpen.current = open; }}
        onClick={event => {
          event.preventDefault();
          setOpen(event.detail === 0 ? !open : !wasOpen.current);
        }}
      >
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className={clsx(styles.popover, styles.card)} sideOffset={6} collisionPadding={12}>{content}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function InfoHint({ label, caption, children }: { label: string; caption?: string; children: ReactNode }) {
  return (
    <ToggleHint content={children}>
      <button type="button" className={clsx(styles.info, caption && styles.caption)} aria-label={label}>
        {caption}<InfoIcon />
      </button>
    </ToggleHint>
  );
}
