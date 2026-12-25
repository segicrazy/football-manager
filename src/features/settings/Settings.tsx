import { useRef, useState, type Dispatch } from 'react';
import type { Ask } from '../../components/ask';
import { Modal } from '../../components/Modal';
import { countryOf } from '../../data/countries';
import type { GameState } from '../../domain/types';
import type { Action } from '../../state/reducer';
import { deserialize, downloadSave } from '../../state/save';

interface Props {
  state: GameState;
  dispatch: Dispatch<Action>;
  ask: Ask;
  onClose: () => void;
}

export function Settings({ state, dispatch, ask, onClose }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState('');
  const country = countryOf(state.activeLeagueId).name;

  const importFile = async (file: File) => {
    try {
      const loaded = deserialize(await file.text());
      ask('Імпорт замінить поточний прогрес на дані з файлу. Продовжити?', () => {
        dispatch({ type: 'load', state: loaded });
        setStatus('Сейв імпортовано ✓');
      });
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Не вдалося прочитати файл.');
    }
  };

  return (
    <Modal title="Налаштування" onClose={onClose}>
      <button type="button" className="btn w-full" onClick={() => downloadSave(state)}>
        ⬇ Експорт сейву (.json)
      </button>
      <button type="button" className="btn w-full" onClick={() => fileInput.current?.click()}>
        ⬆ Імпорт сейву (.json)
      </button>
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
            ask(`Почати наступний сезон (${country})? Чемпіон, кубки й таблиця підуть в архів, а самі матчі буде стерто.`, () => {
              dispatch({ type: 'newSeason' });
              setStatus('Почато новий сезон ✓');
            })
          }
        >
          ★ Новий сезон · {country}
        </button>
      )}
      <p role="status" className="text-sm text-emerald-300">
        {status}
      </p>
    </Modal>
  );
}
