using AegisBench.Console;

namespace AegisBench {
  enum LeaderboardBlockType {
    metricBars,
    metricTable,
  }

  model LeaderboardBlock {
    type: LeaderboardBlockType;
    metric: string;
    sort: "asc" | "desc";
  }

  enum MetricFormat {
    percent,
    points100,
    number,
    currency,
    tokens,
  }

  model ScorecardOptions {
    /** Scoring rule version, independent of the dataset version and release. */
    version: string;
    datasets: {
      id: string;
      version: string;
    }[];
    filter?: {
      all: string;
      values: {
        id: string;
        name: string;
      }[];
    };
    simulated?: boolean;
  }

  model ScorecardMetric {
    ...LeaderboardBlock;
    name: string;
    about: string;
    sampleLabel: string;
    format: MetricFormat;
    /** Display domain, in the same units as the observations. */
    maximum?: float64;
  }

  model MetricResult {
    /** Both rank and value are absent when there is no eligible sample. */
    rank?: int32;
    value?: float64;
    eligible: int32;
    estimated?: int32;
    /** Sum of weights or denominators for weighted means and ratios. */
    weight?: float64;
  }

  model ScorecardEntry {
    ...Combination;
    completed: int32;
    results: Record<MetricResult>;
  }

  /** References have no rank, run records or sample counts. */
  model ScorecardReference {
    `model`: ModelRef;
    values: Record<float64>;
  }

  model Scorecard {
    dataset: string;
    scoringVersion: string;
    simulated: boolean;
    group?: string;
    /** Localized labels for the sample counts shown in any block. */
    completedLabel?: string;
    eligibleLabel?: string;
    primary: string;
    currency: Currency;
    expected: int32;
    ranked: int32;
    scope?: ModelRef;
    blocks: ScorecardMetric[];
    entries: ScorecardEntry[];
    references: ScorecardReference[];
  }

  model Placement {
    @minValue(1) rank: int32;
    @minItems(1) opponents: int32[];
  }

  model Decision {
    @minValue(1) step: int32;
    action: string;
    detail: string;
  }

  /** Only the public result. Call payloads and reasoning stay out of this model. */
  model Performance {
    rank: int32;
    participants: int32;
    tied: boolean;
    pairwiseScore: float64;
    calls?: int32;
    costEstimated?: boolean;
    replayUrl?: url;
  }

  namespace Data {
    /** Levels run from the outermost group to the innermost. */
    union Aggregation {
      mean: { type: "mean" },
      sum: { type: "sum" },
      hierarchicalMean: { type: "hierarchicalMean", @minItems(1) levels: string[] },
      weightedMean: { type: "weightedMean", weight: string },
      ratioOfSums: { type: "ratioOfSums", denominator: string },
    }

    model ScoringMetric {
      name: TextByLocale;
      about: TextByLocale;
      sampleLabel: TextByLocale;
      source: string;
      aggregate: Aggregation | string;
      format: MetricFormat;
      @minValueExclusive(0) maximum?: float64;
    }

    model ScoringConfig {
      @minLength(1) version: string;
      /** Benchmark directories in a series are independent datasets. */
      series?: string;
      simulated?: boolean;
      completedLabel?: TextByLocale;
      eligibleLabel?: TextByLocale;
      primary: string;
      metrics: Record<ScoringMetric>;
      aggregations?: Record<Aggregation>;
      filter?: {
        dimension: string;
        all: TextByLocale;
        values: Record<TextByLocale>;
      };
      references?: {
        modelId: string;
        values: Record<float64>;
        /** Per-group values are explicit. Absence never substitutes the global value. */
        groups?: Record<Record<float64>>;
      }[];
    }
  }
}
