import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useBenchmarks, useSiteInfo } from '../../../api/client';
import { ArticleContent, ArticleLayout } from '../../../articles/Article';
import { siteLanding } from '../../../articles/library';
import { Presentation } from '../../../articles/presentationBlock';
import { RunCard, RunNumber } from '../../../articles/runBlocks';
import { BenchmarkRow } from '../../../components/benchmark/BenchmarkList';
import { DataNotice } from '../../../components/benchmark/DataNotice';
import { ContactDetails, Institutions, Member, News, Paper, Team, Update } from '../../../components/landing/LandingContent';
import { LeaderboardTable } from '../../../components/leaderboard/LeaderboardTable';
import { useLocale } from '../../../i18n/localeContext';
import { catalogueLinks } from '../../../routes/benchmarkLinks';
import { ButtonLink, TextLink } from '../../../ui/controls';
import { useDocumentAnchor } from '../pageSections';
import { ReportList } from '../reports/ReportsPage';
import { SiteLayout } from '../SiteLayout';
import styles from './LandingPage.module.css';

/** MDX uses `wrapper` only when the author has not exported a layout of their own. */
export function LandingPage() {
  const Content = siteLanding(useLocale());
  useDocumentAnchor();
  return <ArticleContent Content={Content} blocks={{
    wrapper: LandingLayout, ButtonLink, TextLink, Presentation, Benchmarks, Leaderboard, Reports: ReportList, RunCard, RunNumber,
    Institutions, News, Update, Team, Member, Paper, Contact,
  }} />;
}

export function LandingLayout({ children }: { children?: ReactNode }) {
  return (
    <SiteLayout>
      <div className={clsx('page', styles.page)}>
        <ArticleLayout>{children}</ArticleLayout>
      </div>
    </SiteLayout>
  );
}

export function Benchmarks({ limit }: { limit?: number }) {
  const benchmarks = useBenchmarks();
  return <div>{benchmarks.slice(0, limit).map(benchmark => <BenchmarkRow key={benchmark.id} benchmark={benchmark} />)}</div>;
}

/** The same published podium as the catalogue, linked to the full board for that benchmark. */
export function Leaderboard({ benchmark }: { benchmark?: string }) {
  const { t } = useTranslation();
  const benchmarks = useBenchmarks();
  const selected = benchmark === undefined ? benchmarks[0] : benchmarks.find(entry => entry.id === benchmark);
  if (!selected) {
    if (benchmark !== undefined) {
      throw new Error(t('leaderboard.unknownBenchmark', { id: benchmark }));
    }
    return <p className="t-small c-muted">{t('leaderboard.noEntries')}</p>;
  }
  const links = catalogueLinks(selected.id);
  return (
    <section className={styles.board} data-half={selected.stage.half}>
      <div className={styles.heading}>
        <h2 className="t-bench"><TextLink to={links.leaderboard()}>{selected.name}</TextLink></h2>
        <DataNotice benchmark={selected} />
      </div>
      <LeaderboardTable links={links} entries={selected.topThree} metric={selected.metric} />
    </section>
  );
}

export function Contact() {
  const { contactEmail } = useSiteInfo();
  return <ContactDetails email={contactEmail} />;
}
