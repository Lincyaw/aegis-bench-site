import { clsx } from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useScorecard, type BenchmarkSummary, type ScorecardOptions } from '../../../api/client';
import { combinationKey } from '../../../api/constraints';
import { TaskGroupSelect } from '../../../components/benchmark/TaskGroupSelect';
import { useBenchmarkLinks } from '../../../components/benchmark/links';
import { LEADERBOARD_BLOCKS } from '../../../components/leaderboard/blocks';
import { scorecardCsv } from '../../../components/leaderboard/metricValues';
import { combinationName } from '../../../components/result/presentation';
import type { LeaderboardQuery } from '../../../routes/site';
import { ScopeChip, Select, SmallPill } from '../../../ui/controls';
import { InfoHint } from '../../../ui/hint';
import { CloseIcon } from '../../../ui/icons';
import styles from './ScorecardBoard.module.css';

export function ScorecardBoard({ benchmark, options, query, choose, fixedDataset }: {
  benchmark: BenchmarkSummary; options: ScorecardOptions; query: LeaderboardQuery; choose: (next: Partial<LeaderboardQuery>) => void; fixedDataset?: boolean;
}) {
  const { t } = useTranslation();
  const { group, model, view, pin } = query;
  const links = useBenchmarkLinks(benchmark.id);
  const card = useScorecard(benchmark.id, view, model, group);
  const [highlight, setHighlight] = useState<string>();
  const pinned = card.entries.find(entry => combinationKey(entry.model.id, entry.harness.id) === pin);
  const name = pinned && combinationName(pinned.model, pinned.harness);
  const download = () => {
    const csv = scorecardCsv(card);
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.download = [benchmark.id, benchmark.version, group, view, model].filter(Boolean).join('-') + '.csv';
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div data-half={benchmark.stage.half}>
      <div className={styles.controls}>
        {links.entry === 'catalogue' && !fixedDataset && (
          <Select label={t('scorecard.dataset')} value={benchmark.id} choices={options.datasets.map(data => ({ value: data.id, label: data.version }))}
            onChange={bench => choose({ bench, group: undefined, pin: undefined })} />
        )}
        {options.filter && <TaskGroupSelect filter={options.filter} group={group} onChange={next => choose({ group: next })} />}
        {model && <ScopeChip name={card.scope?.name ?? model} to={links.leaderboard({ view, group })} />}
        {name && (
          <SmallPill aria-label={t('scorecard.unpin', { name })} className={styles.fixed} onClick={() => choose({ pin: undefined })}>
            <span>{t('scorecard.pinned', { name })}</span><CloseIcon />
          </SmallPill>
        )}
        <span className={clsx(styles.total, 't-micro c-muted')} role="status">
          {t('scorecard.entries', { total: card.entries.length })}
          <InfoHint label={t('leaderboard.title')}>
            <span>{t('scorecard.version', { version: options.version })}</span>
            <span>{t(`leaderboard.method.${view}`)}</span><span>{t('scorecard.guidance')}</span>
          </InfoHint>
        </span>
        <SmallPill onClick={download} disabled={!card.entries.length}>{t('scorecard.export')}</SmallPill>
      </div>
      {card.entries.length ? (
        <div className={styles.grid}>
          {card.blocks.map(block => {
            const Block = LEADERBOARD_BLOCKS[block.type];
            return (
              <Block key={block.metric} block={block} card={card} links={links} group={group}
                active={highlight ?? (pinned && pin)} pinned={pin} onHighlight={setHighlight} onPin={key => choose({ pin: key })} />
            );
          })}
        </div>
      ) : <p className="t-small c-muted">{t(model && view === 'harness' ? 'leaderboard.noBest' : 'leaderboard.noEntries')}</p>}
    </div>
  );
}
