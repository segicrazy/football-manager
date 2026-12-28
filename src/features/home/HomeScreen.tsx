import { useState, type Dispatch, type ReactNode } from 'react';
import type { Ask } from '../../components/ask';
import { nations } from '../../data';
import { countryTable, latestCountryYear } from '../../domain/countryRanking';
import { countryDone, reviewYear } from '../../domain/review';
import type { Action } from '../../state/reducer';
import { COUNTRIES } from '../../data/countries';
import { EVENTS } from '../../data/events';
import { getLeague, getTeam } from '../../data';
import { editionLabel, eventWinner, isStageDone, type EventDef } from '../../domain/event';
import { firstUnfinishedRound, seasonLabel } from '../../domain/season';
import type { Category, CustomTournament, GameState } from '../../domain/types';
import { eventOf } from '../../state/events';
import { totalRounds } from '../../state/reducer';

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

const flagOf = (name: string) => `${import.meta.env.BASE_URL}${nations.find((n) => n.name === name)!.flag}`;

export function HomeScreen({ state, selection, onSelect, onLeague, onCup, onEvent, onRankings, onCustom, onDelete, onCreate, dispatch, ask, onReview }: Props) {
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
          <button type="button" className="btn btn-primary w-full" disabled={!euroDone || pending.length > 0} onClick={startEuroSeason}>
            🔄 Сформувати новий сезон єврокубків
          </button>
          {(!euroDone || pending.length > 0) && (
            <p className="px-1 text-center text-xs text-slate-400">
              Стане доступно, коли зіграно три фінали{euroDone ? ' ✓' : ''} та чемпіонати й кубки всіх країн: готово {COUNTRIES.length - pending.length} з {COUNTRIES.length}.
              {pending.length > 0 && pending.length <= 5 && ` Лишились: ${pending.map((c) => c.name).join(', ')}.`}
            </p>
          )}
          <button type="button" className="btn w-full" onClick={simulateAll}>
            ⏩ Симулювати всі незіграні тури
          </button>
          {year !== null && (
            <button type="button" className="btn w-full !text-amber-300" onClick={() => onReview(year)}>
              📜 Підсумки сезону {seasonLabel(year)}
            </button>
          )}
        </section>
      )}

      {showCountries && (
        <div className="space-y-2">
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
          const round = season ? firstUnfinishedRound(season?.teamIds.length ?? league.teamIds.length, season.matches, totalRounds(season)) : 1;
          const expanded = open === country.leagueId;
          const favorite = state.favorites.includes(country.id);
          return (
            <section key={country.id} className="card p-2" aria-label={country.name}>
              <div className="flex items-center gap-1">
              <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? '' : country.leagueId)} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 px-1 text-left">
                <img src={flagOf(country.name)} alt="" width={28} height={21} loading="lazy" className="shrink-0 rounded-[2px] ring-1 ring-white/15" />
                <span className="flex-1">
                  <span className="block font-bold">{country.name}</span>
                  <span className="block text-xs text-slate-400">Сезон {seasonLabel(startYear)}</span>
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
                    <Entry icon="⚽" name={league.name} hint={`Тур ${round}`} onClick={() => onLeague(league.id)} />
                  </li>
                  {country.cups.map((cup) => (
                    <li key={cup.id}>
                      <Entry icon="🏆" name={cup.name} onClick={() => onCup(league.id, cup.id)} />
                    </li>
                  ))}
                  {country.superCup && (
                    <li>
                      <Entry icon="🥇" name={country.superCup.name} onClick={() => onCup(league.id, 'super')} />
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
