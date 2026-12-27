import { clsx } from 'clsx';
import { startTransition, Suspense, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useBenchmarks, useLeaderboardPages, useStages, type BenchmarkSummary, type LeaderboardView } from '../../../api/client';
import { leaderboardViewValues } from '../../../api/schema';
import { useCurrentBenchmark } from '../../../articles/benchmarkContext';
import { DataNotice } from '../../../components/benchmark/DataNotice';
import { useBenchmarkLinks } from '../../../components/benchmark/links';
import { LeaderboardTable } from '../../../components/leaderboard/LeaderboardTable';
import { HalfDot } from '../../../components/lifecycle/LifecycleMap';
import { benchmarksAt } from '../../../components/lifecycle/stages';
import { stageName } from '../../../components/result/presentation';
import { searchOf } from '../../../routes/address';
import { LEADERBOARD_PAGE_SIZE, LEADERBOARD_PARAMS, parseLeaderboardQuery, type LeaderboardQuery } from '../../../routes/site';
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
  const { bench = benchmarks[0].id } = query;
  const benchmark = benchmarks.find(candidate => candidate.id === bench);
  if (!benchmark) {
    throw new Error(t('leaderboard.unknownBenchmark', { id: bench }));
  }
  const choose = (next: Partial<LeaderboardQuery>) => setSearch(searchOf(LEADERBOARD_PARAMS, { ...query, bench, ...next }), { replace: true, preventScrollReset: true });
  return (
    <Ranking benchmark={benchmark} query={query} choose={choose}>
      <div className={styles.picker}>
        <SegmentedControl
          label={t('leaderboard.benchmarkLabel')} value={benchmark.id} onChange={bench => choose({ bench, group: undefined, pin: undefined })}
          choices={covered.flatMap(stage => benchmarksAt(stage, benchmarks)).map(candidate => ({
            value: candidate.id, label: candidate.name, icon: narrow ? candidate.shortName : undefined,
          }))}
          captions={covered.map(stage => ({ label: <><HalfDot half={stage.half} />{stageName(stage)}</>, span: stage.benchmarks.length }))}
        />
      </div>
    </Ranking>
  );
}

/** The independent leaderboard takes its benchmark only from the route, never from a shared filter. */
export function BenchmarkLeaderboardPage() {
  const benchmark = useCurrentBenchmark();
  const [search, setSearch] = useSearchParams();
  const query = parseLeaderboardQuery(search);
  const choose = (next: Partial<LeaderboardQuery>) => setSearch(searchOf(LEADERBOARD_PARAMS, { ...query, ...next, bench: undefined }), { replace: true, preventScrollReset: true });
  return <Ranking benchmark={benchmark} query={query} choose={choose} />;
}

function ViewPicker({ view, onChange }: { view: LeaderboardView; onChange: (view: LeaderboardView) => void }) {
  const { t } = useTranslation();
  return (
    <SegmentedControl label={t('leaderboard.viewLabel')} choices={leaderboardViewValues.map(value => ({ value, label: t(`leaderboard.view.${value}`) }))} value={view} onChange={onChange} />
  );
}

/** A benchmark's own board keeps its view local so the document and section anchors stay in place. */
export function InlineLeaderboard({ top }: { top?: number }) {
  const benchmark = useCurrentBenchmark();
  const [query, setQuery] = useState<LeaderboardQuery>({ view: 'combination' });
  const choose = (next: Partial<LeaderboardQuery>) => startTransition(() => setQuery(current => ({ ...current, ...next })));
  const picker = <ViewPicker view={query.view} onChange={view => choose({ view, pin: undefined })} />;
  return (
    <Suspense fallback={<Loading />}>
      {benchmark.scorecard ? (
        <>
          <div className={styles.scope}>{picker}<DataNotice benchmark={benchmark} /></div>
          <ScorecardBoard benchmark={benchmark} options={benchmark.scorecard} query={query} choose={choose} fixedDataset />
        </>
      ) : <Board benchmark={benchmark} view={query.view} controls={picker} pageSize={top} />}
    </Suspense>
  );
}

export function Ranking({ benchmark, query, choose, children }: {
  benchmark: BenchmarkSummary; query: LeaderboardQuery; choose: (next: Partial<LeaderboardQuery>) => void; children?: ReactNode;
}) {
  const { t } = useTranslation();
  const links = useBenchmarkLinks(benchmark.id);
  const { view, model } = query;
  const metric = benchmark.metric.name;
  const narrow = useMediaQuery(NARROW_QUERY);
  const version = (
    <span className="c-faint">
      {narrow && (benchmark.demo || benchmark.scorecard?.simulated) && <><DataNotice benchmark={benchmark} /> · </>}
      {benchmark.version} · {t('benchmarks.updated', { date: benchmark.updatedOn })}
    </span>
  );
  const about = (
    <InfoHint label={t('ui.about', { subject: metric })}>
      <p>{benchmark.scorecard || benchmark.runsPerTaskVariants ? benchmark.summary : t('leaderboard.note', { metric, count: benchmark.runsPerTask })}</p>
      <p>{t(`leaderboard.method.${view}`)}</p>
      <p>{t(benchmark.metric.higherIsBetter ? 'leaderboard.descending' : 'leaderboard.ascending', { metric })}</p>
    </InfoHint>
  );
  return (
    <div className="page">
      <header className={styles.head}>
        <div className={styles.title}>
          <HintedHeading rank="h1" className="t-title" title={t('leaderboard.title')} about={<>
            <p>{t('leaderboard.lead')}</p>
            <p>{benchmark.runsPerTaskVariants ? benchmark.summary : t(benchmark.scorecard ? 'scorecard.guidance' : 'leaderboard.conditions')}</p>
            {benchmark.demo && <p>{t('site.footnote')}</p>}
          </>} />
          {!narrow && <DataNotice benchmark={benchmark} />}
        </div>
        <TextLink className="t-small" to={links.home}>{t('leaderboard.details')}</TextLink>
      </header>
      <div className={styles.boardHead}>
        {children ?? <h2 className="t-bench">{benchmark.name}</h2>}
        <div className={styles.tools}>
          {!benchmark.scorecard && <span className={clsx(styles.mobileMetric, 't-label')}>{metric}{about}</span>}
          <ViewPicker view={view} onChange={next => choose({ view: next, pin: undefined })} />
        </div>
      </div>
      {benchmark.scorecard && (
        <div className={clsx(styles.scope, 't-micro c-faint')}>
          {version}{about}
        </div>
      )}
      <Suspense fallback={<Loading />}>
        {benchmark.scorecard
          ? <ScorecardBoard benchmark={benchmark} options={benchmark.scorecard} query={query} choose={choose} />
          : <Board benchmark={benchmark} view={view} model={model} version={version} metricHint={about} />}
      </Suspense>
    </div>
  );
}

/** The ranking, a page at a time. */
function Board({ benchmark, view, model, controls, version, metricHint, pageSize = LEADERBOARD_PAGE_SIZE }: {
  benchmark: BenchmarkSummary; view: LeaderboardView; model?: string; controls?: ReactNode; version?: ReactNode; metricHint?: ReactNode; pageSize?: number;
}) {
  const { t } = useTranslation();
  const links = useBenchmarkLinks(benchmark.id);
  const pages = useLeaderboardPages(benchmark.id, view, model, pageSize);
  const entries = pages.data.pages.flatMap(page => page.items);
  const { total, ranked, scope } = pages.data.pages[0];
  return (
    <div data-half={benchmark.stage.half}>
      <div className={clsx(styles.scope, 't-micro c-muted')}>
        {controls ?? version}
        {model && <ScopeChip name={scope?.name ?? model} to={links.leaderboard({ view })} />}
        {controls && <span>{t(benchmark.metric.higherIsBetter ? 'leaderboard.descending' : 'leaderboard.ascending', { metric: benchmark.metric.name })}</span>}
        {(!controls || pages.hasNextPage) && (
          <span role="status">
            {pages.isFetchingNextPage ? t('leaderboard.loadingMore')
              : model || pages.hasNextPage ? t(model ? 'leaderboard.matching' : 'leaderboard.loaded', { shown: entries.length, total, ranked })
              : t(`leaderboard.total.${view}`, { count: total })}
          </span>
        )}
      </div>
      {entries.length > 0
        ? <LeaderboardTable links={links} entries={entries} metric={benchmark.metric} view={view} metricHint={metricHint} />
        : <p className="t-small c-muted">{t(model && view === 'harness' ? 'leaderboard.noBest' : 'leaderboard.noEntries')}</p>}
      {pages.isFetchNextPageError && <p role="alert" className="t-small c-bad">{t('leaderboard.loadFailed')}</p>}
      {pages.hasNextPage && (
        <MoreButton className={styles.more} label={t(pages.isFetchNextPageError ? 'ui.retry' : 'leaderboard.loadMore')} loading={pages.isFetchingNextPage} onClick={() => void pages.fetchNextPage()} />
      )}
    </div>
  );
}
