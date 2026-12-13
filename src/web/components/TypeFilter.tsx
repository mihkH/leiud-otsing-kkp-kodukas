import type { FindingType } from '../api';
import { TYPE_LABELS, TYPE_ORDER } from '../labels';

interface Props {
  counts: Partial<Record<FindingType, number>>;
  selected: FindingType[];
  onChange: (types: FindingType[]) => void;
}

export function TypeFilter({ counts, selected, onChange }: Props) {
  const toggle = (t: FindingType) =>
    onChange(selected.includes(t) ? selected.filter((s) => s !== t) : [...selected, t]);

  return (
    <fieldset className="types">
      <legend>Tüüp</legend>
      {TYPE_ORDER.map((t) => (
        <label key={t} className={selected.includes(t) ? 'chip on' : 'chip'}>
          <input type="checkbox" checked={selected.includes(t)} onChange={() => toggle(t)} />
          {TYPE_LABELS[t]} <span className="count">{counts[t] ?? 0}</span>
        </label>
      ))}
    </fieldset>
  );
}
