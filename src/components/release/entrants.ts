import type { Combination, EntrantKey, ReleaseExample } from '../../api/types';

/** Whether a release's entrant names this combination of the benchmark. */
export function isEntrant(key: EntrantKey, entrant: Combination): boolean {
  return key.modelId === entrant.model.id && key.harnessId === entrant.harness.id;
}

export function includesExample(entrants: EntrantKey[], example: ReleaseExample): boolean {
  return entrants.some(key => key.modelId === example.modelId && key.harnessId === example.harnessId);
}

/** The order comes from the release, independently of the lookup order. */
export function examplesInOrder(ids: string[], examples: ReleaseExample[]): ReleaseExample[] {
  const byId = new Map(examples.map(example => [example.id, example]));
  return ids.map(id => {
    const example = byId.get(id);
    if (!example) {
      throw new Error(`Missing release example ${id}`);
    }
    return example;
  });
}
