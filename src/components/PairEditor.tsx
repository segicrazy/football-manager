import { useState } from 'react';
import { getTeam } from '../data';
import type { Match } from '../domain/types';
import { canPair } from '../state/reducer';
import { Modal } from './Modal';

interface Props {
  matches: Match[];
  currentRound: number;
  teamIds: string[];
  /** null — створюємо новий матч. */
  match: Match | null;
  onSave: (homeId: string, awayId: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

export function PairEditor({ matches, currentRound, teamIds, match, onSave, onDelete, onClose }: Props) {
  const [homeId, setHomeId] = useState(match?.homeId ?? '');
  const [awayId, setAwayId] = useState(match?.awayId ?? '');
  const round = match?.round ?? currentRound;

  const busy = new Set(
    matches.filter((m) => m.round === round && m.id !== match?.id).flatMap((m) => [m.homeId, m.awayId]),
  );
  const options = [...teamIds].map(getTeam).sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  const valid = homeId !== '' && awayId !== '' && canPair(matches, round, homeId, awayId, match?.id);
  const repeat = matches.find((m) => m.id !== match?.id && m.homeId === homeId && m.awayId === awayId);
  const losesScore =
    match !== null &&
    (match.homeGoals !== null || match.awayGoals !== null) &&
    !(
      (homeId === match.homeId && awayId === match.awayId) ||
      (homeId === match.awayId && awayId === match.homeId)
    );

  const select = (label: string, value: string, other: string, onChange: (id: string) => void) => (
    <label className="block space-y-1">
      <span className="text-sm text-slate-400">{label}</span>
      <select className="field w-full" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">— оберіть команду —</option>
        {options.map((t) => (
          <option key={t.id} value={t.id} disabled={busy.has(t.id) || t.id === other}>
            {t.name}
            {busy.has(t.id) ? ' (вже грає)' : ''}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Modal title={match ? 'Змінити пару' : `Новий матч · тур ${round}`} onClose={onClose}>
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

      {repeat && <p className="text-sm text-amber-300">Ця пара вже є в турі {repeat.round}.</p>}
      {losesScore && <p className="text-sm text-amber-300">Через зміну команд рахунок цього матчу буде стерто.</p>}

      <div className="flex gap-2">
        {match && (
          <button type="button" className="btn !text-rose-300" onClick={onDelete}>
            Видалити
          </button>
        )}
        <button type="button" className="btn btn-primary flex-1" disabled={!valid} onClick={() => onSave(homeId, awayId)}>
          Зберегти
        </button>
      </div>
    </Modal>
  );
}
