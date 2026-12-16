import { clsx } from 'clsx';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleUser, useCreateReport, useReportDrafts } from '../../../api/consoleClient';
import { REPORT_SLUG_LENGTH, REPORT_SLUG_PATTERN } from '../../../api/constraints';
import { reportSourceOf, reportsIn } from '../../../articles/library';
import { newReportSources } from '../../../articles/newReport';
import { DraftTable } from '../../../components/report/DraftTable';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { ConfirmChange } from '../../../components/change/ConfirmChange';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { LocaleLink } from '../../../i18n/LocaleRouting';
import { useLocale, useLocalizedNavigate } from '../../../i18n/localeContext';
import { consoleBenchmarkPath } from '../../../routes/console';
import { consoleReportPath } from '../../../routes/consoleReports';
import { reportPath } from '../../../routes/site';
import { HintedHeading } from '../../../ui/content';
import content from '../../../ui/content.module.css';
import { Button, SubmitButton, TextField } from '../../../ui/controls';
import styles from './ReportPages.module.css';

/**
 * A benchmark's reports: the drafts being written and reviewed here, and the reports the public site shows, which an
 * editor revises as a new draft under the same directory.
 */
export function ReportListPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { benchmarkId = '' } = useParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const drafts = useReportDrafts(benchmark.id);
  const editing = useConsoleUser().can.edit;
  const published = reportsIn(locale).filter(report => report.benchmarks.includes(benchmark.id));
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.reports.title') }]} title={t('console.reports.title')} about={t('console.reports.about')} />
      <section className={styles.section}>
        <h2 className="t-heading">{t('console.reports.drafts')}</h2>
        <p className="t-small c-muted">{t('console.reports.process')}</p>
        {drafts.length === 0 ? <p className="t-small c-muted">{t('console.reports.noDrafts')}</p> : <DraftTable benchmarkId={benchmark.id} drafts={drafts} />}
      </section>
      <section className={styles.section}>
        <HintedHeading rank="h2" className="t-heading" title={t('console.reports.published')} about={t('console.reports.publishedNote')} />
        {published.length === 0 ? <p className="t-small c-muted">{t('console.reports.noPublished')}</p> : (
          <ul className={styles.published}>
            {published.map(report => {
              const draft = drafts.find(candidate => candidate.slug === report.slug);
              return (
                <li key={report.slug}>
                  <span className="t-mono c-faint">{report.date}</span>
                  <span className={styles.stacked}>
                    <LocaleLink className="t-label" to={reportPath(report.slug)}>{report.title}</LocaleLink>
                    <span className="t-mono c-faint">{report.slug}</span>
                  </span>
                  {draft ? <LocaleLink className="t-small" to={consoleReportPath(benchmark.id, draft.id)}>{t('console.reports.openRevision')}</LocaleLink> : editing && <ReviseButton benchmarkId={benchmark.id} slug={report.slug} />}
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {editing && <NewReportForm benchmarkId={benchmark.id} />}
    </div>
  );
}

/** Starts a draft from a published report's documents, under its directory, and opens it. */
export function ReviseButton({ benchmarkId, slug }: { benchmarkId: string; slug: string }) {
  const { t } = useTranslation();
  const navigate = useLocalizedNavigate();
  const create = useCreateReport();
  const revise = async () => {
    const [zh, en] = await Promise.all([reportSourceOf(slug, 'zh-CN'), reportSourceOf(slug, 'en')]);
    create.mutate({ slug, sources: { 'zh-CN': zh, en } }, { onSuccess: draft => navigate(consoleReportPath(benchmarkId, draft.id)) });
  };
  return (
    <span className={styles.revise}>
      <Button variant="line" onClick={() => void revise()}>{t('console.reports.revise')}</Button>
      <ChangeFailure error={create.error} reasons={{ 409: t('console.reports.slugTaken') }} />
    </span>
  );
}

/** Starts a new report under a directory name the author chooses, from documents naming the benchmark. */
export function NewReportForm({ benchmarkId }: { benchmarkId: string }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const navigate = useLocalizedNavigate();
  const create = useCreateReport();
  const drafts = useReportDrafts('');
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [confirming, setConfirming] = useState(false);
  const existing = drafts.find(draft => draft.slug === slug);
  const published = reportsIn(locale).find(report => report.slug === slug);
  const valid = Boolean(title.trim()) && slug.length <= REPORT_SLUG_LENGTH && new RegExp(REPORT_SLUG_PATTERN).test(slug);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (valid && !existing && !published && !create.isPending) {
      create.reset();
      setConfirming(true);
    }
  };
  const confirm = () => {
    const sources = newReportSources(benchmarkId, new Date().toISOString().slice(0, 10), { locale, title: title.trim() });
    create.mutate({ slug, sources }, { onSuccess: draft => navigate(consoleReportPath(benchmarkId, draft.id)) });
  };
  return (
    <form className={clsx(content.panel, styles.newReport)} onSubmit={submit}>
      <h2 className="t-heading">{t('console.reports.new.title')}</h2>
      <TextField label={t('console.reports.new.name')} type="text" autoComplete="off" value={title} onChange={setTitle} />
      <TextField label={t('console.reports.new.slug')} type="text" autoComplete="off" value={slug} onChange={setSlug} pattern={{ regex: REPORT_SLUG_PATTERN, hint: t('console.reports.new.slugHint') }} />
      {slug && <p className="t-mono c-muted">content/reports/{slug}/</p>}
      {slug.length > REPORT_SLUG_LENGTH && <p role="alert" className="t-small c-bad">{t('console.reports.new.limit', { count: REPORT_SLUG_LENGTH })}</p>}
      {existing ? (
        <div className={styles.buttons} role="status">
          <p className="t-small">{t('console.reports.slugTaken')} {existing.title[locale]} · r{existing.revision}</p>
          <LocaleLink className="t-label" to={consoleReportPath(existing.benchmarkIds[0] ?? benchmarkId, existing.id)}>{t('console.reports.openRevision')}</LocaleLink>
        </div>
      ) : published ? (
        <div className={styles.buttons} role="status">
          <LocaleLink className="t-label" to={reportPath(slug)}>{t('console.reports.published')} · {published.title}</LocaleLink>
          {published.kind === 'document' && <ReviseButton benchmarkId={benchmarkId} slug={slug} />}
        </div>
      ) : (
        <div><SubmitButton variant="solid" pending={create.isPending} disabled={slug.length > REPORT_SLUG_LENGTH}>{t('console.reports.new.submit')}</SubmitButton></div>
      )}
      {confirming && !existing && !published && (
        <ConfirmChange title={t('console.reports.new.confirm')} confirm={t('console.reports.new.submit')} pending={create.isPending}
          onCancel={() => setConfirming(false)} onConfirm={confirm}>
          <p className="t-label">{title.trim()}</p>
          <p className="t-mono">content/reports/{slug}/</p>
          <p className="t-small c-muted">{t('console.reports.new.context')}</p>
          <ChangeFailure error={create.error} reasons={{ 409: t('console.reports.slugTaken') }} />
        </ConfirmChange>
      )}
    </form>
  );
}
