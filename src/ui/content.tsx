import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CutHint, InfoHint } from './hint';
import styles from './content.module.css';

/** A label that is not clickable, such as a version or a state. */
export function Tag({ children, dashed = false, accent = false }: { children: ReactNode; dashed?: boolean; accent?: boolean }) {
  return <span className={clsx(styles.tag, dashed && styles.dashed, accent && styles.accent, 't-micro')}><CutHint text={children}><span className={styles.tagText}>{children}</span></CutHint></span>;
}

/**
 * A heading of the given rank and text style with, beside it, the ⓘ that holds what explains the part it heads, such
 * as how its figures are counted; a heading with nothing to explain stands alone.
 */
export function HintedHeading({ rank: Heading, className, title, about }: { rank: 'h1' | 'h2' | 'h3'; className: string; title: string; about?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className={styles.hinted}>
      <Heading className={className}>{title}</Heading>
      {about && <InfoHint label={t('ui.about', { subject: title })}>{about}</InfoHint>}
    </div>
  );
}

export function SectionHeading({ id, title, about }: { id?: string; title: string; about?: ReactNode }) {
  return (
    <header className={styles.sectionHeading} id={id}>
      <HintedHeading rank="h2" className="t-title" title={title} about={about} />
    </header>
  );
}

export interface Fact {
  label: string;
  value: ReactNode;

  /** Code, such as a repository path, is set in the monospace face */
  format?: 'text' | 'code';
}

/**
 * Labelled values in one of three arrangements: stacked label over value in a flowing row, two-column rows, or
 * label and value side by side in a flowing line.
 */
export function FactList({ facts, layout }: { facts: Fact[]; layout: 'stacked' | 'rows' | 'inline' }) {
  return (
    <dl className={styles[layout]}>
      {facts.map(fact => (
        <div key={fact.label}>
          <dt className={clsx(layout === 'rows' ? 't-small c-muted' : 't-micro c-faint')}>{fact.label}</dt>
          <dd className={fact.format === 'code' ? 't-mono' : 't-small'}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * One figure of a page's headline figures: its name with the ⓘ that says how it is counted, the figure, and a figure
 * beside it such as what it leaves out.
 */
export function StatTile({ label, value, about, note }: { label: string; value: ReactNode; about?: ReactNode; note?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className={styles.stat}>
      <dt className={clsx(styles.statLabel, 't-micro c-muted')}>{label}{about && <InfoHint label={t('ui.about', { subject: label })}>{about}</InfoHint>}</dt>
      <dd className={styles.statValue}>{value}</dd>
      {note && <dd className="t-micro c-faint">{note}</dd>}
    </div>
  );
}

/** A row of stat tiles that wraps on narrow screens. */
export function StatTiles({ children }: { children: ReactNode }) {
  return <dl className={styles.stats}>{children}</dl>;
}

export function Loading() {
  const { t } = useTranslation();
  return <p className={clsx(styles.loading, 't-small c-faint')} role="status">{t('ui.loading')}</p>;
}
