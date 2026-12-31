import { teamStory } from './state/timeline';
import { useBack } from './components/useBack';
import { useEffect, useMemo, useState } from 'react';
import type { Ask, Choice } from './components/ask';
import { Modal } from './components/Modal';
import { TeamModal, teamGames } from './components/TeamModal';
import { getLeague, getTeam, nameOf } from './data';
import { countryOf } from './data/countries';
import { eventDef } from './data/events';
import { customZones } from './domain/custom';
import { editionLabel, eventWinner } from './domain/event';
import { roundDate, shortDate } from './domain/calendar';
import { fifaRanking, uefaRanking } from './domain/ratings';
import { seasonLabel, seasonLeague, seasonTable, isLeagueComplete } from './domain/season';
import { computeStandings, teamForm } from './domain/standings';
import { computeTeamStats, derbyTotals, recentGames, teamHistory } from './domain/stats';
import type { CustomTournament, Match } from './domain/types';
import { CreateTournament } from './features/constructor/CreateTournament';
import { Bracket, CupScreen, type CupView } from './features/cup/CupScreen';
import { EventScreen } from './features/event/EventScreen';
import { HistoryScreen } from './features/history/HistoryScreen';
import { HomeScreen, type HomeSelection } from './features/home/HomeScreen';
import { RoundPanel } from './features/league/RoundPanel';
import { breakdown } from './domain/breakdown';
import { chances } from './domain/chances';
import { SeasonReviewModal } from './features/review/SeasonReview';
import { LeagueTable } from './features/league/LeagueTable';
import { DoubleWatch } from './components/DoubleWatch';
import { CalendarScreen } from './features/calendar/CalendarScreen';
import { CareerScreen } from './features/career/CareerScreen';
import { Celebration } from './components/Celebration';
import { records, type RecordEntry } from './domain/records';
import { shareImage } from './share';
import { LeaguePicker } from './components/LeaguePicker';
import { Keypad } from './components/Keypad';
import { EventIcon } from './components/EventIcon';
import { TournamentMenu } from './components/TournamentMenu';
import { SearchModal } from './features/search/SearchModal';
import { trophies } from './domain/review';
import { SeasonEnd } from './features/league/SeasonEnd';
import { RankingsScreen, type RankingView } from './features/rankings/RankingsScreen';
import { Settings } from './features/settings/Settings';
import { StatsScreen, type StatsSelection } from './features/stats/StatsScreen';
import type { Loaded } from './state/save';
import { prefs } from './state/prefs';
import { activeCustom, customRounds, strengthOf, totalRounds } from './state/reducer';
import { eventOf } from './state/events';
import { useGame } from './state/useGame';

/** Рейтинги й турніри збірних/єврокубки відкриваються з Головної, у нижній навігації їх немає. */
type Tab = 'home' | 'matches' | 'table' | 'cup' | 'stats' | 'history' | 'rankings' | 'event' | 'calendar' | 'career';

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'home', icon: '🏠', label: 'Головна' },
  { id: 'matches', icon: '⚽', label: 'Матчі' },
  { id: 'table', icon: '📊', label: 'Таблиця' },
  { id: 'cup', icon: '🏆', label: 'Кубок' },
  { id: 'stats', icon: '📈', label: 'Статистика' },
  { id: 'history', icon: '📜', label: 'Історія' },
];

export default function App({ loaded }: { loaded: Loaded }) {
  const { state, season, dispatch, saveFailed, undoLabel, revert, dismissUndo } = useGame(loaded);
  const [tab, setTab] = useState<Tab>(() => (prefs().start === 'calendar' ? 'calendar' : prefs().start === 'league' ? 'table' : 'home'));
  const [eventId, setEventId] = useState('world-cup');
  const [rankingView, setRankingView] = useState<RankingView>('fifa');
  const [cupView, setCupView] = useState<CupView>('');
  const [home, setHome] = useState<HomeSelection>({ mode: 'real', category: 'clubs' });
  const [creating, setCreating] = useState(false);
  const [teamId, setTeamId] = useState<string | null>(null);
  /** «Матчі» чи «Таблиця» відкритого єврокубка; n росте з кожним натисканням панелі. */
  const [euroView, setEuroView] = useState({ table: false, n: 0 });
  /** Чи обрано лігу або турнір; повернення на Головну скидає вибір. */
  const [picked, setPicked] = useState(() => prefs().start === 'league');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [reviewing, setReviewing] = useState<number | null>(null);
  const [stats, setStats] = useState<StatsSelection>({ view: 'teams', a: '', b: '' });
  const [question, setQuestion] = useState<{ message: string; choices: Choice[] } | null>(null);
  const ask: Ask = (message, action) =>
    setQuestion({ message, choices: typeof action === 'function' ? [{ label: 'Так', run: action }] : action });

  // Матчі, Таблиця та Кубок показують відкритий турнір: країну або турнір конструктора.
  const custom = activeCustom(state);
  const league = seasonLeague(season);
  const country = countryOf(league.id);
  const matches = custom ? custom.matches : season.matches;
  const rows = custom ? computeStandings(custom.teamIds, custom.matches, nameOf, 'goals') : seasonTable(league, season);
  const isCustomCup = custom?.format === 'cup';

  // Турніри збірних, єврокубки й рейтинги — розділи Головної.
  const navTab = tab === 'event' || tab === 'rankings' || tab === 'calendar' || tab === 'career' ? 'home' : tab;
  const matchTab = tab === 'matches' || tab === 'table';
  const leagueView = matchTab && !isCustomCup;
  const tournamentName = custom ? custom.name : league.name;
  const title =
    tab === 'calendar'
      ? 'Календар'
      : tab === 'career'
        ? 'Моя команда'
        : tab === 'home'
      ? 'Футбольний менеджер'
      : tab === 'stats'
        ? 'Команди'
        : tab === 'history'
          ? 'Історія'
          : tab === 'rankings'
            ? 'Рейтинги'
            : tab === 'event'
              ? eventDef(eventId).name
              : tab === 'cup' && !custom
            ? `Кубки · ${country.name}`
            : tournamentName;
  const subtitle =
    tab === 'home' || tab === 'history' || tab === 'rankings' || tab === 'calendar' || tab === 'career'
      ? null
      : tab === 'event'
        ? `Розіграш ${editionLabel(eventDef(eventId), eventOf(state, eventId).edition)}`
        : custom && tab !== 'stats' ? 'Конструктор' : `Сезон ${seasonLabel(season.startYear)}`;

  /** fromNav — перехід панеллю навігації: він сам лігу не обирає. */
  // Останній відкритий турнір: з нього продовжує кнопка «Грати далі».
  useEffect(() => {
    const place = tab === 'event' ? `event:${eventId}` : picked ? (state.activeCustomId ? `custom:${state.activeCustomId}` : `league:${state.activeLeagueId}`) : null;
    if (place) localStorage.setItem('lastPlace', place);
  }, [tab, eventId, picked, state.activeCustomId, state.activeLeagueId]);

  const resume = (): { title: string; sub: string; run: () => void } => {
    const [kind, id] = (localStorage.getItem('lastPlace') ?? `league:${state.activeLeagueId}`).split(':');
    if (kind === 'event' && !eventWinner(eventDef(id), eventOf(state, id))) {
      return {
        title: eventDef(id).name,
        sub: editionLabel(eventDef(id), eventOf(state, id).edition),
        run: () => {
          setEventId(id);
          go('event');
        },
      };
    }
    const own = kind === 'custom' ? state.customs.find((c) => c.id === id) : undefined;
    const next = own?.matches.find((m) => m.homeGoals === null || m.awayGoals === null);
    if (own && next) return { title: own.name, sub: `Тур ${next.round}`, run: () => openCustom(own) };
    const lastLeague = kind === 'league' ? state.seasons[id] : undefined;
    const current = lastLeague ?? season;
    const open = current.matches.filter((m) => m.homeGoals === null || m.awayGoals === null);
    if (current.matches.length === 0 || open.length > 0) {
      const round = open.length ? Math.min(...open.map((m) => m.round)) : 1;
      return {
        title: getLeague(current.leagueId).name,
        sub: current.matches.length ? `Тур ${round} · ${shortDate(roundDate(current.startYear, round, totalRounds(current)))}` : 'Скласти календар',
        run: () => {
          dispatch({ type: 'openCountry', leagueId: current.leagueId });
          if (current.matches.length) dispatch({ type: 'setRound', round });
          go('matches');
        },
      };
    }
    return { title: 'Календар', sub: `${getLeague(current.leagueId).name} зіграна — що далі`, run: () => go('calendar') };
  };

  const go = (next: Tab, fromNav = false) => {
    setTab(next);
    setEuroView({ table: false, n: 0 });
    if (next === 'home') setPicked(false);
    else if (!fromNav && (next === 'matches' || next === 'table' || next === 'cup')) setPicked(true);
    document.getElementById('scroller')?.scrollTo({ top: 0 });
  };

  // У єврокубку «Матчі» й «Таблиця» панелі стосуються його самого, як у лізі — ліги.
  const inEuro = tab === 'event' && eventDef(eventId).kind === 'euro';
  const euroTab = inEuro ? (euroView.table ? 'table' : 'matches') : null;
  const openEuroView = (id: 'matches' | 'table') => {
    setEuroView((v) => ({ table: id === 'table', n: v.n + 1 }));
    document.getElementById('scroller')?.scrollTo({ top: 0 });
  };

  // Жест «назад» з будь-якого розділу веде на Головну, а не закриває застосунок.
  useBack(tab !== 'home', () => go('home'));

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

  /** Місце команди після кожного туру, де вже є результати. */
  const positionHistory = (id: string, list: Match[]) => {
    const scored = list.filter((m) => m.homeGoals !== null && m.awayGoals !== null);
    const ids = [...new Set(list.flatMap((m) => [m.homeId, m.awayId]))];
    if (!ids.includes(id)) return undefined;
    const last = Math.max(0, ...scored.filter((m) => m.homeId === id || m.awayId === id).map((m) => m.round));
    return Array.from({ length: last }, (_, r) => computeStandings(ids, scored.filter((m) => m.round <= r + 1)).findIndex((row) => row.teamId === id) + 1);
  };

  const book = useMemo(() => records(state), [state.seasons, state.history, state.events, state.eventHistory, state.customs]);
  const [seenBook, setSeenBook] = useState(book);
  const [broken, setBroken] = useState<RecordEntry | null>(null);
  if (seenBook !== book) {
    setSeenBook(book);
    // Сповіщаємо лише про побитий рекорд, а не про перший.
    const next = book.find((r) => {
      const old = seenBook.find((o) => o.id === r.id);
      return old && r.value > old.value;
    });
    if (next) setBroken(next);
  }
  useEffect(() => {
    if (!broken) return;
    const timer = setTimeout(() => setBroken(null), 3000);
    return () => clearTimeout(timer);
  }, [broken]);

  const teamModal = () => {
    if (!teamId) return null;
    const team = getTeam(teamId);
    const isNation = team.confederation !== undefined;
    // Зі статистики чи рейтингів відкривається команда реальної ліги — тоді показуємо країну, а не конструктор.
    const own = custom && (matchTab || tab === 'cup') && custom.teamIds.includes(teamId) ? custom : null;
    const home = Object.values(state.seasons).find((x) => x.teamIds.includes(teamId));
    const history = teamHistory(state, teamId);
    // Власний турнір, не врахований у статистиці, показує лише свої матчі.
    const isolated = own !== null && !own.includeInStats;
    const games = isolated
      ? teamGames(teamId, { matches: own.matches, cups: own.cup ? [{ name: own.name, cup: own.cup }] : [], superCup: null })
      : [...history].reverse().map((g, i) => {
          const domestic = g.competition === 'league' || g.competition === 'cup' || g.competition === 'supercup';
          const real = domestic && g.tournamentId in state.seasons;
          const label = real && g.competition === 'league' ? `${getLeague(g.tournamentId).name} · тур ${g.round}` : [real ? countryOf(g.tournamentId).name : null, g.stage ?? (g.competition === 'supercup' ? 'Суперкубок' : '')].filter(Boolean).join(' · ');
          const pens = g.homePens !== null && g.awayPens !== null ? ` (пен. ${g.homePens}:${g.awayPens})` : '';
          return { key: String(i), stage: `${label} · ${seasonLabel(g.startYear)}`, homeId: g.homeId, awayId: g.awayId, score: `${g.homeGoals} : ${g.awayGoals}${pens}` };
        });
    const totals = computeTeamStats(state, [teamId], { competition: 'all', season: 'all' }).get(teamId)!;
    const table = own ? (own.format === 'cup' ? [] : rows) : home ? seasonTable(seasonLeague(home), home) : [];
    const tableName = own ? own.name : home ? `${getLeague(home.leagueId).name} · ${seasonLabel(home.startYear)}` : '';

    const ranked = own && !team.country && !isNation ? undefined : (isNation ? fifaRanking(state) : uefaRanking(state)).find((r) => r.teamId === teamId);
    return (
      <TeamModal
        key={teamId}
        teamId={teamId}
        games={games}
        totals={totals}
        lines={isolated ? [] : breakdown(history, teamId)}
        derby={derbyTotals(history, teamId)}
        tableName={tableName}
        rows={table}
        recent={recentGames(state, teamId)}
        localForm={isolated ? teamForm(teamId, own.matches) : undefined}
        positions={own ? positionHistory(teamId, own.matches) : home ? positionHistory(teamId, home.matches) : undefined}
        ratings={[
          ...state.history.flatMap((h) => (h.ratings?.[teamId] ? [{ label: seasonLabel(h.startYear), value: h.ratings[teamId] }] : [])),
          { label: 'зараз', value: strengthOf(state, teamId) },
        ]}
        ranking={
          ranked && {
            label: isNation ? 'Рейтинг ФІФА' : 'Рейтинг УЄФА',
            rank: ranked.rank,
            points: ranked.points.toLocaleString('uk', { maximumFractionDigits: 3 }),
            move: ranked.move,
          }
        }
        trophies={trophies(state, teamId)}
        odds={
          !own && home && home.matches.some((m) => m.homeGoals === null) && table.some((r) => r.played)
            ? () => chances({ rows: table, matches: home.matches, rounds: totalRounds(home), zones: getLeague(home.leagueId).zones }, (id) => strengthOf(state, id), 1000).find((c) => c.teamId === teamId)!
            : undefined
        }
        places={[
          ...state.history.flatMap((h) => {
            const at = h.table.findIndex((r) => r.teamId === teamId);
            return at >= 0 && h.leagueComplete ? [{ label: seasonLabel(h.startYear), value: at + 1 }] : [];
          }),
          ...(home && isLeagueComplete(seasonLeague(home), home) ? [{ label: seasonLabel(home.startYear), value: seasonTable(seasonLeague(home), home).findIndex((r) => r.teamId === teamId) + 1 }] : []),
        ]}
        story={() => teamStory(state, teamId)}
        strength={strengthOf(state, teamId)}
        onStrength={(value) => dispatch({ type: 'setStrength', teamId, value })}
        onFullStats={
          isolated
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
    <>
      <div id="scroller" className="fixed inset-0 overflow-x-hidden overflow-y-auto overscroll-contain">
      <div className="mx-auto max-w-6xl px-3 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-6">
      <header className="sticky top-0 z-10 -mx-3 flex items-center justify-between gap-3 border-b border-slate-800/60 bg-slate-950/85 px-3 pt-[calc(0.375rem+env(safe-area-inset-top))] pb-1.5 backdrop-blur-md">
        <div className="min-w-0">
          <h1 className="flex min-w-0 items-center gap-1.5 text-sm leading-tight font-extrabold sm:text-base">
            {tab === 'event' && <EventIcon id={eventId} icon={eventDef(eventId).icon} size={22} />}
            {(matchTab || tab === 'cup') && !picked ? (
              <span className="truncate">Оберіть турнір</span>
            ) : matchTab || tab === 'cup' || tab === 'event' ? (
              <TournamentMenu
                onExit={tab === 'event' ? undefined : () => setPicked(false)}
                title={title}
                favorites={state.favorites}
                current={tab === 'event' ? eventId : custom ? null : league.id}
                onLeague={(leagueId) => {
                  dispatch({ type: 'openCountry', leagueId });
                  go(tab === 'event' ? 'matches' : tab);
                }}
                onEvent={(id) => {
                  setEventId(id);
                  go('event');
                }}
              />
            ) : (
              <span className="truncate">{title}</span>
            )}
          </h1>
          {subtitle && !((matchTab || tab === 'cup') && !picked) && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>

        {/* Широкий екран: навігація вгорі; матчі й таблиця — на одній сторінці. */}
        <nav className="hidden gap-1 lg:flex">
          {[
            { id: 'home' as const, label: 'Головна', active: navTab === 'home' },
            { id: 'matches' as const, label: 'Матчі', active: matchTab },
            { id: 'cup' as const, label: 'Кубок', active: tab === 'cup' },
            { id: 'stats' as const, label: 'Статистика', active: tab === 'stats' },
            { id: 'history' as const, label: 'Історія', active: tab === 'history' },
          ].map((item) => (
            <button key={item.id} type="button" onClick={() => (inEuro && item.id === 'matches' ? openEuroView('matches') : go(item.id, true))} aria-current={item.active ? 'page' : undefined} className={`btn ${item.active ? 'btn-primary' : ''}`}>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex shrink-0 gap-1">
          <button type="button" className="btn size-11 !p-0 text-xl" onClick={() => setSearching(true)} aria-label="Пошук" title="Пошук">
            🔍
          </button>
          <button
            type="button"
            className={`btn size-11 !p-0 text-xl ${tab === 'rankings' ? 'btn-primary' : ''}`}
            onClick={() => go('rankings')}
            aria-label="Рейтинги"
            title="Рейтинги"
          >
            🏅
          </button>
          <button type="button" className="btn size-11 !p-0 text-xl" onClick={() => setSettingsOpen(true)} aria-label="Налаштування">
            ⚙
          </button>
        </div>
      </header>

      {saveFailed && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-950 p-3 text-sm text-rose-200">
          Не вдається зберегти прогрес у браузері. Експортуйте дані в налаштуваннях.
        </p>
      )}

      {/* key за турніром: внутрішній стан екранів не переноситься між турнірами. */}
      <main key={`${tab === 'event' ? eventId : (state.activeCustomId ?? season.leagueId)}:${leagueView ? 'league' : tab}`} className="fade-in pt-2">
        {(matchTab || tab === 'cup') && !picked && (
          <LeaguePicker
            favorites={state.favorites}
            onLeague={(leagueId) => {
              dispatch({ type: 'openCountry', leagueId });
              go(tab);
            }}
            onEvent={(id) => {
              setEventId(id);
              go('event');
            }}
          />
        )}
        {picked && custom && (matchTab || tab === 'cup') && (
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
            onEvent={(id) => {
              setEventId(id);
              go('event');
            }}
            onRankings={() => {
              setRankingView(home.category === 'national' ? 'fifa' : 'uefa');
              go('rankings');
            }}
            dispatch={dispatch}
            ask={ask}
            onReview={setReviewing}
            onCustom={openCustom}
            onDelete={removeCustom}
            onCreate={() => setCreating(true)}
            onCareer={() => go('career')}
            onCalendar={() => go('calendar')}
            resume={resume()}
          />
        )}
        {picked && matchTab && isCustomCup && wrongFormat('Це турнір на виліт: тут немає турів і таблиці.', 'Відкрити сітку', 'cup')}
        {picked && leagueView && (
          <Celebration
            id={custom ? custom.id : `${season.leagueId}:${season.startYear}`}
            winner={(custom ? matches.length > 0 && matches.every((m) => m.homeGoals !== null && m.awayGoals !== null) && Math.max(...matches.map((m) => m.round)) >= customRounds(custom) : isLeagueComplete(league, season)) ? (rows[0]?.teamId ?? null) : null}
            title={custom ? custom.name : league.name}
          />
        )}
        {picked && leagueView && !custom && (
          <div className="mx-auto lg:max-w-2xl">
            <SeasonEnd season={season} moves={state.moves} dispatch={dispatch} ask={ask} />
          </div>
        )}
        {picked && leagueView && (
          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
            <div className={tab === 'matches' ? 'fade-in' : 'hidden lg:block'}>
              <RoundPanel
                teamIds={custom ? custom.teamIds : league.teamIds}
                matches={matches}
                currentRound={custom ? custom.currentRound : season.currentRound}
                rounds={custom ? customRounds(custom) : totalRounds(season)}
                dispatch={dispatch}
                ask={ask}
                strength={(id) => strengthOf(state, id)}
                dateOf={custom ? undefined : (r) => shortDate(roundDate(season.startYear, r, totalRounds(season)))}
              />
            </div>
            <div className={`min-w-0 ${tab === 'table' ? 'fade-in' : 'hidden lg:block'}`}>
              <LeagueTable
                key={custom ? custom.id : season.leagueId}
                league={{ rows, matches, rounds: custom ? customRounds(custom) : totalRounds(season), zones: custom ? customZones(custom) : league.zones }}
                strength={(id) => strengthOf(state, id)}
                onTeam={setTeamId}
              />
              <button
                type="button"
                className="btn mt-2 w-full"
                onClick={() =>
                  void shareImage(custom ? custom.name : `${league.name} ${seasonLabel(season.startYear)}`, [
                    { lines: rows.map((r, i) => [`${i + 1}. ${getTeam(r.teamId).name}`, `${r.played}  ${r.goalsFor}-${r.goalsAgainst}  ${r.points}`]) },
                  ])
                }
              >
                📤 Поділитися таблицею
              </button>
            </div>
          </div>
        )}
        {picked && leagueView && !custom && (
          <button
            type="button"
            className="btn mx-auto mt-2 flex w-full max-w-md !text-rose-300"
            onClick={() => {
              const base = getLeague(league.id).startYear;
              ask(`Скинути сезон ліги «${league.name}»? Інші ліги не зміняться.`, [
                { label: `Стерти результати ${seasonLabel(season.startYear)}`, run: () => dispatch({ type: 'clearLeague', leagueId: league.id }) },
                ...(season.startYear > base
                  ? [{ label: `Почати з ${seasonLabel(base)} (пізніші сезони зникнуть з Історії)`, run: () => dispatch({ type: 'rewindLeague', leagueId: league.id, year: base }) }]
                  : []),
              ]);
            }}
          >
            ↺ Скинути сезон цієї ліги
          </button>
        )}
        {picked && tab === 'cup' &&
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
        {tab === 'calendar' && (
          <CalendarScreen
            state={state}
            dispatch={dispatch}
            ask={ask}
            onEvent={(id) => {
              setEventId(id);
              go('event');
            }}
            onLeague={(leagueId, round) => {
              dispatch({ type: 'openCountry', leagueId });
              if (round) dispatch({ type: 'setRound', round });
              go(round ? 'matches' : 'cup');
            }}
          />
        )}
        {tab === 'career' && (
          <CareerScreen
            onEvent={(id) => {
              setEventId(id);
              go('event');
            }}
            state={state}
            dispatch={dispatch}
            ask={ask}
            onTeam={setTeamId}
            onLeague={(leagueId) => {
              dispatch({ type: 'openCountry', leagueId });
              go('table');
            }}
          />
        )}
        {tab === 'stats' && <StatsScreen state={state} selection={stats} onSelect={setStats} onTeam={setTeamId} />}
        {broken && (
          <button type="button" className="toast-in fixed inset-x-3 bottom-24 z-30 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-400/50 bg-slate-800 p-3 text-left shadow-xl lg:bottom-4" onClick={() => setBroken(null)}>
            <span className="text-2xl">{broken.icon}</span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-amber-300">Новий рекорд · {broken.title}</span>
              <span className="block truncate text-sm">{broken.text}</span>
            </span>
          </button>
        )}
        {tab === 'history' && <HistoryScreen state={state} dispatch={dispatch} onTeam={setTeamId} />}
        {tab === 'rankings' && <RankingsScreen state={state} view={rankingView} onView={setRankingView} onTeam={setTeamId} />}
        {tab === 'event' && <EventScreen eventId={eventId} euroView={euroView} onMatches={() => setEuroView((v) => ({ ...v, table: false }))} state={state} dispatch={dispatch} onTeam={setTeamId} ask={ask} />}
      </main>
      </div>
      </div>

      <nav id="bottom-nav" className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-6 border-t border-slate-800 bg-slate-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {TABS.map(({ id, icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              if (inEuro && (id === 'matches' || id === 'table')) {
                openEuroView(id);
                return;
              }
              // Вхід із панелі завжди показує всі команди та всі країни.
              if (id === 'stats') setStats((s) => ({ ...s, view: 'teams' }));
              if (id === 'home') setHome((h) => ({ ...h, filter: undefined }));
              go(id, true);
            }}
            aria-current={(euroTab ?? navTab) === id ? 'page' : undefined}
            className={`flex h-16 min-w-0 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${(euroTab ?? navTab) === id ? 'text-emerald-400' : 'text-slate-400'}`}
          >
            <span className={`rounded-full px-2.5 text-xl transition-colors ${(euroTab ?? navTab) === id ? 'bg-emerald-500/20' : ''}`}>{icon}</span>
            {label}
          </button>
        ))}
      </nav>

      {undoLabel && (
        <div role="status" data-undo="" className="toast-in fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-slate-600 bg-slate-800 py-1.5 pr-1.5 pl-3 shadow-xl lg:bottom-4">
          <span className="text-sm">{undoLabel}</span>
          <button type="button" className="btn btn-primary" onClick={revert}>
            ↶ Скасувати
          </button>
          <button type="button" className="icon-btn !h-11 text-xl" onClick={dismissUndo} aria-label="Закрити повідомлення">
            ×
          </button>
        </div>
      )}

      <Keypad />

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

      {searching && (
        <SearchModal
          onTeam={(id) => {
            setSearching(false);
            setTeamId(id);
          }}
          onLeague={(leagueId) => {
            setSearching(false);
            dispatch({ type: 'openCountry', leagueId });
            go('table');
          }}
          onEvent={(id) => {
            setSearching(false);
            setEventId(id);
            go('event');
          }}
          onClose={() => setSearching(false)}
        />
      )}
      <DoubleWatch state={state} />
      {reviewing !== null && <SeasonReviewModal state={state} year={reviewing} dispatch={dispatch} onClose={() => setReviewing(null)} />}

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
    </>
  );
}
