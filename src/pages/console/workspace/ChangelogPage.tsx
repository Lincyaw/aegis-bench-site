import { useDeferredValue } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useChangelog, useConsoleBenchmarks } from '../../../api/consoleClient';
import { consoleRevisionChangeValues } from '../../../api/schema';
import type { ChangelogQuery, RevisionChange } from '../../../api/types';
import { ConsoleHeader } from '../../../components/shell/ConsoleHeader';
import { ChangelogTable } from '../../../components/workspace/ChangelogTable';
import { EVERY_CHOICE, searchOf } from '../../../routes/address';
import { CHANGELOG_PAGE_SIZE, CHANGELOG_PARAMS, parseChangelogQuery } from '../../../routes/consoleChangelog';
import { SearchField, Select, SmallPill } from '../../../ui/controls';
import { Pager } from '../../../ui/navigation';
import styles from './WorkspacePages.module.css';

/** Every version of every task, newest first; the filters and the page live in the address. */
export function ChangelogPage() {
  const { t } = useTranslation();
  const benchmarks = useConsoleBenchmarks();
  const [params, setParams] = useSearchParams();
  const query = parseChangelogQuery(params);
  // The page in view stays until the next one arrives.
  const search = useDeferredValue(params.toString());
  const shown = parseChangelogQuery(new URLSearchParams(search));
  const page = useChangelog(shown, CHANGELOG_PAGE_SIZE);
  const updating = search !== params.toString();
  const update = (next: Partial<ChangelogQuery>) => setParams(searchOf(CHANGELOG_PARAMS, { ...query, offset: 0, ...next }), { replace: true, preventScrollReset: true });
  const last = shown.offset + page.items.length;
  const range = t('console.changelog.range', { from: shown.offset + 1, to: last, total: page.total });
  return (
    <div className={styles.page}>
      <ConsoleHeader title={t('console.changelog.title')} about={t('console.changelog.about')} />
      <div className={styles.filters} role="search" aria-label={t('console.changelog.title')}>
        <SearchField className={styles.search} label={t('console.changelog.search')} value={query.q ?? ''} onChange={q => update({ q: q || undefined })} />
        <Select
          label={t('console.changelog.benchmarkFilter')} value={query.benchmark ?? EVERY_CHOICE} onChange={benchmark => update({ benchmark: benchmark === EVERY_CHOICE ? undefined : benchmark })}
          choices={[{ value: EVERY_CHOICE, label: t('console.changelog.everyBenchmark') }, ...benchmarks.map(benchmark => ({ value: benchmark.id, label: benchmark.name }))]}
        />
        <Select
          variant="quiet" label={t('console.changelog.changeFilter')} value={query.change ?? EVERY_CHOICE} onChange={change => update({ change: change === EVERY_CHOICE ? undefined : change as RevisionChange })}
          choices={[{ value: EVERY_CHOICE, label: t('console.changelog.everyChange') }, ...consoleRevisionChangeValues.map(change => ({ value: change, label: t(`console.task.revisions.change.${change}`) }))]}
        />
        {(query.benchmark || query.change || query.q) && <SmallPill onClick={() => update({ benchmark: undefined, change: undefined, q: undefined })}>{t('console.changelog.reset')}</SmallPill>}
      </div>
      <p role="status" className="t-small c-muted">
        {updating ? t('console.changelog.updating') : t('console.changelog.total', { count: page.total, overall: page.overall })}
      </p>
      <div aria-busy={updating}>
        {page.items.length ? <ChangelogTable entries={page.items} changelog={search} /> : (
          <div className={styles.filters}>
            <p className="t-small c-muted">{t(page.total ? 'console.changelog.outside' : 'console.changelog.empty')}</p>
            {page.total > 0 && <SmallPill onClick={() => update({ offset: 0 })}>{t('console.changelog.first')}</SmallPill>}
          </div>
        )}
      </div>
      {page.total > CHANGELOG_PAGE_SIZE && page.items.length > 0 && (
        <Pager
          className={styles.pager} label={range}
          atStart={updating || shown.offset === 0} atEnd={updating || last >= page.total}
          onPrevious={() => update({ offset: shown.offset - CHANGELOG_PAGE_SIZE })} onNext={() => update({ offset: last })}
        />
      )}
    </div>
  );
}
