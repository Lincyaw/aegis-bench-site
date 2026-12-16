import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useConsoleUser, useReportDrafts, useWorkbench } from '../../../api/consoleClient';
import { RecentReleases } from '../../../components/release/RecentReleases';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { WorkbenchTable } from '../../../components/workspace/WorkbenchTable';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { useLocale } from '../../../i18n/localeContext';
import { dateTimeOf, groupedNumber } from '../../../i18n/locales';
import { consoleReportPath } from '../../../routes/consoleReports';
import { Tag } from '../../../ui/content';
import content from '../../../ui/content.module.css';
import styles from './WorkspacePages.module.css';

/** The console's home: every benchmark with its public version, its draft and the work waiting in it. */
export function WorkbenchPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { benchmarks, totals, recentReleases } = useWorkbench();
  return (
    <div className={styles.page}>
      <ConsoleHeader title={t('console.workbench.title')} about={t('console.workbench.about')} />
      <section className={styles.queue}>
        <div className={clsx(styles.totals, 't-small c-muted')}>
          <h2 className="t-label">{t('console.workbench.scope')}</h2>
          <span>{t('console.workbench.stats.benchmarks')} {groupedNumber(locale, benchmarks.length)}</span>
          <span>{t('console.workbench.stats.drafts')} {groupedNumber(locale, totals.drafts)}</span>
          <span>{t('console.workbench.stats.unreviewed')} {groupedNumber(locale, totals.unreviewedFailures)}</span>
          <span>{t('console.workbench.stats.executionFailures')} {groupedNumber(locale, totals.executionFailures)}</span>
        </div>
        <WorkbenchTable rows={benchmarks} />
      </section>
      <div className={styles.columns}>
        <ReportsInReview />
        <RecentReleases title={t('console.workbench.recent')} releases={recentReleases} />
      </div>
    </div>
  );
}

/** The report drafts waiting for reviewers, newest first; each opens its draft under the first benchmark it names. */
export function ReportsInReview() {
  const { t } = useTranslation();
  const locale = useLocale();
  const reports = useReportDrafts('', 'inReview').filter(report => report.benchmarkIds.length > 0);
  const user = useConsoleUser();
  const { benchmarks } = useWorkbench();
  const names = new Map(benchmarks.map(({ benchmark }) => [benchmark.id, benchmark.name]));
  return (
    <section className={clsx(content.panel, styles.panel)}>
      <h2 className="t-heading">{t('console.workbench.inReview')}</h2>
      {reports.length === 0 ? <p className="t-small c-muted">{t('console.workbench.noneInReview')}</p> : (
        <ul className={styles.list}>
          {reports.map(report => (
            <li key={report.id}>
              <LocaleLink className={styles.listItem} to={consoleReportPath(report.benchmarkIds[0], report.id)}>
                <span className={styles.totals}>
                  <span className="t-micro c-muted">{report.benchmarkIds.map(id => names.get(id) ?? id).join(' · ')}</span>
                  <Tag dashed={!report.canReview}>{report.canReview ? t('console.workbench.mine')
                    : report.reviewed ? t('console.workbench.done') : report.author === user.account ? t('console.workbench.author') : t('console.workbench.view')}</Tag>
                </span>
                <span className="t-label">{report.title[locale]}</span>
                <span className="t-small c-muted">{t('console.reports.approvalsOf', { approvals: report.approvals, required: report.approvalsRequired })}</span>
                <span className="t-mono c-faint">{report.author} · {dateTimeOf(locale, report.updatedAt)}</span>
              </LocaleLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
