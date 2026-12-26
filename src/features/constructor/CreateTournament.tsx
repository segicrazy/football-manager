import { useState } from 'react';
import { Modal } from '../../components/Modal';
import { TeamCrest } from '../../components/TeamCrest';
import { teams as baseTeams } from '../../data';
import { COUNTRIES } from '../../data/countries';
import { NATIONS } from '../../data/nations';
import { CUP_SIZES, MAX_TEAMS, MIN_TEAMS, type CustomDraft } from '../../domain/custom';
import { newId, shuffle } from '../../domain/random';
import type { Category, Team } from '../../domain/types';

interface Props {
  category: Category;
  onCreate: (draft: CustomDraft) => void;
  onClose: () => void;
}

const nationTeam = ([name, code, strength, primary, secondary]: (typeof NATIONS)[number]): Team => ({
  id: `own-${newId()}`,
  name,
  code,
  strength,
  colors: [primary, secondary],
});

const COLORS = ['#c8102e', '#0b4ea2', '#0f7a3d', '#f47a20', '#5b2a86', '#111111', '#ffcd00', '#7a263a'];

/** Добір команд, коли база закінчилася. */
const generatedTeam = (category: Category, number: number): Team => ({
  id: `own-${newId()}`,
  name: `${category === 'clubs' ? 'Клуб' : 'Збірна'} ${number}`,
  code: String(number).slice(0, 3),
  strength: 35 + Math.floor(Math.random() * 40),
  colors: [COLORS[number % COLORS.length], '#ffffff'],
});

/** Ціле число в межах; порожнє поле — мінімум. */
const toNumber = (text: string, min: number, max: number) => Math.min(max, Math.max(min, Math.floor(Number(text)) || min));
const digits = (text: string) => text.replace(/\D/g, '').slice(0, 3);

function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="space-y-1">
      <p className="text-sm text-slate-400">{label}</p>
      <div className="segmented grid-flow-col auto-cols-fr">
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CreateTournament({ category: initial, onCreate, onClose }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>(initial);
  const [format, setFormat] = useState<'league' | 'cup'>('league');
  const [legs, setLegs] = useState<1 | 2>(1);
  const [zonesTop, setZonesTop] = useState('2');
  const [zonesBottom, setZonesBottom] = useState('2');
  const [includeInStats, setIncludeInStats] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [own, setOwn] = useState<Team[]>([]);
  const [leagueSize, setLeagueSize] = useState('8');
  const [cupSize, setCupSize] = useState(8);
  const [search, setSearch] = useState('');
  const [country, setCountry] = useState(COUNTRIES[0].id);
  const [draft, setDraft] = useState({ name: '', code: '', color: '#10b981', strength: '60' });

  const cup = format === 'cup';
  const goal = cup ? cupSize : toNumber(leagueSize, MIN_TEAMS, MAX_TEAMS);
  const limit = cup ? cupSize : MAX_TEAMS;
  const count = selected.length;
  const full = count >= limit;
  const chosen = new Set(selected);
  const ownById = new Map(own.map((t) => [t.id, t]));
  const lookup = (id: string) => baseTeams.get(id) ?? ownById.get(id)!;

  const changeCategory = (next: Category) => {
    setCategory(next);
    // Клуби й збірні не змішуються.
    setSelected([]);
    setOwn([]);
  };

  const toggle = (id: string) =>
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < limit ? [...list, id] : list));

  const addOwn = () => {
    const title = draft.name.trim().slice(0, 40);
    if (!title || full) return;
    const team: Team = {
      id: `own-${newId()}`,
      name: title,
      code: (draft.code.trim() || title).slice(0, 3).toUpperCase(),
      strength: toNumber(draft.strength, 1, 100),
      colors: [draft.color, '#ffffff'],
    };
    setOwn((list) => [...list, team]);
    setSelected((list) => [...list, team.id]);
    setDraft((d) => ({ ...d, name: '', code: '' }));
  };

  /** Доповнює (або обрізає) вибір до потрібної кількості випадковими командами. */
  const fill = () => {
    const need = goal - count;
    if (need <= 0) return setSelected(selected.slice(0, goal));
    let ids: string[] = [];
    let added: Team[] = [];
    if (category === 'clubs') {
      ids = shuffle([...baseTeams.keys()].filter((id) => !chosen.has(id))).slice(0, need);
    } else {
      const used = new Set(selected.map((id) => lookup(id).name));
      added = shuffle(NATIONS.filter(([title]) => !used.has(title))).slice(0, need).map(nationTeam);
    }
    const missing = need - ids.length - added.length;
    added = [...added, ...Array.from({ length: missing }, (_, i) => generatedTeam(category, own.length + added.length + i + 1))];
    setOwn((list) => [...list, ...added]);
    setSelected([...selected, ...ids, ...added.map((t) => t.id)]);
  };

  const query = search.trim().toLowerCase();
  const base =
    category === 'clubs'
      ? [...baseTeams.values()]
          .filter((t) => (query ? t.name.toLowerCase().includes(query) : t.country === country))
          .sort((a, b) => a.name.localeCompare(b.name, 'uk'))
      : [];
  const nations = category === 'national' ? NATIONS.filter(([title]) => title.toLowerCase().includes(query)) : [];
  const nationIds = new Map(selected.map((id) => [lookup(id).name, id]));

  const chip = (key: string, team: Team, active: boolean, onClick: () => void) => (
    <li key={key}>
      <button
        type="button"
        aria-pressed={active}
        disabled={!active && full}
        onClick={onClick}
        className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-2 text-left text-xs font-semibold disabled:opacity-40 ${active ? 'border-emerald-500 bg-emerald-600/20' : 'border-slate-700 bg-slate-800/60'}`}
      >
        <TeamCrest team={team} size={22} />
        <span className="min-w-0 flex-1 leading-tight break-words">{team.short ?? team.name}</span>
      </button>
    </li>
  );

  const ready = cup ? count === cupSize : count >= MIN_TEAMS;
  const hint = cup
    ? count < cupSize
      ? `Додайте ще команд: ${cupSize - count}`
      : `Приберіть зайвих команд: ${count - cupSize}`
    : `Додайте щонайменше ${MIN_TEAMS} команди`;

  return (
    <Modal title="Новий турнір" onClose={onClose}>
      <label className="block space-y-1">
        <span className="text-sm text-slate-400">Назва турніру</span>
        <input className="field w-full" value={name} maxLength={60} placeholder="Мій турнір" onChange={(e) => setName(e.target.value)} />
      </label>
      <Segmented label="Категорія" value={category} options={[['clubs', 'Клуби'], ['national', 'Збірні']]} onChange={changeCategory} />
      <Segmented label="Формат" value={format} options={[['league', 'Ліга'], ['cup', 'Кубок / плей-оф']]} onChange={setFormat} />
      <Segmented
        label={cup ? 'Матчів у парі' : 'Кількість кіл'}
        value={legs}
        options={cup ? [[1, '1 матч'], [2, '2 матчі']] : [[1, '1 коло'], [2, '2 кола']]}
        onChange={setLegs}
      />

      {cup ? (
        <div className="space-y-1">
          <p className="text-sm text-slate-400">Кількість команд</p>
          <div className="segmented grid-cols-4">
            {CUP_SIZES.map((size) => (
              <button key={size} type="button" aria-pressed={cupSize === size} onClick={() => setCupSize(size)}>
                {size}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <label className="block space-y-1">
            <span className="text-sm text-slate-400">
              Кількість команд ({MIN_TEAMS}–{MAX_TEAMS})
            </span>
            <input className="field w-full" inputMode="numeric" value={leagueSize} onChange={(e) => setLeagueSize(digits(e.target.value))} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="block text-xs text-slate-400">Верхня зона (єврокубки), місць</span>
              <input className="field w-full" inputMode="numeric" value={zonesTop} onChange={(e) => setZonesTop(digits(e.target.value))} />
            </label>
            <label className="space-y-1">
              <span className="block text-xs text-slate-400">Зона вильоту, місць</span>
              <input className="field w-full" inputMode="numeric" value={zonesBottom} onChange={(e) => setZonesBottom(digits(e.target.value))} />
            </label>
          </div>
          {goal % 2 === 1 && <p className="text-xs text-slate-400">Непарна ліга: у кожному турі одна команда відпочиває.</p>}
          {goal > 64 && <p className="text-xs text-amber-300">Велика ліга: матчів — {((goal * (goal - 1)) / 2) * legs}.</p>}
        </>
      )}

      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-800 p-2">
        <input type="checkbox" className="mt-0.5 size-5 accent-emerald-500" checked={includeInStats} onChange={(e) => setIncludeInStats(e.target.checked)} />
        <span>
          <span className="block text-sm font-semibold">Враховувати в загальній статистиці</span>
          <span className="block text-xs text-slate-400">
            {includeInStats ? 'Матчі підуть у «Статистику» та H2H.' : 'Турнір ізольований.'}
          </span>
        </span>
      </label>

      <div className="space-y-2 border-t border-slate-800 pt-3">
        <p className="font-bold">
          Учасники: {count} <span className="text-sm font-normal text-slate-400">з {limit}</span>
        </p>
        <button type="button" className="btn w-full" onClick={fill}>
          🎲 Автозаповнення до {goal} команд
        </button>
        {count > 0 && (
          <>
            <ul className="flex max-h-40 flex-wrap gap-1 overflow-y-auto">
              {selected.map((id) => (
                <li key={id}>
                  <button type="button" className="min-h-8 rounded-lg bg-slate-800 px-2 text-xs" onClick={() => toggle(id)} aria-label={`Прибрати ${lookup(id).name}`}>
                    {lookup(id).short ?? lookup(id).name} ✕
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" className="link-btn" onClick={() => setSelected([])}>
              Очистити список
            </button>
          </>
        )}
      </div>

      <details className="rounded-xl border border-slate-800 p-2">
        <summary className="min-h-10 cursor-pointer content-center text-sm font-semibold">Обрати з бази</summary>
        <div className="space-y-2 pt-2">
          <input className="field w-full" placeholder="Пошук" aria-label="Пошук команди" value={search} onChange={(e) => setSearch(e.target.value)} />
          {category === 'clubs' && !query && (
            <select className="field w-full" aria-label="Країна бази" value={country} onChange={(e) => setCountry(e.target.value)}>
              {COUNTRIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <ul className="grid max-h-64 grid-cols-2 gap-1 overflow-y-auto">
            {base.map((t) => chip(t.id, t, chosen.has(t.id), () => toggle(t.id)))}
            {nations.map((nation) => {
              const id = nationIds.get(nation[0]);
              const team = nationTeam(nation);
              return chip(nation[0], team, id !== undefined, () => {
                if (id) return toggle(id);
                setOwn((list) => [...list, team]);
                toggle(team.id);
              });
            })}
          </ul>
        </div>
      </details>

      <details className="rounded-xl border border-slate-800 p-2">
        <summary className="min-h-10 cursor-pointer content-center text-sm font-semibold">Створити власну команду</summary>
        <div className="space-y-2 pt-2">
          <input className="field w-full" placeholder="Назва команди" aria-label="Назва команди" maxLength={40} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <input className="field w-full min-w-0" placeholder="Абревіатура" aria-label="Абревіатура" maxLength={3} value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} />
            <input type="color" className="h-11 w-14 rounded-xl border border-slate-700 bg-slate-950" aria-label="Колір" value={draft.color} onChange={(e) => setDraft({ ...draft, color: e.target.value })} />
            <input className="field w-full min-w-0" inputMode="numeric" placeholder="Сила" aria-label="Сила 1–100" value={draft.strength} onChange={(e) => setDraft({ ...draft, strength: digits(e.target.value) })} />
          </div>
          <button type="button" className="btn w-full" disabled={!draft.name.trim() || full} onClick={addOwn}>
            ＋ Додати команду
          </button>
        </div>
      </details>

      <button
        type="button"
        className="btn btn-primary sticky bottom-0 w-full"
        disabled={!ready}
        onClick={() =>
          onCreate({
            name,
            category,
            format,
            legs,
            teamIds: selected,
            teams: own,
            zonesTop: toNumber(zonesTop, 0, MAX_TEAMS),
            zonesBottom: toNumber(zonesBottom, 0, MAX_TEAMS),
            includeInStats,
          })
        }
      >
        {ready ? `Створити турнір (${count})` : hint}
      </button>
    </Modal>
  );
}
