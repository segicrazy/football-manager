import { useEffect, useRef, useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { Modal } from '../../components/Modal';
import { Games } from './Games';
import { Preferences } from './Preferences';
import { countryOf } from '../../data/countries';
import type { GameState } from '../../domain/types';
import type { Action } from '../../state/reducer';
import { deserialize, downloadSave, saveSize } from '../../state/save';

const formatBytes = (bytes: number) => {
  const units = ['КБ', 'МБ', 'ГБ'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toLocaleString('uk', { maximumFractionDigits: value < 10 ? 1 : 0 })} ${units[unit]}`;
};

/** localStorage вміщує приблизно 5 МБ. */
const LOCAL_LIMIT = 5 * 1024 * 1024;

function StorageInfo({ state, indexed }: { state: GameState; indexed: boolean }) {
  const [free, setFree] = useState<number | null>(null);
  const [size] = useState(() => saveSize(state));

  useEffect(() => {
    if (!indexed) return;
    navigator.storage?.estimate?.().then(
      ({ quota, usage }) => quota && setFree(quota - (usage ?? 0)),
      () => {},
    );
  }, [indexed]);

  return (
    <p className="rounded-xl border border-slate-800 p-3 text-sm text-slate-400">
      Прогрес займає <b className="text-slate-200">{formatBytes(size)}</b>
      {!indexed && ` з приблизно ${formatBytes(LOCAL_LIMIT)}`}
      {free !== null && `, вільно ще близько ${formatBytes(free)}`}.
    </p>
  );
}

interface Props {
  indexed: boolean;
  state: GameState;
  dispatch: Dispatch<Action>;
  ask: Ask;
  onClose: () => void;
}

export function Settings({ indexed, state, dispatch, ask, onClose }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const country = countryOf(state.activeLeagueId).name;

  const importFile = async (file: File) => {
    try {
      const loaded = deserialize(await file.text());
      ask('Імпорт замінить поточний прогрес на дані з файлу. Продовжити?', () => {
        dispatch({ type: 'load', state: loaded });
        setStatus('Дані імпортовано ✓');
      });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Не вдалося прочитати файл.');
    }
  };

  return (
    <Modal title="Налаштування" onClose={onClose}>
      <Preferences />
      {indexed && <Games state={state} dispatch={dispatch} ask={ask} onStatus={setStatus} />}
      <button type="button" className="btn w-full" onClick={() => downloadSave(state)}>
        ⬇ Експортувати дані (JSON)
      </button>
      <button type="button" className="btn w-full" onClick={() => fileInput.current?.click()}>
        ⬆ Імпортувати дані (JSON)
      </button>
      <p className="text-xs text-slate-400">
        В одному файлі: усі сезони та архів, турніри збірних, єврокубки, рейтинги ФІФА й УЄФА, сила команд і турніри конструктора.
      </p>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ''; // щоб той самий файл можна було вибрати ще раз
          if (file) void importFile(file);
        }}
      />
      {state.activeCustomId ? (
        <p className="text-sm text-slate-400">«Новий сезон» — для реальних ліг: спершу відкрийте країну на Головній.</p>
      ) : (
        <button
          type="button"
          className="btn w-full !text-rose-300"
          onClick={() =>
            ask(`Почати наступний сезон (${country})? Чемпіон, кубки й таблиця підуть в архів, а самі матчі буде стерто. Якщо лігу дограно, відбудуться вильоти й підвищення; зі стиковими матчами спершу з'явиться їхня сітка над таблицею.`, () => {
              dispatch({ type: 'newSeason' });
              setStatus('Готово ✓ Якщо є перехідні матчі, зіграйте їх на сторінці таблиці.');
            })
          }
        >
          ★ Новий сезон · {country}
        </button>
      )}
      <StorageInfo state={state} indexed={indexed} />
      <p role="status" className="text-sm text-emerald-300">
        {status}
      </p>
    </Modal>
  );
}
