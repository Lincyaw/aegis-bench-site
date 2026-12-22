import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import type { TaskEntrantRuns, ValidationRun } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { dateTimeOf } from '../../i18n/locales';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { consoleRunPath } from '../../routes/consoleRuns';
import { Tag } from '../../ui/content';
import { InfoHint, ToggleHint } from '../../ui/hint';
import table from '../../ui/table.module.css';
import { ModelLabel } from '../model/ModelBadge';
import { PassRate } from '../result/PassRate';
import { OutcomeBadge, OutcomeDot } from '../run/Outcome';
import styles from './TaskRuns.module.css';

/** Each combination's runs of a task as dots that open them, with how many passed, failed to execute and were reviewed. */
export function EntrantRunsTable({ benchmarkId, entrants }: { benchmarkId: string; entrants: TaskEntrantRuns[] }) {
  const { t } = useTranslation();
  return (
    <div className={clsx(table.table, styles.entrantRuns)} role="table" aria-label={t('console.task.runs.view.entrants')}>
      <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
        <span role="columnheader">{t('console.task.runs.column.entrant')}</span>
        <span role="columnheader">{t('console.task.runs.column.runs')}</span>
        <span role="columnheader">{t('console.task.runs.column.passed')}</span>
        <span role="columnheader">{t('console.task.runs.column.executionFailed')}</span>
        <span role="columnheader">{t('console.task.runs.column.passRate')}</span>
        <span role="columnheader">{t('console.task.runs.column.review')}</span>
      </div>
      {entrants.map(entrant => <EntrantRunsRow key={combinationKey(entrant.model.id, entrant.harness.id)} benchmarkId={benchmarkId} entrant={entrant} />)}
    </div>
  );
}

export function EntrantRunsRow({ benchmarkId, entrant }: { benchmarkId: string; entrant: TaskEntrantRuns }) {
  const { t } = useTranslation();
  const { result } = entrant;
  const reviewed = result.failed - result.unreviewed;
  return (
    <div className={table.row} role="row">
      <span role="cell" className={styles.entrant}><ModelLabel model={entrant.model} /><span className="t-small c-muted">{entrant.harness.name}</span></span>
      <span role="cell" className={styles.runDots}>
        {entrant.runs.map(run => {
          const outcome = t(`runs.outcome.${run.outcome}`);
          const label = t('console.task.runs.runOf', { attempt: run.attempt, outcome: run.counted ? outcome : t('console.task.runs.excluded', { outcome }) });
          return <LocaleLink key={run.id} className={styles.runDot} data-counted={run.counted} to={consoleRunPath(benchmarkId, run.id)} title={label} aria-label={label}><OutcomeDot outcome={run.outcome} /></LocaleLink>;
        })}
      </span>
      <span role="cell" className="t-numeric">{result.passed}</span>
      <span role="cell" className="t-numeric c-muted">{result.executionFailed}</span>
      <span role="cell"><PassRate rate={result.passRate} /></span>
      <span role="cell" className="t-micro c-muted">{result.failed === 0 ? t('console.task.runs.noFailure') : t('console.task.runs.reviewed', { reviewed, failed: result.failed })}</span>
    </div>
  );
}

const VERSION_PREFIX_LENGTH = 12;

/** A task may be validated more than once by the same agent. */
export function ValidationRows({ runs }: { runs: ValidationRun[] }) {
  return runs.map(run => (
    <ValidationRow key={[run.agent, run.version, run.finishedAt, run.evaluationId, run.archiveId].join('/')} run={run} />
  ));
}

function ValidationRow({ run }: { run: ValidationRun }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const agent = t(`console.task.runs.agent.${run.agent}`);
  const more = run.version.length > VERSION_PREFIX_LENGTH || run.evaluationId !== undefined || run.archiveId !== undefined;
  const version = run.version.length > VERSION_PREFIX_LENGTH ? `${run.version.slice(0, VERSION_PREFIX_LENGTH)}…` : run.version;
  return (
    <li className={styles.validation}>
      <span className={styles.validationAgent}>
        <span className="t-label">{agent}</span>
        <InfoHint label={t('ui.about', { subject: agent })}>{t(`console.task.runs.agentNote.${run.agent}`)}</InfoHint>
      </span>
      <span className={styles.result}>
        <span className="t-micro c-faint">{t('console.task.runs.expectation')}</span>
        <span className="t-small">{t(run.agent === 'oracle' ? 'runs.outcome.passed' : 'runs.outcome.failed')}</span>
      </span>
      <span className={styles.result}>
        <span className="t-micro c-faint">{t('console.task.runs.actual')}</span>
        <OutcomeBadge outcome={run.outcome} />
      </span>
      <Tag dashed={!run.expected}>{run.expected ? t('console.task.runs.expected') : t('console.task.runs.unexpected')}</Tag>
      <span className="t-mono c-faint">
        {more ? <ToggleHint content={<>
          <span className="t-mono">{run.version}</span>
          {run.evaluationId !== undefined && <span>{t('console.task.runs.evaluationId', { id: run.evaluationId })}</span>}
          {run.archiveId !== undefined && <span>{t('console.task.runs.archiveId', { id: run.archiveId })}</span>}
        </>}>
          <button type="button">{version}{run.archiveId !== undefined && ` · #${run.archiveId}`}</button>
        </ToggleHint> : version}
        {' · '}{dateTimeOf(locale, run.finishedAt)}
      </span>
    </li>
  );
}
