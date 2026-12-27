import * as Popover from '@radix-ui/react-popover';
import { clsx } from 'clsx';
import { useEffect, useEffectEvent, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Button, IconButton, SmallPill, type IconButtonSize } from './controls';
import hint from './hint.module.css';
import { InfoIcon, LegendIcon } from './icons';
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
 * that the reader has seen it. Without a key, open only on request. `className` lets the toolbar place the button.
 */
export function Legend({ storageKey, size, className, children, target, summary }: {
  storageKey?: string; size?: IconButtonSize; className?: string; children: ReactNode; target?: HTMLElement | null;
  /** The common marks stay in view when the larger reference is folded. */
  summary?: { marks: ReactNode; details: string };
}) {
  const { t } = useTranslation();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [card, setCard] = useState<LegendCard>('closed');
  const [expanded, setExpanded] = useState(false);
  // The card lies over the page in a layer of its own, so it takes the half of the part it explains for the marks drawn in the half's colour.
  const [half, setHalf] = useState<string>();
  useEffect(() => {
    const button = trigger.current;
    if (!button) {
      throw new Error('The legend renders its button before its effect runs');
    }
    setHalf(button.closest<HTMLElement>('[data-half]')?.dataset.half);
    if (!storageKey) {
      return;
    }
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
    if (!open && card === 'first' && storageKey) {
      localStorage.setItem(storageKey, LEGEND_SEEN);
    }
    if (!open) {
      setExpanded(false);
    }
    setCard(open ? 'asked' : 'closed');
  };
  const close = () => {
    onOpenChange(false);
    trigger.current?.focus({ preventScroll: true });
  };
  const closeFromPanel = useEffectEvent(close);
  useEffect(() => {
    if (!target || card === 'closed') {
      return;
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closeFromPanel();
      }
    };
    target.addEventListener('keydown', escape);
    return () => target.removeEventListener('keydown', escape);
  }, [target, card]);
  if (target !== undefined) {
    const open = card !== 'closed';
    return (
      <>
        <IconButton ref={trigger} label={t('ui.legend')} expanded={open} aria-controls={open ? id : undefined}
          variant="quiet" size={size} className={clsx(className, !storageKey && styles.manual)} onClick={() => onOpenChange(!open)}
          onKeyDown={event => {
            if (open && event.key === 'Escape') {
              event.stopPropagation();
              close();
            }
          }}>
          {storageKey ? <LegendIcon /> : <>{t('ui.legend')}<InfoIcon /></>}
        </IconButton>
        {target && open && createPortal(
          <section className={styles.inline} id={id} aria-label={t('ui.legend')}>
            <header className={styles.head}>
              <span className="t-label">{t('ui.legend')}</span>
              {summary && <>
                <div className={styles.summary}>{summary.marks}</div>
                <SmallPill aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{summary.details}</SmallPill>
              </>}
              <Button variant="quiet" size="medium" onClick={close}>{card === 'first' ? t('ui.legendSeen') : t('ui.closeDetail')}</Button>
            </header>
            {(!summary || expanded) && <div className={styles.contents}>{children}</div>}
          </section>, target,
        )}
      </>
    );
  }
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
