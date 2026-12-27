import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { useBenchmark, type BenchmarkDetail } from '../../../api/client';
import { Document } from '../../../articles/Document';
import { BenchmarkContext } from '../../../articles/benchmarkContext';
import { BenchmarkCitation, RecentRunsBlock, ResourceFrontierBlock } from '../../../articles/benchmarkBlocks';
import { benchmarkDocumentPath, benchmarkSites, documentSections } from '../../../articles/library';
import { benchmarkCrumbs } from '../../../components/benchmark/crumbs';
import { BenchmarkEdition, BenchmarkFacts } from '../../../components/benchmark/Introduction';
import { SectionBar } from '../../../components/benchmark/SectionBar';
import { CITATION_ANCHOR } from '../../../components/citation/Citation';
import { ObservationChain, StageScene } from '../../../components/lifecycle/StageScene';
import { useLocale } from '../../../i18n/localeContext';
import { runRecordsPath } from '../../../routes/runRecords';
import { benchmarkHomePath } from '../../../routes/site';
import { ButtonLink, TextLink } from '../../../ui/controls';
import { Breadcrumbs } from '../../../ui/navigation';
import { useDocumentAnchor, useHandPageSections } from '../pageSections';
import { InlineLeaderboard } from '../leaderboard/LeaderboardPage';
import styles from './BenchmarkPage.module.css';

/** A benchmark's page: a fixed head with its data, then its editorial document, whose sections the section bar lists. */
export function BenchmarkPage() {
  const { benchmarkId = '' } = useParams();
  const locale = useLocale();
  const benchmark = useBenchmark(benchmarkId);
  const handToNav = useHandPageSections();
  useDocumentAnchor();
  const document = benchmarkDocumentPath(benchmark.id, locale);
  return (
    <BenchmarkContext.Provider value={benchmark}>
      <div data-half={benchmark.stage.half}>
        <BenchmarkHero benchmark={benchmark} />
        <SectionBar sections={documentSections(document)} handToNav={handToNav} />
        <div className={clsx('page', styles.body)}>
          <Document path={document} blocks={{ Leaderboard: InlineLeaderboard, ResourceFrontier: ResourceFrontierBlock, RecentRuns: RecentRunsBlock, Citation: BenchmarkCitation }} />
        </div>
      </div>
    </BenchmarkContext.Provider>
  );
}

export function BenchmarkHero({ benchmark }: { benchmark: BenchmarkDetail }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const site = benchmarkSites(locale).find(project => project.id === benchmark.id);
  const home = site ? { href: site.href, external: true } : { to: benchmarkHomePath(benchmark.id) };
  return (
    <section className={clsx('page', styles.hero)}>
      <div className={styles.heroText}>
        <Breadcrumbs crumbs={benchmarkCrumbs(t, benchmark)} />
        <h1 className="t-display">{benchmark.name}</h1>
        <p className="t-lead c-muted">{benchmark.summary}</p>
        <BenchmarkFacts benchmark={benchmark} />
        <BenchmarkEdition benchmark={benchmark} />
        <div className={styles.actions}>
          <ButtonLink variant="solid" to={runRecordsPath(benchmark.id)}>{t('benchmarks.allRuns')}</ButtonLink>
          <div className={styles.links}>
            <TextLink className="t-small" href={`#${CITATION_ANCHOR}`}>{t('benchmarks.cite')}</TextLink>
            <TextLink className="t-small" {...home}>{t('benchmarkSite.open', { name: benchmark.name })}</TextLink>
          </div>
        </div>
      </div>
      <div className={clsx(styles.stagePanel, !benchmark.observationChain?.length && styles.illustration)}>
        {benchmark.observationChain?.length ? <ObservationChain events={benchmark.observationChain} /> : <StageScene stageId={benchmark.stage.id} />}
      </div>
    </section>
  );
}
