import { useTranslation } from 'react-i18next';
import { combinationKey } from '../../api/constraints';
import type { Combination, ConsoleBenchmark, EntrantKey, ReleaseContent, ReleaseExample } from '../../api/types';
import { LOCALES, LOCALE_NAMES } from '../../i18n/locales';
import { FactList, HintedHeading } from '../../ui/content';
import { ToggleChip } from '../../ui/controls';
import { ModelLabel } from '../model/ModelBadge';
import { combinationName } from '../result/presentation';
import { ExampleList } from './RunExamples';
import { isEntrant } from './entrants';
import styles from './ReleaseContent.module.css';

/** What a published release shows: the summary in each language, the ranked combinations and the example runs. */
export function ReleaseContentView({ benchmark, shown, examples }: { benchmark: ConsoleBenchmark; shown: ReleaseContent; examples: ReleaseExample[] }) {
  const { t } = useTranslation();
  return (
    <>
      <section className={styles.section}>
        <h2 className="t-heading">{t('console.release.summary')}</h2>
        <FactList layout="rows" facts={LOCALES.map(locale => ({ label: LOCALE_NAMES[locale], value: shown.summary[locale] }))} />
      </section>
      <section className={styles.section}>
        <h2 className="t-heading">{t('console.release.entrants')}</h2>
        <ul className={styles.entrants}>
          {benchmark.entrants.filter(entrant => shown.entrants.some(key => isEntrant(key, entrant))).map(({ model, harness }) => (
            <li key={combinationKey(model.id, harness.id)}><ModelLabel model={model} /><span className="t-small c-muted">{harness.name}</span></li>
          ))}
        </ul>
      </section>
      <section className={styles.section}>
        <HintedHeading rank="h2" className="t-heading" title={t('console.release.exampleRuns')} about={t('console.release.exampleRunsNote')} />
        <ExampleList benchmark={benchmark} examples={examples} />
      </section>
    </>
  );
}

/** Which of the benchmark's combinations the leaderboard ranks; the last one chosen cannot be dropped. */
export function EntrantChoice({ entrants, chosen, onChange }: { entrants: Combination[]; chosen: EntrantKey[]; onChange: (chosen: EntrantKey[]) => void }) {
  const { t } = useTranslation();
  return (
    <section className={styles.section}>
      <HintedHeading rank="h2" className="t-heading" title={t('console.release.entrants')} about={t('console.release.entrantsNote')} />
      <div className={styles.chips} role="group" aria-label={t('console.release.entrants')}>
        {entrants.map(entrant => {
          const pressed = chosen.some(key => isEntrant(key, entrant));
          return (
            <ToggleChip
              key={combinationKey(entrant.model.id, entrant.harness.id)} pressed={pressed} disabled={pressed && chosen.length === 1}
              onToggle={() => onChange(pressed ? chosen.filter(key => !isEntrant(key, entrant)) : [...chosen, { modelId: entrant.model.id, harnessId: entrant.harness.id }])}
            >
              {combinationName(entrant.model, entrant.harness)}
            </ToggleChip>
          );
        })}
      </div>
    </section>
  );
}
