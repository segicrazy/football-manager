import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { cacheTeamImages } from './state/images';
import { applyPrefs, followSystemTheme } from './state/prefs';
import { loadState } from './state/save';
import { applyTheme } from './theme';

applyTheme();
applyPrefs();
followSystemTheme();

const root = createRoot(document.getElementById('root')!);

// Встановлений застосунок просить браузер не стирати дані, коли бракує місця.
if (matchMedia('(display-mode: standalone)').matches) void navigator.storage?.persist?.().catch(() => false);

loadState().then(
  (loaded) =>
    root.render(
      <StrictMode>
        <App loaded={loaded} />
      </StrictMode>,
    ),
  (error) => {
    console.error(error);
    root.render(
      <div role="alert" className="mx-auto max-w-md space-y-3 p-6 text-center">
        <p>Не вдалося відкрити збережений прогрес. Він нікуди не зник: перезапустіть застосунок.</p>
        <button type="button" className="btn btn-primary w-full" onClick={() => location.reload()}>
          Спробувати ще раз
        </button>
      </div>,
    );
  },
);

window.addEventListener('load', () => void cacheTeamImages().catch(() => {}));
