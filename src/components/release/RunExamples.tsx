import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ConsoleBenchmark, ReleaseExample } from '../../api/types';
import { LocaleLink } from '../../i18n/LocaleRouting';
import { consoleRunPath } from '../../routes/consoleRuns';
import { combinationName } from '../result/presentation';
import { OutcomeDot } from '../run/Outcome';
import { isEntrant } from './entrants';
import styles from './ReleaseContent.module.css';

export function ExampleIdentity({ benchmark, example }: { benchmark: ConsoleBenchmark; example: ReleaseExample }) {
  const { t } = useTranslation();
  const entry = benchmark.entrants.find(entrant => isEntrant(example, entrant));
  return (
    <div className={styles.identity}>
      <span className="t-label">{example.task.title} · {example.task.id}</span>
      <span className="t-small c-muted">
        {entry ? combinationName(entry.model, entry.harness) : `${example.modelId} · ${example.harnessId}`} · {t('console.runs.attempt', { attempt: example.attempt })}
        <OutcomeDot outcome={example.outcome} /> {t(`runs.outcome.${example.outcome}`)}
      </span>
      <span className="t-mono c-faint">{example.id} · {example.batch}</span>
    </div>
  );
}

/** Editor, published release and final confirmation share the same ordering and identity. */
export function ExampleList({ benchmark, examples, actions }: {
  benchmark: ConsoleBenchmark; examples: ReleaseExample[]; actions?: (example: ReleaseExample, index: number) => ReactNode;
}) {
  const { t } = useTranslation();
  if (!examples.length) {
    return <p className="t-small c-muted">{t('console.release.noExamples')}</p>;
  }
  return (
    <ol className={styles.exampleRuns}>
      {examples.map((example, index) => (
        <li key={example.id} tabIndex={actions ? -1 : undefined}>
          <span className="t-numeric c-muted">{index + 1}</span>
          <ExampleIdentity benchmark={benchmark} example={example} />
          <div className={styles.buttons}>
            <LocaleLink className="t-small" to={consoleRunPath(benchmark.id, example.id)} target="_blank" rel="noreferrer">
              {t('console.release.record')}<span className="visually-hidden"> · {example.id}</span>
            </LocaleLink>
            {actions?.(example, index)}
          </div>
        </li>
      ))}
    </ol>
  );
}
