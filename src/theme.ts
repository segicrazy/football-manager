// Тема улюбленого клубу: перефарбовує акцентний колір застосунку.
import { getTeam } from './data';

const KEY = 'theme-team';
/** Відтінок палітри → яскравість, %. */
const SHADES: Record<number, number> = { 300: 74, 400: 64, 500: 52, 600: 42, 700: 33, 800: 25, 900: 17, 950: 10 };

function hsl(hex: string): [number, number, number] {
  const full = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;
  if (!d) return [0, 0, l];
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l];
}

export const themeTeam = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function applyTheme(teamId: string | null = themeTeam()) {
  const root = document.documentElement.style;
  let color: [number, number, number] | null = null;
  try {
    // Найнасиченіший із клубних кольорів; білий і чорний акцентом бути не можуть.
    if (teamId) color = getTeam(teamId).colors.map(hsl).sort((a, b) => b[1] * (1 - Math.abs(2 * b[2] - 1)) - a[1] * (1 - Math.abs(2 * a[2] - 1)))[0];
  } catch {
    teamId = null;
  }
  for (const [shade, light] of Object.entries(SHADES)) {
    if (!color) root.removeProperty(`--color-emerald-${shade}`);
    else {
      // Жовті й салатові темнішають, щоб білий текст на кнопках читався.
      const bright = color[0] > 35 && color[0] < 190 ? 0.78 : 1;
      root.setProperty(`--color-emerald-${shade}`, `hsl(${Math.round(color[0])} ${Math.round(color[1] * 100)}% ${Math.round(light * bright)}%)`);
    }
  }
  try {
    if (teamId) localStorage.setItem(KEY, teamId);
    else localStorage.removeItem(KEY);
  } catch {
    // Без localStorage тема діє до перезапуску.
  }
}
