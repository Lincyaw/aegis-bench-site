import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useConsoleRunPage } from '../../../api/consoleClient';
import type { ConsoleBenchmark, EntrantKey, ReleaseExample, RunRow } from '../../../api/types';
import { ListFeedback } from '../../../components/change/ListFeedback';
import { ExampleIdentity } from '../../../components/release/RunExamples';
import { includesExample } from '../../../components/release/entrants';
import { SearchField, SmallPill } from '../../../ui/controls';
import { Dialog } from '../../../ui/dialog';
import { Pager } from '../../../ui/navigation';
import styles from './ReleasePages.module.css';

const PAGE_SIZE = 8;

function exampleOf(run: RunRow): ReleaseExample {
  return {
    id: run.id, task: run.task, attempt: run.attempt, batch: run.batch, outcome: run.outcome,
    modelId: run.model.id, harnessId: run.harness.id,
  };
}

/** Read candidates from the same run index and scope the publisher will use. */
export function ExamplePicker({ benchmark, entrants, selected, replacing, onPick, onClose }: {
  benchmark: ConsoleBenchmark; entrants: EntrantKey[]; selected: ReleaseExample[]; replacing?: ReleaseExample;
  onPick: (example: ReleaseExample) => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState({ q: '', offset: 0 });
  const { result, error, isFetching, refetch } = useConsoleRunPage(benchmark.id, search, PAGE_SIZE);
  const last = result && result.query.offset + result.page.items.length;
  return (
    <Dialog wide title={replacing ? t('console.release.replaceRun', { id: replacing.id }) : t('console.release.choose')} onClose={onClose}>
      <p className="t-label">{benchmark.name}</p>
      <SearchField label={t('console.runs.search')} value={search.q} onChange={q => setSearch({ q, offset: 0 })} />
      <ListFeedback busy={isFetching} failed={Boolean(error)} previous={result?.query.q} onRetry={() => void refetch()} />
      {result && result.page.total === 0 && <p className="t-small c-muted">{t('console.runs.empty')}</p>}
      {result?.page.items.map(exampleOf).map(example => {
        const included = includesExample(entrants, example);
        const present = selected.some(row => row.id === example.id);
        return (
          <div className={styles.candidate} key={example.id}>
            <ExampleIdentity benchmark={benchmark} example={example} />
            <SmallPill disabled={present || !included || isFetching || Boolean(error)} onClick={() => onPick(example)}>
              {t(present ? 'console.release.listed' : !included ? 'console.release.unranked' : replacing ? 'console.release.replace' : 'console.release.addExampleRun')}
            </SmallPill>
          </div>
        );
      })}
      {result && last !== undefined && result.page.total > PAGE_SIZE && (
        <Pager label={t('console.runs.range', { from: result.query.offset + 1, to: last, total: result.page.total })}
          atStart={isFetching || Boolean(error) || result.query.offset === 0} atEnd={isFetching || Boolean(error) || last >= result.page.total}
          onPrevious={() => setSearch({ ...search, offset: search.offset - PAGE_SIZE })} onNext={() => setSearch({ ...search, offset: last })} />
      )}
    </Dialog>
  );
}
