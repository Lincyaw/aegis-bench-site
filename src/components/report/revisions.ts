import { localeValues } from '../../api/schema';
import type { Locale, ReportCheckScope, ReportDraft, ReportSelections, ReportSources, Settings } from '../../api/types';

/** The saved revision the member started from and the unsaved documents beside it. */
export interface ReportWork {
  base: ReportDraft;
  sources: ReportSources;
  selections: ReportSelections;
}

export function workOf(base: ReportDraft): ReportWork {
  return { base, sources: base.sources, selections: base.selections };
}

/** Keep citations when only prose changes, and numbers when the claims and their evidence stay intact. */
function evidenceOf(source: string) {
  const citations = source.match(/<Run(?:Number|Card)\b[^>]*>|\[[^\]]*\]\([^)]*\/runs\/[^)]*\)/g) ?? [];
  const numbers = source.match(/[-+]?\d[\d,.]*%?/g) ?? [];
  return { citations: JSON.stringify(citations), numbers: JSON.stringify(numbers) };
}

function stillApplies(scope: ReportCheckScope, before: ReturnType<typeof evidenceOf>, after: ReturnType<typeof evidenceOf>): boolean {
  return scope !== 'document' && before.citations === after.citations && (scope === 'citations' || before.numbers === after.numbers);
}

export function revise(work: ReportWork, language: Locale, source: string, rules: Settings['publication']): ReportWork {
  if (source === work.sources[language]) {
    return work;
  }
  const before = evidenceOf(work.sources[language]);
  const after = evidenceOf(source);
  const kept = work.selections[language].filter(check => stillApplies(rules.checkScopes?.[check] ?? 'document', before, after));
  return {
    base: work.base, sources: { ...work.sources, [language]: source },
    selections: { ...work.selections, [language]: kept },
  };
}

export function changedIn(work: ReportWork, language: Locale): boolean {
  return work.sources[language] !== work.base.sources[language]
    || JSON.stringify(work.selections[language]) !== JSON.stringify(work.base.selections[language]);
}

/** Start from the latest saved version and take only the explicitly chosen local languages. */
export function mergeWork(work: ReportWork, latest: ReportDraft, keep: Locale[]): ReportWork {
  const result = { base: latest, sources: { ...latest.sources }, selections: { ...latest.selections } };
  for (const language of localeValues) {
    if (keep.includes(language)) {
      result.sources[language] = work.sources[language];
      result.selections[language] = work.selections[language];
    }
  }
  return result;
}
