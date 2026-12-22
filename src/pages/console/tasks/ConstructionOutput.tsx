import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConstructionMonitor, useConstructionOutputs } from '../../../api/consoleClient';
import type { ConstructionEntry, ConstructionLiveRun, ConstructionOutput } from '../../../api/types';
import { ConstructionFollow } from '../../../components/construction/ConstructionFollow';
import { useLogViewport } from '../../../components/construction/useLogViewport';
import { CONSTRUCTION_MONITOR_TIME_ZONE } from '../../../components/construction/constructionLogEvents';
import { ConstructionSync } from '../../../components/construction/ConstructionSync';
import { Select, TextLink } from '../../../ui/controls';
import styles from './ConstructionBoard.module.css';

const ALL = 'all';
const PREVIEW = 6;
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: CONSTRUCTION_MONITOR_TIME_ZONE, hourCycle: 'h23',
  hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 });

export function LatestOutput({ benchmarkId, runs, show }: {
  benchmarkId: string; runs: ConstructionEntry[]; show: (id: string, detail: 'output') => void;
}) {
  const { t } = useTranslation();
  const results = useConstructionOutputs(benchmarkId, runs);
  const lines = results.flatMap((result, i) => (result.data ?? []).slice(-PREVIEW).map(line => ({ line, run: runs[i] })))
    .sort((a, b) => (a.line.time ?? '').localeCompare(b.line.time ?? '')).slice(-PREVIEW);
  const failed = results.filter(result => result.isError || result.isPaused);
  return <section>
    <h2 className="t-label">{t('console.construction.board.latest')}</h2>
    {failed.length > 0 && <p role="status">{t('console.construction.live.logUnavailable')}{' '}
      <TextLink onClick={() => failed.forEach(result => void result.refetch())}>{t('ui.retry')}</TextLink></p>}
    {lines.length === 0 && !failed.length && <span className="t-small c-muted">{t(results.some(result => result.isLoading)
      ? 'console.construction.live.logLoading' : 'console.construction.live.noEvents')}</span>}
    {lines.map(({ line, run }, index) => <button type="button" key={index} className={styles.preview} onClick={() => show(run.id, 'output')}>
      <span className="c-muted">{line.time && clock.format(new Date(line.time))}</span>
      <span>{run.taskId ?? run.id}</span><span className="c-muted">{line.source}</span>
      <span>{line.text}</span>
    </button>)}
  </section>;
}

/** A replaced tail has no offset. Only give a number when we can identify where the selected stream left off. */
function newLines(before: readonly ConstructionOutput[], latest: readonly ConstructionOutput[]) {
  if (!before.length) {
    return latest.length;
  }
  const last = before[before.length - 1];
  const matches = (line: ConstructionOutput) => line.time === last.time && line.source === last.source && line.text === last.text;
  const index = latest.findIndex(matches);
  return index < 0 || index !== latest.findLastIndex(matches) ? undefined : latest.length - index - 1;
}

export function ConstructionOutputPane({ benchmarkId, taskId, run, evaluation, onAll }: {
  benchmarkId: string; taskId: string; run: ConstructionLiveRun; evaluation?: string; onAll?: () => void;
}) {
  const { t } = useTranslation();
  const [result] = useConstructionOutputs(benchmarkId, [{ ...run, taskId }], evaluation);
  const disconnected = result.isError || result.isPaused;
  const live = useConstructionMonitor(benchmarkId) === 'live';
  const active = live && run.state !== 'ended' && !run.outcome;
  const [source, setSource] = useState(ALL);
  const latest = result.data ?? [];
  const { rows, viewport, onScroll, paused, pause, resume, jumpOnce } = useLogViewport<ConstructionOutput, HTMLDivElement>(latest, active, source);
  const choices = [...new Set(rows.map(line => line.source))];
  const current = choices.includes(source) ? source : ALL;
  const matches = (line: ConstructionOutput) => current === ALL || current === line.source;
  const lines = rows.filter(matches);
  const count = paused && latest !== rows ? newLines(lines, latest.filter(matches)) : 0;
  const additions = count === undefined ? t('console.construction.board.newerLog')
    : count > 0 ? t('console.construction.board.newLines', { count }) : undefined;
  return <section className={styles.workspace}>
    <div className={styles.toolbar}>
      <strong className="t-small">{evaluation ? `${t('console.construction.board.job')} · ${evaluation}` : t('console.construction.board.allJobs')}</strong>
      {evaluation && onAll && <TextLink className="t-small" onClick={onAll}>{t('console.construction.board.allJobs')}</TextLink>}
    </div>
    {(live || disconnected) && <ConstructionSync timestamp={live ? result.dataUpdatedAt : 0} disconnected={disconnected}
      refreshing={result.isFetching} onRetry={() => void result.refetch()} />}
    <div className={styles.toolbar}>
      <Select label={t('console.construction.board.sources')} value={current} onChange={setSource}
        choices={[{ value: ALL, label: t('console.construction.board.all') }, ...choices.map(value => ({
          value, label: value === 'command' ? t('console.construction.board.command') : value,
        }))]} />
      {Boolean(result.data?.length || paused) && <ConstructionFollow paused={paused} active={active} disconnected={disconnected}
        additions={additions} pause={pause} resume={resume} jumpOnce={jumpOnce} />}
    </div>
    {lines.length === 0 ? <p className={styles.emptyLog}>{t(disconnected ? 'console.construction.live.logUnavailable'
      : result.isLoading ? 'console.construction.live.logLoading' : 'console.construction.live.noEvents')}</p>
      : <div className={`${styles.line} ${styles.columns}`}><span>{t('console.construction.board.time')}</span>
        <span>{t('console.construction.board.stream')}</span><span>{t('console.construction.board.rawOutput')}</span>
      </div>}
    <div className={styles.output} ref={viewport} role="region" aria-label={t('console.construction.board.rawOutput')}
      onScroll={onScroll}>
      {lines.map((line, index) => <div key={index} className={styles.line}>
        <span className="c-muted">{line.time && clock.format(new Date(line.time))}</span>
        <span className={line.source.includes('stderr') ? styles.warning : 'c-muted'}>{line.source}</span>
        <span>{line.text}</span>
      </div>)}
    </div>
  </section>;
}
