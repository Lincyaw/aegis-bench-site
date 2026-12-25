import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { Document } from '../../../articles/Document';
import { reportOf, reportsIn } from '../../../articles/library';
import { RunCard, RunNumber } from '../../../articles/runBlocks';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { useLocale } from '../../../i18n/localeContext';
import { REPORTS_PATH, reportPath } from '../../../routes/site';
import { HintedHeading } from '../../../ui/content';
import { GoArrowIcon, SlidesIcon } from '../../../ui/icons';
import { Breadcrumbs } from '../../../ui/navigation';
import { PresentationReportPage } from './PresentationReportPage';
import styles from './ReportsPage.module.css';

/** The reports in the reader's language, newest first. */
export function ReportsPage() {
  const { t } = useTranslation();
  return (
    <div className={clsx('page', styles.page)}>
      <header className={styles.head}>
        <HintedHeading rank="h1" className="t-display" title={t('reports.title')} about={t('reports.lead')} />
      </header>
      <ReportList />
    </div>
  );
}

export function ReportList({ limit }: { limit?: number }) {
  const { t } = useTranslation();
  const reports = reportsIn(useLocale());
  return (
    <ul className={styles.list}>
      {reports.slice(0, limit).map(report => (
        <li key={report.slug}>
          <LocaleLink className={styles.item} to={reportPath(report.slug)}>
            <span className="t-mono c-faint">{report.date}</span>
            <div><span className={clsx('t-heading', styles.title)}>{report.title}{report.kind === 'presentation' && <><SlidesIcon /><span className="visually-hidden">{t('reports.form.slides')}</span></>}</span><span className="t-small c-muted">{report.summary}</span></div>
            <span className={styles.arrow}><GoArrowIcon /></span>
          </LocaleLink>
        </li>
      ))}
    </ul>
  );
}

/** One report: compiled from its Markdown or MDX document, or a Presmium document filling the window. */
export function ReportPage() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const report = reportOf(slug, useLocale());
  if (report.kind === 'presentation') {
    return <PresentationReportPage report={report} />;
  }
  return (
    <div className="page">
      <article className={styles.article}>
        <header className={styles.articleHead}>
          <Breadcrumbs crumbs={[{ label: t('reports.title'), to: REPORTS_PATH }, { label: report.title }]} />
          <h1 className="t-title">{report.title}</h1>
          <p className="t-lead c-muted">{report.summary}</p>
          <p className="t-mono c-faint">{report.date}</p>
        </header>
        <Document path={report.path} blocks={{ RunCard, RunNumber }} />
      </article>
    </div>
  );
}
