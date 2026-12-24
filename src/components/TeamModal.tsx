import { useState } from 'react';
import { getTeam } from '../data';
import { ROUND_NAMES, winnerOf } from '../domain/cup';
import { teamForm, type StandingRow } from '../domain/standings';
import type { Season, Tie } from '../domain/types';
import { FormDots } from './FormDots';
import { Modal } from './Modal';
import { TeamCrest } from './TeamCrest';

interface Props {
  teamId: string;
  season: Season;
  rows: StandingRow[];
  superCup: Tie | null;
  strength: number;
  onStrength: (value: number | null) => void;
  onFullStats: () => void;
  onClose: () => void;
}

function StrengthEditor({ strength, base, onChange }: { strength: number; base: number; onChange: (v: number | null) => void }) {
  // Чернетка дозволяє стерти поле й набрати нове число.
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <div>
      <div className="flex items-center gap-2 text-sm">
        <span>Сила (1–100)</span>
        <input
          type="text"
          inputMode="numeric"
          aria-label="Сила команди"
          className="field !min-h-10 w-16 !px-1 text-center font-bold"
          value={draft ?? strength}
          onFocus={(e) => e.target.select()}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
            setDraft(digits);
            const value = Number(digits);
            if (value >= 1 && value <= 100) onChange(value);
          }}
        />
        {strength !== base && (
          <button type="button" className="link-btn" onClick={() => onChange(null)}>
            ↺ {base}
          </button>
        )}
      </div>
      <input
        type="range"
        min={1}
        max={100}
        value={strength}
        aria-label="Сила команди (повзунок)"
        className="h-10 w-full accent-emerald-500"
        onChange={(e) => {
          setDraft(null);
          onChange(Number(e.target.value));
        }}
      />
    </div>
  );
}

interface Game {
  key: string;
  stage: string;
  homeId: string;
  awayId: string | null;
  score: string;
}

function tieScore(t: Tie): string {
  if (t.homeGoals === null || t.awayGoals === null) return '– : –';
  const pens = t.homePens !== null && t.awayPens !== null ? ` (пен. ${t.homePens}:${t.awayPens})` : '';
  return `${t.homeGoals} : ${t.awayGoals}${pens}`;
}

function teamGames(teamId: string, season: Season, superCup: Tie | null): Game[] {
  const involves = (x: { homeId: string | null; awayId: string | null }) => x.homeId === teamId || x.awayId === teamId;
  const league: Game[] = season.matches
    .filter(involves)
    .sort((a, b) => a.round - b.round)
    .map((m) => ({
      key: m.id,
      stage: `УПЛ · тур ${m.round}`,
      homeId: m.homeId,
      awayId: m.awayId,
      score: m.homeGoals === null || m.awayGoals === null ? '– : –' : `${m.homeGoals} : ${m.awayGoals}`,
    }));
  const cup: Game[] = season.cup.rounds.flatMap((ties, r) =>
    ties
      .filter((t) => involves(t) && t.homeId)
      .map((t) => ({ key: `cup-${r}`, stage: `Кубок · ${ROUND_NAMES[r]}`, homeId: t.homeId!, awayId: t.awayId, score: tieScore(t) })),
  );
  const extra: Game[] =
    superCup && involves(superCup) && winnerOf(superCup)
      ? [{ key: 'super', stage: 'Суперкубок', homeId: superCup.homeId!, awayId: superCup.awayId, score: tieScore(superCup) }]
      : [];
  return [...league, ...cup, ...extra];
}

export function TeamModal({ teamId, season, rows, superCup, strength, onStrength, onFullStats, onClose }: Props) {
  const [view, setView] = useState<'stats' | 'games'>('stats');
  const team = getTeam(teamId);
  const position = rows.findIndex((r) => r.teamId === teamId) + 1;
  const row = rows[position - 1];
  const games = teamGames(teamId, season, superCup);
  const stats: [string, string | number][] = row
    ? [
        ['Місце', position],
        ['Очки', row.points],
        ['Ігри', row.played],
        ['В / Н / П', `${row.won} / ${row.drawn} / ${row.lost}`],
        ["М'ячі", `${row.goalsFor}-${row.goalsAgainst}`],
        ['За гру', row.played ? (row.points / row.played).toFixed(2) : '–'],
      ]
    : [];

  return (
    <Modal title={team.name} onClose={onClose}>
      <div className="flex items-center gap-4">
        <TeamCrest team={team} size={72} />
        <div className="min-w-0 flex-1">
          <p className="text-slate-400">{team.city}</p>
          <StrengthEditor strength={strength} base={team.strength} onChange={onStrength} />
        </div>
      </div>

      <button type="button" className="btn w-full" onClick={onFullStats}>
        📈 Уся статистика та H2H
      </button>

      <div className="segmented grid-cols-2">
        <button type="button" aria-pressed={view === 'stats'} onClick={() => setView('stats')}>
          Статистика
        </button>
        <button type="button" aria-pressed={view === 'games'} onClick={() => setView('games')}>
          Матчі ({games.length})
        </button>
      </div>

      {view === 'stats' ? (
        <div className="fade-in space-y-3">
          <dl className="grid grid-cols-3 gap-2 text-center">
            {stats.map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-800/70 p-2">
                <dt className="text-xs text-slate-400">{label}</dt>
                <dd className="text-lg font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="flex items-center gap-2 text-sm text-slate-400">
            Форма в УПЛ: <FormDots form={teamForm(teamId, season.matches)} />
          </p>
        </div>
      ) : (
        <ul className="fade-in divide-y divide-slate-800">
          {games.length === 0 && <li className="py-4 text-center text-slate-400">Матчів ще немає.</li>}
          {games.map((g) => (
            <li key={g.key} className="py-2">
              <p className="text-xs text-slate-500">{g.stage}</p>
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-sm">
                <span className={`text-right ${g.homeId === teamId ? 'font-bold' : ''}`}>{getTeam(g.homeId).name}</span>
                <span className="font-semibold tabular-nums">{g.score}</span>
                <span className={g.awayId === teamId ? 'font-bold' : ''}>{g.awayId ? getTeam(g.awayId).name : '?'}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
