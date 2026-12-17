import type { ScorecardOptions } from '../../api/types';
import { EVERY_CHOICE } from '../../routes/address';
import { Select } from '../../ui/controls';

export function TaskGroupSelect({ filter, group, onChange }: {
  filter: NonNullable<ScorecardOptions['filter']>; group?: string; onChange: (group?: string) => void;
}) {
  return (
    <Select
      label={filter.all} value={group ?? EVERY_CHOICE}
      choices={[{ value: EVERY_CHOICE, label: filter.all }, ...filter.values.map(({ id, name }) => ({ value: id, label: name }))]}
      onChange={value => onChange(value === EVERY_CHOICE ? undefined : value)}
    />
  );
}
