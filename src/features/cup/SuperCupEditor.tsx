import { useState } from 'react';
import { Modal } from '../../components/Modal';
import type { Team, Tie } from '../../domain/types';

interface Props {
  tie: Tie | null;
  /** Команди країни. */
  options: Team[];
  manual: boolean;
  /** null — повернути автоматичну пару. */
  onSave: (pair: [string, string] | null) => void;
  onClose: () => void;
}

export function SuperCupEditor({ tie, options: list, manual, onSave, onClose }: Props) {
  const [homeId, setHomeId] = useState(tie?.homeId ?? '');
  const [awayId, setAwayId] = useState(tie?.awayId ?? '');
  const options = [...list].sort((a, b) => a.name.localeCompare(b.name, 'uk'));

  const select = (label: string, value: string, other: string, onChange: (id: string) => void) => (
    <label className="block space-y-1">
      <span className="text-sm text-slate-400">{label}</span>
      <select className="field w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— оберіть команду —</option>
        {options.map((t) => (
          <option key={t.id} value={t.id} disabled={t.id === other}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Modal title="Пара Суперкубка" onClose={onClose}>
      {select('Перша команда', homeId, awayId, setHomeId)}
      <button
        type="button"
        className="btn w-full"
        onClick={() => {
          setHomeId(awayId);
          setAwayId(homeId);
        }}
      >
        ⇅ Поміняти місцями
      </button>
      {select('Друга команда', awayId, homeId, setAwayId)}
      <p className="text-sm text-slate-400">Якщо змінити команди, рахунок матчу треба буде ввести заново.</p>
      <button type="button" className="btn btn-primary w-full" disabled={!homeId || !awayId} onClick={() => onSave([homeId, awayId])}>
        Зберегти
      </button>
      {manual && (
        <button type="button" className="btn w-full" onClick={() => onSave(null)}>
          ↺ Повернути автоматичну пару
        </button>
      )}
    </Modal>
  );
}
