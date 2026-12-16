import * as Popover from '@radix-ui/react-popover';
import { clsx } from 'clsx';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, type IconButtonSize } from './controls';
import hint from './hint.module.css';
import { LegendIcon } from './icons';
import styles from './legend.module.css';

/*
 * A legend says what the marks of a part of a page mean, in a card that a quiet button at the end of the part's toolbar
 * opens. The first time a reader meets a kind of legend, its card opens by itself once its button comes into view and
 * asks to be acknowledged; acknowledged or closed any other way, the browser keeps the kind as seen under the key the
 * caller names, and from then on the card opens only when asked. It is the reader's own record, so the address does
 * not carry it.
 */

/** What the browser keeps under a legend's key once the reader has seen its card. */
const LEGEND_SEEN = 'seen';

/** The keys whose card has opened by itself on the page, so that of several legends of a kind only one does. */
const openedByThemselves = new Set<string>();

/** A legend's card is closed, open by itself for a first reading, or open because the reader asked. */
type LegendCard = 'closed' | 'first' | 'asked';

/**
 * A legend's button and its card, whose content is `children`, groups of rows; the browser remembers under `storageKey`
 * that the reader has seen it. `className` lets the toolbar place the button.
 */
export function Legend({ storageKey, size, className, children }: { storageKey: string; size?: IconButtonSize; className?: string; children: ReactNode }) {
  const { t } = useTranslation();
  const trigger = useRef<HTMLButtonElement>(null);
  const [card, setCard] = useState<LegendCard>('closed');
  // The card lies over the page in a layer of its own, so it takes the half of the part it explains for the marks drawn in the half's colour.
  const [half, setHalf] = useState<string>();
  useEffect(() => {
    const button = trigger.current;
    if (!button) {
      throw new Error('The legend renders its button before its effect runs');
    }
    setHalf(button.closest<HTMLElement>('[data-half]')?.dataset.half);
    let claimed = false;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) {
        return;
      }
      observer.disconnect();
      if (localStorage.getItem(storageKey) !== null || openedByThemselves.has(storageKey) || document.querySelector('dialog[open]')) {
        return;
      }
      openedByThemselves.add(storageKey);
      claimed = true;
      setCard('first');
    });
    observer.observe(button);
    return () => {
      observer.disconnect();
      if (claimed) {
        openedByThemselves.delete(storageKey);
      }
    };
  }, [storageKey]);
  // Scrolling a control into view can reveal a legend just as that control opens a modal.
  // Leave Escape and focus to the modal and keep the introduction available for the next visit.
  useEffect(() => {
    if (card !== 'first') {
      return;
    }
    const closeBehindModal = () => {
      if (document.querySelector('dialog[open]')) {
        setCard('closed');
      }
    };
    closeBehindModal();
    document.addEventListener('focusin', closeBehindModal);
    return () => document.removeEventListener('focusin', closeBehindModal);
  }, [card]);
  const onOpenChange = (open: boolean) => {
    if (!open && card === 'first') {
      localStorage.setItem(storageKey, LEGEND_SEEN);
    }
    setCard(open ? 'asked' : 'closed');
  };
  return (
    <Popover.Root open={card !== 'closed'} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild ref={trigger}>
        <IconButton label={t('ui.legend')} expanded={card !== 'closed'} variant="quiet" size={size} className={className}><LegendIcon /></IconButton>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={clsx(hint.popover, styles.card)} data-half={half} align="end" sideOffset={8} collisionPadding={12} aria-label={t('ui.legend')}
          onCloseAutoFocus={event => {
            if (document.querySelector('dialog[open]')) {
              event.preventDefault();
            }
          }}
          onOpenAutoFocus={event => {
            // A card that opens by itself leaves the focus where the reader has it.
            if (card === 'first') {
              event.preventDefault();
            }
          }}
        >
          <p className="t-label">{t('ui.legend')}</p>
          {children}
          {card === 'first' && (
            <div className={styles.footer}>
              <Button variant="line" size="medium" onClick={() => onOpenChange(false)}>{t('ui.legendSeen')}</Button>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** A legend's rows under a caption, such as the marks of one kind of thing. */
export function LegendGroup({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <div className={styles.group}>
      <p className={clsx(styles.caption, 't-micro c-faint')}>{caption}</p>
      <ul className={styles.rows}>{children}</ul>
    </div>
  );
}

/** One mark of a legend, drawn as the page draws it, beside what it means. */
export function LegendRow({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <li className={styles.row}>
      <span className={styles.mark}>{mark}</span>
      <span className={clsx(styles.meaning, 't-micro c-muted')}>{children}</span>
    </li>
  );
}
