import { useEffect, useState } from 'react';
import { getTeam } from '../data';
import { prefs } from '../state/prefs';
import { Modal } from './Modal';
import { TeamCrest } from './TeamCrest';

export interface DrawnBall {
  box: string;
  teamId: string;
}

/** Урочисте жеребкування: кулі відкриваються по одній, будь-коли можна пропустити. */
export function DrawCeremony({ title, balls, onClose }: { title: string; balls: DrawnBall[]; onClose: () => void }) {
  const [shown, setShown] = useState(0);
  const done = shown >= balls.length;
  // Без анімацій жереб одразу видно в таблицях: урочистість не потрібна.
  const skip = prefs().noAnimations;
  useEffect(() => {
    if (skip) onClose();
  }, [skip, onClose]);
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setShown((n) => n + 1), balls.length > 32 ? 300 : 550);
    return () => clearTimeout(timer);
  }, [shown, done, balls.length]);
  const boxes = [...new Set(balls.map((b) => b.box))];
  const last = balls[shown - 1];

  if (skip) return null;
  return (
    <Modal title={title} onClose={onClose}>
      <div className="sticky top-0 z-[1] flex h-20 flex-col items-center justify-center gap-1 rounded-xl bg-slate-800" aria-live="polite">
        {last ? (
          <div key={shown} className="ball-in flex flex-col items-center gap-1">
            <TeamCrest team={getTeam(last.teamId)} size={36} />
            <span className="text-sm font-bold">
              {getTeam(last.teamId).name} → {last.box}
            </span>
          </div>
        ) : (
          <span className="ball-in grid size-11 place-items-center rounded-full bg-emerald-700 text-xl">?</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {boxes.map((box) => (
          <section key={box} className={`card p-2 ${boxes.length === 1 ? 'col-span-2' : ''}`}>
            <h3 className="mb-1 text-[11px] font-bold text-slate-400 uppercase">{box}</h3>
            <ul className="space-y-1">
              {balls.map((b, i) =>
                b.box !== box ? null : (
                  <li key={b.teamId} className="flex h-6 items-center gap-1.5 text-xs">
                    {i < shown ? (
                      <>
                        <TeamCrest team={getTeam(b.teamId)} size={18} />
                        <span className="truncate">{getTeam(b.teamId).name}</span>
                      </>
                    ) : (
                      <span className="size-4 rounded-full border border-dashed border-slate-600" />
                    )}
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
      <button type="button" className="btn btn-primary sticky bottom-0 w-full" onClick={done ? onClose : () => setShown(balls.length)}>
        {done ? 'Продовжити' : 'Пропустити ⏭'}
      </button>
    </Modal>
  );
}
