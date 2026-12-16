import { clsx } from 'clsx';
import { useRef, useState, type ReactNode } from 'react';
import { I18nextProvider, useTranslation } from 'react-i18next';
import type { HeaderIssue } from '../../api/reportHeader';
import { localeValues } from '../../api/schema';
import type { Locale, ReportDraft, ReportSources } from '../../api/types';
import { I18N } from '../../i18n/i18n';
import { LocaleContext, useLocale } from '../../i18n/localeContext';
import { dateTimeOf } from '../../i18n/locales';
import { HintedHeading, Tag } from '../../ui/content';
import content from '../../ui/content.module.css';
import { ButtonLink, SegmentedControl, SmallPill, TextLink } from '../../ui/controls';
import { ReportViewport, type ReportDevice } from './ReportViewport';
import styles from './ReportDocument.module.css';

/** How the editor lays out a document: its source beside its preview, or either alone. */
const EDITOR_VIEWS = ['split', 'source', 'preview'] as const;
type EditorView = (typeof EDITOR_VIEWS)[number];

/** The blocks the toolbar inserts at the cursor; a run block waits for the run's id. */
const INSERTS = [
  { label: 'console.report.insert.callout', snippet: '<Callout>\n\n</Callout>' },
  { label: 'console.report.insert.facts', snippet: '<Facts>\n  <Fact label="">\n  </Fact>\n</Facts>' },
  { label: 'console.report.insert.runCard', snippet: '<RunCard run="" />' },
  { label: 'console.report.insert.number', snippet: '<RunNumber run="" field="steps" />' },
] as const;

/**
 * A document in one language at a time, its source beside its preview or either alone, with blocks to insert while it
 * is editable. The page renders the preview of the language and format shown.
 */
export function DocumentEditor({ fileOf, sources, editing, onChange, preview, language, setLanguage, revision, issues }: {
  fileOf: (locale: Locale) => string; sources: ReportSources; editing: boolean; onChange: (source: string) => void;
  preview: (source: string, format: 'md' | 'mdx') => ReactNode;
  language: Locale; setLanguage: (language: Locale) => void; revision: string; issues: Record<Locale, HeaderIssue | undefined>;
}) {
  const { t } = useTranslation();
  const [view, setView] = useState<EditorView>('split');
  const [device, setDevice] = useState<ReportDevice>();
  const source = useRef<HTMLTextAreaElement>(null);
  const file = fileOf(language);
  const focus = (start: number, end = start) => requestAnimationFrame(() => {
    const area = source.current;
    area?.focus();
    area?.setSelectionRange(start, end);
  });
  const locate = (locale: Locale, line: number) => {
    setLanguage(locale);
    if (view === 'preview') {
      setView('source');
    }
    const lines = sources[locale].split('\n');
    const start = lines.slice(0, line - 1).reduce((count, text) => count + text.length + 1, 0);
    focus(start, start + (lines[line - 1]?.length ?? 0));
  };
  const insert = (snippet: string) => {
    const area = source.current;
    if (!area) {
      throw new Error('the toolbar shows only beside the source');
    }
    const text = sources[language];
    const start = area.selectionStart;
    onChange(`${text.slice(0, start)}${snippet}${text.slice(area.selectionEnd)}`);
    const field = snippet.indexOf('""');
    focus(start + (field < 0 ? snippet.indexOf('\n') + 1 : field + 1));
  };
  const rendered = (
    <LocaleContext.Provider value={language}>
      <I18nextProvider i18n={I18N[language]}>
        {preview(sources[language], file.endsWith('.md') ? 'md' : 'mdx')}
      </I18nextProvider>
    </LocaleContext.Provider>
  );
  return (
    <>
      <div className={styles.toolbar}>
        <SegmentedControl label={t('console.report.language')} value={language} onChange={setLanguage} choices={localeValues.map(value => ({ value, label: t(`console.report.languages.${value}`) }))} />
        <SegmentedControl label={t('console.report.view')} value={view} onChange={setView} choices={EDITOR_VIEWS.map(value => ({ value, label: t(`console.report.views.${value}`) }))} />
        <div className={styles.inserts}>
          <SmallPill onClick={() => setDevice('desktop')}>{t('console.report.desktop')}</SmallPill>
          <SmallPill onClick={() => setDevice('phone')}>{t('console.report.phone')}</SmallPill>
        </div>
      </div>
      {localeValues.map(locale => {
        const issue = issues[locale];
        return issue && (
          <div key={locale} role="alert" className={clsx(styles.issue, 't-small c-bad')}>
            <span>{t(`console.report.languages.${locale}`)} · {t(`console.report.issue.${issue.field}`)} {issue.value}</span>
            <TextLink onClick={() => locate(locale, issue.line)}>{t('console.report.locate', { line: issue.line })}</TextLink>
          </div>
        );
      })}
      <div className={styles.columns} data-view={view}>
        {view !== 'preview' && (
          <div className={styles.sourceColumn}>
            {editing && (
              <div className={styles.tools} role="group" aria-label={t('console.report.insert.label')}>
                <span className="t-micro c-muted">{t('console.report.insert.label')}</span>
                {INSERTS.map(entry => <SmallPill key={entry.label} onClick={() => insert(entry.snippet)}>{t(entry.label)}</SmallPill>)}
              </div>
            )}
            <label className={styles.sourceColumn}>
              <span className="t-mono c-faint">{file.slice(1)} · {revision}</span>
              <textarea ref={source} className={styles.source} spellCheck={false} readOnly={!editing} value={sources[language]} onChange={event => onChange(event.target.value)} />
            </label>
          </div>
        )}
        {view !== 'source' && (
          <div className={styles.sourceColumn}>
            <span className="t-micro c-muted">{t('console.report.previewTitle', { language: t(`console.report.languages.${language}`), revision })}</span>
            {rendered}
          </div>
        )}
      </div>
      {device && <ReportViewport device={device} setDevice={setDevice} language={language} revision={revision} close={() => setDevice(undefined)}>{rendered}</ReportViewport>}
    </>
  );
}

/** An approved draft's files, each to download and commit at the path it names. */
export function ReportFiles({ report, fileOf }: { report: ReportDraft; fileOf: (locale: Locale) => string }) {
  const { t } = useTranslation();
  return (
    <section className={clsx(content.panel, styles.action)}>
      <HintedHeading rank="h2" className="t-heading" title={t('console.report.export.title')} about={t('console.report.export.note')} />
      <ul className={styles.files}>
        {localeValues.map(locale => {
          const file = fileOf(locale).slice(1);
          return (
            <li key={locale}>
              <span className="t-mono">{file}</span>
              <ButtonLink variant="line" size="medium" href={`data:text/markdown;charset=utf-8,${encodeURIComponent(report.sources[locale])}`} download={file.split('/').at(-1) ?? file}>{t('console.report.export.download')}</ButtonLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Every review of the draft, oldest first, across its submissions. */
export function ReviewHistory({ report }: { report: ReportDraft }) {
  const { t } = useTranslation();
  const locale = useLocale();
  return (
    <section className={styles.section}>
      <h2 className="t-heading">{t('console.report.history')}</h2>
      <ol className={styles.reviews}>
        {report.reviews.map(entry => (
          <li key={`${entry.reviewer}-${entry.at}`}>
            <span className={styles.reviewHead}>
              <span className="t-label">{entry.reviewer}</span>
              <Tag dashed={entry.verdict === 'requestChanges'}>{t(`console.report.verdict.${entry.verdict}`)}</Tag>
              <span className="t-mono c-faint">{dateTimeOf(locale, entry.at)}</span>
            </span>
            {entry.comment && <span className="t-small c-muted">{entry.comment}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}
