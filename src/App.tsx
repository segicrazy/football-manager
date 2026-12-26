import { useState } from 'react';
import type { Ask, Choice } from './components/ask';
import { Modal } from './components/Modal';
import { StandingsTable } from './components/StandingsTable';
import { TeamModal } from './components/TeamModal';
import { getLeague, nameOf } from './data';
import { countryOf } from './data/countries';
import { customZones } from './domain/custom';
import { seasonLabel, seasonTable, superCupTie } from './domain/season';
import { computeStandings, teamForms } from './domain/standings';
import type { CustomTournament } from './domain/types';
import { CreateTournament } from './features/constructor/CreateTournament';
import { Bracket, CupScreen, type CupView } from './features/cup/CupScreen';
import { HistoryScreen } from './features/history/HistoryScreen';
import { HomeScreen, type HomeSelection } from './features/home/HomeScreen';
import { RoundPanel } from './features/league/RoundPanel';
import { Settings } from './features/settings/Settings';
import { StatsScreen, type StatsSelection } from './features/stats/StatsScreen';
import type { Loaded } from './state/save';
import { activeCustom, customRounds, strengthOf, totalRounds } from './state/reducer';
import { useGame } from './state/useGame';

type Tab = 'home' | 'matches' | 'table' | 'cup' | 'stats' | 'history';

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'home', icon: '🏠', label: 'Головна' },
  { id: 'matches', icon: '⚽', label: 'Матчі' },
  { id: 'table', icon: '📊', label: 'Таблиця' },
  { id: 'cup', icon: '🏆', label: 'Кубок' },
  { id: 'stats', icon: '📈', label: 'Статистика' },
  { id: 'history', icon: '📜', label: 'Історія' },
];

export default function App({ loaded }: { loaded: Loaded }) {
  const { state, season, dispatch, saveFailed } = useGame(loaded);
  const [tab, setTab] = useState<Tab>('home');
  const [cupView, setCupView] = useState<CupView>('');
  const [home, setHome] = useState<HomeSelection>({ mode: 'real', category: 'clubs' });
  const [creating, setCreating] = useState(false);
  const [teamId, setTeamId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [stats, setStats] = useState<StatsSelection>({ view: 'teams', a: '', b: '' });
  const [question, setQuestion] = useState<{ message: string; choices: Choice[] } | null>(null);
  const ask: Ask = (message, action) =>
    setQuestion({ message, choices: typeof action === 'function' ? [{ label: 'Так', run: action }] : action });

  // Матчі, Таблиця та Кубок показують відкритий турнір: країну або турнір конструктора.
  const custom = activeCustom(state);
  const league = getLeague(season.leagueId);
  const country = countryOf(league.id);
  const matches = custom ? custom.matches : season.matches;
  const rows = custom ? computeStandings(custom.teamIds, custom.matches, nameOf, 'goals') : seasonTable(league, season);
  const isCustomCup = custom?.format === 'cup';
  const forms = teamForms(matches);

  const matchTab = tab === 'matches' || tab === 'table';
  const leagueView = matchTab && !isCustomCup;
  const tournamentName = custom ? custom.name : league.name;
  const title =
    tab === 'home'
      ? 'Футбольний менеджер'
      : tab === 'stats'
        ? 'Команди'
        : tab === 'history'
          ? 'Історія'
          : tab === 'cup' && !custom
            ? `Кубки · ${country.name}`
            : tournamentName;
  const subtitle =
    tab === 'home' || tab === 'history' ? null : custom && tab !== 'stats' ? 'Конструктор' : `Сезон ${seasonLabel(season.startYear)}`;

  const go = (next: Tab) => {
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  const openCustom = (t: CustomTournament) => {
    dispatch({ type: 'openCustom', id: t.id });
    go(t.format === 'cup' ? 'cup' : 'matches');
  };

  const removeCustom = (t: CustomTournament) =>
    ask(`Видалити турнір «${t.name}» разом з усіма результатами? Це не можна скасувати.`, () =>
      dispatch({ type: 'deleteCustom', id: t.id }),
    );

  const wrongFormat = (text: string, label: string, target: Tab) => (
    <div className="card mx-auto max-w-md space-y-3 p-6 text-center text-slate-400">
      <p>{text}</p>
      <button type="button" className="btn btn-primary w-full" onClick={() => go(target)}>
        {label}
      </button>
    </div>
  );

  const teamModal = () => {
    if (!teamId) return null;
    // Зі статистики відкривається команда реальної ліги — тоді показуємо країну, а не конструктор.
    const own = custom && tab !== 'stats' && custom.teamIds.includes(teamId) ? custom : null;
    const realRows = own || custom ? seasonTable(league, season) : rows;
    const ownCups = own?.cup ? [{ name: own.name, cup: own.cup }] : [];
    const { superCup } = country;
    const countryCups = [
      ...country.cups.map((def) => ({ name: def.tab, cup: season.cups[def.id] })),
      ...(superCup.format === 'four' ? [{ name: 'Суперкубок', cup: season.cups[superCup.id] }] : []),
    ];
    return (
      <TeamModal
        key={teamId}
        teamId={teamId}
        matches={own ? own.matches : season.matches}
        cups={own ? ownCups : countryCups}
        rows={own ? (own.format === 'cup' ? [] : rows) : realRows}
        superCup={own ? null : superCupTie(season, realRows)}
        strength={strengthOf(state, teamId)}
        onStrength={(value) => dispatch({ type: 'setStrength', teamId, value })}
        onFullStats={
          own && !own.includeInStats
            ? undefined
            : () => {
                setStats({ view: 'h2h', a: teamId, b: stats.b === teamId ? '' : stats.b });
                setTeamId(null);
                go('stats');
              }
        }
        onClose={() => setTeamId(null)}
      />
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-6">
      <header className="sticky top-0 z-10 -mx-3 flex items-center justify-between gap-3 border-b border-slate-800/60 bg-slate-950/85 px-3 pt-[calc(0.375rem+env(safe-area-inset-top))] pb-1.5 backdrop-blur-md">
        <div className="min-w-0">
          <h1 className="truncate text-base leading-tight font-extrabold">{title}</h1>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>

        {/* Широкий екран: навігація вгорі; матчі й таблиця — на одній сторінці. */}
        <nav className="hidden gap-1 lg:flex">
          {[
            { id: 'home' as const, label: 'Головна', active: tab === 'home' },
            { id: 'matches' as const, label: 'Матчі', active: matchTab },
            { id: 'cup' as const, label: 'Кубок', active: tab === 'cup' },
            { id: 'stats' as const, label: 'Статистика', active: tab === 'stats' },
            { id: 'history' as const, label: 'Історія', active: tab === 'history' },
          ].map((item) => (
            <button key={item.id} type="button" onClick={() => go(item.id)} aria-current={item.active ? 'page' : undefined} className={`btn ${item.active ? 'btn-primary' : ''}`}>
              {item.label}
            </button>
          ))}
        </nav>

        <button type="button" className="btn size-11 shrink-0 !p-0 text-xl" onClick={() => setSettingsOpen(true)} aria-label="Налаштування">
          ⚙
        </button>
      </header>

      {saveFailed && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-950 p-3 text-sm text-rose-200">
          Не вдається зберегти прогрес у браузері. Зробіть експорт сейву в налаштуваннях.
        </p>
      )}

      {/* key за турніром: внутрішній стан екранів не переноситься між турнірами. */}
      <main key={`${state.activeCustomId ?? season.leagueId}:${leagueView ? 'league' : tab}`} className="fade-in pt-2">
        {custom && (matchTab || tab === 'cup') && (
          <label className="card mx-auto mb-2 flex min-h-11 max-w-md cursor-pointer items-center gap-3 px-3 text-sm">
            <input
              type="checkbox"
              className="size-5 accent-emerald-500"
              checked={custom.includeInStats}
              onChange={(e) => dispatch({ type: 'setCustomStats', id: custom.id, value: e.target.checked })}
            />
            Враховувати в загальній статистиці
          </label>
        )}
        {tab === 'home' && (
          <HomeScreen
            state={state}
            selection={home}
            onSelect={setHome}
            onLeague={(leagueId) => {
              dispatch({ type: 'openCountry', leagueId });
              go('matches');
            }}
            onCup={(leagueId, view) => {
              dispatch({ type: 'openCountry', leagueId });
              setCupView(view);
              go('cup');
            }}
            onCustom={openCustom}
            onDelete={removeCustom}
            onCreate={() => setCreating(true)}
          />
        )}
        {matchTab && isCustomCup && wrongFormat('Це турнір на виліт: тут немає турів і таблиці.', 'Відкрити сітку', 'cup')}
        {leagueView && (
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
            <div className={tab === 'matches' ? 'fade-in' : 'hidden lg:block'}>
              <RoundPanel
                teamIds={custom ? custom.teamIds : league.teamIds}
                matches={matches}
                currentRound={custom ? custom.currentRound : season.currentRound}
                rounds={custom ? customRounds(custom) : totalRounds(season)}
                dispatch={dispatch}
                ask={ask}
              />
            </div>
            <div className={`min-w-0 ${tab === 'table' ? 'fade-in' : 'hidden lg:block'}`}>
              <StandingsTable
                rows={rows}
                zones={custom ? customZones(custom) : league.zones}
                formOf={(id) => forms.get(id) ?? []}
                onTeam={setTeamId}
              />
            </div>
          </div>
        )}
        {tab === 'cup' &&
          (custom ? (
            custom.cup ? (
              <div className="space-y-3">
                <Bracket cup={custom.cup} cupId={custom.id} name={custom.name} dispatch={dispatch} ask={ask} />
                <button
                  type="button"
                  className="btn mx-auto flex w-full max-w-md !text-rose-300"
                  onClick={() => ask('Почати турнір заново? Жереб і всі рахунки буде стерто.', () => dispatch({ type: 'resetCustom' }))}
                >
                  ↻ Почати турнір заново
                </button>
              </div>
            ) : (
              wrongFormat('Це ліга: кубкової сітки тут немає.', 'Відкрити матчі', 'matches')
            )
          ) : (
            <CupScreen view={cupView} onView={setCupView} league={league} season={season} rows={rows} dispatch={dispatch} ask={ask} />
          ))}
        {tab === 'stats' && <StatsScreen state={state} selection={stats} onSelect={setStats} onTeam={setTeamId} />}
        {tab === 'history' && <HistoryScreen history={state.history} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t border-slate-800 bg-slate-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {TABS.map(({ id, icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => go(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={`flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${tab === id ? 'text-emerald-400' : 'text-slate-400'}`}
          >
            <span className={`rounded-full px-2.5 text-xl transition-colors ${tab === id ? 'bg-emerald-500/20' : ''}`}>{icon}</span>
            {label}
          </button>
        ))}
      </nav>

      {teamModal()}

      {creating && (
        <CreateTournament
          category={home.category}
          onClose={() => setCreating(false)}
          onCreate={(draft) => {
            dispatch({ type: 'createCustom', draft });
            setCreating(false);
            setHome({ mode: 'custom', category: draft.category });
            go(draft.format === 'cup' ? 'cup' : 'matches');
          }}
        />
      )}

      {settingsOpen && <Settings indexed={loaded.indexed} state={state} dispatch={dispatch} ask={ask} onClose={() => setSettingsOpen(false)} />}

      {question && (
        <Modal title="Підтвердження" onClose={() => setQuestion(null)}>
          <p>{question.message}</p>
          <div className="grid gap-2">
            {question.choices.map((choice) => (
              <button
                key={choice.label}
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  choice.run();
                  setQuestion(null);
                }}
              >
                {choice.label}
              </button>
            ))}
            <button type="button" className="btn" onClick={() => setQuestion(null)}>
              Скасувати
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
