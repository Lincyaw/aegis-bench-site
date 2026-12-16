import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { consoleTaskOrderValues, consoleTaskSpreadValues } from '../../api/schema';
import type { ConsoleTaskQuery, ConsoleTaskRow, TagCount, TaskOrder, TaskSpread } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { EVERY_CHOICE } from '../../routes/address';
import { consoleTaskPath } from '../../routes/consoleTasks';
import { Tag } from '../../ui/content';
import { SearchField, Select } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import table from '../../ui/table.module.css';
import { PassRate } from '../result/PassRate';
import { EntrantDots } from './EntrantDots';
import styles from './TaskTable.module.css';

/** What a list of tasks is filtered by; a page that keeps to a tag in another way, such as a scope chip, gives no `tags` and has no tag filter. */
export type TaskFilter = Pick<ConsoleTaskQuery, 'q' | 'tag' | 'spread' | 'order'>;

export function TaskFilters({ query, tags, onChange }: { query: TaskFilter; tags?: TagCount[]; onChange: (next: Partial<TaskFilter>) => void }) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <div className={styles.filters} role="search" aria-label={t('console.tasks.filters')}>
      <SearchField label={t('console.tasks.search')} value={query.q} onChange={q => onChange({ q })} className={styles.search} />
      {tags && (
        <Select
          variant="quiet" label={t('console.tasks.tagFilter')} value={query.tag ?? EVERY_CHOICE} onChange={tag => onChange({ tag: tag === EVERY_CHOICE ? undefined : tag })}
          choices={[{ value: EVERY_CHOICE, label: t('console.tasks.everyTag') }, ...tags.map(({ tag, tasks }) => ({ value: tag, label: `${tag} · ${groupedNumber(locale, tasks)}` }))]}
        />
      )}
      <Select
        variant="quiet" label={t('console.tasks.spreadFilter')} value={query.spread ?? EVERY_CHOICE} onChange={spread => onChange({ spread: spread === EVERY_CHOICE ? undefined : spread as TaskSpread })}
        choices={[{ value: EVERY_CHOICE, label: t('console.tasks.everySpread') }, ...consoleTaskSpreadValues.map(spread => ({ value: spread, label: t(`console.tasks.spread.${spread}`) }))]}
      />
      <Select
        variant="quiet" label={t('console.tasks.orderFilter')} value={query.order} onChange={order => onChange({ order: order as TaskOrder })}
        choices={consoleTaskOrderValues.map(order => ({ value: order, label: t(`console.tasks.order.${order}`) }))}
      />
    </div>
  );
}

/** One row per task; the row opens the task. */
export function TaskTable({ benchmarkId, rows }: { benchmarkId: string; rows: ConsoleTaskRow[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <div className={clsx(table.table, styles.table)} role="table" aria-label={t('console.tasks.title')}>
      <div className={clsx(table.row, table.head, 't-micro c-faint')} role="row">
        <span role="columnheader">{t('console.tasks.column.task')}</span>
        <span role="columnheader">{t('console.tasks.column.tags')}</span>
        <span role="columnheader" className={table.hinted}>
          {t('console.tasks.column.entrants')}<InfoHint label={t('ui.about', { subject: t('console.tasks.column.entrants') })}>{t('console.tasks.legend')}</InfoHint>
        </span>
        <span role="columnheader">{t('console.tasks.column.passRate')}</span>
        <span role="columnheader">{t('console.tasks.column.counted')}</span>
        <span role="columnheader">{t('console.tasks.column.version')}</span>
      </div>
      {rows.map(row => {
        const to = consoleTaskPath(benchmarkId, row.id);
        return (
          <div key={row.id} className={clsx(table.row, table.link)} role="row">
            <span role="cell" className={styles.task}><LocaleLink to={to} className={clsx(table.primary, 't-label')}>{row.title}</LocaleLink><span className="t-mono c-faint">{row.id}</span></span>
            <span role="cell" className={styles.tags}>{row.tags.map(tag => <Tag key={tag}>{tag}</Tag>)}</span>
            <span role="cell" className={styles.task}>
              <span className="t-micro c-muted">{t('console.tasks.combinations', { solved: row.entrants.filter(entrant => entrant.solved).length, total: row.entrants.length })}</span>
              <EntrantDots entrants={row.entrants} />
            </span>
            <span role="cell"><PassRate rate={row.result.passRate} /></span>
            <span role="cell" className="t-numeric c-muted">
              <span className={clsx(styles.mobile, 't-micro c-faint')}>{t('console.tasks.column.counted')}</span>
              {groupedNumber(locale, row.result.passed)} / {groupedNumber(locale, row.result.passed + row.result.failed)}
            </span>
            <span role="cell" className="t-mono c-faint"><span className={styles.mobile}>{t('console.tasks.column.version')}</span>{row.version}</span>
          </div>
        );
      })}
    </div>
  );
}
