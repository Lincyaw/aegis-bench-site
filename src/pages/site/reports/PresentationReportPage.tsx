import { useSuspenseQuery } from '@tanstack/react-query';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import type { ReportEntry } from '../../../articles/library';
import { handoutOf } from '../../../articles/presentations';
import { EnlargedFigure, FigureData, ReadingNotes, type FigureAction } from '../../../components/presentation/FigureReader';
import { PresentationFrame, type PresentationPlace } from '../../../components/presentation/PresentationFrame';
import { searchOf } from '../../../routes/address';
import { PRESENTATION_PARAMS, REPORTS_PATH, parsePresentationView, type PresentationForm, type PresentationView } from '../../../routes/site';
import { HintedHeading } from '../../../ui/content';
import { IconButton, SegmentedControl, SmallPill } from '../../../ui/controls';
import { ArticleIcon, MaximizeIcon, SlidesIcon } from '../../../ui/icons';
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
  const { data: notes } = useSuspenseQuery({
    queryKey: ['presentationHandout', presentation.dir], queryFn: () => handoutOf(presentation), staleTime: Infinity,
  });
  const [figure, setFigure] = useState<{ action: FigureAction; place: PresentationPlace }>();
  const trigger = useRef<HTMLButtonElement | undefined>(undefined);
  // Native dialog dismissal can focus the iframe but cannot restore a particular control in its document.
  useLayoutEffect(() => {
    if (!figure && trigger.current) {
      trigger.current.focus({ preventScroll: true });
      trigger.current = undefined;
    }
  }, [figure]);
  const current = view.section ?? presentation.sections[0]?.id;
  const open = (section: string, action: FigureAction, button?: HTMLButtonElement) => {
    trigger.current = button;
    setFigure({ action, place: { section, step: section === current ? view.step : 0 } });
  };
  const close = () => setFigure(undefined);
  const title = presentation.sections.find(section => section.id === figure?.place.section)?.title ?? report.title;
  const table = figure && notes[figure.place.section]?.table;
  const forms: PresentationForm[] = presentation.slides ? ['web', 'slides'] : ['web'];
  const write = (next: PresentationView) => setSearch(searchOf(PRESENTATION_PARAMS, next), { replace: true, preventScrollReset: true });
  return (
    <div className={styles.workspace}>
      <header className={styles.toolbar}>
        <Breadcrumbs crumbs={[{ label: t('reports.title'), to: REPORTS_PATH }]} />
        <HintedHeading rank="h1" className="t-label" title={report.title} about={<>{report.summary}<br /><span className="t-mono">{report.date}</span></>} />
        {forms.length > 1 && (
          <span className={styles.forms}>
            {current && notes[current]?.table && view.form === 'slides' && (
              <SmallPill onClick={() => open(current, 'data')}>{t('reports.figures.data')}</SmallPill>
            )}
            {current && <IconButton label={t('reports.figures.enlarge')} variant="quiet" onClick={() => open(current, 'enlarge')}>
              <MaximizeIcon direction="out" />
            </IconButton>}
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
        key={`${presentation.dir}/${view.form}`}
        className={styles.frame}
        src={view.form === 'slides' && presentation.slides ? presentation.slides : presentation.web}
        title={t('reports.frame', { title: report.title, form: t(`reports.form.${view.form}`) })}
        start={view}
        onPlace={place => write({ ...view, ...place })}
        supplements={view.form === 'web' && presentation.slides && Object.keys(notes).length
          ? document => <ReadingNotes document={document} notes={notes} onOpen={open} />
          : undefined}
      />
      {figure?.action === 'data' && table && <FigureData title={title} table={table} onClose={close} />}
      {figure?.action === 'enlarge' && presentation.slides && (
        <EnlargedFigure title={title} slides={presentation.slides} shape={presentation.shape} place={figure.place} onClose={close} />
      )}
    </div>
  );
}
