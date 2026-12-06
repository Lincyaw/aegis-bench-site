import "@typespec/http";
import "./session.tsp";

using Http;

namespace AegisBench.Console;

enum ConstructionStage {
  build,
  verify,
  traffic,
  trials,
  inclusion,
}

enum ConstructionStatus {
  unrecorded,
  pending,
  active,
  passed,
  failed,
}

enum ConstructionCommitRole {
  business,
  defect,
  design,
  release,
}

enum TrafficVerdict {
  passed,
  failed,
}

model ConstructionCommit {
  /** Commits in one logical block, in order. */
  hashes: string[];
  title: string;
  role?: ConstructionCommitRole;
  issues: string[];
  detection?: string;
  covered?: boolean;
}

model ConstructionTrafficInput {
  label: string;
  count: int32;
  /** Keyed by version id. Absent entries have no recorded result. */
  results: Record<TrafficVerdict>;
}

model ConstructionTrafficGroup {
  id: string;
  source?: string;
  ...ConstructionTrafficInput;
  qualified?: boolean;
  inputs: ConstructionTrafficInput[];
}

model ConstructionVersion {
  id: string;
  label: string;
}

model ConstructionTrialCount {
  completed: int32;
  total: int32;
}

model ConstructionProgress {
  build: ConstructionStatus;
  verify: ConstructionStatus;
  traffic: ConstructionStatus;
  trials: ConstructionStatus;
  inclusion: ConstructionStatus;
}

model ConstructionRecord {
  progress: ConstructionProgress;
  next?: ConstructionStage;
  trials?: ConstructionTrialCount;
  defects: int32;
  blocks?: int32;
  languages: int32;
  commits: ConstructionCommit[];
  versions: ConstructionVersion[];
  traffic: ConstructionTrafficGroup[];
}

model TaskConstruction {
  task: TaskRef;
  construction?: ConstructionRecord;
}

@route("/console/benchmarks/{benchmarkId}/tasks/{taskId}/construction")
@useAuth(SessionCookie)
interface ConsoleConstruction {
  @get read(@path benchmarkId: string, @path taskId: string): TaskConstruction | SignInRequiredError | NotFoundError;
}
