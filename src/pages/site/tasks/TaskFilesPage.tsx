import { useTranslation } from 'react-i18next';
import { useParams, useSearchParams } from 'react-router-dom';
import { useBenchmark, useTask, useTaskEntryPages, useTaskFile, useTaskFileRows, type BenchmarkDetail } from '../../../api/client';
import { benchmarkCrumbs } from '../../../components/benchmark/crumbs';
import { useBenchmarkLinks } from '../../../components/benchmark/links';
import { directoryPagesOf } from '../../../components/task/files';
import { TaskFileBrowser, type TaskFileSource } from '../../../components/task/TaskFileBrowser';
import { LocaleNavigate } from '../../../i18n/LocaleRouting';
import { useLocalizedNavigate } from '../../../i18n/localeContext';
import type { BenchmarkLinks } from '../../../routes/benchmarkLinks';
import { ENTRY_PAGE_SIZE, parseTaskFilesView, type TaskFilesView } from '../../../routes/site';
import { Breadcrumbs } from '../../../ui/navigation';
import styles from './TaskFilesPage.module.css';

/** The catalogue puts the task in the path. A benchmark's static file browser selects it by query. */
export function TaskFilesPage({ siteId }: { siteId?: string }) {
  const { benchmarkId = siteId ?? '', taskId } = useParams();
  const [search] = useSearchParams();
  const benchmark = useBenchmark(benchmarkId);
  const links = useBenchmarkLinks(benchmark.id);
  const selected = taskId ?? search.get('task');
  return selected
    ? <TaskFiles benchmark={benchmark} links={links} taskId={selected} view={parseTaskFilesView(search)} />
    : <LocaleNavigate to={links.runs()} replace />;
}

/** A public task's Harbor directory, with the reference solution and answers listed but closed. */
export function TaskFiles({ benchmark, links, taskId, view }: {
  benchmark: BenchmarkDetail; links: BenchmarkLinks; taskId: string; view: TaskFilesView;
}) {
  const { t } = useTranslation();
  const navigate = useLocalizedNavigate();
  const task = useTask(benchmark.id, taskId);
  const source: TaskFileSource = {
    useDirectory: directory => directoryPagesOf(
      useTaskEntryPages(benchmark.id, task.id, directory, ENTRY_PAGE_SIZE),
      entry => entry.withheld && { label: t(`tasks.withheld.${entry.withheld}`), closed: true },
    ),
    useFile: path => useTaskFile(benchmark.id, task.id, path),
    useRows: query => useTaskFileRows(benchmark.id, task.id, query),
  };
  return (
    <div className={styles.workspace} data-half={benchmark.stage.half}>
      <header className={styles.toolbar}>
        <h1 className="visually-hidden">{t('tasks.pageTitle', { task: `${task.id} ${task.title}` })}</h1>
        <Breadcrumbs crumbs={benchmarkCrumbs(t, benchmark, [{ label: t('benchmarks.runRecords'), to: links.runs({ task: task.id }) }, { label: `${task.id} ${task.title}` }], links)} />
      </header>
      <TaskFileBrowser
        className={styles.browser} source={source} about={t('tasks.harbor')} huggingFaceUrl={task.huggingFaceUrl}
        open={view.path} reading={view} addressOf={(file, reading) => links.files(task.id, file, reading)}
        onOpen={file => navigate(links.files(task.id, file), { replace: true, preventScrollReset: true })}
      />
    </div>
  );
}
