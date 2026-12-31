import { useState, type Dispatch } from 'react';
import { Modal } from '../../components/Modal';
import { seasonLabel } from '../../domain/season';
import type { GameState } from '../../domain/types';
import { uefaSuperTie, uefaSuperYears } from '../../domain/uefaSuper';
import type { Action } from '../../state/reducer';
import { TieCard } from '../cup/TieCard';

/** Кнопка з'являється, щойно відомі переможці ЛЧ та ЛЄ одного сезону. */
export function UefaSuperCup({ state, dispatch }: { state: GameState; dispatch: Dispatch<Action> }) {
  const [open, setOpen] = useState(false);
  const years = uefaSuperYears(state);
  if (!years.length) return null;
  const tie = uefaSuperTie(state, years[0])!;
  return (
    <>
      <button type="button" className="btn w-full !justify-start" onClick={() => setOpen(true)}>
        <span aria-hidden="true">🏆</span>
        <span className="flex-1 text-left">Суперкубок УЄФА {seasonLabel(years[0])}</span>
        <span className="text-xs font-normal text-slate-400">{tie.homeGoals === null ? 'не зіграно' : `${tie.homeGoals}:${tie.awayGoals}`}</span>
      </button>
      {open && (
        <Modal title="Суперкубок УЄФА" onClose={() => setOpen(false)}>
          <p className="text-xs text-slate-400">Переможець Ліги чемпіонів проти переможця Ліги Європи, нейтральне поле.</p>
          {years.map((year) => (
            <section key={year} aria-label={`Суперкубок ${seasonLabel(year)}`}>
              <p className="mb-1 text-xs text-slate-400">{seasonLabel(year)}</p>
              <TieCard
                tie={uefaSuperTie(state, year)!}
                onScore={(field, value) => dispatch({ type: 'uefaSuperScore', year, field, value })}
                onAuto={() => dispatch({ type: 'uefaSuperAuto', year })}
                onAutoPens={() => dispatch({ type: 'uefaSuperPens', year })}
                onClear={() => dispatch({ type: 'uefaSuperClear', year })}
              />
            </section>
          ))}
        </Modal>
      )}
    </>
  );
}
