import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ArchivedConstructionCommit, CommitAnnotations, ConstructionDefectBlock, ConstructionTrafficGroup } from '../../api/types';
import { dateTimeOf, groupedNumber } from '../../i18n/locales';
import { useLocale } from '../../i18n/localeContext';
import { Tag } from '../../ui/content';
import { InfoHint } from '../../ui/hint';
import { ChevronIcon } from '../../ui/icons';
import { ConstructionPager } from './ConstructionPager';
import styles from './Construction.module.css';

const BLOCKS_PER_PAGE = 6;
const COMMITS_PER_PAGE = 6;

type CommitDetail = { id: string; commit?: ArchivedConstructionCommit; reason?: string };

function BlockCommits({ title, commits }: { title: string; commits: CommitDetail[] }) {
  const { t } = useTranslation();
  const locale = useLocale();
  const [page, setPage] = useState(0);
  const first = page * COMMITS_PER_PAGE;
  return <div className={styles.groupInputs}>
    <h3 className="t-label">{title} · {t('console.construction.commitCount', { count: commits.length })}</h3>
    {commits.length === 0 ? <p className="t-small c-muted">{t('console.construction.noBlockCommits')}</p> :
      <ol className={styles.blockHistory} start={first + 1}>
        {commits.slice(first, first + COMMITS_PER_PAGE).map(({ id, commit, reason }) => (
          <li key={id}>
            {commit && <div>{commit.title}</div>}
            <span className="t-mono c-muted">{commit?.hashes.join(' · ') ?? id}</span>
            {commit && <span className="t-micro c-muted">{[
              commit.author, commit.authoredAt && `${dateTimeOf(locale, commit.authoredAt)} UTC`,
              commit.changedFiles !== undefined && t('console.construction.changedFiles', { count: commit.changedFiles }),
            ].filter(Boolean).join(' · ')}</span>}
            {reason && <div>{reason}</div>}
          </li>
        ))}
      </ol>}
    <ConstructionPager page={page} pages={Math.ceil(commits.length / COMMITS_PER_PAGE)} onPage={setPage} />
  </div>;
}

export function ConstructionCommits({ commits, blocks, traffic, annotations, title }: {
  commits: ArchivedConstructionCommit[]; blocks: ConstructionDefectBlock[]; traffic: ConstructionTrafficGroup[];
  annotations?: CommitAnnotations; title?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const labels = t('console.construction.commitColumns', { returnObjects: true });
  const heading = title ?? labels.title;
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState<string | null>(null);
  const unrecorded = t('console.construction.status.unrecorded');
  const entries = annotations?.annotations ?? [];
  const byHash = new Map(commits.map(commit => [commit.fullHash, commit]));
  const assigned = new Set(entries.map(entry => entry.commit));
  const unmatched = commits.filter(commit => !commit.fullHash || !assigned.has(commit.fullHash))
    .map(commit => ({ id: commit.hashes.join(' '), commit }));
  const shared = entries.filter(entry => entry.scope === 'shared')
    .map(entry => ({ id: entry.commit, commit: byHash.get(entry.commit), reason: entry.reason }));
  const trafficById = new Map(traffic.map(group => [group.id, group]));
  const blockById = new Map(blocks.map(block => [block.id, block]));
  const causes = new Set([...blockById.keys(), ...entries.flatMap(entry => entry.scope === 'defect' ? [entry.cause] : [])]);
  const rows = [...causes].map(id => {
    const block = blockById.get(id);
    return {
      id, issues: block?.issues ?? [], evidence: block && trafficById.get(block.trafficGroupId),
      commits: entries.flatMap(entry => entry.scope === 'defect' && entry.cause === id
        ? [{ id: entry.commit, commit: byHash.get(entry.commit), reason: entry.reason }] : []),
    };
  });
  const pages = Math.ceil(rows.length / BLOCKS_PER_PAGE);
  const first = page * BLOCKS_PER_PAGE;
  const unmatchedTitle = t('console.construction.unmatchedCommits');
  const sharedTitle = t('console.construction.sharedCommits');
  return (
    <section className={styles.section}>
      <header className={styles.sectionHead}>
        <h2 className="t-heading">{heading}</h2>
        <Tag>{groupedNumber(locale, rows.length)}</Tag>
        <InfoHint label={heading}>{t('console.construction.commitHint')}</InfoHint>
      </header>
      {rows.length === 0 ? <p className="t-small c-muted">{t('console.construction.noDefectBlocks')}</p> : (
        <div className={styles.scroller}>
          <table className={styles.table} aria-label={heading}>
            <thead><tr>{Object.values(labels).map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>
              {rows.slice(first, first + BLOCKS_PER_PAGE).map(row => (
                <Fragment key={row.id}>
                  <tr>
                    <th scope="row">
                      <button type="button" className={styles.expand} aria-expanded={opened === row.id}
                        onClick={() => setOpened(opened === row.id ? null : row.id)}>
                        <ChevronIcon />{row.id}
                      </button>
                    </th>
                    <td className="c-muted">{row.issues.length > 0 ? <span className="t-mono">{row.issues.join(' · ')}</span> :
                      blockById.has(row.id) ? t('console.construction.noUpstreamIssue') : unrecorded}</td>
                    <td>{row.evidence ? t(row.evidence.historical ? 'console.construction.historicalDetection' : 'console.construction.inputCount', { count: row.evidence.count }) : unrecorded}</td>
                    <td>{row.evidence?.qualified === undefined || row.evidence.historical ? <span className="c-muted">{t('console.construction.coveragePending')}</span> :
                      <span className={styles.verdict} data-passed={row.evidence.qualified}>{t(row.evidence.qualified ? 'console.construction.covered' : 'console.construction.uncovered')}</span>}</td>
                    <td className={styles.number}>{row.commits.length > 0 ? groupedNumber(locale, row.commits.length) :
                      <span className="c-muted">{t('console.construction.annotationPending')}</span>}</td>
                  </tr>
                  {opened === row.id && <tr><td colSpan={5}><BlockCommits key={row.id} title={row.id} commits={row.commits} /></td></tr>}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConstructionPager page={page} pages={pages} onPage={next => { setPage(next); setOpened(null); }} />
      {shared.length > 0 && (
        <details className={styles.unmatched}>
          <summary className="t-label">{sharedTitle} · {groupedNumber(locale, shared.length)}</summary>
          <BlockCommits title={sharedTitle} commits={shared} />
        </details>
      )}
      {unmatched.length > 0 && (
        <details className={styles.unmatched}>
          <summary className="t-label">{unmatchedTitle} · {groupedNumber(locale, unmatched.length)}</summary>
          <BlockCommits title={unmatchedTitle} commits={unmatched} />
        </details>
      )}
    </section>
  );
}
