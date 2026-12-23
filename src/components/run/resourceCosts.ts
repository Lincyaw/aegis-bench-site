import type { Locale, ResourceAxis } from '../../api/types';
import { formatSize } from '../task/files';

/** Use the same units for a single run, a comparison and a leaderboard mean. */
export function formatResource(locale: Locale, axis: ResourceAxis, value: number): string {
  if (axis === 'elapsedSeconds' || axis === 'agentSeconds') {
    return new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', maximumFractionDigits: 2 }).format(value / 60);
  }
  if (axis === 'totalBytes') {
    return formatSize(Math.round(value));
  }
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
}
