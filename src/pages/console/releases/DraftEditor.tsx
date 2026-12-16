import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDiscardDraft, usePublishRelease, useUpdateDraft } from '../../../api/consoleClient';
import type { ConsoleBenchmark, ReleaseContent, ReleaseDetail, ReleaseExample } from '../../../api/types';
import { ChangeFailure } from '../../../components/change/ChangeFailure';
import { DiscardAfterConfirm } from '../../../components/change/DiscardAfterConfirm';
import { hasUnsavedChange } from '../../../components/change/unsavedChange';
import { EntrantChoice, ReleaseContentView } from '../../../components/release/ReleaseContent';
import { ReleaseReview } from '../../../components/release/ReleaseReview';
import { examplesInOrder, includesExample } from '../../../components/release/entrants';
import { useLocale, useLocalizedNavigate } from '../../../i18n/localeContext';
import { LOCALES, LOCALE_NAMES, dateTimeOf } from '../../../i18n/locales';
import { benchmarkReleasesPath } from '../../../routes/consoleReleases';
import { Button, CopyButton, SubmitButton, TextArea } from '../../../ui/controls';
import { Dialog } from '../../../ui/dialog';
import { ExampleRunEditor } from './ExampleRunEditor';
import styles from './ReleasePages.module.css';

interface Draft {
  savedAt: string;
  original: ReleaseContent;
  content: ReleaseContent;
  examples: ReleaseExample[];
}

function draftOf(release: ReleaseDetail): Draft {
  return { savedAt: release.updatedAt, content: release.content, original: release.content, examples: examplesInOrder(release.content.exampleRuns, release.examples) };
}

/** Separate the user's copy from the saved revision and the version currently live. */
export function DraftEditor({ benchmark, release }: { benchmark: ConsoleBenchmark; release: ReleaseDetail }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const formId = useId();
  const [draft, setDraft] = useState(() => draftOf(release));
  const [comparing, setComparing] = useState(false);
  const update = useUpdateDraft(release.id);
  const publish = usePublishRelease(release.id);
  const { content, examples } = draft;
  const unsaved = hasUnsavedChange(content, draft.original);
  if (release.status !== 'draft') {
    return (
      <>
        {unsaved && (
          <section className={styles.section}>
            <p className="t-small c-bad" role="alert">{t('console.release.publishedElsewhere')}</p>
            <div><CopyButton label={t('console.release.copy')} text={() => JSON.stringify(content, null, 2)} /></div>
            <ReleaseContentView benchmark={benchmark} shown={content} examples={examples} />
            <h2 className="t-heading">{t('console.release.latest')}</h2>
          </section>
        )}
        <ReleaseContentView benchmark={benchmark} shown={release.content} examples={draftOf(release).examples} />
      </>
    );
  }
  const conflict = draft.savedAt !== release.updatedAt;
  const missing = LOCALES.filter(locale => !content.summary[locale].trim());
  const blocked = conflict || !unsaved || missing.length > 0 || examples.some(example => !includesExample(content.entrants, example));
  const edit = (patch: Partial<ReleaseContent>, rows = examples) => {
    update.reset();
    setDraft({ ...draft, content: { ...content, ...patch, exampleRuns: rows.map(row => row.id) }, examples: rows });
  };
  const resolve = (next: Draft) => {
    setDraft(next);
    setComparing(false);
    update.reset();
  };
  return (
    <>
      <fieldset disabled={update.isPending || publish.isPending} className={styles.editor}>
        <form id={formId} className={styles.form} onSubmit={event => {
          event.preventDefault();
          if (!blocked) {
            update.mutate({ content, savedAt: draft.savedAt }, { onSuccess: saved => setDraft(draftOf(saved)) });
          }
        }}>
          <section className={styles.section}>
            <h2 className="t-heading">{t('console.release.summary')}</h2>
            <div className={styles.summaries}>
              {LOCALES.map(locale => (
                <TextArea key={locale} label={LOCALE_NAMES[locale]} rows={3} value={content.summary[locale]}
                  onChange={text => edit({ summary: { ...content.summary, [locale]: text } })} />
              ))}
            </div>
            {missing.length > 0 && <p role="alert" className="t-small c-bad">{t('console.release.required', { languages: missing.map(locale => LOCALE_NAMES[locale]).join(' / ') })}</p>}
          </section>
          <EntrantChoice entrants={benchmark.entrants} chosen={content.entrants} onChange={entrants => edit({ entrants })} />
        </form>
        <ExampleRunEditor key={draft.savedAt} benchmark={benchmark} entrants={content.entrants} examples={examples}
          onChange={rows => edit({}, rows)} onInclude={({ modelId, harnessId }) => edit({ entrants: [...content.entrants, { modelId, harnessId }] })} />
        <div className={styles.buttons}>
          <SubmitButton variant="line" disabled={blocked} pending={update.isPending} form={formId}>{t('console.release.save')}</SubmitButton>
          <p role="status" className="t-small c-muted">{unsaved ? t('console.release.saveFirst') : t('console.release.saved')}</p>
          {conflict && <Button variant="line" onClick={() => setComparing(true)}>{t('console.release.compareEdits')}</Button>}
        </div>
        <ChangeFailure error={update.error} reasons={{ 409: t('console.release.changedElsewhere'), 422: t('console.release.foreignContent') }} />
      </fieldset>
      {comparing && (
        <Dialog wide title={t('console.release.compareEdits')} onClose={() => setComparing(false)}>
          <div className={styles.summaries}>
            <section className={styles.section}>
              <h3 className="t-label">{t('console.release.latest')} · {release.author} · {dateTimeOf(locale, release.updatedAt)}</h3>
              <ReleaseContentView benchmark={benchmark} shown={release.content} examples={draftOf(release).examples} />
              <Button variant="line" onClick={() => resolve(draftOf(release))}>{t('console.release.useLatest')}</Button>
            </section>
            <section className={styles.section}>
              <h3 className="t-label">{t('console.release.mine')}</h3>
              <ReleaseContentView benchmark={benchmark} shown={content} examples={examples} />
              <Button variant="line" onClick={() => resolve({ ...draft, savedAt: release.updatedAt, original: release.content })}>{t('console.release.keepMine')}</Button>
            </section>
          </div>
        </Dialog>
      )}
      {!unsaved && !conflict && (
        <ReleaseReview benchmark={benchmark} release={release} pending={publish.isPending} error={publish.error} onSubmit={request => publish.mutate(request)} />
      )}
      {!conflict && !publish.isPending && !update.isPending && <DiscardDraft key={draft.savedAt} release={release} />}
    </>
  );
}

function DiscardDraft({ release }: { release: ReleaseDetail }) {
  const { t } = useTranslation();
  const navigate = useLocalizedNavigate();
  const discard = useDiscardDraft(release.id);
  return (
    <DiscardAfterConfirm
      labels={{ discard: t('console.release.discard', { version: release.version }), lead: t('console.release.discardLead'), confirm: t('console.release.confirmDiscard'), cancel: t('console.release.cancel') }}
      error={discard.error} reasons={{ 409: t('console.release.changedElsewhere') }}
      onConfirm={() => discard.mutate(release.updatedAt, { onSuccess: () => navigate(benchmarkReleasesPath(release.benchmark.id)) })}
    />
  );
}
