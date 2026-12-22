import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ArchivedConstructionVersion, ConstructionTrafficGroup, ConstructionTrafficInput } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { groupedNumber } from '../../i18n/locales';
import { Tag } from '../../ui/content';
import { SearchField, SegmentedControl } from '../../ui/controls';
import { InfoHint } from '../../ui/hint';
import { ChevronIcon } from '../../ui/icons';
import { ConstructionPager } from './ConstructionPager';
import { ConstructionDot } from './ConstructionProgress';
import styles from './Construction.module.css';

const GROUPS_PER_PAGE = 6;
const INPUTS_PER_PAGE = 6;

export function TrafficResults({ row, versions }: { row: ConstructionTrafficInput; versions: ArchivedConstructionVersion[] }) {
  const locale = useLocale();
  return (
    <>
      {versions.map(version => (
        <td key={version.id} className={styles.result}><ConstructionDot status={row.results[version.id] ?? 'unrecorded'} /></td>
      ))}
      <td className={styles.number}>{groupedNumber(locale, row.count)}</td>
    </>
  );
}

function TrafficGroupInputs({ group, versions, restoreControls }: {
  group: ConstructionTrafficGroup;
  versions: ArchivedConstructionVersion[];
  restoreControls: ArchivedConstructionVersion[];
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [view, setView] = useState<'inputs' | 'restore'>('inputs');
  const showingRestore = restoreControls.length > 0 && (view === 'restore' || group.inputs.length === 0);
  const columns = showingRestore ? restoreControls : versions;
  const inputs = group.inputs.filter(input => input.label.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)));
  const first = page * INPUTS_PER_PAGE;
  return (
    <div className={styles.groupInputs}>
      <header className={styles.inputHead}>
        <div>
          <h3 className="t-label">{group.label} · {t('console.construction.inputCount', { count: group.count })}</h3>
          {group.source && <p className="t-micro c-muted">{group.source}</p>}
        </div>
        {group.inputs.length > 0 && <SearchField className={styles.inputSearch} label={t('console.construction.searchInputs')} value={query}
          onChange={value => { setQuery(value); setPage(0); }} />}
        {restoreControls.length > 0 && group.inputs.length > 0 && (
          <SegmentedControl label={t('console.construction.trafficDetailView')} value={showingRestore ? 'restore' : 'inputs'} onChange={setView} choices={[
            { value: 'inputs', label: t('console.construction.trafficInputResults') },
            { value: 'restore', label: t('console.construction.restoreOnlyResults') },
          ]} />
        )}
      </header>
      {(showingRestore || inputs.length > 0) && (
        <table className={styles.inputTable} aria-label={t(showingRestore ? 'console.construction.restoreOnlyResults' : 'console.construction.groupInputs', { group: group.label })}>
          <thead><tr>
            <th scope="col">{t('console.construction.inputs')}</th>
            {columns.map(version => <th key={version.id} scope="col" className={styles.result}>{version.label}</th>)}
            <th scope="col" className={styles.number}>{t('console.construction.inputCountColumn')}</th>
          </tr></thead>
          <tbody>
            {showingRestore && <tr><th scope="row">{t('console.construction.trafficGroupResult')}</th><TrafficResults row={group} versions={columns} /></tr>}
            {inputs.slice(first, first + INPUTS_PER_PAGE).map(input => (
              <tr key={input.label}><th scope="row" className="t-mono c-muted">{input.label}</th><TrafficResults row={input} versions={columns} /></tr>
            ))}
          </tbody>
        </table>
      )}
      {group.inputs.length > 0 && inputs.length === 0 && <p className="t-small c-muted" role="status">{t('console.construction.noMatchingInputs')}</p>}
      <ConstructionPager page={page} pages={Math.ceil(inputs.length / INPUTS_PER_PAGE)} onPage={setPage} />
    </div>
  );
}

export function ConstructionTraffic({ groups, versions, opened, onOpen }: {
  groups: ConstructionTrafficGroup[];
  versions: ArchivedConstructionVersion[];
  opened: string | null;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const title = t('console.construction.stage.traffic');
  const columns = versions.filter(version => version.kind !== 'restoreOnly').map(({ id, kind, label }) => ({
    id, label: kind === 'release' ? t('console.construction.allDefectsPresent')
      : kind === 'fix' ? t('console.construction.allDefectsRestored') : label,
  }));
  const restoreVersions = versions.filter(version => version.kind === 'restoreOnly');
  const [selectedPage, setPage] = useState(0);
  const pages = Math.ceil(groups.length / GROUPS_PER_PAGE);
  const openedIndex = groups.findIndex(group => group.id === opened);
  const page = openedIndex >= 0 ? Math.floor(openedIndex / GROUPS_PER_PAGE) : Math.max(0, Math.min(selectedPage, pages - 1));
  const first = page * GROUPS_PER_PAGE;
  return (
    <section className={styles.section}>
      <header className={styles.sectionHead}>
        <h2 className="t-heading">{title}</h2>
        <Tag>{groupedNumber(locale, groups.length)}</Tag>
        <InfoHint label={title}>{t('console.construction.trafficHint')}</InfoHint>
      </header>
      {groups.length === 0 ? <p className="t-small c-muted">{t('console.construction.noTraffic')}</p> : (
        <div className={styles.scroller}>
          <table className={`${styles.table} ${styles.trafficTable}`} aria-label={title}>
            <thead>
              <tr>
                <th scope="col">{t('console.construction.trafficGroup')}</th>
                {columns.map(column => <th key={column.id} scope="col" className={styles.result}><span>{column.label}</span></th>)}
                <th scope="col" className={styles.number}>{t('console.construction.inputs')}</th>
                <th scope="col">{t('console.construction.qualified')}</th>
              </tr>
            </thead>
            <tbody>
              {groups.slice(first, first + GROUPS_PER_PAGE).map(group => {
                const restoreControls = restoreVersions.filter(({ id }) =>
                  id in group.results || group.inputs.some(input => id in input.results),
                );
                const canExpand = group.inputs.length > 0 || restoreControls.length > 0;
                return (
                  <Fragment key={group.id}>
                    <tr>
                      <th scope="row">
                        {canExpand ? (
                          <button type="button" className={styles.expand} aria-expanded={opened === group.id}
                            onClick={() => { setPage(page); onOpen(group.id); }}>
                            <ChevronIcon />{group.label}
                          </button>
                        ) : group.label}
                        <span className={`t-micro c-muted ${styles.groupKind}`}>
                          {group.historical && <>{t('console.construction.historicalTraffic')} · </>}
                          {t(`console.construction.trafficKind.${group.kind ?? 'unclassified'}`)}
                        </span>
                      </th>
                      <TrafficResults row={group} versions={columns} />
                      <td>{group.qualified !== undefined && <span className={styles.verdict} data-passed={group.qualified}>{t(group.qualified ? 'console.construction.qualified' : 'console.construction.unqualified')}</span>}</td>
                    </tr>
                    {opened === group.id && canExpand && (
                      <tr><td colSpan={columns.length + 3}><TrafficGroupInputs group={group} versions={columns} restoreControls={restoreControls} /></td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ConstructionPager page={page} pages={pages} onPage={next => {
        setPage(next);
        if (opened !== null) {
          onOpen(opened);
        }
      }} />
    </section>
  );
}
