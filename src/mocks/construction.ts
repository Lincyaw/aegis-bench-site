import type { ConstructionRecord, ConstructionTally } from '../api/types';

/** How many of a construction's versions and traffic classes are qualified and how many are not. */
export function constructionTallyOf({ versions, trafficClasses }: ConstructionRecord): ConstructionTally {
  const verdicts = [...versions, ...trafficClasses].map(item => item.qualified);
  const qualified = verdicts.filter(Boolean).length;
  return { qualified, unqualified: verdicts.length - qualified };
}
