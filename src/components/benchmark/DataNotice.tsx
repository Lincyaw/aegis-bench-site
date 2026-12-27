import { useTranslation } from 'react-i18next';
import type { BenchmarkSummary } from '../../api/types';

/** Provenance travels with the records, including when demo and measured benchmarks share a site. */
export function DataNotice({ benchmark }: { benchmark: BenchmarkSummary }) {
  const { t } = useTranslation();
  if (benchmark.scorecard?.simulated) {
    return <span className="t-micro c-muted">{t('scorecard.simulated')}</span>;
  }
  return benchmark.demo && <span className="t-micro c-faint" title={t('site.footnote')}>{t('site.demo')}</span>;
}
