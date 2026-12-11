import { clsx } from 'clsx';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import type { RevisionComparisonRow, RevisionResult, TaskRevisionComparison } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { useLocale } from '../../i18n/localeContext';
import { SmallPill } from '../../ui/controls';
import { ArrowIcon, FileIcon } from '../../ui/icons';
import { DetailSplit, DropdownDetail } from '../../ui/split';
import table from '../../ui/table.module.css';
import { NO_VALUE, formatRate } from '../result/presentation';
import styles from './TaskRevisions.module.css';

type ComparisonProps = {
  comparison: TaskRevisionComparison;
  openEntrant?: string;
  changeOpen: boolean;
  onOpenEntrant: (key?: string) => void;
  onToggleChange: () => void;
  runPath: (runId: string) => string;
  patch: ReactNode;
};

export function RevisionFileList({ files, open, patch, onOpen }: {
  files: NonNullable<TaskRevisionComparison['fileChanges']>;
  open?: string;
  patch: ReactNode;
  onOpen: (file?: string) => void;
}) {
  const { t } = useTranslation();
  return <ul className={styles.runChanges}>{files.map(file => {
    const selected = open === file.path;
    const name = <span className="t-mono">{file.path}</span>;
    return <li key={file.path}>
      <div>
        {file.contentChanged
          ? <SmallPill pressed={selected} aria-expanded={selected} onClick={() => onOpen(selected ? undefined : file.path)}>{name}</SmallPill>
          : name}
        {file.beforeMode && file.afterMode && file.beforeMode !== file.afterMode && <span className="t-small c-muted">
          {' · '}{t('console.task.revisions.modeChange')} {file.beforeMode} <ArrowIcon direction="right" /> {file.afterMode}
        </span>}
        {file.beforeTarget !== file.afterTarget && <span className="t-small c-muted">
          {' · '}{t('console.task.revisions.targetChange')} {file.beforeTarget ?? NO_VALUE} <ArrowIcon direction="right" /> {file.afterTarget ?? NO_VALUE}
        </span>}
        {selected && patch}
      </div>
    </li>;
  })}</ul>;
}

export function TaskRevisionComparisonTable({ comparison, openEntrant, changeOpen, onOpenEntrant, onToggleChange, runPath, patch }: ComparisonProps) {
  const { t } = useTranslation();
  const heading = useId();
  const { relation, rows, files, note } = comparison;
  const chosen = rows.find(row => combinationKey(row.model.id, row.harness.id) === openEntrant
    && (row.changes.length > 0 || (row.reasons?.length ?? 0) > 0));
  const showChange = changeOpen && (Boolean(note) || files.length > 0);
  const title = showChange ? t('console.task.revisions.changeDetail') : chosen && `${chosen.model.name} · ${chosen.harness.name}`;
  const change = showChange && <div className={styles.changeDetail}>
    {note && <p className={clsx(styles.changeNote, 't-body')}>{note}</p>}
    {files.length > 0 && patch}
  </div>;
  const runChanges = chosen && <RevisionRunChanges row={chosen} runPath={runPath} />;
  return (
    <section className={styles.comparison} aria-labelledby={heading}>
      <DetailSplit title={title} detail={showChange ? change : runChanges} onClose={() => onOpenEntrant()}
        list={<div className={styles.comparisonList}>
          <RevisionComparisonHeader heading={heading} comparison={comparison} changeOpen={showChange} onToggleChange={onToggleChange}>
            {change}
          </RevisionComparisonHeader>
          {rows.length === 0 ? <p className="t-small c-muted">{t('console.task.revisions.noResults')}</p> : (
            <div className={clsx(table.table, styles.comparisonTable)} role="table" aria-labelledby={heading}>
              <div className={clsx(table.row, table.head, styles.comparisonColumns, 't-micro c-muted')} role="row">
                <span role="columnheader">{t('console.task.runs.column.entrant')}</span>
                <span role="columnheader">{t(`console.task.revisions.before.${relation}`)}</span>
                <span role="columnheader">{t(`console.task.revisions.after.${relation}`)}</span>
                <span role="columnheader">{t('console.task.revisions.delta')}</span>
              </div>
              {rows.map(row => {
                const key = combinationKey(row.model.id, row.harness.id);
                const expanded = chosen === row;
                return <RevisionComparisonLine key={key} row={row} chosen={expanded} onSelect={() => onOpenEntrant(expanded ? undefined : key)}>{expanded && runChanges}</RevisionComparisonLine>;
              })}
            </div>
          )}
        </div>}
      />
    </section>
  );
}

function RevisionComparisonHeader({ heading, comparison, changeOpen, onToggleChange, children }: Pick<ComparisonProps, 'comparison' | 'changeOpen' | 'onToggleChange'> & { heading: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { relation, rows, regrade, files } = comparison;
  const failures = rows.reduce((total, row) => total + row.before.executionFailed + row.after.executionFailed, 0);
  const awaitingRuns = relation === 'derive' && rows.every(row => row.after.counted + row.after.executionFailed === 0);
  return (
    <div>
      <header className={styles.comparisonHeader}>
        <h2 className="t-heading" id={heading}>{t('console.task.revisions.comparison')}</h2>
        <div className={styles.comparisonFacts}>
          {regrade && <span className="t-label">{t('console.task.revisions.paired', { paired: regrade.paired, eligible: regrade.eligible })}</span>}
          {relation === 'reviseGrading' && !regrade && <span className="t-small c-muted">{t('console.task.revisions.noPairs')}</span>}
          {failures > 0 && <span className="t-label">{t('console.task.revisions.executionFailures', { count: failures })}</span>}
          {awaitingRuns && <span className="t-label">{t('console.task.revisions.awaitingRuns')}</span>}
          {(comparison.note || files.length > 0) && (
            <SmallPill className={styles.filesButton} pressed={changeOpen} aria-expanded={changeOpen} onClick={onToggleChange}>
              <FileIcon />{files.length > 0 ? t('console.task.revisions.changedFiles', { count: files.length }) : t('console.task.revisions.changeDetail')}
            </SmallPill>
          )}
        </div>
      </header>
      <DropdownDetail open={changeOpen}>{children}</DropdownDetail>
    </div>
  );
}

function RevisionComparisonLine({ row, chosen, onSelect, children }: { row: RevisionComparisonRow; chosen: boolean; onSelect: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const interactive = row.changes.length > 0 || (row.reasons?.length ?? 0) > 0;
  const identity = <span className={styles.entrant}><span className="t-label" title={row.model.name}>{row.model.name}</span><span className="t-micro c-muted" title={row.harness.name}>{row.harness.name}</span></span>;
  const delta = row.delta === undefined ? undefined : Math.round(row.delta * 1000) / 10;
  const status = row.status === 'differentConditions' || row.status === 'unknownConditions' ? t(`console.task.revisions.status.${row.status}`) : NO_VALUE;
  return (
    <div role="rowgroup">
      <div className={clsx(table.row, interactive && table.link, styles.comparisonRow)} role="row" data-chosen={chosen}>
        <span role="cell">
          {interactive ? <button type="button" className={clsx(table.primary, styles.entrantButton)} aria-expanded={chosen} onClick={onSelect}>
            {identity}<span className={table.arrow}><ArrowIcon direction="right" /></span>
          </button> : identity}
        </span>
        <span role="cell"><RevisionRate result={row.before} /></span>
        <span role="cell"><RevisionRate result={row.after} /></span>
        <span role="cell" className={clsx(delta === undefined ? 't-micro c-muted' : 't-numeric', delta && (delta > 0 ? styles.increase : styles.decrease))}>
          {delta === undefined ? status
            : new Intl.NumberFormat(locale, { signDisplay: 'exceptZero', minimumFractionDigits: delta === 0 ? 0 : 1 }).format(delta)}
        </span>
      </div>
      <DropdownDetail open={chosen} role="row"><div role="cell">{children}</div></DropdownDetail>
    </div>
  );
}

function RevisionRate({ result }: { result: RevisionResult }) {
  return <span className={styles.rate}>
    <span className="t-numeric">{result.passRate === undefined ? NO_VALUE : formatRate(result.passRate)}</span>
    {result.counted > 0 && <span className="t-micro c-muted">{result.passed}/{result.counted}</span>}
  </span>;
}

function RevisionRunChanges({ row, runPath }: { row: RevisionComparisonRow; runPath: ComparisonProps['runPath'] }) {
  const { t } = useTranslation();
  return (
    <ul className={styles.runChanges}>
      {row.changes.map(({ runId, before, after }) => <li key={runId}>
        <LocaleLink className="t-mono" to={runPath(runId)}>{runId}</LocaleLink>
        <span className={styles.verdicts}><span className="c-muted">{t(`runs.outcome.${before}`)}</span><ArrowIcon direction="right" /><span>{t(`runs.outcome.${after}`)}</span></span>
      </li>)}
      {row.reasons?.map(({ reason, field, actual, expected }) => <li key={JSON.stringify([reason, field, actual, expected])}>
        <span className="t-small">{t(`console.task.revisions.exclusion.${reason}`)}</span>
        {field && <code>{field}</code>}
        {actual !== undefined && <span className="t-mono">{String(actual)}</span>}
        {expected !== undefined && <span className="t-mono c-muted">{String(expected)}</span>}
      </li>)}
    </ul>
  );
}
