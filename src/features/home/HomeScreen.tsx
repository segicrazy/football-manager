/** Хаб турнірів. Нова країна, єврокубки чи товариські матчі — ще один елемент groups. */
export interface TournamentGroup {
  title: string;
  /** Смужки прапорця зверху вниз. */
  flag?: string[];
  tournaments: { icon: string; name: string; hint?: string; onOpen: () => void }[];
}

export function HomeScreen({ season, groups }: { season: string; groups: TournamentGroup[] }) {
  return (
    <div className="mx-auto max-w-md space-y-3 pt-2">
      <h2 className="text-center text-2xl font-extrabold">Сезон {season}</h2>

      {groups.map((group) => (
        <section key={group.title} className="card p-2" aria-label={group.title}>
          <h3 className="flex items-center gap-2 px-1 pb-2 text-sm font-bold text-slate-300">
            {group.flag && (
              <span aria-hidden="true" className="flex h-3.5 w-5 flex-col overflow-hidden rounded-sm">
                {group.flag.map((color) => (
                  <span key={color} className="flex-1" style={{ background: color }} />
                ))}
              </span>
            )}
            {group.title}
          </h3>
          <ul className="space-y-1.5">
            {group.tournaments.map((t) => (
              <li key={t.name}>
                <button type="button" className="btn min-h-14 w-full !justify-start text-left" onClick={t.onOpen}>
                  <span className="w-8 text-center text-2xl">{t.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block">{t.name}</span>
                    {t.hint && <span className="block text-xs font-normal text-slate-400">{t.hint}</span>}
                  </span>
                  <span aria-hidden="true" className="text-slate-500">
                    ›
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
