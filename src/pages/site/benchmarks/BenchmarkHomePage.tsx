import { useCurrentBenchmark } from '../../../articles/benchmarkContext';
import { DOCUMENTS, benchmarkDocumentPath, benchmarkLandingPath } from '../../../articles/library';
import { Presentation } from '../../../articles/presentationBlock';
import { useLocale } from '../../../i18n/localeContext';
import { BenchmarkLanding } from './BenchmarkLanding';

/** With no custom landing document, the existing introduction remains available in its own navigation. */
export function BenchmarkHomePage() {
  const benchmark = useCurrentBenchmark();
  const locale = useLocale();
  const landing = benchmarkLandingPath(benchmark.id, locale);
  const path = landing ?? benchmarkDocumentPath(benchmark.id, locale);
  return <BenchmarkLanding Content={DOCUMENTS[path]} introduction={!landing} blocks={{ Presentation }} />;
}
