import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { getTeam } from '../data';
import { doubles, honours, type Double } from '../domain/honours';
import { seasonLabel } from '../domain/season';
import type { GameState } from '../domain/types';
import { Modal } from './Modal';
import { TeamCrest } from './TeamCrest';

const keyOf = (d: Double) => `${d.teamId}:${d.year}:${d.treble}`;

/** Окреме святкування, щойно команда зробила дубль чи требл. */
export function DoubleWatch({ state }: { state: GameState }) {
  const list = useMemo(() => doubles(honours(state)), [state.history, state.seasons, state.events, state.eventHistory, state.superCups]);
  const seen = useRef<Set<string> | null>(null);
  const [shown, setShown] = useState<Double | null>(null);

  useEffect(() => {
    const fresh = seen.current && list.find((d) => !seen.current!.has(keyOf(d)));
    seen.current = new Set([...(seen.current ?? []), ...list.map(keyOf)]);
    if (fresh) setShown(fresh);
  }, [list]);

  if (!shown) return null;
  const team = getTeam(shown.teamId);
  return (
    <Modal title={shown.treble ? 'Требл!' : 'Дубль!'} onClose={() => setShown(null)}>
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {Array.from({ length: 80 }, (_, i) => (
          <span key={i} className="confetti" style={{ left: `${(i * 29) % 100}%`, background: i % 3 ? '#f5c542' : team.colors[0], animationDelay: `${(i % 16) * 0.12}s`, animationDuration: `${2.4 + (i % 5) * 0.4}s` } as CSSProperties} />
        ))}
      </div>
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <span className="ball-in text-6xl">{shown.treble ? '🌟🌟🌟' : '✨✨'}</span>
        <TeamCrest team={team} size={112} />
        <p className="text-2xl font-bold">{team.name}</p>
        <p className="text-sm text-amber-300">
          {shown.treble ? 'Чемпіонат, кубок і єврокубок' : 'Чемпіонат і кубок'} · {seasonLabel(shown.year)}
        </p>
      </div>
      <button type="button" className="btn btn-primary w-full" onClick={() => setShown(null)}>
        Продовжити
      </button>
    </Modal>
  );
}
