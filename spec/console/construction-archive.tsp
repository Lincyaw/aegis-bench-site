import "./construction-live.tsp";

namespace AegisBench.Console;

enum TrafficVerdict {
  passed,
  failed,
}

model ArchivedConstructionCommit {
  /** Commits in one logical block, in order. */
  hashes: string[];
  fullHash?: string;
  title: string;
  author?: string;
  authoredAt?: utcDateTime;
  changedFiles?: int32;
}

model ConstructionDefectBlock {
  id: string;
  issues: string[];
  trafficGroupId: string;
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
  /** Classified on an earlier world revision, not evidence of coverage on this revision. */
  historical?: boolean;
  /** Classification recorded for this group by the replay analysis. */
  kind?: "regression" | "atomic" | "joint" | "inconsistent" | "anomalous";
  ...ConstructionTrafficInput;
  qualified?: boolean;
  inputs: ConstructionTrafficInput[];
}

model ArchivedConstructionVersion {
  id: string;
  label: string;
  /** Unspecified versions use their recorded labels in the main matrix. */
  kind?: ConstructionVersionKind | "restoreOnly";
}

model ConstructionTrialCount {
  completed: int32;
  total: int32;
}

/** Construction evidence from a recorded export. */
model ArchivedConstructionRecord {
  progress: ConstructionProgress;
  next?: ConstructionStage;
  trials?: ConstructionTrialCount;
  defects: int32;
  blocks?: int32;
  defectBlocks?: ConstructionDefectBlock[];
  commitAnnotations?: CommitAnnotations;
  languages: int32;
  commits: ArchivedConstructionCommit[];
  versions: ArchivedConstructionVersion[];
  traffic: ConstructionTrafficGroup[];
}
