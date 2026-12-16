import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useConsoleBenchmark, useConsoleUser, useRelease, useRestoreRelease } from '../../../api/consoleClient';
import { ReleaseContentView } from '../../../components/release/ReleaseContent';
import { ReleaseChangesText, ReleaseStatusTag } from '../../../components/release/ReleaseLabels';
import { ReleaseReview } from '../../../components/release/ReleaseReview';
import { examplesInOrder } from '../../../components/release/entrants';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { useLocale, useLocalizedNavigate } from '../../../i18n/localeContext';
import { dateTimeOf } from '../../../i18n/locales';
import { consoleBenchmarkPath } from '../../../routes/console';
import { benchmarkReleasesPath, releasePath } from '../../../routes/consoleReleases';
import { benchmarkPath } from '../../../routes/site';
import { ButtonLink, TextLink } from '../../../ui/controls';
import { DraftEditor } from './DraftEditor';
import styles from './ReleasePages.module.css';

/** One release: what it puts on the public site, and what can be done with it in its state. */
export function ReleasePage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const navigate = useLocalizedNavigate();
  const { benchmarkId = '', releaseId = '' } = useParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const release = useRelease(releaseId);
  const restore = useRestoreRelease(release.id);
  const editing = useConsoleUser().can.edit;
  const version = t('console.releases.version', { version: release.version });
  if (benchmark.id !== release.benchmark.id) {
    throw new Error(`Release ${release.id} does not belong to ${benchmark.id}`);
  }
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleBenchmarkPath(benchmark.id) }, { label: t('console.benchmarkReleases.title'), to: benchmarkReleasesPath(benchmark.id) }, { label: version }]}
        title={version} about={t(`console.release.about.${release.status}`)}
        actions={release.status === 'current' && <ButtonLink to={benchmarkPath(benchmark.id)} variant="line">{t('console.release.viewPublic')}</ButtonLink>}
      />
      <div className={styles.facts}>
        <ReleaseStatusTag status={release.status} />
        {release.restoresVersion !== undefined && <span className="t-small c-muted">{t('console.releases.restores', { version: release.restoresVersion })}</span>}
        <span className="t-mono c-faint">{release.author} · {dateTimeOf(locale, release.updatedAt)}</span>
      </div>
      {release.note && <p className="t-body">{release.note}</p>}
      <p className={styles.changes}><span className="t-micro c-faint">{release.status === 'draft' ? t('console.release.relative', { version: release.currentVersion }) : t('console.release.changes')}</span><ReleaseChangesText changes={release.changes} /></p>
      {editing
        ? <DraftEditor key={release.id} benchmark={benchmark} release={release} />
        : <ReleaseContentView benchmark={benchmark} shown={release.content} examples={examplesInOrder(release.content.exampleRuns, release.examples)} />}
      {release.status === 'superseded' && editing && (
        <ReleaseReview key={release.id} benchmark={benchmark} release={release} pending={restore.isPending} error={restore.error}
          onSubmit={request => restore.mutate(request, { onSuccess: restored => navigate(releasePath(benchmark.id, restored.id)) })} />
      )}
      <div><TextLink className="t-small" to={benchmarkReleasesPath(benchmark.id)}>{t('console.release.history')}</TextLink></div>
    </div>
  );
}
