import { clsx } from 'clsx';
import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useBenchmarks, useLeaderboardPages, useStages, type BenchmarkSummary, type LeaderboardView } from '../../../api/client';
import { leaderboardViewValues } from '../../../api/schema';
import { LeaderboardTable } from '../../../components/leaderboard/LeaderboardTable';
import { HalfDot } from '../../../components/lifecycle/LifecycleMap';
import { benchmarksAt } from '../../../components/lifecycle/stages';
import { stageName } from '../../../components/result/presentation';
import { searchOf } from '../../../routes/address';
import { LEADERBOARD_PAGE_SIZE, LEADERBOARD_PARAMS, benchmarkPath, leaderboardPath, parseLeaderboardQuery, type LeaderboardQuery } from '../../../routes/site';
import { HintedHeading, Loading } from '../../../ui/content';
import { MoreButton, ScopeChip, SegmentedControl, TextLink } from '../../../ui/controls';
import { InfoHint } from '../../../ui/hint';
import { NARROW_QUERY, useMediaQuery } from '../../../ui/media';
import styles from './LeaderboardPage.module.css';
import { ScorecardBoard } from './ScorecardBoard';

/** One benchmark at a time: switching the benchmark or the view only changes the table. */
export function LeaderboardPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useSearchParams();
  const narrow = useMediaQuery(NARROW_QUERY);
  const covered = useStages().filter(stage => stage.benchmarks.length > 0);
  const benchmarks = useBenchmarks();
  const query = parseLeaderboardQuery(search);
  const { bench = benchmarks[0].id, view, model } = query;
  const benchmark = benchmarks.find(candidate => candidate.id === bench);
  if (!benchmark) {
    throw new Error(t('leaderboard.unknownBenchmark', { id: bench }));
  }
  const choose = (next: Partial<LeaderboardQuery>) => setSearch(searchOf(LEADERBOARD_PARAMS, { ...query, bench, ...next }), { replace: true, preventScrollReset: true });
  return (
    <div className={clsx('page', styles.page, benchmark.scorecard && styles.multi)}>
      <header className={styles.head}>
        <HintedHeading rank="h1" className="t-display" title={t('leaderboard.title')} about={<><p>{t('leaderboard.lead')}</p><p>{t(benchmark.scorecard ? 'scorecard.guidance' : 'leaderboard.conditions')}</p></>} />
      </header>
      <div className={styles.picker}>
        <SegmentedControl
          label={t('leaderboard.benchmarkLabel')} value={benchmark.id} onChange={bench => choose({ bench, group: undefined, pin: undefined })}
          choices={covered.flatMap(stage => benchmarksAt(stage, benchmarks)).map(candidate => ({
            value: candidate.id, label: candidate.name, icon: narrow ? candidate.shortName : undefined,
          }))}
          captions={covered.map(stage => ({ label: <><HalfDot half={stage.half} />{narrow ? stage.id : stageName(stage)}</>, span: stage.benchmarks.length }))}
        />
        <span className={styles.otherStages}><InfoHint label={t('ui.about', { subject: t('site.nav.benchmarks') })}>{t('leaderboard.otherStages')}</InfoHint></span>
      </div>
      <div className={styles.boardHead}>
        <div className={styles.title}>
          <h2 className="t-bench">{benchmark.name}</h2>
          <span className={clsx(styles.meta, 't-micro c-faint')}>
            {benchmark.scorecard?.simulated ? t('scorecard.simulated') : t('leaderboard.meta', { stage: stageName(benchmark.stage), metric: benchmark.metric.name, version: benchmark.version, date: benchmark.updatedOn })}
            <InfoHint label={t('ui.about', { subject: benchmark.metric.name })}>
              <p>{benchmark.scorecard ? benchmark.summary : t('leaderboard.note', { metric: benchmark.metric.name, count: benchmark.runsPerTask })}</p>
              <p>{t(`leaderboard.method.${view}`)}</p>
            </InfoHint>
          </span>
        </div>
        <div className={styles.tools}>
          <SegmentedControl label={t('leaderboard.viewLabel')} choices={leaderboardViewValues.map(value => ({ value, label: t(`leaderboard.view.${value}`) }))} value={view} onChange={next => choose({ view: next, pin: undefined })} />
          <TextLink className="t-small" to={benchmarkPath(benchmark.id)}>{t('leaderboard.details')}</TextLink>
        </div>
      </div>
      <Suspense fallback={<Loading />}>
        {benchmark.scorecard
          ? <ScorecardBoard benchmark={benchmark} options={benchmark.scorecard} query={query} choose={choose} />
          : <Board benchmark={benchmark} view={view} model={model} />}
      </Suspense>
    </div>
  );
}

/** The ranking, a page at a time. */
export function Board({ benchmark, view, model }: { benchmark: BenchmarkSummary; view: LeaderboardView; model: string | undefined }) {
  const { t } = useTranslation();
  const pages = useLeaderboardPages(benchmark.id, view, model, LEADERBOARD_PAGE_SIZE);
  const entries = pages.data.pages.flatMap(page => page.items);
  const { total, ranked, scope } = pages.data.pages[0];
  return (
    <div data-half={benchmark.stage.half}>
      <div className={clsx(styles.scope, 't-micro c-muted')}>
        {model && <ScopeChip name={scope?.name ?? model} to={leaderboardPath({ bench: benchmark.id, view })} />}
        <span>{t(benchmark.metric.higherIsBetter ? 'leaderboard.descending' : 'leaderboard.ascending', { metric: benchmark.metric.name })}</span>
        <span role="status">{pages.isFetchingNextPage ? t('leaderboard.loadingMore') : t(model ? 'leaderboard.matching' : 'leaderboard.loaded', { shown: entries.length, total, ranked })}</span>
        <span className={styles.entryHint}>{t('leaderboard.entryHint')}</span>
      </div>
      {entries.length > 0
        ? <LeaderboardTable benchmarkId={benchmark.id} entries={entries} metric={benchmark.metric} view={view} />
        : <p className="t-small c-muted">{t(model && view === 'harness' ? 'leaderboard.noBest' : 'leaderboard.noEntries')}</p>}
      {pages.isFetchNextPageError && <p role="alert" className="t-small c-bad">{t('leaderboard.loadFailed')}</p>}
      {pages.hasNextPage && (
        <MoreButton className={styles.more} label={t(pages.isFetchNextPageError ? 'ui.retry' : 'leaderboard.loadMore')} loading={pages.isFetchingNextPage} onClick={() => void pages.fetchNextPage()} />
      )}
    </div>
  );
}
