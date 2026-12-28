// Офлайн-копія логотипів і прапорів. Service worker кешує файли застосунку по одному, і кілька сотень
// картинок розтягнули б установку на хвилину, тому їх докачує сама сторінка — паралельно.
import { teams } from '../data';

/** Та сама назва — у runtimeCaching (vite.config.ts), звідки картинки беруться офлайн. */
const CACHE = 'team-images';
const PARALLEL = 12;

export async function cacheTeamImages(): Promise<void> {
  if (!('caches' in window) || !navigator.onLine) return;
  const cache = await caches.open(CACHE);
  const ready = new Set((await cache.keys()).map((r) => r.url));
  const emblems = ['ucl', 'uel', 'uecl'].map((id) => `logos/${id}.webp`);
  const queue = [...emblems, ...[...teams.values()].flatMap((t) => t.logo ?? t.flag ?? [])]
    .map((path) => new URL(path, document.baseURI).href)
    .filter((url) => !ready.has(url));
  const worker = async () => {
    // Невдалі файли докачаються під час наступного запуску.
    for (let url = queue.pop(); url; url = queue.pop()) await cache.add(url).catch(() => {});
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
}
