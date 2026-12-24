import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { getTeam } from '../../data';
import { ROUND_NAMES, roundPool } from '../../domain/cup';
import type { Cup } from '../../domain/types';

interface Props {
  cup: Cup;
  round: number;
  slot: number;
  teamIds: string[];
  onSave: (homeId: string | null, awayId: string | null) => void;
  onClose: () => void;
}

export function TieEditor({ cup, round, slot, teamIds, onSave, onClose }: Props) {
  const tie = cup.rounds[round][slot];
  const [homeId, setHomeId] = useState(tie.homeId ?? '');
  const [awayId, setAwayId] = useState(tie.awayId ?? '');
  const options = roundPool(cup, round, teamIds)
    .map(getTeam)
    .sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  const placed = new Map(
    cup.rounds[round].flatMap((t, i) => (i === slot ? [] : [t.homeId, t.awayId].map((id) => [id, i + 1] as const))),
  );

  const select = (label: string, value: string, other: string, onChange: (id: string) => void) => (
    <label className="block space-y-1">
      <span className="text-sm text-slate-400">{label}</span>
      <select className="field w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— порожньо —</option>
        {options.map((t) => (
          <option key={t.id} value={t.id} disabled={t.id === other}>
            {t.name}
            {placed.has(t.id) ? ` (пара ${placed.get(t.id)})` : ''}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Modal title={`${ROUND_NAMES[round]} · пара ${slot + 1}`} onClose={onClose}>
      {options.length === 0 && <p className="text-amber-300">Спершу визначте переможців попереднього раунду.</p>}
      {select('Господарі', homeId, awayId, setHomeId)}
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
      {select('Гості', awayId, homeId, setAwayId)}
      <p className="text-sm text-slate-400">
        Команда з іншої пари поміняється з тією, яку замінює. Рахунок змінених пар буде стерто.
      </p>
      <button type="button" className="btn btn-primary w-full" onClick={() => onSave(homeId || null, awayId || null)}>
        Зберегти
      </button>
    </Modal>
  );
}
