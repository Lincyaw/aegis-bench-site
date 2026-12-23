import { useConsoleGradingEvidence } from '../../../api/consoleClient';
import type { ConsoleRunDetail } from '../../../api/types';
import { RunTrafficTab as SharedRunTrafficTab } from '../../../components/run/RunTrafficTab';
import type { ConsoleRunView } from '../../../routes/consoleRuns';

export function RunTrafficTab(props: {
  run: ConsoleRunDetail; view: ConsoleRunView; onView: (view: Partial<ConsoleRunView>) => void;
  filePath: (path: string) => string; constructionPath: (group: string) => string;
}) {
  const { run } = props;
  const evidence = useConsoleGradingEvidence(run.hasGradingEvidence ? run.id : undefined);
  return <SharedRunTrafficTab key={run.id} {...props} evidence={evidence} />;
}
