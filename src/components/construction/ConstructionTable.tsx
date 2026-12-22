import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { ConstructionSummary } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { useLocale } from '../../i18n/localeContext';
import { dateTimeOf } from '../../i18n/locales';
import { consoleConstructionPath } from '../../routes/consoleTasks';
import { Hint } from '../../ui/hint';
import table from '../../ui/table.module.css';
import { NO_VALUE } from '../result/presentation';
import { VerdictMark } from '../traffic/TrafficMarks';
import { StageLabel } from './ConstructionStages';
import styles from './ConstructionTable.module.css';

/** A verdict, or a short dash for a version not yet checked, named on hover. */
function Verdict({ name, qualified }: { name: string; qualified: boolean | undefined }) {
  const { t } = useTranslation();
  const state = t(qualified === undefined ? 'console.construction.notChecked' : qualified ? 'console.construction.qualified' : 'console.construction.unqualified');
  return (
    <Hint content={`${name} · ${state}`}>
      <button type="button" className={styles.verdict} aria-label={`${name} · ${state}`}>
        {qualified === undefined ? <span className={styles.dash} /> : <VerdictMark qualified={qualified} label={state} />}
      </button>
    </Hint>
  );
}

/**
 * One row per task of the benchmark that is being built: where its construction stands, the verdict of each defect
 * block's version and, after a rule, the reference fix's, and when it last changed. A row opens the task's construction.
 */
export function ConstructionTable({ benchmarkId, rows }: { benchmarkId: string; rows: ConstructionSummary[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  if (rows.length === 0) {
    return <p className="t-small c-muted">{t('console.construction.listEmpty')}</p>;
  }
  return (
    <div className={clsx(table.table, styles.table)} role="table" aria-label={t('console.construction.title')}>
      <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
        <span role="columnheader">{t('console.construction.column.task')}</span>
        <span role="columnheader">{t('console.construction.column.stage')}</span>
        <span role="columnheader">{t('console.construction.column.versions')}</span>
        <span role="columnheader">{t('console.construction.column.updated')}</span>
      </div>
      {rows.map(row => (
        <div key={row.task.id} className={clsx(table.row, table.link)} role="row">
          <span role="cell" className={styles.task}>
            <LocaleLink to={consoleConstructionPath(benchmarkId, row.task.id)} className={clsx(table.primary, 't-label')}>{row.task.title}</LocaleLink>
            <span className="t-mono c-faint">{row.task.id}</span>
          </span>
          <span role="cell"><StageLabel stage={row.stage} status={row.status} /></span>
          <span role="cell" className={styles.verdicts}>
            {row.blocks.map(block => <Verdict key={block.code} name={block.code} qualified={block.qualified} />)}
            <span className={styles.rule} aria-hidden="true" />
            <Verdict name={t('traffic.fix')} qualified={row.fix} />
          </span>
          <span role="cell" className="t-numeric c-muted">{row.updatedAt ? dateTimeOf(locale, row.updatedAt) : NO_VALUE}</span>
        </div>
      ))}
    </div>
  );
}
