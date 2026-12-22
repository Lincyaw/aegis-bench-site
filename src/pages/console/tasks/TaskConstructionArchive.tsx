import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useConstructionRuns, useTaskConstructionLive } from '../../../api/consoleClient';
import type { ArchivedConstructionRecord, TaskRef } from '../../../api/types';
import { ConstructionCommits } from '../../../components/construction/ConstructionCommits';
import { ConstructionHandoff } from '../../../components/construction/ConstructionHandoff';
import { constructionTime } from '../../../components/construction/constructionLogEvents';
import { ConstructionProgress } from '../../../components/construction/ConstructionProgress';
import { ConstructionRunContext } from '../../../components/construction/ConstructionRunPhases';
import { ConstructionSync } from '../../../components/construction/ConstructionSync';
import { ConstructionTraffic } from '../../../components/construction/ConstructionTraffic';
import { ConstructionLiveChecks, LiveConstruction } from '../../../components/construction/LiveConstruction';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { useLocale } from '../../../i18n/localeContext';
import { pathWithSearch } from '../../../routes/address';
import { benchmarkSectionPath, consoleBenchmarkPath } from '../../../routes/console';
import { consoleRunsPath } from '../../../routes/consoleRuns';
import { CONSTRUCTION_GROUP_PARAM, CONSTRUCTION_RUN_PARAM, consoleTaskPath, constructionDetailRound, constructionSideSearch, parseConstructionSideDetail } from '../../../routes/consoleTasks';
import { ButtonLink, Select } from '../../../ui/controls';
import { DetailSplit } from '../../../ui/split';
import { ConstructionRunTrajectory } from './ConstructionRunTrajectory';
import { ConstructionOutputPane } from './ConstructionOutput';
import boardStyles from './ConstructionBoard.module.css';
import styles from './TaskDetailPage.module.css';

/** A measured result says nothing about passing. Old revisions are not evidence for this archive. */
function measuredVersions({ versions, traffic }: ArchivedConstructionRecord) {
  return versions.filter(({ id }) => traffic.some(group => !group.historical &&
    (group.results[id] !== undefined || group.inputs.some(input => input.results[id] !== undefined)))).length;
}

export function TaskConstructionArchive({ task, construction }: { task: TaskRef; construction?: ArchivedConstructionRecord }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { benchmarkId = '', taskId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const { snapshotAt } = useConstructionRuns(benchmarkId);
  const live = useTaskConstructionLive(benchmarkId, taskId, params.get(CONSTRUCTION_RUN_PARAM) ?? undefined);
  const run = live.data?.construction;
  const disconnected = live.isError || live.isPaused;
  const runs = live.data?.constructions ?? [];
  const opened = params.get(CONSTRUCTION_GROUP_PARAM);
  const requested = parseConstructionSideDetail(params);
  const selection = requested === 'trajectory' || requested === 'checks' || requested === 'output' ? requested : undefined;
  const show = (id: string, detail?: 'trajectory' | 'checks' | 'output') => setParams(constructionSideSearch(params, id, detail), { preventScrollReset: true });
  const detail = run && selection ? <div className={boardStyles.reader}>
    <ConstructionRunContext task={task.id} run={run} round={constructionDetailRound(run, params, selection)} />
    {selection === 'trajectory' ? <ConstructionRunTrajectory benchmarkId={benchmarkId} taskId={taskId} run={run} />
      : selection === 'output' ? <ConstructionOutputPane key={run.id} benchmarkId={benchmarkId} taskId={taskId} run={run} />
        : <ConstructionLiveChecks activities={run.activities} attempts={run.attempts} waitingChecks={run.waitingChecks} />}
  </div> : undefined;
  const records = <>
    {run?.commitAnnotations && (
      <ConstructionCommits key={run.id} commits={[]} blocks={[]} traffic={[]} annotations={run.commitAnnotations}
        title={t('console.construction.runAnnotations')} />
    )}
    {construction ? (
      <Fragment key={task.id}>
        <div className={boardStyles.stats}>
          <h2 className="t-heading">{t('console.construction.board.archiveTitle')} · {task.id}</h2>
          <span>{t('console.construction.board.archiveScope', { measured: measuredVersions(construction), total: construction.versions.length })}</span>
        </div>
        <ConstructionProgress progress={construction.progress} next={construction.next} trials={construction.trials} />
        <ConstructionCommits commits={construction.commits} blocks={construction.defectBlocks ?? []}
          traffic={construction.traffic} annotations={construction.commitAnnotations} />
        <ConstructionTraffic
          versions={construction.versions} groups={construction.traffic} opened={opened}
          onOpen={id => {
            const next = new URLSearchParams(params);
            if (id === opened) {
              next.delete(CONSTRUCTION_GROUP_PARAM);
            } else {
              next.set(CONSTRUCTION_GROUP_PARAM, id);
            }
            setParams(next, { preventScrollReset: true });
          }}
        />
      </Fragment>
    ) : !run && <p className="t-small c-muted">{t('console.construction.empty')}</p>}
  </>;
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[
          { label: benchmark.name, to: consoleBenchmarkPath(benchmarkId) },
          { label: t('console.construction.title'), to: pathWithSearch(benchmarkSectionPath(benchmarkId, 'construction'), new URLSearchParams({ view: 'archive' })) },
          { label: task.id, to: consoleTaskPath(benchmarkId, taskId) },
        ]}
        title={task.title}
        actions={<ButtonLink variant="quiet" size="medium" to={consoleRunsPath(benchmarkId, { task: taskId })}>{t('console.construction.viewRuns')}</ButtonLink>}
        lead={construction && [
          t('console.construction.defects', { count: construction.defects }),
          construction.blocks !== undefined && t('console.construction.blocks', { count: construction.blocks }),
          t('console.construction.versions', { count: construction.versions.length }),
          t('console.construction.languages', { count: construction.languages }),
        ].filter(Boolean).join(' · ')}
      />
      {(run || disconnected) && <ConstructionSync snapshotAt={snapshotAt} timestamp={live.dataUpdatedAt} disconnected={disconnected}
        refreshing={live.isFetching} onRetry={() => void live.refetch()} />}
      {run ? <DetailSplit fill title={t(selection === 'output' ? 'console.construction.board.logs'
        : selection === 'trajectory' ? 'console.construction.live.logs' : 'console.construction.live.checks')}
        detail={detail} onClose={() => show(run.id)} list={<div className={styles.page}>
          {run.state === 'waiting' && <ConstructionHandoff task={task.id} entry={run} />}
          <LiveConstruction run={run} selection={selection} detail={detail} onSelect={next => show(run.id, next)}
            runPicker={runs.length > 1 && <Select label={t('console.construction.live.run')} value={run.id}
              choices={runs.map(entry => ({ value: entry.id, label: `${constructionTime(locale, entry.startedAt)} · ${entry.id}` }))} onChange={id => show(id, selection)} />} />
          {records}
        </div>} /> : <>
        {(disconnected || live.isLoading) && <p className="t-small c-muted" role="status">
          {t(disconnected ? 'console.construction.live.unavailable' : 'console.construction.live.loading')}{' '}
          {disconnected && construction && t('console.construction.board.archiveOnly')}
        </p>}
        {records}
      </>}
    </div>
  );
}
