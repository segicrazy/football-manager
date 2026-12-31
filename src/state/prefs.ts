// Налаштування пристрою: спільні для всіх збережених ігор, тому лежать окремо від сейвів.
import { setSimulationStyle, type SimulationStyle } from '../domain/simulate';

export interface Prefs {
  theme: 'dark' | 'light' | 'system';
  bigText: boolean;
  noAnimations: boolean;
  simulation: SimulationStyle;
  start: 'home' | 'league' | 'calendar';
}

const KEY = 'football-manager:prefs';
const DEFAULTS: Prefs = { theme: 'dark', bigText: false, noAnimations: false, simulation: 'real', start: 'home' };

let current: Prefs | null = null;

export function prefs(): Prefs {
  if (!current) {
    try {
      current = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    } catch {
      current = DEFAULTS;
    }
  }
  return current!;
}

export function setPrefs(change: Partial<Prefs>): Prefs {
  current = { ...prefs(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Без localStorage налаштування діють до перезапуску.
  }
  applyPrefs();
  return current;
}

const systemLight = () => matchMedia('(prefers-color-scheme: light)').matches;

export function applyPrefs(): void {
  const { theme, bigText, noAnimations, simulation } = prefs();
  setSimulationStyle(simulation);
  const root = document.documentElement;
  const light = theme === 'light' || (theme === 'system' && systemLight());
  root.classList.toggle('light', light);
  root.classList.toggle('big-text', bigText);
  root.classList.toggle('no-anim', noAnimations);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f1f5f7' : '#00141e');
}

/** «Як у телефоні»: перемикається разом із системною темою. */
export function followSystemTheme(): void {
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyPrefs);
}
