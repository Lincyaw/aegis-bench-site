import type { TFunction } from 'i18next';
import type { ConstructionCell, ConstructionGroup, ConstructionRecord, ConstructionTrafficClass, ConstructionVersion } from '../../api/types';

/** The group a version comes from: the block it leaves unfixed, the release or the reference fix. */
export function groupOfVersion(record: ConstructionRecord, version: ConstructionVersion): ConstructionGroup {
  const kind = version.kind === 'onlyBlock' ? 'block' : version.kind;
  const group = record.groups.find(item => version.kind === 'onlyBlock' ? item.id === version.block : item.kind === kind);
  if (!group) {
    throw new Error(`construction version ${version.id} has no group`);
  }
  return group;
}

/** A version's name, shared by its row and every place that names it: the block's code, the release or the reference fix. */
export function versionName(t: TFunction, record: ConstructionRecord, version: ConstructionVersion): string {
  switch (version.kind) {
    case 'onlyBlock': {
      const { code } = groupOfVersion(record, version);
      if (code === undefined) {
        throw new Error(`block of construction version ${version.id} has no code`);
      }
      return code;
    }
    case 'release': return t('console.construction.release');
    case 'fix': return t('traffic.fix');
  }
}

/** A group's name on its card: the block's code, or what the group is in the trunk. */
export function groupName(t: TFunction, group: ConstructionGroup): string {
  switch (group.kind) {
    case 'block': {
      if (group.code === undefined) {
        throw new Error(`defect block ${group.id} has no code`);
      }
      return group.code;
    }
    case 'baseline': return t('console.construction.baseline');
    case 'release': return t('console.construction.release');
    case 'fix': return t('traffic.fix');
  }
}

/** A traffic class's name in a column head: the block it aims at, the symptom, or nothing for pass-to-pass traffic, which its mark names. */
export function trafficCode(t: TFunction, trafficClass: Pick<ConstructionTrafficClass, 'code' | 'visibleToAgent'>): string {
  return trafficClass.code ?? (trafficClass.visibleToAgent ? t('traffic.symptom') : '');
}

export function cellOf(record: ConstructionRecord, version: string, trafficClass: string): ConstructionCell {
  const cell = record.cells.find(item => item.version === version && item.trafficClass === trafficClass);
  if (!cell) {
    throw new Error(`construction has no result of traffic ${trafficClass} on version ${version}`);
  }
  return cell;
}

export function commitCount(record: ConstructionRecord): number {
  return record.groups.reduce((sum, group) => sum + group.commits.length, 0);
}
