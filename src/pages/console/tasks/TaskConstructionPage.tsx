import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useConsoleBenchmark, useTaskConstruction } from '../../../api/consoleClient';
import { ConstructionCommits } from '../../../components/construction/ConstructionCommits';
import { ConstructionProgress } from '../../../components/construction/ConstructionProgress';
import { ConstructionTraffic } from '../../../components/construction/ConstructionTraffic';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { CONSTRUCTION_GROUP_PARAM, consoleTaskPath, consoleTasksPath } from '../../../routes/consoleTasks';
import styles from './TaskDetailPage.module.css';

export function TaskConstructionPage() {
  const { t } = useTranslation();
  const { benchmarkId = '', taskId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const benchmark = useConsoleBenchmark(benchmarkId);
  const { task, construction } = useTaskConstruction(benchmarkId, taskId);
  const opened = params.get(CONSTRUCTION_GROUP_PARAM);
  return (
    <div className={styles.page} data-half={benchmark.stage.half}>
      <ConsoleHeader
        crumbs={[{ label: benchmark.name, to: consoleTasksPath(benchmarkId) }, { label: task.id, to: consoleTaskPath(benchmarkId, taskId) }, { label: t('console.construction.title') }]}
        title={task.title}
        lead={construction && [
          t('console.construction.defects', { count: construction.defects }),
          construction.blocks !== undefined && t('console.construction.blocks', { count: construction.blocks }),
          t('console.construction.versions', { count: construction.versions.length }),
          t('console.construction.languages', { count: construction.languages }),
        ].filter(Boolean).join(' · ')}
      />
      {construction ? (
        <>
          <ConstructionProgress progress={construction.progress} next={construction.next} trials={construction.trials} />
          <ConstructionCommits commits={construction.commits} />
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
        </>
      ) : <p className="t-small c-muted">{t('console.construction.empty')}</p>}
    </div>
  );
}
