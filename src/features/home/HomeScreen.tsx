import { useState, type Dispatch, type ReactNode } from 'react';
import type { Ask } from '../../components/ask';
import { nations } from '../../data';
import { countryTable, latestCountryYear } from '../../domain/countryRanking';
import { countryDone, reviewYear } from '../../domain/review';
import type { Action } from '../../state/reducer';
import { COUNTRIES } from '../../data/countries';
import { EVENTS } from '../../data/events';
import { UefaSuperCup } from './UefaSuperCup';
import { getLeague } from '../../data';
import { editionLabel, eventWinner, type EventDef } from '../../domain/event';
import { seasonLabel } from '../../domain/season';
import { countryStatus, cupStatus, eventStatus, leagueStatus, superCupStatus, type Status } from '../../domain/status';
import { EventIcon } from '../../components/EventIcon';
import { StatusDot } from '../../components/StatusDot';
import type { Category, CustomTournament, GameState } from '../../domain/types';
import { eventOf } from '../../state/events';

export type HomeMode = 'real' | 'custom';
export type CountryFilter = 'top' | 'all' | 'favorites';
export interface HomeSelection {
  mode: HomeMode;
  category: Category;
  filter?: CountryFilter;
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
  dispatch: Dispatch<Action>;
  ask: Ask;
  onReview: (year: number) => void;
  onCareer: () => void;
  onCalendar: () => void;
  /** Куди веде кнопка «Грати далі». */
  resume: { title: string; sub: string; run: () => void };
}

function Entry({ icon, name, status, hint, onClick }: { icon: string; name: string; status?: Status; hint?: string; onClick: () => void }) {
  return (
    <button type="button" className="btn min-h-12 w-full !justify-start !py-1.5 text-left" onClick={onClick}>
      <span className="w-7 text-center text-xl">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name}</span>
        {status && <StatusDot status={status} />}
        {hint && <span className="block truncate text-[11px] font-normal text-slate-400">{hint}</span>}
      </span>
      <span aria-hidden="true" className="text-slate-500">›</span>
    </button>
  );
}

/** Квадратна плитка: значок і короткий підпис. */
function Tile({ icon, label, note, disabled, onClick }: { icon: string; label: string; note?: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="btn min-w-0 flex-col !gap-0.5 !px-1 !py-2 text-center" disabled={disabled} onClick={onClick}>
      <span className="text-xl leading-none">{icon}</span>
      <span className="max-w-full truncate text-xs">{label}</span>
      {note}
    </button>
  );
}

const EURO_SHORT: Record<string, string> = { ucl: 'ЛЧ', uel: 'ЛЄ', uecl: 'ЛК' };

const flagOf = (name: string) => `${import.meta.env.BASE_URL}${nations.find((n) => n.name === name)!.flag}`;

export function HomeScreen({ state, selection, onSelect, onLeague, onCup, onEvent, onRankings, onCustom, onDelete, onCreate, dispatch, ask, onReview, onCareer, onCalendar, resume }: Props) {
  const [open, setOpen] = useState<string>('');
  const [query, setQuery] = useState('');
  const { mode, category, filter = 'all' } = selection;
  const customs = state.customs.filter((c) => c.category === category);

  const showCountries = mode === 'real' && category === 'clubs';
  const ranks = new Map(countryTable(state, latestCountryYear(state)).map((r) => [r.id, r.rank]));
  const needle = query.trim().toLowerCase();
  const isFavorite = (id: string) => state.favorites.includes(id);
  // Обрані — згори, далі за таблицею коефіцієнтів.
  const shown = COUNTRIES.filter((c) =>
    needle ? c.name.toLowerCase().includes(needle) : filter === 'all' || isFavorite(c.id) || (filter === 'top' && ranks.get(c.id)! <= 10),
  ).sort((a, b) => Number(isFavorite(b.id)) - Number(isFavorite(a.id)) || ranks.get(a.id)! - ranks.get(b.id)!);

  // Наступний єврокубковий сезон: коли зіграні всі три фінали й усі чемпіонати з кубками.
  const euro = EVENTS.filter((e) => e.kind === 'euro');
  const edition = eventOf(state, 'ucl').edition;
  const euroDone = euro.every((e) => eventOf(state, e.id).edition === edition && eventWinner(e, eventOf(state, e.id)));
  const pending = showCountries ? COUNTRIES.filter((c) => !countryDone(state, c, edition)) : [];
  const year = showCountries ? reviewYear(state) : null;

  const startEuroSeason = () =>
    ask(
      `Сформувати єврокубки ${seasonLabel(edition + 1)} за підсумками сезону? Дограні чемпіонати (крім обраних ★) перейдуть у наступний сезон.`,
      () => dispatch({ type: 'newEuropeanSeason' }),
    );
  const simulateAll = () =>
    ask('Дограти всі незіграні тури, кубки й суперкубки в усіх країнах, крім обраних ★? Уже введені рахунки не зміняться.', () => dispatch({ type: 'simulateAll' }));

  const eventEntry = (def: EventDef) => {
    const event = eventOf(state, def.id);
    return <Entry key={def.id} icon={def.icon} name={`${def.name} ${editionLabel(def, event.edition)}`} status={eventStatus(def, event)} onClick={() => onEvent(def.id)} />;
  };
  const done = COUNTRIES.length - pending.length;
  const toggle = 'segmented grid-cols-2 !border-0 !bg-transparent !p-0 [&>button]:!min-h-8';

  return (
    <div className="mx-auto max-w-md space-y-2 pt-1">
      <button type="button" className="btn btn-primary w-full !justify-start" onClick={resume.run}>
        <span aria-hidden="true">▶</span>
        <span className="min-w-0 flex-1 text-left leading-tight">
          <span className="block">Грати далі</span>
          <span className="block truncate text-xs font-normal opacity-80">
            {resume.title} · {resume.sub}
          </span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <div className="card grid grid-cols-2 gap-2 p-1">
        <div className={toggle} aria-label="Режим гри">
          <button type="button" aria-pressed={mode === 'real'} onClick={() => onSelect({ ...selection, mode: 'real' })}>
            Реальні
          </button>
          <button type="button" aria-pressed={mode === 'custom'} onClick={() => onSelect({ ...selection, mode: 'custom' })}>
            Свої
          </button>
        </div>
        <div className={toggle} aria-label="Тип команд">
          <button type="button" aria-pressed={category === 'clubs'} onClick={() => onSelect({ ...selection, category: 'clubs' })}>
            Клуби
          </button>
          <button type="button" aria-pressed={category === 'national'} onClick={() => onSelect({ ...selection, category: 'national' })}>
            Збірні
          </button>
        </div>
      </div>

      {mode === 'real' && (
        <button type="button" className="btn w-full !justify-start" onClick={onRankings}>
          <span>📊</span>
          <span className="flex-1 text-left">Рейтинги</span>
          <span aria-hidden="true" className="text-slate-500">›</span>
        </button>
      )}

      {mode === 'real' && category === 'clubs' && (
        <>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn min-w-0" onClick={onCareer}>
              <span>👔</span>
              <span className="truncate">Моя команда</span>
            </button>
            <button type="button" className="btn min-w-0" onClick={onCalendar}>
              <span>📅</span>
              <span className="truncate">Календар</span>
            </button>
          </div>

          <section className="grid grid-cols-3 gap-2" aria-label="Єврокубки">
            {euro.map((def) => {
              const event = eventOf(state, def.id);
              const status = eventStatus(def, event);
              return (
                <button key={def.id} type="button" aria-label={`${def.name} ${editionLabel(def, event.edition)}`} className="card flex min-w-0 flex-col items-center gap-0.5 px-1 py-2 text-center active:scale-[0.97]" onClick={() => onEvent(def.id)}>
                  <EventIcon id={def.id} icon={def.icon} size={36} />
                  <span className="text-sm font-bold">{EURO_SHORT[def.id]}</span>
                  <span className="max-w-full">
                    <StatusDot status={status} />
                  </span>
                </button>
              );
            })}
          </section>

          <UefaSuperCup state={state} dispatch={dispatch} />

          <section className="card space-y-2 p-2" aria-label="Швидкі дії">
            <div className="grid grid-cols-3 gap-2">
              <Tile icon="⚡" label="Симулювати" onClick={simulateAll} />
              <Tile icon="🔄" label="Новий сезон" disabled={!euroDone || pending.length > 0} onClick={startEuroSeason} />
              <Tile icon="🏆" label="Підсумки" disabled={year === null} onClick={() => year !== null && onReview(year)} />
            </div>
            <div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-label="Готовність сезону" aria-valuenow={done} aria-valuemin={0} aria-valuemax={COUNTRIES.length}>
                <div className="h-full bg-emerald-500" style={{ width: `${(done / COUNTRIES.length) * 100}%` }} />
              </div>
              <p className="mt-1 flex justify-between text-[11px] text-slate-400">
                <span>{done}/{COUNTRIES.length} ліг завершено</span>
                <span>Фінали єврокубків {euroDone ? '✓' : '…'}</span>
              </p>
            </div>
          </section>
        </>
      )}

      {showCountries && (
        <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-[5] -mx-3 space-y-1.5 bg-slate-950/95 px-3 py-1.5 backdrop-blur-md">
          <input className="field w-full" placeholder="Пошук країни" aria-label="Пошук країни" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="segmented grid-cols-3" aria-label="Фільтр країн">
            {(
              [
                ['top', 'Топ-10'],
                ['all', 'Усі країни'],
                ['favorites', '★ Обране'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => onSelect({ ...selection, filter: id })}>
                {label}
              </button>
            ))}
          </div>
          {shown.length === 0 && (
            <p className="card p-4 text-center text-sm text-slate-400">
              {filter === 'favorites' && !needle ? 'Натисніть ☆ біля країни, щоб закріпити її тут.' : 'Нічого не знайдено.'}
            </p>
          )}
        </div>
      )}

      {showCountries &&
        shown.map((country) => {
          const league = getLeague(country.leagueId);
          const season = state.seasons[country.leagueId];
          const startYear = season?.startYear ?? league.startYear;
          const expanded = open === country.leagueId;
          const favorite = state.favorites.includes(country.id);
          return (
            <section key={country.id} className="card p-2" aria-label={country.name}>
              <div className="flex items-center gap-1">
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : country.leagueId)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-1 text-left">
                <img src={flagOf(country.name)} alt="" width={28} height={21} loading="lazy" className="shrink-0 rounded-[2px] ring-1 ring-white/15" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{country.name}</span>
                  <span className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="shrink-0">{seasonLabel(startYear)}</span>
                    <StatusDot status={countryStatus(season, country.leagueId)} />
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  {expanded ? '▴' : '▾'}
                </span>
              </button>
              <button
                type="button"
                aria-pressed={favorite}
                aria-label={favorite ? `Прибрати ${country.name} з обраного` : `Додати ${country.name} в обране`}
                className={`icon-btn !size-11 text-xl ${favorite ? '!text-amber-300' : ''}`}
                onClick={() => dispatch({ type: 'toggleFavorite', countryId: country.id })}
              >
                {favorite ? '★' : '☆'}
              </button>
              </div>
              {expanded && (
                <ul className="fade-in mt-1 space-y-1.5">
                  <li>
                    <Entry icon="⚽" name={league.name} status={leagueStatus(season)} onClick={() => onLeague(league.id)} />
                  </li>
                  {country.cups.map((cup) => (
                    <li key={cup.id}>
                      <Entry icon="🏆" name={cup.name} status={cupStatus(season?.cups[cup.id])} onClick={() => onCup(league.id, cup.id)} />
                    </li>
                  ))}
                  {country.superCup && (
                    <li>
                      <Entry icon="🥇" name={country.superCup.name} status={superCupStatus(season, league.id)} onClick={() => onCup(league.id, 'super')} />
                    </li>
                  )}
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
                    hint={`${t.format === 'league' ? `Ліга · кіл: ${t.legs}` : `Плей-оф · матчів у парі: ${t.legs}`} · команд: ${t.teamIds.length}${t.includeInStats ? ' · 📈' : ''}`}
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
