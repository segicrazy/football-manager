import { useState, type ReactNode } from 'react';
import { COUNTRIES } from '../../data/countries';
import { EVENTS } from '../../data/events';
import { getLeague, getTeam } from '../../data';
import { editionLabel, eventWinner, isStageDone, type EventDef } from '../../domain/event';
import { firstUnfinishedRound, seasonLabel } from '../../domain/season';
import type { Category, CustomTournament, GameState } from '../../domain/types';
import { eventOf } from '../../state/events';
import { totalRounds } from '../../state/reducer';

export type HomeMode = 'real' | 'custom';
export interface HomeSelection {
  mode: HomeMode;
  category: Category;
}

interface Props {
  state: GameState;
  selection: HomeSelection;
  onSelect: (selection: HomeSelection) => void;
  onLeague: (leagueId: string) => void;
  onCup: (leagueId: string, view: string) => void;
  onEvent: (eventId: string) => void;
  onRankings: () => void;
  onCustom: (tournament: CustomTournament) => void;
  onDelete: (tournament: CustomTournament) => void;
  onCreate: () => void;
}

function Flag({ colors, vertical }: { colors: string[]; vertical?: boolean }) {
  return (
    <span aria-hidden="true" className={`flex h-4 w-6 shrink-0 overflow-hidden rounded-sm ${vertical ? '' : 'flex-col'}`}>
      {colors.map((color, i) => (
        <span key={i} className="flex-1" style={{ background: color }} />
      ))}
    </span>
  );
}

function Entry({ icon, name, hint, badge, onClick }: { icon: string; name: string; hint?: string; badge?: ReactNode; onClick?: () => void }) {
  return (
    <button type="button" className="btn min-h-14 w-full !justify-start text-left" onClick={onClick} disabled={!onClick}>
      <span className="w-8 text-center text-2xl">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block break-words">{name}</span>
        {hint && <span className="block text-xs font-normal text-slate-400">{hint}</span>}
        {badge}
      </span>
      <span aria-hidden="true" className="text-slate-500">
        ›
      </span>
    </button>
  );
}

export function HomeScreen({ state, selection, onSelect, onLeague, onCup, onEvent, onRankings, onCustom, onDelete, onCreate }: Props) {
  const [open, setOpen] = useState<string>(state.activeLeagueId);
  const { mode, category } = selection;
  const customs = state.customs.filter((c) => c.category === category);

  const eventEntry = (def: EventDef) => {
    const event = eventOf(state, def.id);
    const winner = eventWinner(def, event);
    const active = def.stages.findLast((s) => event.stages[s.id] && !isStageDone(event.stages[s.id]));
    const progress = winner ? `🏆 ${getTeam(winner).name}` : active ? active.name : Object.keys(event.stages).length ? 'Триває' : def.format;
    return <Entry key={def.id} icon={def.icon} name={`${def.name} ${editionLabel(def, event.edition)}`} hint={progress} onClick={() => onEvent(def.id)} />;
  };

  return (
    <div className="mx-auto max-w-md space-y-3 pt-1">
      <div className="segmented grid-cols-2" aria-label="Режим гри">
        <button type="button" aria-pressed={mode === 'real'} onClick={() => onSelect({ ...selection, mode: 'real' })}>
          Реальні
        </button>
        <button type="button" aria-pressed={mode === 'custom'} onClick={() => onSelect({ ...selection, mode: 'custom' })}>
          Конструктор
        </button>
      </div>
      <div className="segmented grid-cols-2" aria-label="Тип команд">
        <button type="button" aria-pressed={category === 'clubs'} onClick={() => onSelect({ ...selection, category: 'clubs' })}>
          Клуби
        </button>
        <button type="button" aria-pressed={category === 'national'} onClick={() => onSelect({ ...selection, category: 'national' })}>
          Збірні
        </button>
      </div>

      {mode === 'real' && (
        <Entry
          icon="📊"
          name="Рейтинги"
          hint={category === 'clubs' ? 'Коефіцієнти УЄФА (клуби) і рейтинг ФІФА' : 'Рейтинг ФІФА (збірні) і коефіцієнти УЄФА'}
          onClick={onRankings}
        />
      )}

      {mode === 'real' && category === 'clubs' && (
        <section className="card space-y-1.5 p-2" aria-label="Єврокубки">
          <h2 className="px-1 pt-1 font-bold">Єврокубки</h2>
          {EVENTS.filter((e) => e.kind === 'euro').map(eventEntry)}
        </section>
      )}

      {mode === 'real' && category === 'clubs' &&
        COUNTRIES.map((country) => {
          const league = getLeague(country.leagueId);
          const season = state.seasons[country.leagueId];
          const startYear = season?.startYear ?? league.startYear;
          const round = season ? firstUnfinishedRound(league.teamIds.length, season.matches, totalRounds(season)) : 1;
          const expanded = open === country.leagueId;
          return (
            <section key={country.id} className="card p-2" aria-label={country.name}>
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : country.leagueId)} className="flex min-h-12 w-full items-center gap-3 px-1 text-left">
                <Flag colors={country.flag} vertical={country.verticalFlag} />
                <span className="flex-1">
                  <span className="block font-bold">{country.name}</span>
                  <span className="block text-xs text-slate-400">Сезон {seasonLabel(startYear)}</span>
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  {expanded ? '▴' : '▾'}
                </span>
              </button>
              {expanded && (
                <ul className="fade-in mt-1 space-y-1.5">
                  <li>
                    <Entry icon="⚽" name={league.name} hint={`Тур ${round}`} onClick={() => onLeague(league.id)} />
                  </li>
                  {country.cups.map((cup) => (
                    <li key={cup.id}>
                      <Entry icon="🏆" name={cup.name} onClick={() => onCup(league.id, cup.id)} />
                    </li>
                  ))}
                  <li>
                    <Entry icon="🥇" name={country.superCup.name} onClick={() => onCup(league.id, 'super')} />
                  </li>
                </ul>
              )}
            </section>
          );
        })}

      {mode === 'real' && category === 'national' && (
        <section className="card space-y-1.5 p-2" aria-label="Турніри збірних">
          {EVENTS.filter((e) => e.kind === 'national').map(eventEntry)}
        </section>
      )}

      {mode === 'custom' && (
        <>
          <button type="button" className="btn btn-primary min-h-14 w-full text-base" onClick={onCreate}>
            ＋ Створити турнір
          </button>
          {customs.length === 0 && (
            <p className="card p-6 text-center text-slate-400">Тут з'являться ваші турніри. Створіть перший.</p>
          )}
          <ul className="space-y-1.5">
            {customs.map((t) => (
              <li key={t.id} className="flex gap-1.5">
                <div className="min-w-0 flex-1">
                  <Entry
                    icon={t.format === 'league' ? '⚽' : '🏆'}
                    name={t.name}
                    hint={`${t.format === 'league' ? `Ліга · кіл: ${t.legs}` : `Плей-оф · матчів у парі: ${t.legs}`} · команд: ${t.teamIds.length}`}
                    badge={
                      <span className={`mt-0.5 inline-block rounded-md px-1.5 text-[11px] font-semibold ${t.includeInStats ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700/60 text-slate-400'}`}>
                        {t.includeInStats ? '📈 У статистиці' : 'Ізольований'}
                      </span>
                    }
                    onClick={() => onCustom(t)}
                  />
                </div>
                <button type="button" className="btn w-12 !p-0 !text-rose-300" aria-label={`Видалити турнір ${t.name}`} onClick={() => onDelete(t)}>
                  🗑
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
