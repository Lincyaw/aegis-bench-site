import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import type { ReportEntry } from '../../../articles/library';
import { PresentationFrame } from '../../../components/presentation/PresentationFrame';
import { searchOf } from '../../../routes/address';
import { PRESENTATION_PARAMS, REPORTS_PATH, parsePresentationView, type PresentationForm, type PresentationView } from '../../../routes/site';
import { HintedHeading } from '../../../ui/content';
import { SegmentedControl } from '../../../ui/controls';
import { ArticleIcon, SlidesIcon } from '../../../ui/icons';
import { Breadcrumbs } from '../../../ui/navigation';
import styles from './PresentationReportPage.module.css';

/**
 * A report written as a Presmium document, filling the window: its web page or its slides, as the reader chooses. The
 * address keeps the form and where the reader is, so a reload, a shared link or the other form opens at the same place.
 */
export function PresentationReportPage({ report }: { report: Extract<ReportEntry, { kind: 'presentation' }> }) {
  const { t } = useTranslation();
  const [search, setSearch] = useSearchParams();
  const view = parsePresentationView(search);
  const { presentation } = report;
  const forms: PresentationForm[] = presentation.slides ? ['web', 'slides'] : ['web'];
  const write = (next: PresentationView) => setSearch(searchOf(PRESENTATION_PARAMS, next), { replace: true, preventScrollReset: true });
  return (
    <div className={styles.workspace}>
      <header className={styles.toolbar}>
        <Breadcrumbs crumbs={[{ label: t('reports.title'), to: REPORTS_PATH }]} />
        <HintedHeading rank="h1" className="t-label" title={report.title} about={<>{report.summary}<br /><span className="t-mono">{report.date}</span></>} />
        {forms.length > 1 && (
          <span className={styles.forms}>
            <SegmentedControl
              label={t('reports.form.label')}
              choices={[{ value: 'web', label: t('reports.form.web'), icon: <ArticleIcon /> }, { value: 'slides', label: t('reports.form.slides'), icon: <SlidesIcon /> }]}
              value={view.form}
              onChange={form => write({ ...view, form })}
            />
          </span>
        )}
      </header>
      <PresentationFrame
        key={view.form}
        className={styles.frame}
        src={view.form === 'slides' && presentation.slides ? presentation.slides : presentation.web}
        title={t('reports.frame', { title: report.title, form: t(`reports.form.${view.form}`) })}
        start={view}
        onPlace={place => write({ ...view, ...place })}
      />
    </div>
  );
}
