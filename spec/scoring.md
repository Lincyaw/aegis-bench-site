# 评分和排行榜配置

`benchmark.json` 里的 `scoring` 决定成绩，`blocks` 决定各页面使用的组件和顺序。两者可以分开使用。未配置时，主指标沿用计入运行的 `score` 算术平均，排行榜沿用分页表格。只加 `scoring` 就可以更换主指标的算法。添加 `blocks.leaderboard` 时还需声明它引用的指标。

## 配置示例

下面的片段适用于一个有两类任务的示例评测基准。每个任务在 `tasks.json` 写入 `dimensions`，如 `{"category":"a","case":"01"}`。两个类别的任务数量可以不同。保留已有的 `blocks` 字段，按需合入下面的配置。

```json
{
  "metric": {
    "name": {"zh-CN":"分类平均分","en":"Mean across categories"},
    "unit": "percent",
    "higherIsBetter": true
  },
  "scoring": {
    "version": "1",
    "series": "bench-example",
    "simulated": true,
    "primary": "quality",
    "filter": {
      "dimension": "category",
      "all": {"zh-CN":"全部分类","en":"All categories"},
      "values": {
        "a": {"zh-CN":"分类 A","en":"Category A"},
        "b": {"zh-CN":"分类 B","en":"Category B"}
      }
    },
    "aggregations": {
      "balanced": {"type":"hierarchicalMean","levels":["category","case"]}
    },
    "metrics": {
      "quality": {
        "name": {"zh-CN":"分类平均分","en":"Mean across categories"},
        "about": {"zh-CN":"同类案例等权，各分类等权。","en":"Equal weight per case, then per category."},
        "sampleLabel": {"zh-CN":"运行数","en":"Runs"},
        "source": "score",
        "aggregate": "balanced",
        "format": "percent",
        "maximum": 1
      },
      "output": {
        "name": {"zh-CN":"每次调用输出量","en":"Output per call"},
        "about": {"zh-CN":"总输出量除以总调用次数。","en":"Total output divided by total calls."},
        "sampleLabel": {"zh-CN":"有效运行数","en":"Metered runs"},
        "source": "outputTokens",
        "aggregate": {"type":"ratioOfSums","denominator":"callCount"},
        "format": "tokens"
      }
    }
  },
  "blocks": {
    "leaderboard": [
      {"type":"metricBars","metric":"quality","sort":"desc"},
      {"type":"metricTable","metric":"output","sort":"desc"}
    ],
    "comparison": ["reply","trajectory"],
    "runOutput": ["reply"]
  }
}
```

## 计算和发布

- 只汇总计入的运行。每个模型和框架组合分别计算，`primary` 作为排行榜、评测基准介绍和模型页共用的成绩，单位和方向与 `metric` 一致。任务通过率仍按通过次数统计。
- `source` 可以选取 `score`、`steps`、`cost`、`firstPlace`、`pairwiseScore`、`outputTokens`、`callCount`、`outputVariance`。也可以在 `runs.json` 记录额外的数值，例如 `"measurements":{"latency":120}`，用 `measurements.latency` 读取。配置只引用声明的字段和登记的方法。
- `placement` 记录受测方的 `rank` 和其他参与方的名次列表 `opponents`。第一名含并列。两两名次分逐一比较名次，胜、平、负分别记 1、0.5、0 后取平均。
- `callOutputs` 是受测方每次调用最终回包的完整输出量数组。缺少完整计量时省略该字段。输出量、次数和总体方差都按这组数计算。金额直接读取 `cost`，估算金额带 `costEstimated`。缺少计量时省略字段，真实的零值正常计入。
- `aggregate` 可引用 `aggregations` 中的名称，也可直接给出规则。`mean` 和 `sum` 分别求平均与总和。`hierarchicalMean` 按 `levels` 从外向内分组，从内向外逐层等权平均，只计有观测值的分组。`weightedMean` 用 `weight` 指定权重，`ratioOfSums` 用 `denominator` 指定分母。两者仅使用成对存在且权重或分母为正的记录。
- `format` 可选 `percent`、`points100`、`currency`、`tokens`、`number`。前两种格式在接口中使用比例，展示和 CSV 中乘以 100。排序使用原始数值。`maximum` 与原始数值同单位。缺少有效样本的指标没有值和名次，CSV 留空。
- `scoring.references` 可为柱状图添加独立参考值。每项包含 `modelId` 和按指标键填写的 `values`，单个分组的参考值另填在 `groups[分组编号]`。参考值无名次、样本数或运行链接。
- 数据集使用独立的目录、编号、`version` 和发布记录。同系列的目录共用 `scoring.series`，页面提供版本切换，每次只查询一个数据集。修改算法时更新 `scoring.version`。模拟数据显式设置 `simulated`。
- `GET /api/benchmarks/{benchmarkId}/scorecard` 支持 `view`、`group`、`model`，由 `Accept-Language` 选择语言。只展示当前发布版本的组合。按模型或框架查看时先按主指标选代表组合，再为各指标分别排名。模型筛选保留全榜名次。运行记录的任务列表也接受 `group`。
- `performance` 和 `decisions` 可用于 `runOutput` 和 `comparison`。将可公开的决策按序写入 `run.json` 的 `decisions`，每项含 `step`、`action`、`detail`。步骤号指向已有 ATIF 轨迹的智能体步骤。`replayUrl` 只填写允许公开的 HTTP 或 HTTPS 地址。私有题目、原始思考、凭据等信息须在生成公开数据前移除。

## 扩展位置

| 扩展 | 类型和登记表 |
| --- | --- |
| 单次运行的计分函数 | [MEASUREMENTS](../src/mocks/measurements.ts) |
| 聚合方法及参数 | [Aggregation](scoring.tsp) 和 [AGGREGATORS](../src/mocks/aggregation.ts) |
| 排行榜组件 | [LeaderboardBlockType](scoring.tsp) 和 [LEADERBOARD_BLOCKS](../src/components/leaderboard/blocks.ts) |
| 指标格式 | [MetricFormat](scoring.tsp) 和 [METRIC_FORMATS](../src/components/leaderboard/metricValues.ts) |
| 运行详情组件 | [RunOutputBlock](main.tsp) 和 [RUN_OUTPUT_BLOCKS](../src/components/run/blocks.ts) |
| 同题对照组件与图例 | [ComparisonBlock](comparison.tsp) 和 [COMPARISON_BLOCKS](../src/components/comparison/blocks.ts) |

新增类型时先改 TypeSpec，运行 `npm run gen`，按生成的类型补齐登记表。接入已有类型时只改数据配置，运行 `npm run check:data` 检查指标、分组、计量以及轨迹引用。
