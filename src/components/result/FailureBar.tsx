import { clsx } from 'clsx';
import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConsoleRunQuery, ResultCounts } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { consoleRunsPath } from '../../routes/consoleRuns';
import { TextLink } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import { FAILURE_KINDS, failureCountOf, type FailureKind } from './presentation';
import styles from './FailureBar.module.css';

/** A result's identity and the exact subset of runs it counts. */
export interface FailureScope {
  name: string;
  benchmarkId: string;
  query: Pick<ConsoleRunQuery, 'task' | 'tag' | 'model' | 'harness'>;
}

export function FailureLinks({ result, scope }: { result: ResultCounts; scope: FailureScope }) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <ul className={clsx(styles.links, 't-small')} aria-label={scope.name}>
      {FAILURE_KINDS.map(kind => {
        const count = failureCountOf(result, kind);
        const label = `${t(`console.failureClass.${kind}`)} ${groupedNumber(locale, count)}`;
        return (
          <li key={kind}>
            <span className={clsx(styles.kind, styles.swatch)} data-kind={kind} aria-hidden="true" />
            {count ? <TextLink to={consoleRunsPath(scope.benchmarkId, { ...scope.query, countedOnly: true, outcome: 'failed', review: kind })}><span className="visually-hidden">{scope.name} · </span>{label}</TextLink> : <span className="c-faint">{label}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** The bar gives shares within this row. Its totals open the counts and matching runs for each kind. */
export function FailureBar({ result, scope }: { result: ResultCounts; scope: FailureScope }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const totals = t('console.models.failureTotals', { failed: result.failed, pending: result.unreviewed });
  if (!result.failed) {
    return <span className="t-micro c-muted">{totals}</span>;
  }
  return (
    <>
      <button type="button" className={clsx(styles.failures, 't-micro')} aria-haspopup="dialog" aria-label={`${scope.name} · ${totals}`} onClick={() => setOpen(true)}>
        <span className={styles.bar} aria-hidden="true">
          {FAILURE_KINDS.map(kind => <span key={kind} className={styles.kind} data-kind={kind} style={{ '--share': failureCountOf(result, kind) / result.failed } as CSSProperties} />)}
        </span>
        {totals}
      </button>
      {open && (
        <Dialog title={scope.name} onClose={() => setOpen(false)}>
          <p className="t-small c-muted">{t('console.scope.counted')} · {totals}</p>
          <FailureLinks result={result} scope={scope} />
        </Dialog>
      )}
    </>
  );
}

/** A stretch of a bar that stacks failures: one kind in its colour, as wide as its `count` among its neighbours. */
export function FailureSegment({ kind, count, label, className }: { kind: FailureKind; count: number; label: string; className?: string }) {
  return <span className={clsx(styles.kind, className)} data-kind={kind} style={{ flexGrow: count }} title={label} aria-label={label} />;
}

/** What each colour of a failure bar stands for. */
export function FailureLegend() {
  const { t } = useTranslation();
  return (
    <span className={styles.legend}>
      {FAILURE_KINDS.map(kind => <span key={kind} className="t-micro c-muted"><span className={clsx(styles.kind, styles.swatch)} data-kind={kind} aria-hidden="true" />{t(`console.failureClass.${kind}`)}</span>)}
    </span>
  );
}
