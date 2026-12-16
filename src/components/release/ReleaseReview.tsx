import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConsoleBenchmark, PublishRequest, ReleaseDetail } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { dateTimeOf } from '../../i18n/locales';
import { HintedHeading } from '../../ui/content';
import content from '../../ui/content.module.css';
import { Button, SmallPill, SubmitButton, TextArea } from '../../ui/controls';
import { Dialog } from '../../ui/dialog';
import { ChangeFailure } from '../change/ChangeFailure';
import { ReleaseContentView } from './ReleaseContent';
import { ReleaseChangesText } from './ReleaseLabels';
import { examplesInOrder } from './entrants';
import styles from './ReleaseContent.module.css';

/** Changes in the draft or restored content are always compared to the current version, including order-only edits. */
export function ReleaseReview({ benchmark, release, pending, error, onSubmit }: {
  benchmark: ConsoleBenchmark; release: ReleaseDetail; pending: boolean; error: Error | null; onSubmit: (request: PublishRequest) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [note, setNote] = useState('');
  const [preview, setPreview] = useState(false);
  const [confirmation, setConfirmation] = useState<PublishRequest>();
  const { comparison, currentContent, currentVersion, targetVersion, draftVersion } = release;
  const restore = release.status === 'superseded';
  const changed = Object.values(comparison).some(Boolean);
  const version = t('console.releases.version', { version: release.version });
  const live = t('console.release.live', { version: currentVersion });
  const title = t(restore ? 'console.release.restoreTarget' : 'console.release.publishTarget', { source: release.version, target: targetVersion, live: currentVersion });
  const previewTitle = t('console.release.preview');
  const details = (
    <>
      <p className="t-label">{benchmark.name} · {version} · {release.author} · {dateTimeOf(locale, release.updatedAt)}</p>
      <p className="t-small">{live} · <ReleaseChangesText changes={comparison} /></p>
      {restore && draftVersion !== undefined && <p className="t-small">{t('console.release.preserves', { draft: draftVersion, target: targetVersion })}</p>}
      <p className="t-small c-muted">{t('console.release.checked', { entrants: release.content.entrants.length, examples: release.content.exampleRuns.length })}</p>
    </>
  );
  const problem = <ChangeFailure error={error} reasons={{ 409: t('console.release.changedElsewhere'), 422: t('console.release.foreignContent') }} />;
  return (
    <section className={clsx(content.panel, styles.action)} id={restore ? 'restore' : undefined}>
      <div className={styles.buttons}>
        <HintedHeading rank="h2" className="t-heading" title={t('console.release.review')} about={t(restore ? 'console.release.restoreLead' : 'console.release.publishLead')} />
        <SmallPill onClick={() => setPreview(true)}>{previewTitle}</SmallPill>
      </div>
      {details}
      {!changed ? <p className="t-small">{t('console.release.noChanges', { version: currentVersion })}</p> : (
        <>
          <p className="t-label">{title}</p>
          <TextArea label={t('console.release.note')} rows={2} value={note} onChange={setNote} />
          <div className={styles.buttons}>
            <Button variant="solid" disabled={!note.trim()} pending={pending}
              onClick={() => setConfirmation({ note: note.trim(), savedAt: release.updatedAt, currentVersion, targetVersion })}>
              {t(restore ? 'console.release.restore' : 'console.release.publish')}
            </Button>
          </div>
        </>
      )}
      {problem}
      {preview && (
        <Dialog wide title={previewTitle} onClose={() => setPreview(false)}>
          <div className={styles.comparison}>
            <section className={styles.section}>
              <h3 className="t-label">{live}</h3>
              <ReleaseContentView benchmark={benchmark} shown={currentContent} examples={examplesInOrder(currentContent.exampleRuns, release.examples)} />
            </section>
            <section className={styles.section}>
              <h3 className="t-label">{t('console.release.proposed', { version: targetVersion })}</h3>
              <ReleaseContentView benchmark={benchmark} shown={release.content} examples={examplesInOrder(release.content.exampleRuns, release.examples)} />
            </section>
          </div>
        </Dialog>
      )}
      {confirmation && (
        <Dialog title={title} onClose={() => setConfirmation(undefined)}>
          {details}
          <p className="t-small">{confirmation.note}</p>
          {comparison.examplesReordered && (
            <div className={styles.section}>
              <p className="t-mono">{live} · {currentContent.exampleRuns.join(' / ')}</p>
              <p className="t-mono">{t('console.release.proposed', { version: targetVersion })} · {release.content.exampleRuns.join(' / ')}</p>
            </div>
          )}
          <form className={styles.buttons} onSubmit={event => { event.preventDefault(); setConfirmation(undefined); onSubmit(confirmation); }}>
            <Button variant="line" onClick={() => setConfirmation(undefined)}>{t('console.release.cancel')}</Button>
            <SubmitButton variant="solid" pending={pending}
              disabled={confirmation.savedAt !== release.updatedAt || confirmation.currentVersion !== currentVersion || confirmation.targetVersion !== targetVersion}>
              {t(restore ? 'console.release.confirmRestore' : 'console.release.confirmPublish')}
            </SubmitButton>
          </form>
        </Dialog>
      )}
    </section>
  );
}
