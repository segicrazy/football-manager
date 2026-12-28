import { EventIcon } from '../../components/EventIcon';
import { Modal } from '../../components/Modal';
import { TeamCrest } from '../../components/TeamCrest';
import { shareImage } from '../../share';
import { getTeam } from '../../data';
import { seasonReview, type Extreme, type Mover } from '../../domain/review';
import { seasonLabel } from '../../domain/season';
import type { GameState } from '../../domain/types';

function Club({ id, size = 22 }: { id: string; size?: number }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <TeamCrest team={getTeam(id)} size={size} />
      <span className="truncate font-semibold">{getTeam(id).name}</span>
    </span>
  );
}

function Highlight({ title, teamId, note }: { title: string; teamId: string; note: string }) {
  return (
    <div className="rounded-xl bg-slate-800 p-3">
      <p className="text-xs text-slate-400">{title}</p>
      <Club id={teamId} />
      <p className="mt-0.5 text-xs text-slate-300">{note}</p>
    </div>
  );
}

const moved = (m: Mover) => `з ${m.from}-го на ${m.to}-те місце серед учасників єврокубків`;
const perGame = (e: Extreme) => `${e.goals} за ${e.played} матчів (${(e.goals / e.played).toFixed(2)} за гру)`;

export function SeasonReviewModal({ state, year, onClose }: { state: GameState; year: number; onClose: () => void }) {
  const review = seasonReview(state, year);
  return (
    <Modal title={`Підсумки сезону ${seasonLabel(year)}`} onClose={onClose}>
      <button
        type="button"
        className="btn w-full"
        onClick={() =>
          void shareImage(`Підсумки сезону ${seasonLabel(year)}`, [
            { heading: 'Єврокубки', lines: review.euro.map((e) => [e.name, e.winner ? getTeam(e.winner).name : '—']) },
            ...(review.champions.length ? [{ heading: 'Чемпіони ліг', lines: review.champions.map((c): [string, string] => [c.league, getTeam(c.teamId).name]) }] : []),
          ])
        }
      >
        📤 Поділитися картинкою
      </button>
      <ul className="space-y-1.5">
        {review.euro.map((e) => (
          <li key={e.id} className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-slate-800 p-3">
            <EventIcon id={e.id} icon={e.icon} size={32} />
            <span className="min-w-0 flex-1">
              <span className="block text-xs text-slate-400">{e.name}</span>
              {e.winner ? <Club id={e.winner} /> : <span className="text-sm text-slate-500">ще не визначено</span>}
            </span>
          </li>
        ))}
      </ul>

      <div className="grid gap-2">
        {review.sensation && <Highlight title="🚀 Сенсація сезону" teamId={review.sensation.teamId} note={moved(review.sensation)} />}
        {review.disappointment && <Highlight title="📉 Розчарування" teamId={review.disappointment.teamId} note={moved(review.disappointment)} />}
        {review.fallen && <Highlight title="⬇️ Несподіваний виліт" teamId={review.fallen} note="залишає вищий дивізіон" />}
        {review.attack && <Highlight title="⚽ Найкраща атака ліг" teamId={review.attack.teamId} note={`забито ${perGame(review.attack)}`} />}
        {review.defence && <Highlight title="🛡 Найкращий захист ліг" teamId={review.defence.teamId} note={`пропущено ${perGame(review.defence)}`} />}
      </div>

      <section aria-label="Чемпіони">
        <h3 className="mb-1 font-bold">Чемпіони ліг</h3>
        {review.champions.length === 0 && <p className="text-sm text-slate-400">Жодну лігу ще не дограно.</p>}
        <ul className="divide-y divide-slate-800 text-sm">
          {review.champions.map((c) => (
            <li key={c.league} className="flex min-h-11 items-center justify-between gap-2">
              <Club id={c.teamId} size={18} />
              <span className="shrink-0 text-right text-xs text-slate-400">{c.league}</span>
            </li>
          ))}
        </ul>
      </section>
    </Modal>
  );
}
