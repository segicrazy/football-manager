import { useState, type CSSProperties } from 'react';
import { getTeam } from '../data';
import { Modal } from './Modal';
import { TeamCrest } from './TeamCrest';

/** Святкування, щойно переможець з'являється в цьому ж змаганні (а не вже був відомий). */
export function Celebration({ id, winner, title }: { id: string; winner: string | null; title: string }) {
  const [seen, setSeen] = useState({ id, winner });
  const [show, setShow] = useState(false);
  if (seen.id !== id || seen.winner !== winner) {
    setSeen({ id, winner });
    setShow(seen.id === id && seen.winner === null && winner !== null);
  }
  if (!show || !winner) return null;
  const team = getTeam(winner);

  return (
    <Modal title={title} onClose={() => setShow(false)}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 60 }, (_, i) => (
          <span
            key={i}
            className="confetti"
            style={{ left: `${(i * 37) % 100}%`, background: team.colors[i % 2], animationDelay: `${(i % 20) * 0.15}s`, animationDuration: `${2.6 + (i % 7) * 0.35}s` } as CSSProperties}
          />
        ))}
      </div>
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <span className="ball-in text-6xl">🏆</span>
        <TeamCrest team={team} size={112} />
        <p className="text-2xl font-bold">{team.name}</p>
        <p className="text-sm text-amber-300">Чемпіони!</p>
      </div>
      <button type="button" className="btn btn-primary w-full" onClick={() => setShow(false)}>
        Продовжити
      </button>
    </Modal>
  );
}
