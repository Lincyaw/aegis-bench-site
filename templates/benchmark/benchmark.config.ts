import type { BenchmarkConfig } from '@aegis-bench/site';

export default {
  // Name and summary default to the published benchmark.
  logo: 'mark.svg',
  navigation: ['home', 'runs', 'leaderboard'],
  hubUrl: {
    'zh-CN': 'https://profile.aoyangfang.top/aegis-bench-site/',
    en: 'https://profile.aoyangfang.top/aegis-bench-site/en/',
  },
} satisfies BenchmarkConfig;
