import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { clsx } from 'clsx';
import { useDeferredValue, useState, type FormEvent } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import {
  useConsoleBenchmark, useConsoleBenchmarks, useConsoleUser, useDiscardReport, useReportDraft, useReviewReport, useSettings, useSubmitReport, useUpdateReport,
} from '../../../api/consoleClient';
import { ReportFrontmatter } from '../../../api/reportFrontmatter';
import { ApiError } from '../../../api/errors';
import { readReportHeader } from '../../../api/reportHeader';
import { localeValues } from '../../../api/schema';
import type { Locale, ReportDraft } from '../../../api/types';
import { DocumentBody } from '../../../articles/Document';
import { evaluateDocument } from '../../../articles/evaluate';
import { reportFileOf, reportSourceOf, reportsIn } from '../../../articles/library';
import { RunCard, RunNumber } from '../../../articles/runBlocks';
import { DocumentEditor, ReportFiles, ReviewHistory } from '../../../components/report/ReportDocument';
import { ReportStatusTag } from '../../../components/report/ReportLabels';
import { ReportRevisionDialog } from '../../../components/report/ReportRevisionDialog';
import { changedIn, revise, workOf, type ReportWork } from '../../../components/report/revisions';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { DiscardAfterConfirm } from '../../../components/change/DiscardAfterConfirm';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { useLocale, useLocalizedNavigate } from '../../../i18n/localeContext';
import { dateTimeOf } from '../../../i18n/locales';
import { consoleBenchmarkPath } from '../../../routes/console';
import { consoleReportsPath } from '../../../routes/consoleReports';
import { reportPath } from '../../../routes/site';
import { HintedHeading } from '../../../ui/content';
import content from '../../../ui/content.module.css';
import { Button, SmallPill, SubmitButton, TextArea, TextLink, ToggleChip } from '../../../ui/controls';
import styles from './ReportPages.module.css';

/** A report draft: its documents in each language beside their preview, the checks before review, its reviews and its files. */
export function ReportEditorPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { benchmarkId = '', reportId = '' } = useParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const report = useReportDraft(reportId);
  const editor = useConsoleUser().can.edit;
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.reports.title'), to: consoleReportsPath(benchmark.id) }, { label: report.slug }]}
        title={report.title[locale]} about={t(`console.report.about.${report.status}`)}
      />
      <div className={styles.facts}>
        <ReportStatusTag status={report.status} />
        <span className="t-mono c-faint">{report.author} · r{report.revision}{report.updatedBy !== report.author && ` · ${report.updatedBy}`} · {dateTimeOf(locale, report.updatedAt)}</span>
        {report.status !== 'draft' && <span className="t-small c-muted">{t('console.reports.approvalsOf', { approvals: report.approvals, required: report.approvalsRequired })}</span>}
      </div>
      {report.status === 'approved' && <PublicationProgress report={report} />}
      <ReportDraftEditor key={report.id} report={report} />
      {report.status === 'inReview' && <ReportReview report={report} />}
      {report.status === 'approved' && <ReportFiles report={report} fileOf={fileLocale => reportFileOf(report.slug, fileLocale)} />}
      {report.reviews.length > 0 && <ReviewHistory report={report} />}
      {editor && <DiscardReport key={report.revision} benchmarkId={benchmark.id} report={report} />}
    </div>
  );
}

/** Only matching source files in the current public build confirm that this revision is available. */
function PublicationProgress({ report }: { report: ReportDraft }) {
  const { t } = useTranslation();
  const available = localeValues.every(locale => reportsIn(locale).some(entry => entry.slug === report.slug && entry.kind === 'document'));
  const result = useQuery({
    queryKey: ['publishedReport', report.slug, report.revision, report.sources],
    enabled: available,
    queryFn: async () => (await Promise.all(localeValues.map(async locale => (await reportSourceOf(report.slug, locale)) === report.sources[locale]))).every(Boolean),
  });
  if (result.data) {
    return <TextLink className="t-label" to={reportPath(report.slug)}>{t('console.report.publication.live')}</TextLink>;
  }
  return <p className="t-small c-muted" role="status">{t(!available ? 'console.report.publication.waiting'
    : result.isPending ? 'console.report.publication.checking' : result.isError ? 'console.report.publication.unknown' : 'console.report.publication.previous')}</p>;
}

/** The draft's documents and checks as they are being changed, saved whole, and submitted once saved with every check ticked. */
export function ReportDraftEditor({ report }: { report: ReportDraft }) {
  const { t } = useTranslation();
  const [language, setLanguage] = useState<Locale>(useLocale());
  const [working, setWorking] = useState<ReportWork>();
  const [comparing, setComparing] = useState(false);
  const work = working ?? workOf(report);
  const { base, sources, selections } = work;
  const { publication } = useSettings();
  const checks = base.status === 'draft' ? publication.reportChecks : base.checked;
  const benchmarks = useConsoleBenchmarks();
  const known = (id: string) => benchmarks.some(benchmark => benchmark.id === id);
  const issues = { 'zh-CN': readReportHeader(sources['zh-CN'], known).issue, en: readReportHeader(sources.en, known).issue };
  const invalid = Boolean(issues['zh-CN'] || issues.en);
  const previews = {
    'zh-CN': useDraftPreview(sources['zh-CN'], formatOf(report.slug, 'zh-CN')),
    en: useDraftPreview(sources.en, formatOf(report.slug, 'en')),
  };
  const checking = localeValues.some(locale => previews[locale].busy);
  const broken = localeValues.filter(locale => previews[locale].error || /<Run(?:Card|Number)\b[^>]*\brun=["']\s*["']/.test(sources[locale]));
  const update = useUpdateReport(report.id);
  const submit = useSubmitReport(report.id);
  const pending = update.isPending || submit.isPending;
  const unsaved = localeValues.some(locale => changedIn(work, locale));
  const conflict = base.revision !== report.revision && unsaved;
  const editing = report.canEdit && !pending && !conflict;
  const missing = localeValues.reduce((sum, locale) => sum + checks.filter(check => !selections[locale].includes(check)).length, 0);
  const ready = !unsaved && !invalid && !missing && !checking && !broken.length;
  const revision = unsaved ? t('console.report.workingRevision', { revision: base.revision }) : `r${report.revision}`;
  const change = (next: ReportWork) => {
    setWorking(localeValues.some(locale => changedIn(next, locale)) ? next : undefined);
    setComparing(false);
    update.reset();
    submit.reset();
  };
  const toggle = (locale: Locale, check: string) => {
    const chosen = selections[locale];
    const next = checks.filter(item => item === check ? !chosen.includes(item) : chosen.includes(item));
    change({ ...work, selections: { ...selections, [locale]: next } });
  };
  const status = conflict ? t('console.report.merge.changed') : pending ? t('console.savingChange')
    : invalid || broken.length ? t('console.report.fix') : missing ? t('console.report.missing', { count: missing })
      : unsaved ? t('console.report.saveFirst') : checking ? t('console.report.checking') : t('console.report.ready');
  return (
    <>
      {(report.canEdit || conflict) && (
        <div className={styles.saveBar}>
          <div className={styles.stacked} role="status">
            <span className="t-label">{status}</span>
            <span className="t-small c-muted">{unsaved ? t('console.report.unsaved') : t('console.report.saved', { revision: report.revision })}</span>
          </div>
          <div className={styles.buttons}>
            {unsaved && <SmallPill disabled={pending} onClick={() => setComparing(true)}>{t(conflict ? 'console.report.merge.title' : 'console.report.compare')}</SmallPill>}
            {!conflict && <>
              <Button variant="line" pending={update.isPending} disabled={!editing || !unsaved || invalid}
                onClick={() => update.mutate({ baseRevision: base.revision, sources, selections }, { onSuccess: () => setWorking(undefined) })}>{t('console.report.save')}</Button>
              <Button variant="solid" pending={submit.isPending} disabled={!editing || !ready} onClick={() => submit.mutate(base.revision)}>{t('console.report.submit')}</Button>
            </>}
          </div>
        </div>
      )}
      {comparing && <ReportRevisionDialog key={report.revision} work={work} latest={report} onClose={() => setComparing(false)} onApply={change} />}
      {!conflict && <ChangeFailure error={update.error} reasons={{ 409: t('console.report.changedElsewhere'), 422: t('console.report.badFrontmatter') }} />}
      <ChangeFailure error={submit.error} reasons={{ 409: t(submit.error instanceof ApiError && submit.error.code === 'checks' ? 'console.report.newChecks' : 'console.report.changedElsewhere') }} />
      {submit.isSuccess && report.status === 'inReview' && <p role="status" className="t-small c-ok">{t('console.report.submitted')}</p>}
      {broken.map(locale => (
        <div key={locale} className={styles.buttons}>
          <Button variant="quiet" onClick={() => setLanguage(locale)}>{t(`console.report.languages.${locale}`)}</Button>
          <p role="alert" className="t-small c-bad">{previews[locale].error?.message ?? t('console.report.runMissing')}</p>
        </div>
      ))}
      <DocumentEditor fileOf={locale => reportFileOf(report.slug, locale)} sources={sources} editing={editing} language={language}
        setLanguage={setLanguage} revision={revision} issues={issues} onChange={text => change(revise(work, language, text, publication))}
        preview={(source, format) => <ReportPreview source={source} format={format} />} />
      <section className={clsx(content.panel, styles.checks)}>
        <h2 className="t-heading">{t('console.report.checks')}</h2>
        <p className="t-small c-muted">{t(base.status === 'draft' ? 'console.report.scope' : 'console.report.locked')}</p>
        {localeValues.map(locale => (
          <div key={locale} className={styles.chips} role="group" aria-label={t(`console.report.languages.${locale}`)}>
            <SmallPill pressed={language === locale} onClick={() => setLanguage(locale)}>{t(`console.report.languages.${locale}`)}</SmallPill>
            <span className="t-small c-muted">{t('console.report.checksDone', { done: checks.filter(check => selections[locale].includes(check)).length, total: checks.length })}</span>
            {checks.map(check => (
              <ToggleChip key={check} pressed={selections[locale].includes(check)} disabled={!editing || Boolean(issues[locale]) || broken.includes(locale)}
                onToggle={() => toggle(locale, check)}>{check}</ToggleChip>
            ))}
          </div>
        ))}
      </section>
    </>
  );
}

function formatOf(slug: string, language: Locale) {
  return reportFileOf(slug, language).endsWith('.md') ? 'md' : 'mdx';
}

function useDraftPreview(source: string, format: 'md' | 'mdx') {
  const typed = useDeferredValue(source);
  const preview = useQuery({ queryKey: ['reportPreview', format, typed], queryFn: () => evaluateDocument(typed, format), placeholderData: keepPreviousData, gcTime: 0, retry: false });
  return { data: preview.data, error: preview.error, busy: source !== typed || preview.isFetching };
}

/** A document as the public site will show it, compiled as the author types. */
export function ReportPreview({ source, format }: { source: string; format: 'md' | 'mdx' }) {
  const { t } = useTranslation();
  const preview = useDraftPreview(source, format);
  const frontmatter = preview.data && ReportFrontmatter.safeParse(preview.data.frontmatter);
  return (
    <div className={clsx(content.panel, styles.preview)} role="region" aria-label={t('console.report.preview')}>
      {preview.busy && <p className="t-small c-muted" role="status">{t('console.report.checking')}</p>}
      {preview.error && <p className="t-small c-bad" role="alert">{t('console.report.compileFailed', { message: preview.error.message })}</p>}
      {frontmatter && (frontmatter.success ? (
        <header className={styles.previewHead}>
          <span className="t-micro c-faint">{t('console.report.previewEyebrow', { date: frontmatter.data.date })}</span>
          <h1 className="t-title">{frontmatter.data.title}</h1>
          <p className="t-lead c-muted">{frontmatter.data.summary}</p>
        </header>
      ) : <p className="t-small c-bad">{t('console.report.badFrontmatter')}</p>)}
      {preview.data && (
        <ErrorBoundary resetKeys={[preview.data]} fallbackRender={({ error }) => <p className="t-small c-bad" role="alert">{t('console.report.renderFailed', { message: error instanceof Error ? error.message : String(error) })}</p>}>
          <DocumentBody Content={preview.data.Content} blocks={{ RunCard, RunNumber }} />
        </ErrorBoundary>
      )}
    </div>
  );
}

/** Reviewing a submitted draft: any editor but its author, once per submission, approves it or returns it with a comment. */
export function ReportReview({ report }: { report: ReportDraft }) {
  const { t } = useTranslation();
  const user = useConsoleUser();
  const review = useReviewReport(report.id);
  const [comment, setComment] = useState('');
  const role = report.canReview ? 'reviewer' : report.reviewed ? 'done' : user.can.edit ? 'author' : 'viewer';
  const requestChanges = (event: FormEvent) => {
    event.preventDefault();
    review.mutate({ baseRevision: report.revision, verdict: 'requestChanges', comment });
  };
  return (
    <section className={clsx(content.panel, styles.action)}>
      <HintedHeading rank="h2" className="t-heading" title={t('console.report.review.title')} about={t(`console.report.review.note.${role}`)} />
      {role === 'reviewer' && (
        <>
          <div className={styles.buttons}><Button variant="solid" pending={review.isPending} onClick={() => review.mutate({ baseRevision: report.revision, verdict: 'approve' })}>{t('console.report.review.approve')}</Button></div>
          <form className={styles.requestChanges} onSubmit={requestChanges}>
            <TextArea label={t('console.report.review.comment')} rows={3} value={comment} onChange={setComment} />
            <div><SubmitButton variant="line" pending={review.isPending}>{t('console.report.review.requestChanges')}</SubmitButton></div>
          </form>
        </>
      )}
      <ChangeFailure error={review.error} reasons={{ 409: t('console.report.review.conflict') }} />
    </section>
  );
}

/** Dropping a draft, such as one whose files are committed, which asks again first; the reports open afterwards. */
export function DiscardReport({ benchmarkId, report }: { benchmarkId: string; report: ReportDraft }) {
  const { t } = useTranslation();
  const navigate = useLocalizedNavigate();
  const discard = useDiscardReport(report.id);
  return (
    <DiscardAfterConfirm
      labels={{ discard: t('console.report.discard'), lead: t('console.report.discardLead'), confirm: t('console.report.confirmDiscard'), cancel: t('console.report.cancel') }}
      error={discard.error}
      reasons={{ 409: t('console.report.changedElsewhere') }}
      onConfirm={() => discard.mutate(report.revision, { onSuccess: () => navigate(consoleReportsPath(benchmarkId)) })}
    />
  );
}
