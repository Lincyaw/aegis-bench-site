import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useConstructionAgentLog, useConstructionMonitor, type ConstructionAgentLogPath } from '../../../api/consoleClient';
import type { ConstructionLiveRun } from '../../../api/types';
import { ConstructionAgentLog, NoConstructionAgentAttempts } from '../../../components/construction/ConstructionAgentLog';
import { ConstructionSync } from '../../../components/construction/ConstructionSync';
import { CONSTRUCTION_ATTEMPT_PARAM, CONSTRUCTION_EVENT_PARAM, constructionSideSearch, constructionTrajectory } from '../../../routes/consoleTasks';

export function ConstructionRunTrajectory({ benchmarkId, taskId, run }: {
  benchmarkId: string; taskId: string; run: ConstructionLiveRun;
}) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { attempts, requested, selected } = constructionTrajectory(run, params);
  const show = (id: string, index?: number) => {
    const next = constructionSideSearch(params, run.id, 'trajectory');
    next.set(CONSTRUCTION_ATTEMPT_PARAM, id);
    if (index !== undefined) {
      next.set(CONSTRUCTION_EVENT_PARAM, String(index));
    }
    setParams(next, { preventScrollReset: true });
  };
  if (!selected) {
    return <NoConstructionAgentAttempts />;
  }
  return <ConstructionRunLog key={`${run.id}/${selected.id}`} path={{ benchmarkId, taskId, constructionId: run.id, attemptId: selected.id }}
    active={selected.active} opened={!requested || requested === selected.id ? params.get(CONSTRUCTION_EVENT_PARAM) : null}
    choices={attempts.map((attempt, index) => ({ value: attempt.id, label: [
      attempt.role && t(`console.construction.board.phase.${attempt.role}`),
      t('console.construction.live.attempt', { round: attempt.round + 1, attempt: index + 1 }),
    ].filter(Boolean).join(' · ') }))}
    onOpen={index => show(selected.id, index)} onSelect={show} />;
}

function ConstructionRunLog({ path, choices, onSelect, opened, onOpen, active }: {
  path: ConstructionAgentLogPath; choices: readonly { value: string; label: string }[]; onSelect: (value: string) => void;
  opened: string | null; onOpen: (index: number | undefined) => void; active: boolean;
}) {
  const log = useConstructionAgentLog(path);
  const live = useConstructionMonitor(path.benchmarkId) === 'live';
  const disconnected = log.isError || log.isPaused;
  return <>
    {(live || disconnected) && <ConstructionSync timestamp={live ? log.dataUpdatedAt : 0} disconnected={disconnected}
      refreshing={log.isFetching} onRetry={() => void log.refetch()} />}
    <ConstructionAgentLog events={log.data?.events ?? []} submission={log.data?.advanced === false ? log.data.submission : undefined}
      pending={log.isPending || log.data?.advanced === true} unavailable={disconnected} active={log.data?.active ?? active}
      choices={choices} selected={path.attemptId} onSelect={onSelect} opened={opened} onOpen={onOpen} />
  </>;
}
