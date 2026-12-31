import { useEffect, useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import type { GameState } from '../../domain/types';
import type { Action } from '../../state/reducer';
import { currentSlot, deserialize, storeState } from '../../state/save';
import { activateSlot, addSlot, listCopies, readCopy, readSlots, removeSlot, renameSlot, type Copy, type Slots } from '../../state/slots';

const when = (at: number) => new Date(at).toLocaleString('uk', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/** Окремі ігри та автокопії поточної. */
export function Games({ state, dispatch, ask, onStatus }: { state: GameState; dispatch: Dispatch<Action>; ask: Ask; onStatus: (text: string) => void }) {
  const [slots, setSlots] = useState<Slots | null>(null);
  const [copies, setCopies] = useState<Copy[]>([]);
  const [name, setName] = useState('');

  useEffect(() => {
    void readSlots().then(setSlots);
    void listCopies(currentSlot()).then(setCopies);
  }, [state]);

  if (!slots) return null;

  /** Поточна гра зберігається, а застосунок перезапускається вже з іншою. */
  const open = async (change: () => Promise<unknown>) => {
    if (!(await storeState(state, true))) return onStatus('Не вдалося зберегти поточну гру, тому переходу не було.');
    await change();
    location.reload();
  };

  const restore = async (copy: Copy) => {
    try {
      const data = await readCopy(currentSlot(), copy.n);
      const loaded = deserialize(data ?? '');
      ask(`Повернути гру до копії від ${when(copy.at)}? Поточний стан теж збережеться як автокопія.`, () => {
        dispatch({ type: 'load', state: loaded });
        onStatus('Відновлено з автокопії ✓');
      });
    } catch {
      onStatus('Цю копію не вдалося прочитати.');
    }
  };

  return (
    <>
      <details className="card p-2">
        <summary className="min-h-10 cursor-pointer content-center px-1 text-sm font-bold">🎮 Мої ігри ({slots.list.length})</summary>
        <ul className="divide-y divide-slate-800">
          {slots.list.map((s) => (
            <li key={s.id} className="flex min-h-11 items-center gap-1">
              <span className="min-w-0 flex-1 truncate px-1 text-sm font-semibold">
                {s.name}
                {s.id === slots.active && <span className="ml-2 text-xs font-normal text-emerald-400">відкрита</span>}
              </span>
              <button
                type="button"
                className="icon-btn"
                aria-label={`Перейменувати ${s.name}`}
                onClick={() => {
                  const next = window.prompt('Нова назва гри', s.name);
                  if (next) void renameSlot(s.id, next).then(setSlots);
                }}
              >
                ✎
              </button>
              {s.id !== slots.active && (
                <>
                  <button type="button" className="icon-btn" aria-label={`Видалити ${s.name}`} onClick={() => ask(`Видалити гру «${s.name}» разом з її автокопіями? Повернути буде нічого.`, () => void removeSlot(s.id).then(setSlots))}>
                    🗑️
                  </button>
                  <button type="button" className="btn" onClick={() => void open(() => activateSlot(s.id))}>
                    Відкрити
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
        <div className="flex gap-1 pt-1">
          <input className="field min-w-0 flex-1" placeholder="Назва нової гри" aria-label="Назва нової гри" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="button" className="btn" onClick={() => void open(() => addSlot(name))}>
            ＋ Почати
          </button>
        </div>
      </details>
      <details className="card p-2">
        <summary className="min-h-10 cursor-pointer content-center px-1 text-sm font-bold">🕘 Автокопії ({copies.length})</summary>
        <p className="px-1 text-xs text-slate-400">Робляться раз на добу та перед новим сезоном, симуляцією, скиданням чи імпортом. Зберігаються три останні. Від видалення застосунку з телефона вони не рятують — для цього є експорт.</p>
        <ul className="divide-y divide-slate-800">
          {copies.map((c) => (
            <li key={c.n} className="flex min-h-11 items-center gap-2 px-1 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{c.label}</span>
                <span className="block text-xs text-slate-400">{when(c.at)}</span>
              </span>
              <button type="button" className="btn" onClick={() => void restore(c)}>
                Відновити
              </button>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
