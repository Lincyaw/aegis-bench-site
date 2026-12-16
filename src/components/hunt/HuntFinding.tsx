import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { RunHuntFinding } from '../../api/types';
import { useLocale } from '../../i18n/localeContext';
import { dateTimeOf } from '../../i18n/locales';
import { huntPath } from '../../routes/consoleAnalysis';
import { FactList, Tag } from '../../ui/content';
import content from '../../ui/content.module.css';
import { TextLink } from '../../ui/controls';
import styles from './Hunt.module.css';

export function HuntFinding({ benchmarkId, finding, onStep, onEvent }: {
  benchmarkId: string; finding: RunHuntFinding; onStep: (step: number) => void; onEvent: (index: number) => void;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { verdict, review, marked, facets } = finding;
  const steps = [...new Set(facets.flatMap(facet => facet.marks.map(mark => mark.step)))];
  return (
    <section className={clsx(content.panel, styles.finding)}>
      <header className={styles.huntHead}>
        <h2 className="t-heading">{finding.title}</h2>
        <Tag dashed={verdict === 'unread'}>{t(`console.analysis.verdict.${verdict}`)}</Tag>
      </header>
      <p className="t-small c-muted">{finding.need}</p>
      <FactList layout="rows" facts={[
        { label: t('console.analysis.provenance'), value: review
          ? t('console.analysis.reviewedBy', { account: review.account, at: dateTimeOf(locale, review.savedAt) })
          : verdict === 'unread' ? t('console.analysis.noDecision') : t('console.analysis.unknownReader') },
        { label: t('console.analysis.sampling'), value: marked ? t('console.analysis.source.marked') : t('console.analysis.randomSample') },
        { label: t('console.analysis.probeResult'), value: steps.length ? t('console.analysis.positions', { positions: steps.length }) : t('console.analysis.noMarks') },
        { label: t('console.analysis.basis'), value: review?.steps.length ? <div className={styles.huntHead}>
          {review.steps.map(step => <TextLink key={step} onClick={() => onStep(step)}>{t('console.analysis.step', { step })}</TextLink>)}
        </div> : verdict === 'unread' ? t('console.analysis.noDecision') : t('console.analysis.whole') },
      ]} />
      {finding.why && (review ? <p className="t-body">{finding.why}</p> : <details>
        <summary className="t-label">{t('console.analysis.why')}</summary>
        <p className="t-small">{finding.why}</p>
      </details>)}
      {finding.original && finding.original.verdict !== 'unread' && <details>
        <summary className="t-label">{t('console.analysis.original')} · {t(`console.analysis.verdict.${finding.original.verdict}`)}</summary>
        <p className="t-small">{finding.original.why}</p>
      </details>}
      {facets.map(facet => (
        <div key={facet.facetId} className={styles.findingFacet}>
          <span className={styles.facetHead}>
            <span className="t-label">{facet.name}</span>
            <Tag dashed={!facet.confirmed}>{t(`console.analysis.verdict.${facet.confirmed ? 'confirmed' : verdict === 'unread' ? 'unread' : 'cleared'}`)}</Tag>
          </span>
          <p className="t-small c-muted">{facet.definition}</p>
          {facet.marks.length > 0 && <ol className={styles.marks} aria-label={t('console.analysis.marks')}>
            {facet.marks.map(mark => (
              <li key={mark.step} className={styles.mark}>
                <TextLink className="t-micro" onClick={() => onStep(mark.step)}>{t('console.analysis.step', { step: mark.step })}</TextLink>
                <Tag>{mark.kind}</Tag>
                <span className={clsx(styles.excerpt, 't-small')}>{mark.tool && <span className="t-mono c-muted">{mark.tool} · </span>}{mark.excerpt}</span>
                {mark.at && <span className="t-mono c-faint">{dateTimeOf(locale, mark.at)}</span>}
                <div className={clsx(styles.markProbes, styles.huntHead, 't-micro c-muted')}>
                  {t('console.analysis.probes', { probes: mark.probes })}
                  <TextLink onClick={() => onEvent(mark.index)}>{t('console.analysis.event', { index: mark.index })}</TextLink>
                </div>
              </li>
            ))}
          </ol>}
        </div>
      ))}
      <div className={styles.huntHead}>
        <TextLink className="t-label" onClick={() => onStep(1)}>{t('console.analysis.full')}</TextLink>
        <TextLink className="t-label" to={huntPath(benchmarkId, finding.huntId, { tab: 'trials', source: marked ? 'marked' : 'random', verdict: 'all' })}>
          {t('console.analysis.sampleScope')}
        </TextLink>
      </div>
    </section>
  );
}
